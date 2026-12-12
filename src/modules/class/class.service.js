const db = require("../prisma/db");
const { parsePagination } = require("../../utils/pagination");

const buildWhere = (search, schoolId, teacherId) => {
  const where = {};
  if (schoolId) where.schoolId = schoolId;
  if (teacherId) where.teachers = { some: { id: teacherId } };
  if (search) where.name = { contains: search, mode: "insensitive" };
  return where;
};

const listClasses = async ({ page = 1, limit = 10, search = "", schoolId, teacherId } = {}) => {
  const { page: parsedPage, limit: parsedLimit } = parsePagination(page, limit);
  const offset = (parsedPage - 1) * parsedLimit;
  const where = buildWhere(search, schoolId, teacherId);

  const [classes, total] = await Promise.all([
    db.class.findMany({
      where,
      skip: offset,
      take: parsedLimit,
      orderBy: { createdAt: "desc" },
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

const getAllClasses = async (page = 1, limit = 10, search = "") =>
  listClasses({ page, limit, search });

const getClassById = async (id) => {
  return await db.class.findUnique({
    where: { id },
  });
};

const createClass = async (classData) => {
  return await db.class.create({
    data: classData,
  });
};

const updateClass = async (id, classData) => {
  return await db.class.update({
    where: { id },
    data: classData,
  });
};

const deleteClass = async (id) => {
  await db.class.delete({
    where: { id },
  });
  return { message: "Class deleted successfully" };
};

const getAllClassesForSchool = async (schoolId, page = 1, limit = 10, search = "") =>
  listClasses({ page, limit, search, schoolId });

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

const getAllClassesForTeacher = async (teacherId, page = 1, limit = 10, search = "") =>
  listClasses({ page, limit, search, teacherId });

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
