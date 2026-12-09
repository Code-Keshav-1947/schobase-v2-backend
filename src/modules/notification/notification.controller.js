const service = require("./notification.service");
const compareRoles = require("../../utils/compareRoles");
const { ForbiddenError, NotFoundError, BadRequestError } = require("../../utils/errors");

const getMyNotifications = async (req, res, next) => {
  try {
    const { page, limit, unreadOnly } = req.query;
    const result = await service.getNotificationsForUser(req.user.userId, {
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 10,
      unreadOnly: unreadOnly === "true",
    });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

const getUnreadCount = async (req, res, next) => {
  try {
    const result = await service.getUnreadCount(req.user.userId);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

const markAsRead = async (req, res, next) => {
  try {
    const notification = await service.markAsRead(req.params.id, req.user.userId);
    if (!notification) {
      throw new NotFoundError("Notification not found");
    }
    res.status(200).json(notification);
  } catch (error) {
    next(error);
  }
};

const markAllAsRead = async (req, res, next) => {
  try {
    const result = await service.markAllAsRead(req.user.userId);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

const deleteNotification = async (req, res, next) => {
  try {
    const deleted = await service.deleteNotification(req.params.id, req.user.userId);
    if (!deleted) {
      throw new NotFoundError("Notification not found");
    }
    res.status(200).json({ message: "Notification deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const createNotification = async (req, res, next) => {
  try {
    const { role, schoolId: userSchoolId, userId } = req.user;
    const payload = { ...req.body };

    if (compareRoles(["school_admin"], role)) {
      if (payload.schoolId && String(payload.schoolId) !== String(userSchoolId)) {
        throw new ForbiddenError("You can only create notifications for your own school");
      }
      if (payload.broadcastAll) {
        throw new ForbiddenError("School admins cannot broadcast to all users");
      }
      if (!payload.userId && !payload.schoolId) {
        payload.schoolId = userSchoolId;
      }
      if (payload.userId) {
        const targetUser = await service.getUserForScope(payload.userId);
        if (!targetUser) throw new NotFoundError("Target user not found");
        const targetSchoolId =
          targetUser.student?.schoolId ||
          targetUser.teacher?.schoolId ||
          targetUser.schoolAdmin?.schoolId ||
          null;
        if (String(targetSchoolId) !== String(userSchoolId)) {
          throw new ForbiddenError("You can only notify users in your own school");
        }
      }
    }

    if (!payload.userId && !payload.schoolId && !payload.broadcastAll) {
      // Safer default: avoid accidental global blast for admins.
      throw new BadRequestError("Provide userId, schoolId, or set broadcastAll=true");
    }

    const result = await service.createNotification({
      ...payload,
      schoolId:
        payload.schoolId ||
        (compareRoles(["school_admin"], role) && !payload.userId ? userSchoolId : null),
      createdBy: userId,
    });

    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMyNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  createNotification,
};
