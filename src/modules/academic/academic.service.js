const db = require("../prisma/db");
const { parsePagination } = require("../../utils/pagination");
const { BadRequestError, NotFoundError } = require("../../utils/errors");

const parseDate = (value, name = "Date") => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) throw new BadRequestError(`${name} must be YYYY-MM-DD`);
  const [y, m, d] = String(value).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) throw new BadRequestError(`Invalid ${name.toLowerCase()}`);
  return dt;
};

const yearSelect = {
  id: true, name: true, startDate: true, endDate: true, isCurrent: true, schoolId: true, createdAt: true, updatedAt: true,
  school: { select: { id: true, name: true } },
  _count: { select: { terms: true, classes: true } },
};
const termSelect = {
  id: true, name: true, startDate: true, endDate: true, isCurrent: true, schoolId: true, academicYearId: true, createdAt: true, updatedAt: true,
  academicYear: { select: { id: true, name: true } },
};

async function assertSchool(schoolId) {
  const school = await db.school.findUnique({ where: { id: schoolId }, select: { id: true } });
  if (!school) throw new NotFoundError("School not found");
  return school;
}

async function getAcademicYearById(id) {
  return db.academicYear.findUnique({ where: { id }, select: { ...yearSelect, terms: { orderBy: { startDate: "asc" }, select: termSelect } } });
}

async function listAcademicYears({ schoolId, page = 1, limit = 10, search = "" } = {}) {
  if (!schoolId) throw new BadRequestError("schoolId is required");
  const { page: p, limit: l } = parsePagination(page, limit);
  const where = { schoolId };
  if (search) where.name = { contains: search, mode: "insensitive" };
  const [items, total] = await Promise.all([
    db.academicYear.findMany({ where, skip: (p - 1) * l, take: l, orderBy: [{ isCurrent: "desc" }, { startDate: "desc" }], select: yearSelect }),
    db.academicYear.count({ where }),
  ]);
  return { academicYears: items, meta: { total, page: p, limit: l, totalPages: Math.ceil(total / l) } };
}

async function createAcademicYear({ schoolId, name, startDate, endDate, isCurrent = false }) {
  await assertSchool(schoolId);
  const start = parseDate(startDate, "startDate");
  const end = parseDate(endDate, "endDate");
  if (start > end) throw new BadRequestError("startDate must be before or equal to endDate");
  return db.$transaction(async (tx) => {
    if (isCurrent) await tx.academicYear.updateMany({ where: { schoolId, isCurrent: true }, data: { isCurrent: false } });
    return tx.academicYear.create({ data: { schoolId, name, startDate: start, endDate: end, isCurrent: !!isCurrent }, select: yearSelect });
  });
}

async function updateAcademicYear(id, data) {
  const existing = await db.academicYear.findUnique({ where: { id }, select: { id: true, schoolId: true, startDate: true, endDate: true } });
  if (!existing) throw new NotFoundError("Academic year not found");
  const start = data.startDate ? parseDate(data.startDate, "startDate") : existing.startDate;
  const end = data.endDate ? parseDate(data.endDate, "endDate") : existing.endDate;
  if (start > end) throw new BadRequestError("startDate must be before or equal to endDate");
  return db.$transaction(async (tx) => {
    if (data.isCurrent === true) await tx.academicYear.updateMany({ where: { schoolId: existing.schoolId, isCurrent: true, id: { not: id } }, data: { isCurrent: false } });
    return tx.academicYear.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.startDate !== undefined ? { startDate: start } : {}),
        ...(data.endDate !== undefined ? { endDate: end } : {}),
        ...(data.isCurrent !== undefined ? { isCurrent: !!data.isCurrent } : {}),
      },
      select: yearSelect,
    });
  });
}

async function deleteAcademicYear(id) {
  const existing = await db.academicYear.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new NotFoundError("Academic year not found");
  await db.academicYear.delete({ where: { id } });
  return { message: "Academic year deleted successfully" };
}

async function getTermById(id) {
  return db.term.findUnique({ where: { id }, select: termSelect });
}

async function listTerms({ schoolId, academicYearId, page = 1, limit = 20 } = {}) {
  const { page: p, limit: l } = parsePagination(page, limit);
  const where = {};
  if (schoolId) where.schoolId = schoolId;
  if (academicYearId) where.academicYearId = academicYearId;
  if (!schoolId && !academicYearId) throw new BadRequestError("schoolId or academicYearId is required");
  const [items, total] = await Promise.all([
    db.term.findMany({ where, skip: (p - 1) * l, take: l, orderBy: [{ isCurrent: "desc" }, { startDate: "asc" }], select: termSelect }),
    db.term.count({ where }),
  ]);
  return { terms: items, meta: { total, page: p, limit: l, totalPages: Math.ceil(total / l) } };
}

