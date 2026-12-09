const db = require("../prisma/db");
const { hashPassword } = require("../../utils/password");

const studentUserSelect = {
  id: true,
  username: true,
  email: true,
  role: true,
};

const buildSearchWhere = (search) => {
  if (!search) return {};
  return {
    OR: [
      { name: { contains: search, mode: "insensitive" } },
      { user: { username: { contains: search, mode: "insensitive" } } },
      { user: { email: { contains: search, mode: "insensitive" } } },
    ],
  };
};

const getAllStudents = async (page = 1, limit = 10, search = "") => {
  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.max(1, parseInt(limit, 10) || 10);
  const skip = (parsedPage - 1) * parsedLimit;
  const where = buildSearchWhere(search);

  const [students, total] = await Promise.all([
    db.student.findMany({
      where,
      skip,
      take: parsedLimit,
      orderBy: { createdAt: "desc" },
      include: { user: { select: studentUserSelect } },
    }),
    db.student.count({ where }),
  ]);

  return {
    students,
    meta: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.ceil(total / parsedLimit),
    },
  };
};

const getStudentById = async (id) => {
  return await db.student.findUnique({
    where: { id },
    include: { user: { select: studentUserSelect } },
  });
};

const createStudent = async (studentData) => {
  const hashedPassword = await hashPassword(studentData.password);

  return await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        username: studentData.username,
        email: studentData.email,
        password: hashedPassword,
        role: "STUDENT",
      },
    });

    return await tx.student.create({
      data: {
        name: studentData.name,
        extraInfo: studentData.extraInfo ?? null,
        schoolId: studentData.schoolId,
        classId: studentData.classId,
        userId: user.id,
      },
      include: {
        user: {
          select: studentUserSelect,
        },
      },
    });
  });
};

const updateStudent = async (id, studentData) => {
  const {
    username,
    email,
    password,
    confirmPassword,
    id: _id,
    userId,
    ...studentFields
  } = studentData;

  const userUpdateData = {};
  if (username !== undefined) userUpdateData.username = username;
  if (email !== undefined) userUpdateData.email = email;
  if (password !== undefined) {
    userUpdateData.password = await hashPassword(password);
  }

  return await db.student.update({
    where: { id },
    data: {
      ...studentFields,
      ...(Object.keys(userUpdateData).length > 0 && {
        user: {
          update: userUpdateData,
        },
      }),
    },
    include: {
      user: {
        select: studentUserSelect,
      },
    },
  });
};

const deleteStudent = async (id) => {
  return await db.$transaction(async (tx) => {
    const student = await tx.student.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });

    if (!student) {
      return null;
    }

    await tx.student.delete({ where: { id } });
    await tx.user.delete({ where: { id: student.userId } });

    return { message: "Student deleted successfully" };
  });
};

const getStudentsBySchoolId = async (schoolId, page = 1, limit = 10, search = "") => {
  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.max(1, parseInt(limit, 10) || 10);
  const skip = (parsedPage - 1) * parsedLimit;
  const where = { schoolId, ...buildSearchWhere(search) };

  const [students, total] = await Promise.all([
    db.student.findMany({
      where,
      skip,
      take: parsedLimit,
      orderBy: { createdAt: "desc" },
      include: { user: { select: studentUserSelect } },
    }),
    db.student.count({ where }),
  ]);

  return {
    students,
    meta: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.ceil(total / parsedLimit),
    },
  };
};

const getStudentsByClassId = async (classId, page = 1, limit = 10, search = "") => {
  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.max(1, parseInt(limit, 10) || 10);
  const skip = (parsedPage - 1) * parsedLimit;
  const where = { classId, ...buildSearchWhere(search) };

  const [students, total] = await Promise.all([
    db.student.findMany({
      where,
      skip,
      take: parsedLimit,
      orderBy: { createdAt: "desc" },
      include: { user: { select: studentUserSelect } },
    }),
    db.student.count({ where }),
  ]);

  return {
    students,
    meta: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.ceil(total / parsedLimit),
    },
  };
};

module.exports = {
  getAllStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
  getStudentsBySchoolId,
  getStudentsByClassId,
};
