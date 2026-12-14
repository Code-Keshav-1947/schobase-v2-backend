const db = require("../prisma/db");
const { parsePagination } = require("../../utils/pagination");

const buildWhere = (search, schoolId, teacherId, academicYearId) => {
  const where = {};
  if (schoolId) where.schoolId = schoolId;
  if (academicYearId) where.academicYearId = academicYearId;
  if (teacherId) where.teachers = { some: { id: teacherId } };
  if (search) where.name = { contains: search, mode: "insensitive" };
  return where;
};

const listClasses = async ({ page = 1, limit = 10, search = "", schoolId, teacherId, academicYearId } = {}) => {
  const { page: parsedPage, limit: parsedLimit } = parsePagination(page, limit);
  const offset = (parsedPage - 1) * parsedLimit;
  const where = buildWhere(search, schoolId, teacherId, academicYearId);

  const [classes, total] = await Promise.all([
    db.class.findMany({
      where,
      skip: offset,
      take: parsedLimit,
      orderBy: { createdAt: "desc" },
      include: { academicYear: { select: { id: true, name: true, isCurrent: true } } },
    }),
    db.class.count({ where }),
  ]);

  return {
    classes,
    meta: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.ceil(total / parsedLimit),
    },
  };
};

const getAllClasses = async (page = 1, limit = 10, search = "", academicYearId) =>
  listClasses({ page, limit, search, academicYearId });

const getClassById = async (id) => {
  return await db.class.findUnique({
    where: { id },
    include: { academicYear: { select: { id: true, name: true, isCurrent: true } } },
  });
};

const createClass = async (classData) => {
  return await db.class.create({
    data: classData,
    include: { academicYear: { select: { id: true, name: true, isCurrent: true } } },
  });
};

const updateClass = async (id, classData) => {
  return await db.class.update({
    where: { id },
    data: classData,
    include: { academicYear: { select: { id: true, name: true, isCurrent: true } } },
  });
};

const deleteClass = async (id) => {
  await db.class.delete({
    where: { id },
  });
  return { message: "Class deleted successfully" };
};

const getAllClassesForSchool = async (schoolId, page = 1, limit = 10, search = "", academicYearId) =>
  listClasses({ page, limit, search, schoolId, academicYearId });

const getTeacherForClassAccess = async (teacherId) => {
  return await db.teacher.findUnique({
    where: { id: teacherId },
    select: { id: true, schoolId: true },
  });
};

const getStudentForClassAccess = async (studentId) => {
  return await db.student.findUnique({
    where: { id: studentId },
    select: { id: true, schoolId: true, classId: true },
  });
};

const getAllClassesForTeacher = async (teacherId, page = 1, limit = 10, search = "", academicYearId) =>
  listClasses({ page, limit, search, teacherId, academicYearId });

module.exports = {
  getAllClasses,
  getClassById,
  createClass,
  updateClass,
  deleteClass,
  getAllClassesForSchool,
  getTeacherForClassAccess,
  getStudentForClassAccess,
  getAllClassesForTeacher,
};
