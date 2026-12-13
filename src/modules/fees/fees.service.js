const db = require("../prisma/db");
const { parsePagination } = require("../../utils/pagination");
const { BadRequestError, NotFoundError } = require("../../utils/errors");

const feeSelect = {
  id: true,
  title: true,
  description: true,
  category: true,
  billingMonth: true,
  amount: true,
  dueDate: true,
  status: true,
  studentId: true,
  classId: true,
  schoolId: true,
  createdBy: true,
  createdAt: true,
  updatedAt: true,
  student: {
    select: {
      id: true,
      name: true,
      user: { select: { username: true, email: true } },
    },
  },
  class: { select: { id: true, name: true } },
};

const paymentSelect = {
  id: true,
  feeId: true,
  amount: true,
  method: true,
  reference: true,
  note: true,
  paidAt: true,
  recordedBy: true,
  createdAt: true,
  recordedByUser: { select: { id: true, username: true } },
};

const money = (value) => Math.round(Number(value || 0) * 100) / 100;

const parseDateOnly = (value) => {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) throw new BadRequestError("Invalid date");
    return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  }
  const raw = String(value).trim();
  let match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    const dmy = raw.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
    if (dmy) match = [null, dmy[3], dmy[2], dmy[1]];
  }
  if (!match) throw new BadRequestError("Date must be YYYY-MM-DD");
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new BadRequestError("Invalid date");
  }
  return date;
};

const computeStatus = (amount, paidAmount) => {
  const total = money(amount);
  const paid = money(paidAmount);
  if (paid <= 0) return "UNPAID";
  if (paid >= total) return "PAID";
  return "PARTIAL";
};

const currentMonth = () => new Date().toISOString().slice(0, 7);

const FEE_CATEGORIES = ["TUITION", "TRANSPORT", "OTHER"];

const emptyCategoryTotals = () =>
  FEE_CATEGORIES.reduce((acc, category) => {
    acc[category] = { totalAmount: 0, paidAmount: 0, balance: 0 };
    return acc;
  }, {});

const buildTotals = (rows) => {
  const byCategory = emptyCategoryTotals();
  let totalAmount = 0;
  let paidAmount = 0;

  for (const row of rows) {
    const amount = money(row.amount);
    const paid = money((row.payments || []).reduce((sum, payment) => sum + Number(payment.amount), 0));
    totalAmount = money(totalAmount + amount);
    paidAmount = money(paidAmount + paid);
    const category = row.category || "OTHER";
    const bucket = byCategory[category] || byCategory.OTHER;
    bucket.totalAmount = money(bucket.totalAmount + amount);
    bucket.paidAmount = money(bucket.paidAmount + paid);
  }

  for (const category of FEE_CATEGORIES) {
    const bucket = byCategory[category];
    bucket.balance = money(Math.max(0, bucket.totalAmount - bucket.paidAmount));
  }

  return {
    totalAmount,
    paidAmount,
    pending: money(Math.max(0, totalAmount - paidAmount)),
    balance: money(Math.max(0, totalAmount - paidAmount)),
    byCategory,
  };
};

const withTotals = (fee) => {
  const payments = Array.isArray(fee.payments) ? fee.payments : [];
  const amount = money(fee.amount);
  const paidAmount = money(payments.reduce((sum, payment) => sum + Number(payment.amount), 0));
  const { payments: _payments, ...rest } = fee;
  return {
    ...rest,
    category: fee.category || "OTHER",
    amount,
    paidAmount,
    balance: money(Math.max(0, amount - paidAmount)),
    pending: money(Math.max(0, amount - paidAmount)),
  };
};

const buildWhere = ({ schoolId, classId, studentId, status, category, billingMonth, search }) => {
  const where = {};
  if (schoolId) where.schoolId = schoolId;
  if (classId) where.classId = classId;
  if (studentId) where.studentId = studentId;
  if (status) where.status = status;
  if (category) where.category = category;
  if (billingMonth) where.billingMonth = billingMonth;
  if (search) {
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
      { student: { name: { contains: search, mode: "insensitive" } } },
      { student: { user: { username: { contains: search, mode: "insensitive" } } } },
      { student: { user: { email: { contains: search, mode: "insensitive" } } } },
    ];
  }
  return where;
};

