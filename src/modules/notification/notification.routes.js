const router = require("express").Router();
const controller = require("./notification.controller");
const validation = require("./notification.validation");
const { authenticate } = require("../../middlewares/auth");
const { validate } = require("../../middlewares/validate");
const roleBasedAccess = require("../../middlewares/roleBasedAccess");

router.use(authenticate);

router.get("/", controller.getMyNotifications);
router.get("/unread-count", controller.getUnreadCount);
router.patch("/read-all", controller.markAllAsRead);
router.patch("/:id/read", controller.markAsRead);
router.delete("/:id", controller.deleteNotification);
router.post(
  "/",
  roleBasedAccess(["admin", "school_admin"]),
  validate(validation.createNotificationSchema),
  controller.createNotification
);

module.exports = router;
