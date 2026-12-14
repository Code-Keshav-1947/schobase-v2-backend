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
  return await db.$transaction(async (tx) => {
    const [students, teachers, admins] = await Promise.all([
      tx.student.findMany({ where: { schoolId: id }, select: { id: true, userId: true } }),
      tx.teacher.findMany({ where: { schoolId: id }, select: { id: true, userId: true } }),
      tx.schoolAdmin.findMany({ where: { schoolId: id }, select: { id: true, userId: true } }),
    ]);

    await tx.feePayment.deleteMany({ where: { fee: { schoolId: id } } });
    await tx.fee.deleteMany({ where: { schoolId: id } });
    await tx.homeworkSubmission.deleteMany({ where: { homework: { schoolId: id } } });
    await tx.homework.deleteMany({ where: { schoolId: id } });
    await tx.attendance.deleteMany({ where: { schoolId: id } });

    if (students.length > 0) {
      await tx.student.deleteMany({ where: { schoolId: id } });
      await tx.user.deleteMany({ where: { id: { in: students.map((s) => s.userId) } } });
    }

    if (teachers.length > 0) {
      await tx.teacher.deleteMany({ where: { schoolId: id } });
      await tx.user.deleteMany({ where: { id: { in: teachers.map((t) => t.userId) } } });
    }

    if (admins.length > 0) {
      await tx.schoolAdmin.deleteMany({ where: { schoolId: id } });
      await tx.user.deleteMany({ where: { id: { in: admins.map((a) => a.userId) } } });
    }

    await tx.class.deleteMany({ where: { schoolId: id } });
    await tx.term.deleteMany({ where: { schoolId: id } });
    await tx.academicYear.deleteMany({ where: { schoolId: id } });
    await tx.notification.deleteMany({ where: { schoolId: id } });

    return await tx.school.delete({ where: { id } });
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
