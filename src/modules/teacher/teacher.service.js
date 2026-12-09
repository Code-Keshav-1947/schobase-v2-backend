const db = require("../prisma/db");
const { hashPassword } = require("../../utils/password");

const createTeacher = async (teacherData) => {
  const hashedPassword = await hashPassword(teacherData.password);

  return await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: teacherData.email,
        username: teacherData.username,
        password: hashedPassword,
        role: "TEACHER",
      },
    });

    return tx.teacher.create({
      data: {
        userId: user.id,
        schoolId: teacherData.schoolId,
      },
      include: {
        user: {
          select: { id: true, email: true, username: true, role: true },
        },
      },
    });
  });
};

const getAllTeachers = async (page = 1, limit = 10, search = "") => {
  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.max(1, parseInt(limit, 10) || 10);
  const skip = (parsedPage - 1) * parsedLimit;

  const where = search
    ? {
        user: {
          OR: [
            { username: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
          ],
        },
      }
    : undefined;

  const [teachers, total] = await Promise.all([
    db.teacher.findMany({
      skip,
      take: parsedLimit,
      where,
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: { id: true, email: true, username: true, role: true },
        },
      },
    }),
    db.teacher.count({ where }),
  ]);

  return {
    teachers,
    meta: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.ceil(total / parsedLimit),
    },
  };
};

const getTeacherById = async (id) => {
  return await db.teacher.findUnique({
    where: { id },
    include: {
      user: {
        select: { id: true, email: true, username: true, role: true },
      },
    },
  });
};

const updateTeacher = async (id, teacherData) => {
  const userUpdateData = {};

  if (teacherData.email !== undefined) userUpdateData.email = teacherData.email;
  if (teacherData.username !== undefined) {
    userUpdateData.username = teacherData.username;
  }
  if (teacherData.password !== undefined) {
    userUpdateData.password = await hashPassword(teacherData.password);
  }

  return await db.teacher.update({
    where: { id },
    data: {
      ...(teacherData.schoolId !== undefined && {
        schoolId: teacherData.schoolId,
      }),
      ...(Object.keys(userUpdateData).length > 0 && {
        user: {
          update: userUpdateData,
        },
      }),
    },
    include: {
      user: {
        select: { id: true, email: true, username: true, role: true },
      },
    },
  });
};

const deleteTeacher = async (id) => {
  return await db.$transaction(async (tx) => {
    const teacher = await tx.teacher.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });

    if (!teacher) {
      return null;
    }

    await tx.teacher.delete({ where: { id } });
    await tx.user.delete({ where: { id: teacher.userId } });

    return { message: "Teacher deleted successfully" };
  });
};

const getTeachersBySchoolId = async (
  schoolId,
  page = 1,
  limit = 10,
  search = ""
) => {
  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.max(1, parseInt(limit, 10) || 10);
  const skip = (parsedPage - 1) * parsedLimit;

  const where = {
    schoolId,
    ...(search
      ? {
          user: {
            OR: [
              { username: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } },
            ],
          },
        }
      : {}),
  };

  const [teachers, total] = await Promise.all([
    db.teacher.findMany({
      skip,
      take: parsedLimit,
      where,
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: { id: true, email: true, username: true, role: true },
        },
      },
    }),
    db.teacher.count({ where }),
  ]);

  return {
    teachers,
    meta: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.ceil(total / parsedLimit),
    },
  };
};

module.exports = {
  createTeacher,
  getAllTeachers,
  getTeacherById,
  updateTeacher,
  deleteTeacher,
  getTeachersBySchoolId,
};
