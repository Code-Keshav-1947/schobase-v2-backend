const service = require("./fees.service");
const classService = require("../class/class.service");
const compareRoles = require("../../utils/compareRoles");
const { ForbiddenError, NotFoundError } = require("../../utils/errors");

const ensureSchoolScope = (req, schoolId, message = "Access denied") => {
  const { role, schoolId: userSchoolId } = req.user;
  if ((compareRoles(["school_admin"], role) || compareRoles(["teacher"], role)) && String(userSchoolId) !== String(schoolId)) {
    throw new ForbiddenError(message);
  }
};

const FEE_STATUSES = ["UNPAID", "PARTIAL", "PAID"];
const normalizeStatus = (value) => (FEE_STATUSES.includes(value) ? value : undefined);

const FEE_CATEGORIES = ["TUITION", "TRANSPORT", "OTHER"];
const normalizeCategory = (value) => (FEE_CATEGORIES.includes(value) ? value : undefined);
const normalizeMonth = (value) => {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(trimmed) ? trimmed : undefined;
};

const getFees = async (req, res, next) => {
  try {
    const { role, schoolId: userSchoolId, profileInstanceId } = req.user;
    const { page, limit, search, classId, studentId, status, category, billingMonth, academicYearId, termId } = req.query;

    if (compareRoles(["student"], role)) {
      const result = await service.listFees({
        page: page ? parseInt(page, 10) : 1,
        limit: limit ? parseInt(limit, 10) : 10,
        search: search || "",
        studentId: profileInstanceId,
        status: normalizeStatus(status),
        category: normalizeCategory(category),
        billingMonth: normalizeMonth(billingMonth),
        academicYearId: academicYearId || undefined,
        termId: termId || undefined,
      });
      return res.status(200).json(result);
    }

    let schoolId;
    if (compareRoles(["school_admin", "teacher"], role)) {
      schoolId = userSchoolId;
      if (classId) {
        const cls = await classService.getClassById(classId);
        if (!cls) throw new NotFoundError("Class not found");
        ensureSchoolScope(req, cls.schoolId, "You can only view fees for your own school");
      }
      if (studentId) {
        const student = await classService.getStudentForClassAccess(studentId);
        if (!student) throw new NotFoundError("Student not found");
        ensureSchoolScope(req, student.schoolId, "You can only view fees for your own school");
      }
    } else if (compareRoles(["admin"], role)) {
      if (req.query.schoolId) schoolId = req.query.schoolId;
    }

    const result = await service.listFees({
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 10,
      search: search || "",
      classId: classId || undefined,
      studentId: studentId || undefined,
      schoolId,
      status: normalizeStatus(status),
      category: normalizeCategory(category),
      billingMonth: normalizeMonth(billingMonth),
      academicYearId: academicYearId || undefined,
      termId: termId || undefined,
    });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

const getPendingReport = async (req, res, next) => {
  try {
    const { role, schoolId: userSchoolId } = req.user;
    const { classId, studentId, category, billingMonth, academicYearId, termId, search } = req.query;

    let schoolId;
    if (compareRoles(["school_admin", "teacher"], role)) {
      schoolId = userSchoolId;
      if (classId) {
        const cls = await classService.getClassById(classId);
        if (!cls) throw new NotFoundError("Class not found");
        ensureSchoolScope(req, cls.schoolId, "You can only view reports for your own school");
      }
      if (studentId) {
        const student = await classService.getStudentForClassAccess(studentId);
        if (!student) throw new NotFoundError("Student not found");
        ensureSchoolScope(req, student.schoolId, "You can only view reports for your own school");
      }
    } else if (compareRoles(["admin"], role)) {
      if (req.query.schoolId) schoolId = req.query.schoolId;
    }

    const result = await service.getPendingReport({
      schoolId,
      classId: classId || undefined,
      studentId: studentId || undefined,
      category: normalizeCategory(category),
      billingMonth: normalizeMonth(billingMonth),
      academicYearId: academicYearId || undefined,
      termId: termId || undefined,
      search: search || "",
    });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

const getFeeById = async (req, res, next) => {
  try {
    const { role, profileInstanceId } = req.user;
    const fee = await service.getFeeById(req.params.id);
    if (!fee) throw new NotFoundError("Fee not found");

    if (compareRoles(["student"], role)) {
      if (String(fee.studentId) !== String(profileInstanceId)) {
        throw new ForbiddenError("You can only view your own fees");
      }
      return res.status(200).json(fee);
    }

    if (compareRoles(["school_admin", "teacher"], role)) {
      ensureSchoolScope(req, fee.schoolId, "You can only view fees for your own school");
    }

    res.status(200).json(fee);
  } catch (error) {
    next(error);
  }
};

const createFee = async (req, res, next) => {
  try {
    const { role, userId } = req.user;
    const { title, description, category, billingMonth, amount, dueDate, classId, studentId, academicYearId, termId } = req.body;

    let targetSchoolId;
    if (studentId) {
      const student = await classService.getStudentForClassAccess(studentId);
      if (!student) throw new NotFoundError("Student not found");
      targetSchoolId = student.schoolId;
    } else {
      const cls = await classService.getClassById(classId);
      if (!cls) throw new NotFoundError("Class not found");
      targetSchoolId = cls.schoolId;
    }

    if (compareRoles(["school_admin"], role)) {
      ensureSchoolScope(req, targetSchoolId, "You can only create fees for your own school");
    }

    const result = await service.createFees({
      title,
      description,
      category,
      billingMonth,
      amount,
      dueDate,
      classId,
      studentId,
      createdBy: userId,
      academicYearId: academicYearId || undefined,
      termId: termId || undefined,
    });

    try {
      if (result.userIds.length) {
        const dueText = result.dueDate ? ` (Due ${new Date(result.dueDate).toISOString().slice(0, 10)})` : "";
        const categoryLabel = String(result.category || "FEE").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
        await service.notifyFeeStudents({
          userIds: result.userIds,
          schoolId: result.schoolId,
          createdBy: userId,
          title: `New ${categoryLabel} fee: ${result.title}`,
          message: `A ${categoryLabel.toLowerCase()} fee of ${result.amount.toFixed(2)} for ${result.billingMonth} has been assigned${dueText}.`,
        });
      }
    } catch (notifyError) {
      console.error(JSON.stringify({ event: "fees.notify_failed", message: notifyError?.message || String(notifyError) }));
    }

    res.status(201).json({ created: result.created, totalAmount: result.totalAmount });
  } catch (error) {
    next(error);
  }
};

const updateFee = async (req, res, next) => {
  try {
    const { role } = req.user;
    const existing = await service.getFeeById(req.params.id);
    if (!existing) throw new NotFoundError("Fee not found");

    if (compareRoles(["school_admin"], role)) {
      ensureSchoolScope(req, existing.schoolId, "You can only update fees for your own school");
    }

    const updated = await service.updateFee(req.params.id, req.body);
    res.status(200).json(updated);
  } catch (error) {
    next(error);
  }
};

const deleteFee = async (req, res, next) => {
  try {
    const { role } = req.user;
    const existing = await service.getFeeById(req.params.id);
    if (!existing) throw new NotFoundError("Fee not found");

    if (compareRoles(["school_admin"], role)) {
      ensureSchoolScope(req, existing.schoolId, "You can only delete fees for your own school");
    }

    const result = await service.deleteFee(req.params.id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

const recordPayment = async (req, res, next) => {
  try {
    const { role, userId } = req.user;
    const fee = await service.getFeeById(req.params.id);
    if (!fee) throw new NotFoundError("Fee not found");

    if (compareRoles(["school_admin"], role)) {
      ensureSchoolScope(req, fee.schoolId, "You can only record payments for your own school");
    }

    const updated = await service.recordPayment({
      feeId: fee.id,
      amount: req.body.amount,
      method: req.body.method,
      reference: req.body.reference,
      note: req.body.note,
      paidAt: req.body.paidAt,
      recordedBy: userId,
    });
    res.status(201).json(updated);
  } catch (error) {
    next(error);
  }
};

const deletePayment = async (req, res, next) => {
  try {
    const { role } = req.user;
    const fee = await service.getFeeById(req.params.id);
    if (!fee) throw new NotFoundError("Fee not found");

    if (compareRoles(["school_admin"], role)) {
      ensureSchoolScope(req, fee.schoolId, "You can only manage payments for your own school");
    }

    const updated = await service.deletePayment({
      feeId: fee.id,
      paymentId: req.params.paymentId,
    });
    res.status(200).json(updated);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getFees,
  getFeeById,
  getPendingReport,
  createFee,
  updateFee,
  deleteFee,
  recordPayment,
  deletePayment,
};
