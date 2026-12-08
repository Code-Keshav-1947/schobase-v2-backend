const router = require("express").Router();
const controller = require("./student.controller");
const validation = require("./student.validation");
const { authenticate } = require("../../middlewares/auth");
const { validate } = require("../../middlewares/validate");
const roleBasedAccess = require("../../middlewares/roleBasedAccess");

router.use(authenticate);

router.get("/", roleBasedAccess(["admin"]), controller.getAllStudents);
router.get(
  "/:id",
  roleBasedAccess(["admin", "teacher", "student", "school_admin"]),
  controller.getStudentById
);
router.post(
  "/",
  roleBasedAccess(["admin", "teacher", "school_admin"]),
  validate(validation.createStudentSchema),
  controller.createStudent
);
router.put(
  "/:id",
  roleBasedAccess(["admin", "teacher", "school_admin"]),
  validate(validation.updateStudentSchema),
  controller.updateStudent
);
router.delete(
  "/:id",
  roleBasedAccess(["admin", "teacher", "school_admin"]),
  controller.deleteStudent
);
router.get(
  "/class/:classId",
  roleBasedAccess(["admin", "teacher", "school_admin"]),
  controller.getStudentsByClassId
);
router.get(
  "/school/:schoolId",
  roleBasedAccess(["admin", "teacher", "school_admin"]),
  controller.getStudentsBySchoolId
);

module.exports = router;
