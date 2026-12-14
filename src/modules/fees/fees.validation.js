const z = require("zod");

const dateSchema = z.string().trim().refine((value) => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return true;
  if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(value)) return true;
  return false;
}, "Date must be YYYY-MM-DD").transform((value) => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const match = value.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (match) return `${match[3]}-${match[2]}-${match[1]}`;
  return value;
});

const amountSchema = z.number({ invalid_type_error: "Amount must be a number" })
  .positive("Amount must be greater than zero")
  .max(1000000000, "Amount is too large");

const categorySchema = z.enum(["TUITION", "TRANSPORT", "OTHER"]);

const monthSchema = z.string().trim().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Month must be YYYY-MM");

const createFeeSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(150),
  description: z.string().trim().max(1000).optional().nullable(),
  category: categorySchema.optional(),
  billingMonth: monthSchema.optional().nullable(),
  amount: amountSchema,
  dueDate: dateSchema.optional().nullable(),
  classId: z.string().trim().min(1).optional(),
  studentId: z.string().trim().min(1).optional(),
  academicYearId: z.string().trim().min(1).optional().nullable(),
  termId: z.string().trim().min(1).optional().nullable(),
}).refine((data) => data.classId || data.studentId, {
  message: "classId or studentId is required",
  path: ["classId"],
});

const updateFeeSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(150).optional(),
  description: z.string().trim().max(1000).optional().nullable(),
  category: categorySchema.optional(),
  billingMonth: monthSchema.optional().nullable(),
  amount: amountSchema.optional(),
  dueDate: dateSchema.optional().nullable(),
  academicYearId: z.string().trim().min(1).optional().nullable(),
  termId: z.string().trim().min(1).optional().nullable(),
}).refine((data) => Object.keys(data).length > 0, {
  message: "Provide at least one field to update",
});

const recordPaymentSchema = z.object({
  amount: amountSchema,
  method: z.enum(["CASH", "BANK_TRANSFER", "CARD", "ONLINE", "OTHER"]).optional(),
  reference: z.string().trim().max(100).optional().nullable(),
  note: z.string().trim().max(500).optional().nullable(),
  paidAt: dateSchema.optional().nullable(),
});

module.exports = {
  createFeeSchema,
  updateFeeSchema,
  recordPaymentSchema,
};
