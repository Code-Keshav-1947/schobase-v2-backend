const router = require("express").Router();
const { authenticate } = require("../../middlewares/auth");
const roleBasedAccess = require("../../middlewares/roleBasedAccess");
const { validate } = require("../../middlewares/validate");
const { uploadHomeworkAttachmentHandler, deleteHomeworkAttachmentHandler } = require("./upload.controller");
const { uploadHomeworkAttachmentSchema, deleteHomeworkAttachmentSchema } = require("./upload.validation");

router.use(authenticate);

router.post(
  "/homework-attachment",
  roleBasedAccess(["admin", "school_admin", "teacher"]),
  validate(uploadHomeworkAttachmentSchema),
  uploadHomeworkAttachmentHandler
);

router.delete(
  "/homework-attachment",
  roleBasedAccess(["admin", "school_admin", "teacher"]),
  validate(deleteHomeworkAttachmentSchema),
  deleteHomeworkAttachmentHandler
);

module.exports = router;
