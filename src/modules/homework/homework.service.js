const db = require("../prisma/db");
const { parsePagination } = require("../../utils/pagination");
const { deleteCloudinaryAssetByUrl } = require("../../utils/cloudinary");
const { resolveAcademicContext } = require("../academic/academic.service");

const homeworkSelect = {
  id: true,
  title: true,
  description: true,
  dueDate: true,
  resourceUrl: true,
  classId: true,
  schoolId: true,
  academicYearId: true,
  termId: true,
  createdBy: true,
  createdAt: true,
  updatedAt: true,
  class: { select: { id: true, name: true } },
  academicYear: { select: { id: true, name: true } },
  term: { select: { id: true, name: true } },
};

const parseDateOnly = (value) => {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) throw Object.assign(new Error("Invalid date"), { statusCode: 400 });
    return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  }
  const raw = String(value).trim();
  let m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) {
    const dm = raw.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
    if (dm) m = [null, dm[3], dm[2], dm[1]];
  }
  if (!m) {
    const err = new Error("Date must be YYYY-MM-DD");
    err.statusCode = 400;
    throw err;
  }
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) {
    const err = new Error("Invalid date");
    err.statusCode = 400;
    throw err;
  }
  return dt;
};

const buildWhere = ({ schoolId, classId, academicYearId, termId, search }) => {
  const where = {};
  if (schoolId) where.schoolId = schoolId;
  if (classId) where.classId = classId;
  if (academicYearId) where.academicYearId = academicYearId;
  if (termId) where.termId = termId;
  if (search) {
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
    ];
  }
  return where;
};

const createHomework = async ({ title, description, classId, dueDate, resourceUrl, schoolId, createdBy, academicYearId, termId }) => {
  const parsedDueDate = parseDateOnly(dueDate);
  const cls = await db.class.findUnique({ where: { id: classId }, select: { academicYearId: true } });
  const context = await resolveAcademicContext({
    schoolId,
    academicYearId: academicYearId || cls?.academicYearId || null,
    termId: termId || null,
    date: parsedDueDate || null,
  });
  return await db.homework.create({
    data: {
      title,
      description: description || null,
      dueDate: parsedDueDate,
      resourceUrl: resourceUrl || null,
      classId,
      schoolId,
      academicYearId: context.academicYearId,
      termId: context.termId,
      createdBy: createdBy || null,
    },
    select: homeworkSelect,
  });
};

const notifyClassStudents = async ({ classId, schoolId, title, message, createdBy }) => {
  const students = await db.student.findMany({
    where: { classId },
    select: { userId: true },
  });
  if (!students.length) return { created: 0 };
  await db.notification.createMany({
    data: students.map((s) => ({
      title,
      message,
      type: "HOMEWORK",
      userId: s.userId,
      schoolId: schoolId || null,
      createdBy: createdBy || null,
    })),
  });
  return { created: students.length };
};

const listHomework = async ({ page = 1, limit = 10, schoolId, classId, academicYearId, termId, search = "", studentId = null } = {}) => {
  const { page: parsedPage, limit: parsedLimit } = parsePagination(page, limit);
  const skip = (parsedPage - 1) * parsedLimit;
  const where = buildWhere({ schoolId, classId, academicYearId, termId, search });

  const [homeworks, total] = await Promise.all([
    db.homework.findMany({
      where,
      skip,
      take: parsedLimit,
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      select: {
        ...homeworkSelect,
        ...(studentId
          ? { submissions: { where: { studentId }, select: { id: true, completedAt: true, note: true } } }
          : { _count: { select: { submissions: true } } }),
      },
    }),
    db.homework.count({ where }),
  ]);

  const normalized = homeworks.map((h) => {
    if (studentId) {
      const sub = Array.isArray(h.submissions) ? h.submissions[0] : null;
      const { submissions, ...rest } = h;
      return { ...rest, mySubmission: sub || null };
    }
    return h;
  });

  return {
    homeworks: normalized,
    meta: { total, page: parsedPage, limit: parsedLimit, totalPages: Math.ceil(total / parsedLimit) },
  };
};