const listFees = async ({ page = 1, limit = 10, schoolId, classId, studentId, status, category, billingMonth, search = "" } = {}) => {
  const { page: parsedPage, limit: parsedLimit } = parsePagination(page, limit);
  const skip = (parsedPage - 1) * parsedLimit;
  const where = buildWhere({ schoolId, classId, studentId, status, category, billingMonth, search });

  const [fees, total, summaryRows] = await Promise.all([
    db.fee.findMany({
      where,
      skip,
      take: parsedLimit,
      orderBy: [{ billingMonth: { sort: "desc", nulls: "last" } }, { dueDate: "asc" }, { createdAt: "desc" }],
      select: {
        ...feeSelect,
        payments: { select: { amount: true } },
      },
    }),
    db.fee.count({ where }),
    db.fee.findMany({
      where,
      select: { category: true, amount: true, payments: { select: { amount: true } } },
    }),
  ]);

  return {
    fees: fees.map(withTotals),
    summary: buildTotals(summaryRows),
    meta: { total, page: parsedPage, limit: parsedLimit, totalPages: Math.ceil(total / parsedLimit) },
  };
};

const getFeeById = async (id) => {
  const fee = await db.fee.findUnique({
    where: { id },
    select: {
      ...feeSelect,
      payments: {
        orderBy: { paidAt: "desc" },
        select: paymentSelect,
      },
    },
  });
  if (!fee) return null;

  const result = withTotals(fee);
  return {
    ...result,
    payments: (fee.payments || []).map((payment) => ({ ...payment, amount: money(payment.amount) })),
  };
};

const createFees = async ({ title, description, category, billingMonth, amount, dueDate, classId, studentId, createdBy }) => {
  const value = money(amount);
  if (!(value > 0)) throw new BadRequestError("Amount must be greater than zero");
  const parsedDueDate = parseDateOnly(dueDate);
  const resolvedCategory = FEE_CATEGORIES.includes(category) ? category : "TUITION";
  const resolvedMonth = billingMonth || currentMonth();

  let students;
  let resolvedClassId = classId || null;
  let schoolId;

  if (studentId) {
    const student = await db.student.findUnique({
      where: { id: studentId },
      select: { id: true, classId: true, schoolId: true, userId: true },
    });
    if (!student) throw new NotFoundError("Student not found");
    students = [student];
    resolvedClassId = student.classId;
    schoolId = student.schoolId;
  } else {
    if (!classId) throw new BadRequestError("classId or studentId is required");
    const cls = await db.class.findUnique({ where: { id: classId }, select: { id: true, schoolId: true } });
    if (!cls) throw new NotFoundError("Class not found");
    students = await db.student.findMany({
      where: { classId },
      select: { id: true, classId: true, schoolId: true, userId: true },
    });
    schoolId = cls.schoolId;
  }

  if (!students.length) {
    return { created: 0, totalAmount: 0, userIds: [], schoolId, classId: resolvedClassId, title, category: resolvedCategory, billingMonth: resolvedMonth, amount: value, dueDate: parsedDueDate };
  }

  await db.fee.createMany({
    data: students.map((student) => ({
      title,
      description: description || null,
      category: resolvedCategory,
      billingMonth: resolvedMonth,
      amount: value,
      dueDate: parsedDueDate,
      studentId: student.id,
      classId: student.classId || resolvedClassId,
      schoolId: student.schoolId || schoolId,
      createdBy: createdBy || null,
    })),
  });

  return {
    created: students.length,
    totalAmount: money(value * students.length),
    userIds: students.map((student) => student.userId),
    schoolId,
    classId: resolvedClassId,
    title,
    category: resolvedCategory,
    billingMonth: resolvedMonth,
    amount: value,
    dueDate: parsedDueDate,
  };
};

