const router = require("express").Router();
const { authenticate } = require("../../middlewares/auth");
const roleBasedAccess = require("../../middlewares/roleBasedAccess");
const { validate } = require("../../middlewares/validate");
const controller = require("./school.controller");
const validation = require("./school.validation");

router.use(authenticate);

router.get("/", roleBasedAccess(["admin"]), controller.getAllSchools);
router.post(
  "/",
  roleBasedAccess(["admin"]),
  validate(validation.createSchoolSchema),
  controller.createSchool
);
router.get(
  "/:id",
  roleBasedAccess(["admin", "school_admin", "teacher", "student"]),
  controller.getSchoolById
);
router.put(
  "/:id",
  roleBasedAccess(["admin", "school_admin"]),
  validate(validation.updateSchoolSchema),
  controller.updateSchool
);
router.delete("/:id", roleBasedAccess(["admin"]), controller.deleteSchool);

module.exports = router;
