const db = require("../prisma/db");
const { parsePagination } = require("../../utils/pagination");
const { BadRequestError, NotFoundError } = require("../../utils/errors");
const { resolveAcademicContext } = require("../academic/academic.service");

const attendanceSelect = {
  id: true,
  date: true,
  status: true,
  note: true,
  studentId: true,
  classId: true,
  schoolId: true,
  academicYearId: true,
  termId: true,
  markedBy: true,
  createdAt: true,
  updatedAt: true,
  student: { select: { id: true, name: true, classId: true, schoolId: true, user: { select: { id: true, username: true, email: true } } } },
  class: { select: { id: true, name: true, schoolId: true } },
  academicYear: { select: { id: true, name: true } },
  term: { select: { id: true, name: true } },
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

async function markClassAttendance({ classId, date, records, markedBy, schoolScope, academicYearId, termId }) {
  const classData = await getClassForAttendance(classId);
  if (!classData) throw new NotFoundError("Class not found");
  if (schoolScope && String(classData.schoolId) !== String(schoolScope)) {
    const err = new Error("You can only mark attendance for your own school");
    err.statusCode = 403;
    err.status = "fail";
    throw err;
  }

  const attendanceDate = parseDateOnly(date);
  const context = await resolveAcademicContext({
    schoolId: classData.schoolId,
    academicYearId: academicYearId || classData.academicYearId || null,
    termId: termId || null,
    date: attendanceDate,
  });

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
          academicYearId: context.academicYearId,
          termId: context.termId,
        },
        update: {
          status: r.status,
          note: r.note ?? null,
          markedBy: markedBy || null,
          schoolId: classData.schoolId,
          ...(academicYearId || termId ? { academicYearId: context.academicYearId, termId: context.termId } : {}),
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

async function listAttendance({ page = 1, limit = 10, date, classId, studentId, schoolId, status, academicYearId, termId }) {
  const { page: p, limit: l } = parsePagination(page, limit);
  const skip = (p - 1) * l;
  const where = {};

  if (classId) where.classId = classId;
  if (studentId) where.studentId = studentId;
  if (schoolId) where.schoolId = schoolId;
  if (status) where.status = status;
  if (academicYearId) where.academicYearId = academicYearId;
  if (termId) where.termId = termId;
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

function emptyCounts() {
  return { total: 0, present: 0, absent: 0, late: 0, excused: 0 };
}

function addStatus(counts, status) {
  counts.total += 1;
  if (status === "PRESENT") counts.present += 1;
  else if (status === "ABSENT") counts.absent += 1;
  else if (status === "LATE") counts.late += 1;
  else if (status === "EXCUSED") counts.excused += 1;
}

function attendanceRate(counts) {
  if (!counts.total) return 0;
  return Math.round(((counts.present + counts.late) / counts.total) * 1000) / 10;
}

function withRate(counts) {
  return { ...counts, attendanceRate: attendanceRate(counts) };
}

function defaultAnalyticsRange() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const from = new Date(Date.UTC(year, month, 1));
  const to = new Date(Date.UTC(year, month, now.getUTCDate()));
  return { from, to };
}

async function getAttendanceAnalytics({ schoolId, classId, studentId, from, to, academicYearId, termId }) {
  let fromDate = from ? parseDateOnly(from) : null;
  let toDate = to ? parseDateOnly(to) : null;
  if (!fromDate && !toDate) {
    const range = defaultAnalyticsRange();
    fromDate = range.from;
    toDate = range.to;
  }

  const where = {};
  if (schoolId) where.schoolId = schoolId;
  if (classId) where.classId = classId;
  if (studentId) where.studentId = studentId;
  if (academicYearId) where.academicYearId = academicYearId;
  if (termId) where.termId = termId;
  if (fromDate || toDate) {
    where.date = {};
    if (fromDate) where.date.gte = startOfDayUtc(fromDate);
    if (toDate) where.date.lte = endOfDayUtc(toDate);
  }

  const records = await db.attendance.findMany({
    where,
    orderBy: [{ date: "asc" }],
    select: {
      date: true,
      status: true,
      studentId: true,
      student: { select: { id: true, name: true, user: { select: { username: true, email: true } } } },
      class: { select: { id: true, name: true } },
    },
  });

  const summary = emptyCounts();
  const months = new Map();
  const students = new Map();

  for (const record of records) {
    addStatus(summary, record.status);

    const monthKey = record.date.toISOString().slice(0, 7);
    if (!months.has(monthKey)) months.set(monthKey, emptyCounts());
    addStatus(months.get(monthKey), record.status);

    if (!students.has(record.studentId)) {
      students.set(record.studentId, {
        student: {
          id: record.student?.id || record.studentId,
          name: record.student?.name || "Student",
          username: record.student?.user?.username || null,
          email: record.student?.user?.email || null,
        },
        class: record.class || null,
        counts: emptyCounts(),
        months: new Set(),
      });
    }
    const studentRow = students.get(record.studentId);
    addStatus(studentRow.counts, record.status);
    if (record.class) studentRow.class = record.class;
    studentRow.months.add(monthKey);
  }

  const byMonth = Array.from(months.entries())
    .map(([month, counts]) => ({ month, ...withRate(counts) }))
    .sort((a, b) => b.month.localeCompare(a.month));

  const studentRows = Array.from(students.values())
    .map((row) => ({
      student: row.student,
      class: row.class,
      months: Array.from(row.months).sort(),
      ...withRate(row.counts),
    }))
    .sort((a, b) => a.attendanceRate - b.attendanceRate || a.student.name.localeCompare(b.student.name));

  return {
    filters: {
      schoolId: schoolId || null,
      classId: classId || null,
      studentId: studentId || null,
      academicYearId: academicYearId || null,
      termId: termId || null,
      from: fromDate ? fromDate.toISOString().slice(0, 10) : null,
      to: toDate ? toDate.toISOString().slice(0, 10) : null,
    },
    summary: withRate(summary),
    byMonth,
    students: studentRows,
    totalStudents: studentRows.length,
  };
}

module.exports = {
  parseDateOnly,
  markClassAttendance,
  listAttendance,
  getAttendanceForClassByDate,
  getAttendanceAnalytics,
  getClassForAttendance,
};
