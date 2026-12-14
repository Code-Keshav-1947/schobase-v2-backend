const z = require("zod");

const optionalDateSchema = z.string().trim().optional().nullable().refine((v) => {
  if (v === undefined || v === null || v === "") return true;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return true;
  if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(v)) return true;
  return false;
}, "Date must be YYYY-MM-DD").transform((v) => {
  if (v === undefined || v === null || v === "") return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const m = v.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return v;
});

const optionalUrlSchema = z.string().trim().url("Must be a valid URL").max(1000).optional().nullable().or(z.literal(""));

const createHomeworkSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().max(2000).optional().nullable(),
  classId: z.string().min(1, "classId is required"),
  dueDate: optionalDateSchema,
  resourceUrl: optionalUrlSchema,
  academicYearId: z.string().trim().min(1).optional().nullable(),
  termId: z.string().trim().min(1).optional().nullable(),
});

const updateHomeworkSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  classId: z.string().min(1).optional(),
  dueDate: optionalDateSchema,
  resourceUrl: optionalUrlSchema,
  academicYearId: z.string().trim().min(1).optional().nullable(),
  termId: z.string().trim().min(1).optional().nullable(),
}).refine((data) => Object.keys(data).length > 0, {
  message: "At least one field must be provided for update",
});

const submissionSchema = z.object({
  completed: z.boolean().optional(),
  note: z.string().trim().max(1000).optional().nullable(),
});

module.exports = { createHomeworkSchema, updateHomeworkSchema, submissionSchema };
