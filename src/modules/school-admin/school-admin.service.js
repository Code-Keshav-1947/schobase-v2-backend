const db = require("../prisma/db");
const { hashPassword } = require("../../utils/password");

const userSelect = {
  id: true,
  email: true,
  username: true,
  role: true,
  createdAt: true,
  updatedAt: true,
};

const buildWhere = (search, schoolId) => {
  const where = {};
  if (schoolId) where.schoolId = schoolId;
  if (search) {
    where.user = {
      OR: [
        { username: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ],
    };
  }
  return Object.keys(where).length ? where : undefined;
};

const getAllSchoolAdmins = async (page = 1, limit = 10, search = "") => {
  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.max(1, parseInt(limit, 10) || 10);
  const skip = (parsedPage - 1) * parsedLimit;
  const where = buildWhere(search);

  const [schoolAdmins, total] = await Promise.all([
    db.schoolAdmin.findMany({
      where,
      skip,
      take: parsedLimit,
      orderBy: { createdAt: "desc" },
      include: { user: { select: userSelect } },
    }),
    db.schoolAdmin.count({ where }),
  ]);

  return {
    schoolAdmins,
    meta: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.ceil(total / parsedLimit),
    },
  };
};

const getSchoolAdminById = async (id) => {
  return await db.schoolAdmin.findUnique({
    where: { id },
    include: { user: { select: userSelect } },
  });
};

const createSchoolAdmin = async (data) => {
  const hashedPassword = await hashPassword(data.password);

  return await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: data.email,
        username: data.username,
        password: hashedPassword,
        role: "SCHOOL_ADMIN",
      },
    });

    return await tx.schoolAdmin.create({
      data: {
        userId: user.id,
        schoolId: data.schoolId,
      },
      include: { user: { select: userSelect } },
    });
  });
};

const updateSchoolAdmin = async (id, data) => {
  const userUpdateData = {};
  if (data.email !== undefined) userUpdateData.email = data.email;
  if (data.username !== undefined) userUpdateData.username = data.username;
  if (data.password !== undefined) {
    userUpdateData.password = await hashPassword(data.password);
  }

  return await db.schoolAdmin.update({
    where: { id },
    data: {
      ...(data.schoolId !== undefined && { schoolId: data.schoolId }),
      ...(Object.keys(userUpdateData).length > 0 && {
        user: { update: userUpdateData },
      }),
    },
    include: { user: { select: userSelect } },
  });
};

const deleteSchoolAdmin = async (id) => {
  return await db.$transaction(async (tx) => {
    const schoolAdmin = await tx.schoolAdmin.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });
    if (!schoolAdmin) return null;

    await tx.schoolAdmin.delete({ where: { id } });
    await tx.user.delete({ where: { id: schoolAdmin.userId } });
    return { message: "School admin deleted successfully" };
  });
};

const getSchoolAdminsBySchoolId = async (schoolId, page = 1, limit = 10, search = "") => {
  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.max(1, parseInt(limit, 10) || 10);
  const skip = (parsedPage - 1) * parsedLimit;
  const where = buildWhere(search, schoolId);

  const [schoolAdmins, total] = await Promise.all([
    db.schoolAdmin.findMany({
      where,
      skip,
      take: parsedLimit,
      orderBy: { createdAt: "desc" },
      include: { user: { select: userSelect } },
    }),
    db.schoolAdmin.count({ where }),
  ]);

  return {
    schoolAdmins,
    meta: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.ceil(total / parsedLimit),
    },
  };
};

module.exports = {
  getAllSchoolAdmins,
  getSchoolAdminById,
  createSchoolAdmin,
  updateSchoolAdmin,
  deleteSchoolAdmin,
  getSchoolAdminsBySchoolId,
};
