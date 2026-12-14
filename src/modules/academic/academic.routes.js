const router = require("express").Router();
const { authenticate } = require("../../middlewares/auth");
const roleBasedAccess = require("../../middlewares/roleBasedAccess");
const { validate } = require("../../middlewares/validate");
const controller = require("./academic.controller");
const v = require("./academic.validation");

router.use(authenticate);

router.get("/years", roleBasedAccess(["admin", "school_admin", "teacher"]), controller.listYears);
router.post("/years", roleBasedAccess(["admin", "school_admin"]), validate(v.createAcademicYearSchema), controller.createYear);
router.get("/years/:id", roleBasedAccess(["admin", "school_admin", "teacher"]), controller.getYear);
router.put("/years/:id", roleBasedAccess(["admin", "school_admin"]), validate(v.updateAcademicYearSchema), controller.updateYear);
router.delete("/years/:id", roleBasedAccess(["admin", "school_admin"]), controller.deleteYear);

router.get("/terms", roleBasedAccess(["admin", "school_admin", "teacher"]), controller.listTerms);
router.post("/terms", roleBasedAccess(["admin", "school_admin"]), validate(v.createTermSchema), controller.createTerm);
router.get("/terms/:id", roleBasedAccess(["admin", "school_admin", "teacher"]), controller.getTerm);
router.put("/terms/:id", roleBasedAccess(["admin", "school_admin"]), validate(v.updateTermSchema), controller.updateTerm);
router.delete("/terms/:id", roleBasedAccess(["admin", "school_admin"]), controller.deleteTerm);

module.exports = router;