async function createTerm({ schoolId, academicYearId, name, startDate, endDate, isCurrent = false }) {
  const year = await db.academicYear.findUnique({ where: { id: academicYearId }, select: { id: true, schoolId: true, startDate: true, endDate: true } });
  if (!year) throw new NotFoundError("Academic year not found");
  if (String(year.schoolId) !== String(schoolId)) throw new BadRequestError("Academic year does not belong to the selected school");
  const start = parseDate(startDate, "startDate");
  const end = parseDate(endDate, "endDate");
  if (start > end) throw new BadRequestError("startDate must be before or equal to endDate");
  if (start < year.startDate || end > year.endDate) throw new BadRequestError("Term dates must fall within the academic year");
  return db.$transaction(async (tx) => {
    if (isCurrent) await tx.term.updateMany({ where: { schoolId, isCurrent: true }, data: { isCurrent: false } });
    return tx.term.create({ data: { schoolId, academicYearId, name, startDate: start, endDate: end, isCurrent: !!isCurrent }, select: termSelect });
  });
}

async function updateTerm(id, data) {
  const existing = await db.term.findUnique({ where: { id }, select: { id: true, schoolId: true, academicYearId: true, startDate: true, endDate: true } });
  if (!existing) throw new NotFoundError("Term not found");
  const year = await db.academicYear.findUnique({ where: { id: existing.academicYearId }, select: { startDate: true, endDate: true } });
  const start = data.startDate ? parseDate(data.startDate, "startDate") : existing.startDate;
  const end = data.endDate ? parseDate(data.endDate, "endDate") : existing.endDate;
  if (start > end) throw new BadRequestError("startDate must be before or equal to endDate");
  if (year && (start < year.startDate || end > year.endDate)) throw new BadRequestError("Term dates must fall within the academic year");
  return db.$transaction(async (tx) => {
    if (data.isCurrent === true) await tx.term.updateMany({ where: { schoolId: existing.schoolId, isCurrent: true, id: { not: id } }, data: { isCurrent: false } });
    return tx.term.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.startDate !== undefined ? { startDate: start } : {}),
        ...(data.endDate !== undefined ? { endDate: end } : {}),
        ...(data.isCurrent !== undefined ? { isCurrent: !!data.isCurrent } : {}),
      },
      select: termSelect,
    });
  });
}

async function deleteTerm(id) {
  const existing = await db.term.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new NotFoundError("Term not found");
  await db.term.delete({ where: { id } });
  return { message: "Term deleted successfully" };
}

async function resolveAcademicContext({ schoolId, academicYearId, termId, date }) {
  let year = null;
  let term = null;
  if (termId) {
    term = await db.term.findUnique({ where: { id: termId }, select: { id: true, schoolId: true, academicYearId: true, startDate: true, endDate: true } });
    if (!term) throw new NotFoundError("Term not found");
    if (schoolId && String(term.schoolId) !== String(schoolId)) throw new BadRequestError("Term does not belong to the school");
    academicYearId = academicYearId || term.academicYearId;
  }
  if (academicYearId) {
    year = await db.academicYear.findUnique({ where: { id: academicYearId }, select: { id: true, schoolId: true, startDate: true, endDate: true } });
    if (!year) throw new NotFoundError("Academic year not found");
    if (schoolId && String(year.schoolId) !== String(schoolId)) throw new BadRequestError("Academic year does not belong to the school");
  }
  if (!year && schoolId) {
    if (date instanceof Date) {
      year = await db.academicYear.findFirst({ where: { schoolId, startDate: { lte: date }, endDate: { gte: date } }, orderBy: { isCurrent: "desc" }, select: { id: true, schoolId: true, startDate: true, endDate: true } });
    }
    if (!year) year = await db.academicYear.findFirst({ where: { schoolId, isCurrent: true }, select: { id: true, schoolId: true, startDate: true, endDate: true } });
  }
  if (!term && year) {
    if (date instanceof Date) {
      term = await db.term.findFirst({ where: { academicYearId: year.id, startDate: { lte: date }, endDate: { gte: date } }, orderBy: { isCurrent: "desc" }, select: { id: true, schoolId: true, academicYearId: true } });
    }
    if (!term) term = await db.term.findFirst({ where: { academicYearId: year.id, isCurrent: true }, select: { id: true, schoolId: true, academicYearId: true } });
  }
  if (term && year && String(term.academicYearId) !== String(year.id)) throw new BadRequestError("Term does not belong to the selected academic year");
  return { academicYearId: year?.id || null, termId: term?.id || null };
}

module.exports = {
  listAcademicYears, getAcademicYearById, createAcademicYear, updateAcademicYear, deleteAcademicYear,
  listTerms, getTermById, createTerm, updateTerm, deleteTerm,
  resolveAcademicContext,
};