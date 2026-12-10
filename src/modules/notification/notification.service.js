const db = require("../prisma/db");
const { parsePagination } = require("../../utils/pagination");

const notificationSelect = {
  id: true,
  title: true,
  message: true,
  type: true,
  isRead: true,
  readAt: true,
  userId: true,
  schoolId: true,
  createdBy: true,
  createdAt: true,
  updatedAt: true,
};

const getNotificationsForUser = async (userId, { page = 1, limit = 10, unreadOnly = false } = {}) => {
  const { page: parsedPage, limit: parsedLimit } = parsePagination(page, limit);
  const skip = (parsedPage - 1) * parsedLimit;

  const where = {
    userId,
    ...(unreadOnly ? { isRead: false } : {}),
  };

  const [notifications, total, unreadCount] = await Promise.all([
    db.notification.findMany({
      where,
      skip,
      take: parsedLimit,
      orderBy: { createdAt: "desc" },
      select: notificationSelect,
    }),
    db.notification.count({ where }),
    db.notification.count({ where: { userId, isRead: false } }),
  ]);

  return {
    notifications,
    meta: {
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.ceil(total / parsedLimit),
      unreadCount,
    },
  };
};

const getUnreadCount = async (userId) => {
  const unreadCount = await db.notification.count({
    where: { userId, isRead: false },
  });
  return { unreadCount };
};

const markAsRead = async (id, userId) => {
  const existing = await db.notification.findFirst({ where: { id, userId }, select: { id: true } });
  if (!existing) return null;

  return await db.notification.update({
    where: { id },
    data: { isRead: true, readAt: new Date() },
    select: notificationSelect,
  });
};

const markAllAsRead = async (userId) => {
  const result = await db.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });
  return { updated: result.count };
};

const deleteNotification = async (id, userId) => {
  const existing = await db.notification.findFirst({ where: { id, userId }, select: { id: true } });
  if (!existing) return null;
  await db.notification.delete({ where: { id } });
  return true;
};

const getUserForScope = async (userId) => {
  return await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
      student: { select: { schoolId: true } },
      teacher: { select: { schoolId: true } },
      schoolAdmin: { select: { schoolId: true } },
      admin: { select: { id: true } },
    },
  });
};

const createNotification = async ({ title, message, type = "GENERAL", userId, schoolId, createdBy, broadcastAll = false }) => {
  // Single user notification
  if (userId) {
    const target = await getUserForScope(userId);
    if (!target) {
      const err = new Error("Target user not found");
      err.statusCode = 404;
      throw err;
    }

    const notification = await db.notification.create({
      data: {
        title,
        message,
        type,
        userId,
        schoolId: schoolId || target.student?.schoolId || target.teacher?.schoolId || target.schoolAdmin?.schoolId || null,
        createdBy: createdBy || null,
      },
      select: notificationSelect,
    });
    return { notification, created: 1 };
  }

  // Broadcast by school, or explicit all-users broadcast
  const userWhere = schoolId
    ? {
        OR: [
          { student: { schoolId } },
          { teacher: { schoolId } },
          { schoolAdmin: { schoolId } },
        ],
      }
    : broadcastAll
      ? {}
      : null;

  if (userWhere === null) {
    const err = new Error("Provide userId, schoolId, or set broadcastAll=true");
    err.statusCode = 400;
    throw err;
  }

  const users = await db.user.findMany({ where: userWhere, select: { id: true } });
  if (users.length === 0) {
    return { created: 0, notifications: [] };
  }

  await db.notification.createMany({
    data: users.map((u) => ({
      title,
      message,
      type,
      userId: u.id,
      schoolId: schoolId || null,
      createdBy: createdBy || null,
    })),
  });

  return { created: users.length };
};

module.exports = {
  getNotificationsForUser,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  getUserForScope,
  createNotification,
};
