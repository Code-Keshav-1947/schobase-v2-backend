const router = require("express").Router();
const controller = require("./homework.controller");
const { authenticate } = require("../../middlewares/auth");
const roleBasedAccess = require("../../middlewares/roleBasedAccess");
const { validate } = require("../../middlewares/validate");
const { createHomeworkSchema, updateHomeworkSchema, submissionSchema } = require("./homework.validation");

router.use(authenticate);

router.get("/", roleBasedAccess(["admin", "school_admin", "teacher", "student"]), controller.getHomework);
router.get("/:id", roleBasedAccess(["admin", "school_admin", "teacher", "student"]), controller.getHomeworkById);
router.get("/:id/submissions", roleBasedAccess(["admin", "school_admin", "teacher"]), controller.listSubmissions);
router.post("/", roleBasedAccess(["admin", "school_admin", "teacher"]), validate(createHomeworkSchema), controller.createHomework);
router.post("/:id/submission", roleBasedAccess(["student"]), validate(submissionSchema), controller.upsertMySubmission);
router.put("/:id", roleBasedAccess(["admin", "school_admin", "teacher"]), validate(updateHomeworkSchema), controller.updateHomework);
router.delete("/:id", roleBasedAccess(["admin", "school_admin", "teacher"]), controller.deleteHomework);

module.exports = router;
