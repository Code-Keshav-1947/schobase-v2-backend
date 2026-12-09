const router = require("express").Router();
const controller = require("./admin.controller");
const validation = require("./admin.validation");
const { authenticate } = require("../../middlewares/auth");
const { validate } = require("../../middlewares/validate");
const roleBasedAccess = require("../../middlewares/roleBasedAccess");

router.use(authenticate);
router.use(roleBasedAccess(["admin"]));

router.get("/", controller.getAllAdmins);
router.get("/:id", controller.getAdminById);
router.post("/", validate(validation.createAdminSchema), controller.createAdmin);
router.put("/:id", validate(validation.updateAdminSchema), controller.updateAdmin);
router.delete("/:id", controller.deleteAdmin);

module.exports = router;
