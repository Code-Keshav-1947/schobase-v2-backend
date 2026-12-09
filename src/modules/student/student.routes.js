const router = require("express").Router();
const controller = require("./student.controller");
const validation = require("./student.validation");
const { authenticate } = require("../../middlewares/auth");
const { validate } = require("../../middlewares/validate");
const roleBasedAccess = require("../../middlewares/roleBasedAccess");

router.use(authenticate);

router.get("/", roleBasedAccess(["admin"]), controller.getAllStudents);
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
router.get(
  "/:id",
  roleBasedAccess(["admin", "teacher", "student", "school_admin"]),
  controller.getStudentById
);
router.post(
  "/",
  roleBasedAccess(["admin", "school_admin", "teacher"]),
  validate(validation.createStudentSchema),
  controller.createStudent
);
router.put(
  "/:id",
  roleBasedAccess(["admin", "school_admin", "teacher"]),
  validate(validation.updateStudentSchema),
  controller.updateStudent
);
router.delete(
  "/:id",
  roleBasedAccess(["admin", "school_admin", "teacher"]),
  controller.deleteStudent
);

module.exports = router;
