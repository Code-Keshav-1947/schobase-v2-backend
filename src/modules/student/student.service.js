const db = require("../prisma/db");
const bcrypt = require("bcryptjs");

const getAllStudents = async (page = 1, limit = 10, search = "") => {
  const skip = (page - 1) * limit;
  return await db.student.findMany({
    skip,
    take: limit,
  });
};

const getStudentById = async (id) => {
  return await db.student.findUnique({
    where: { id },
  });
};

const createStudent = async (studentData) => {
  // 1. Hash the password outside the transaction so the database lock
  // isn't held open during slow CPU-bound hashing.
  const hashedPassword = await bcrypt.hash(studentData.password, 10);

  return await db.$transaction(async (prisma) => {
    const user = await prisma.user.create({
      data: {
        username: studentData.username,
        email: studentData.email,
        password: hashedPassword,
      },
    });

    const student = await prisma.student.create({
      data: {
        name: studentData.name,
        phone: studentData.phone,
        schoolId: studentData.schoolId,
        classId: studentData.classId,
        userId: user.id,
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            email: true,
          },
        },
      },
    });

    return student;
  });
};

const updateStudent = async (id, studentData) => {
  // 1. Separate User fields and protected fields from Student fields
  const {
    username,
    email,
    password,
    id: _id,
    userId,
    ...studentFields
  } = studentData;

  // 2. Build User update payload only if User fields were passed
  const userUpdateData = {};
  if (username !== undefined) userUpdateData.username = username;
  if (email !== undefined) userUpdateData.email = email;
  if (password !== undefined) {
    userUpdateData.password = await bcrypt.hash(password, 10);
  }

  return await db.student.update({
    where: { id },
    data: {
      ...studentFields,
      // 3. Only trigger a nested User update if there is something to update
      ...(Object.keys(userUpdateData).length > 0 && {
        user: {
          update: userUpdateData,
        },
      }),
    },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          email: true,
        },
      },
    },
  });
};

const deleteStudent = async (id) => {
  return await db.student.delete({
    where: { id },
  });
};

const getStudentsBySchoolId = async (schoolId) => {
  return await db.student.findMany({
    where: { schoolId },
  });
};

const getStudentsByClassId = async (classId) => {
  return await db.student.findMany({
    where: { classId },
  });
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
