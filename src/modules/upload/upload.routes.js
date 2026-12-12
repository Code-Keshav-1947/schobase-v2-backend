const router = require("express").Router();
const { authenticate } = require("../../middlewares/auth");
const roleBasedAccess = require("../../middlewares/roleBasedAccess");
const { validate } = require("../../middlewares/validate");
const { uploadHomeworkAttachmentHandler } = require("./upload.controller");
const { uploadHomeworkAttachmentSchema } = require("./upload.validation");

router.use(authenticate);

router.post(
  "/homework-attachment",
  roleBasedAccess(["admin", "school_admin", "teacher"]),
  validate(uploadHomeworkAttachmentSchema),
  uploadHomeworkAttachmentHandler
);

module.exports = router;
