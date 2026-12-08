const bcrypt = require("bcryptjs");
const db = require("../prisma/db");

const createTeacher = async (teacherData) => {
  const hashedPassword = await bcrypt.hash(teacherData.password, 10);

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
  const skip = (page - 1) * limit;

  return await db.teacher.findMany({
    skip,
    take: limit,
    where: search
      ? {
          user: {
            OR: [
              { username: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } },
            ],
          },
        }
      : undefined,
    include: {
      user: {
        select: { id: true, email: true, username: true, role: true },
      },
    },
  });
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
    userUpdateData.password = await bcrypt.hash(teacherData.password, 10);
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
  const skip = (page - 1) * limit;

  return await db.teacher.findMany({
    skip,
    take: limit,
    where: {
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
    },
    include: {
      user: {
        select: { id: true, email: true, username: true, role: true },
      },
    },
  });
};

module.exports = {
  createTeacher,
  getAllTeachers,
  getTeacherById,
  updateTeacher,
  deleteTeacher,
  getTeachersBySchoolId,
};
