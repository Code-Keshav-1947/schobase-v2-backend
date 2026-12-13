// Fees: per-student, per-month fee records by category with payments.
const router = require("express").Router();
const controller = require("./fees.controller");
const { authenticate } = require("../../middlewares/auth");
const roleBasedAccess = require("../../middlewares/roleBasedAccess");
const { validate } = require("../../middlewares/validate");
const { createFeeSchema, updateFeeSchema, recordPaymentSchema } = require("./fees.validation");

router.use(authenticate);

const readRoles = ["admin", "school_admin", "teacher", "student"];
const manageRoles = ["admin", "school_admin"];

router.get("/", roleBasedAccess(readRoles), controller.getFees);
router.get("/report/pending", roleBasedAccess(["admin", "school_admin", "teacher"]), controller.getPendingReport);
router.get("/:id", roleBasedAccess(readRoles), controller.getFeeById);
router.post("/", roleBasedAccess(manageRoles), validate(createFeeSchema), controller.createFee);
router.put("/:id", roleBasedAccess(manageRoles), validate(updateFeeSchema), controller.updateFee);
router.delete("/:id", roleBasedAccess(manageRoles), controller.deleteFee);
router.post("/:id/payments", roleBasedAccess(manageRoles), validate(recordPaymentSchema), controller.recordPayment);
router.delete("/:id/payments/:paymentId", roleBasedAccess(manageRoles), controller.deletePayment);

module.exports = router;