const notifyFeeStudents = async ({ userIds, schoolId, createdBy, title, message }) => {
  if (!userIds?.length) return { created: 0 };
  await db.notification.createMany({
    data: userIds.map((userId) => ({
      title,
      message,
      type: "FEE",
      userId,
      schoolId: schoolId || null,
      createdBy: createdBy || null,
    })),
  });
  return { created: userIds.length };
};

const updateFee = async (id, data) => {
  const existing = await db.fee.findUnique({
    where: { id },
    select: { id: true, amount: true, payments: { select: { amount: true } } },
  });
  if (!existing) throw new NotFoundError("Fee not found");

  const payload = {};
  if (data.title !== undefined) payload.title = data.title;
  if (data.description !== undefined) payload.description = data.description || null;
  if (data.category !== undefined) payload.category = data.category;
  if (data.billingMonth !== undefined) payload.billingMonth = data.billingMonth || null;
  if (data.amount !== undefined) {
    const value = money(data.amount);
    if (!(value > 0)) throw new BadRequestError("Amount must be greater than zero");
    payload.amount = value;
  }
  if (data.dueDate !== undefined) payload.dueDate = parseDateOnly(data.dueDate);

  if (payload.amount !== undefined) {
    const paidAmount = money(existing.payments.reduce((sum, payment) => sum + Number(payment.amount), 0));
    if (money(payload.amount) < paidAmount) {
      throw new BadRequestError(`Amount cannot be less than the amount already paid (${paidAmount.toFixed(2)})`);
    }
    payload.status = computeStatus(payload.amount, paidAmount);
  }

  return await db.fee.update({ where: { id }, data: payload, select: feeSelect });
};

const deleteFee = async (id) => {
  await db.fee.delete({ where: { id } });
  return { message: "Fee deleted successfully" };
};

const recordPayment = async ({ feeId, amount, method, reference, note, paidAt, recordedBy }) => {
  const value = money(amount);
  if (!(value > 0)) throw new BadRequestError("Payment amount must be greater than zero");

  const fee = await db.fee.findUnique({
    where: { id: feeId },
    select: { id: true, amount: true, title: true, payments: { select: { amount: true } } },
  });
  if (!fee) throw new NotFoundError("Fee not found");

  const paidAmount = money(fee.payments.reduce((sum, payment) => sum + Number(payment.amount), 0));
  const balance = money(Number(fee.amount) - paidAmount);
  if (balance <= 0) throw new BadRequestError("This fee is already fully paid");
  if (value > balance) throw new BadRequestError(`Payment exceeds the remaining balance of ${balance.toFixed(2)}`);

  await db.$transaction(async (tx) => {
    await tx.feePayment.create({
      data: {
        feeId,
        amount: value,
        method: method || "CASH",
        reference: reference || null,
        note: note || null,
        paidAt: parseDateOnly(paidAt) || new Date(),
        recordedBy: recordedBy || null,
      },
    });
    await tx.fee.update({
      where: { id: feeId },
      data: { status: computeStatus(fee.amount, money(paidAmount + value)) },
    });
  });

  return await getFeeById(feeId);
};

const deletePayment = async ({ feeId, paymentId }) => {
  const payment = await db.feePayment.findUnique({
    where: { id: paymentId },
    select: { id: true, feeId: true },
  });
  if (!payment || String(payment.feeId) !== String(feeId)) throw new NotFoundError("Payment not found");

  await db.$transaction(async (tx) => {
    await tx.feePayment.delete({ where: { id: paymentId } });
    const fee = await tx.fee.findUnique({
      where: { id: feeId },
      select: { amount: true, payments: { select: { amount: true } } },
    });
    if (fee) {
      const paidAmount = fee.payments.reduce((sum, item) => sum + Number(item.amount), 0);
      await tx.fee.update({
        where: { id: feeId },
        data: { status: computeStatus(fee.amount, paidAmount) },
      });
    }
  });

  return await getFeeById(feeId);
};

module.exports = {
  listFees,
  getFeeById,
  createFees,
  notifyFeeStudents,
  updateFee,
  deleteFee,
  recordPayment,
  deletePayment,
};
