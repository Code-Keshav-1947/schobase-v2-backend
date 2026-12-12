const db = require("../prisma/db");
const { parsePagination } = require("../../utils/pagination");
const { BadRequestError, NotFoundError } = require("../../utils/errors");

const attendanceSelect = {
  id: true,
  date: true,
  status: true,
  note: true,
  studentId: true,
  classId: true,
  schoolId: true,
  markedBy: true,
  createdAt: true,
  updatedAt: true,
  student: { select: { id: true, name: true, classId: true, schoolId: true, user: { select: { id: true, username: true, email: true } } } },
  class: { select: { id: true, name: true, schoolId: true } },
};

function normalizeDateOnly(value) {
  const v = String(value || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const m = v.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return v;
}

function parseDateOnly(value) {
  const normalized = normalizeDateOnly(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    throw new BadRequestError("Date must be in YYYY-MM-DD format");
  }
  const [y, m, d] = normalized.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    throw new BadRequestError("Invalid date");
  }
  return dt;
}

function startOfDayUtc(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}
function endOfDayUtc(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999));
}

async function getClassForAttendance(classId) {
  return db.class.findUnique({
    where: { id: classId },
    select: { id: true, name: true, schoolId: true },
  });
}

async function markClassAttendance({ classId, date, records, markedBy, schoolScope }) {
  const classData = await getClassForAttendance(classId);
  if (!classData) throw new NotFoundError("Class not found");
  if (schoolScope && String(classData.schoolId) !== String(schoolScope)) {
    const err = new Error("You can only mark attendance for your own school");
    err.statusCode = 403;
    err.status = "fail";
    throw err;
  }

  const attendanceDate = parseDateOnly(date);

  const uniqueStudentIds = [...new Set(records.map((r) => r.studentId))];
  if (uniqueStudentIds.length !== records.length) {
    throw new BadRequestError("Duplicate studentId entries are not allowed");
  }

  const students = await db.student.findMany({
    where: { id: { in: uniqueStudentIds } },
    select: { id: true, classId: true, schoolId: true },
  });
  if (students.length !== uniqueStudentIds.length) {
    throw new BadRequestError("One or more students were not found");
  }
  for (const s of students) {
    if (String(s.classId) !== String(classId) || String(s.schoolId) !== String(classData.schoolId)) {
      throw new BadRequestError("All students must belong to the selected class");
    }
  }

  await db.$transaction(
    records.map((r) =>
      db.attendance.upsert({
        where: { studentId_classId_date: { studentId: r.studentId, classId, date: attendanceDate } },
        create: {
          studentId: r.studentId,
          classId,
          schoolId: classData.schoolId,
          date: attendanceDate,
          status: r.status,
          note: r.note ?? null,
          markedBy: markedBy || null,
        },
        update: {
          status: r.status,
          note: r.note ?? null,
          markedBy: markedBy || null,
          schoolId: classData.schoolId,
        },
      })
    )
  );

  const saved = await db.attendance.findMany({
    where: { classId, date: attendanceDate },
    orderBy: [{ student: { name: "asc" } }],
    select: attendanceSelect,
  });

  return {
    message: "Attendance saved successfully",
    date,
    class: classData,
    count: saved.length,
    records: saved,
  };
}

async function listAttendance({ page = 1, limit = 10, date, classId, studentId, schoolId, status }) {
  const { page: p, limit: l } = parsePagination(page, limit);
  const skip = (p - 1) * l;
  const where = {};

  if (classId) where.classId = classId;
  if (studentId) where.studentId = studentId;
  if (schoolId) where.schoolId = schoolId;
  if (status) where.status = status;
  if (date) {
    const dt = parseDateOnly(date);
    where.date = { gte: startOfDayUtc(dt), lte: endOfDayUtc(dt) };
  }

  const [records, total] = await Promise.all([
    db.attendance.findMany({
      where,
      skip,
      take: l,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      select: attendanceSelect,
    }),
    db.attendance.count({ where }),
  ]);

  return {
    attendance: records,
    meta: { total, page: p, limit: l, totalPages: Math.ceil(total / l) },
  };
}

async function getAttendanceForClassByDate({ classId, date, schoolScope }) {
  const classData = await getClassForAttendance(classId);
  if (!classData) throw new NotFoundError("Class not found");
  if (schoolScope && String(classData.schoolId) !== String(schoolScope)) {
    const err = new Error("Access denied");
    err.statusCode = 403;
    err.status = "fail";
    throw err;
  }
  const dt = parseDateOnly(date);
  const records = await db.attendance.findMany({
    where: { classId, date: dt },
    orderBy: [{ student: { name: "asc" } }],
    select: attendanceSelect,
  });
  return { class: classData, date, records };
}

module.exports = {
  parseDateOnly,
  markClassAttendance,
  listAttendance,
  getAttendanceForClassByDate,
  getClassForAttendance,
};
