const db = require("../prisma/db");
const { hashPassword } = require("../../utils/password");
const { parsePagination } = require("../../utils/pagination");

const userSelect = {
  id: true,
  email: true,
  username: true,
  role: true,
  createdAt: true,
  updatedAt: true,
};

const getAllAdmins = async (page = 1, limit = 10, search = "") => {
  const { page: parsedPage, limit: parsedLimit } = parsePagination(page, limit);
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

  const [admins, total] = await Promise.all([
    db.admin.findMany({
      where,
      skip,
      take: parsedLimit,
      orderBy: { createdAt: "desc" },
      include: { user: { select: userSelect } },
    }),
    db.admin.count({ where }),
  ]);

  return {
    admins,
    meta: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.ceil(total / parsedLimit),
    },
  };
};

const getAdminById = async (id) => {
  return await db.admin.findUnique({
    where: { id },
    include: { user: { select: userSelect } },
  });
};

const createAdmin = async (data) => {
  const hashedPassword = await hashPassword(data.password);

  return await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: data.email,
        username: data.username,
        password: hashedPassword,
        role: "ADMIN",
      },
    });

    return await tx.admin.create({
      data: { userId: user.id },
      include: { user: { select: userSelect } },
    });
  });
};

const updateAdmin = async (id, data) => {
  const userUpdateData = {};
  if (data.email !== undefined) userUpdateData.email = data.email;
  if (data.username !== undefined) userUpdateData.username = data.username;
  if (data.password !== undefined) {
    userUpdateData.password = await hashPassword(data.password);
  }

  return await db.admin.update({
    where: { id },
    data: {
      ...(Object.keys(userUpdateData).length > 0 && {
        user: { update: userUpdateData },
      }),
    },
    include: { user: { select: userSelect } },
  });
};

const deleteAdmin = async (id) => {
  return await db.$transaction(async (tx) => {
    const admin = await tx.admin.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });
    if (!admin) return null;

    await tx.admin.delete({ where: { id } });
    await tx.user.delete({ where: { id: admin.userId } });
    return { message: "Admin deleted successfully" };
  });
};

module.exports = {
  getAllAdmins,
  getAdminById,
  createAdmin,
  updateAdmin,
  deleteAdmin,
};
