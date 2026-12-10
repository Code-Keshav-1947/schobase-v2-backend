const db = require("../prisma/db");
const { parsePagination } = require("../../utils/pagination");

const createSchool = async (schoolData) => {
  return await db.school.create({
    data: schoolData,
  });
};

const getSchoolById = async (id) => {
  return await db.school.findUnique({
    where: { id },
  });
};

const updateSchool = async (id, schoolData) => {
  return await db.school.update({
    where: { id },
    data: schoolData,
  });
};

const deleteSchool = async (id) => {
  return await db.school.delete({
    where: { id },
  });
};

const getAllSchools = async (page = 1, limit = 10, search = "") => {
  const { page: parsedPage, limit: parsedLimit } = parsePagination(page, limit);
  const offset = (parsedPage - 1) * parsedLimit;

  const where = search
    ? {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { address: { contains: search, mode: "insensitive" } },
        ],
      }
    : {};

  const [schools, total] = await Promise.all([
    db.school.findMany({
      where,
      skip: offset,
      take: parsedLimit,
      orderBy: { createdAt: "desc" },
    }),
    db.school.count({ where }),
  ]);

  return {
    schools,
    meta: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.ceil(total / parsedLimit),
    },
  };
};

module.exports = {
  createSchool,
  getSchoolById,
  updateSchool,
  deleteSchool,
  getAllSchools,
};
