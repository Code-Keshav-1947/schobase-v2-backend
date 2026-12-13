const router = require("express").Router();
const controller = require("./attendance.controller");
const { authenticate } = require("../../middlewares/auth");
const roleBasedAccess = require("../../middlewares/roleBasedAccess");
const { validate } = require("../../middlewares/validate");
const { markAttendanceSchema } = require("./attendance.validation");

router.use(authenticate);

router.get("/", roleBasedAccess(["admin", "school_admin", "teacher", "student"]), controller.getAttendance);
router.get("/analytics", roleBasedAccess(["admin", "school_admin", "teacher", "student"]), controller.getAnalytics);
router.get("/class/:classId", roleBasedAccess(["admin", "school_admin", "teacher"]), controller.getClassAttendanceByDate);
router.post("/mark", roleBasedAccess(["admin", "school_admin", "teacher"]), validate(markAttendanceSchema), controller.markAttendance);

module.exports = router;