const getHomeworkById = async (id, { studentId = null } = {}) => {
  return await db.homework.findUnique({
    where: { id },
    select: {
      ...homeworkSelect,
      ...(studentId
        ? { submissions: { where: { studentId }, select: { id: true, completedAt: true, note: true } } }
        : { _count: { select: { submissions: true } } }),
    },
  });
};

const updateHomework = async (id, data) => {
  const payload = {};
  if (data.title !== undefined) payload.title = data.title;
  if (data.description !== undefined) payload.description = data.description || null;
  if (data.classId !== undefined) payload.classId = data.classId;
  if (data.schoolId !== undefined) payload.schoolId = data.schoolId;
  if (data.dueDate !== undefined) payload.dueDate = parseDateOnly(data.dueDate);
  if (data.resourceUrl !== undefined) payload.resourceUrl = data.resourceUrl || null;
  if (data.academicYearId !== undefined || data.termId !== undefined) {
    const existingCtx = await db.homework.findUnique({ where: { id }, select: { schoolId: true, dueDate: true } });
    const context = await resolveAcademicContext({
      schoolId: existingCtx?.schoolId,
      academicYearId: data.academicYearId === undefined ? undefined : (data.academicYearId || null),
      termId: data.termId === undefined ? undefined : (data.termId || null),
      date: payload.dueDate || existingCtx?.dueDate || null,
    });
    if (data.academicYearId !== undefined) payload.academicYearId = context.academicYearId;
    if (data.termId !== undefined) payload.termId = context.termId;
  }

  const existing = payload.resourceUrl !== undefined
    ? await db.homework.findUnique({ where: { id }, select: { resourceUrl: true } })
    : null;

  const updated = await db.homework.update({ where: { id }, data: payload, select: homeworkSelect });

  // Remove the previous Cloudinary asset when the attachment is replaced or cleared.
  if (existing?.resourceUrl && existing.resourceUrl !== updated.resourceUrl) {
    await deleteCloudinaryAssetByUrl(existing.resourceUrl).catch(() => {});
  }

  return updated;
};

const deleteHomework = async (id) => {
  const existing = await db.homework.findUnique({ where: { id }, select: { resourceUrl: true } });
  await db.homework.delete({ where: { id } });
  // Best-effort cleanup of the Cloudinary attachment (external links are skipped).
  if (existing?.resourceUrl) {
    await deleteCloudinaryAssetByUrl(existing.resourceUrl).catch(() => {});
  }
  return { message: "Homework deleted successfully" };
};

const upsertSubmission = async ({ homeworkId, studentId, completed, note }) => {
  const completedAt = completed ? new Date() : null;
  return await db.homeworkSubmission.upsert({
    where: { homeworkId_studentId: { homeworkId, studentId } },
    create: { homeworkId, studentId, completedAt, note: note || null },
    update: { completedAt, note: note === undefined ? undefined : (note || null) },
    select: { id: true, homeworkId: true, studentId: true, completedAt: true, note: true, updatedAt: true },
  });
};

const listSubmissions = async ({ homeworkId, page = 1, limit = 10 }) => {
  const { page: parsedPage, limit: parsedLimit } = parsePagination(page, limit);
  const skip = (parsedPage - 1) * parsedLimit;
  const where = { homeworkId };
  const [submissions, total] = await Promise.all([
    db.homeworkSubmission.findMany({
      where,
      skip,
      take: parsedLimit,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        homeworkId: true,
        studentId: true,
        completedAt: true,
        note: true,
        updatedAt: true,
        student: { select: { id: true, name: true, user: { select: { username: true, email: true } } } },
      },
    }),
    db.homeworkSubmission.count({ where }),
  ]);
  return { submissions, meta: { total, page: parsedPage, limit: parsedLimit, totalPages: Math.ceil(total / parsedLimit) } };
};

module.exports = {
  parseDateOnly,
  createHomework,
  notifyClassStudents,
  listHomework,
  getHomeworkById,
  updateHomework,
  deleteHomework,
  upsertSubmission,
  listSubmissions,
};
