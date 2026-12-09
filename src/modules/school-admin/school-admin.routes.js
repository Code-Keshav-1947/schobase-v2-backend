const router = require("express").Router();
const controller = require("./school-admin.controller");
const validation = require("./school-admin.validation");
const { authenticate } = require("../../middlewares/auth");
const { validate } = require("../../middlewares/validate");
const roleBasedAccess = require("../../middlewares/roleBasedAccess");

router.use(authenticate);

router.get("/", roleBasedAccess(["admin", "school_admin"]), controller.getAllSchoolAdmins);
router.get(
  "/school/:schoolId",
  roleBasedAccess(["admin", "school_admin"]),
  controller.getSchoolAdminsBySchoolId
);
router.get("/:id", roleBasedAccess(["admin", "school_admin"]), controller.getSchoolAdminById);
router.post("/", roleBasedAccess(["admin"]), validate(validation.createSchoolAdminSchema), controller.createSchoolAdmin);
router.put(
  "/:id",
  roleBasedAccess(["admin", "school_admin"]),
  validate(validation.updateSchoolAdminSchema),
  controller.updateSchoolAdmin
);
router.delete("/:id", roleBasedAccess(["admin"]), controller.deleteSchoolAdmin);

module.exports = router;
