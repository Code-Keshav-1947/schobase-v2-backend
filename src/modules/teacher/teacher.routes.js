const router = require("express").Router();
const controller = require("./teacher.controller");
const validation = require("./teacher.validation");
const { authenticate } = require("../../middlewares/auth");
const { validate } = require("../../middlewares/validate");
const roleBasedAccess = require("../../middlewares/roleBasedAccess");

router.use(authenticate);

router.get("/", roleBasedAccess(["admin", "school_admin"]), controller.getAllTeachers);
router.get(
  "/school/:schoolId",
  roleBasedAccess(["admin", "school_admin"]),
  controller.getTeachersBySchoolId
);
router.get("/:id", roleBasedAccess(["admin", "school_admin"]), controller.getTeacherById);
router.post(
  "/",
  roleBasedAccess(["admin", "school_admin"]),
  validate(validation.createTeacherSchema),
  controller.createTeacher
);
router.put(
  "/:id",
  roleBasedAccess(["admin", "school_admin"]),
  validate(validation.updateTeacherSchema),
  controller.updateTeacher
);
router.delete(
  "/:id",
  roleBasedAccess(["admin", "school_admin"]),
  controller.deleteTeacher
);

module.exports = router;
