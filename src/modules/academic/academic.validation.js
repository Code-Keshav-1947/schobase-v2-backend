const z = require("zod");

const dateSchema = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD");

const createAcademicYearSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  schoolId: z.string().trim().min(1, "School ID is required"),
  startDate: dateSchema,
  endDate: dateSchema,
  isCurrent: z.boolean().optional(),
}).refine((d) => d.startDate <= d.endDate, { message: "startDate must be before or equal to endDate", path: ["endDate"] });

const updateAcademicYearSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  startDate: dateSchema.optional(),
  endDate: dateSchema.optional(),
  isCurrent: z.boolean().optional(),
}).refine((d) => Object.keys(d).length > 0, { message: "Provide at least one field to update" });

const createTermSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  schoolId: z.string().trim().min(1, "School ID is required"),
  academicYearId: z.string().trim().min(1, "Academic year ID is required"),
  startDate: dateSchema,
  endDate: dateSchema,
  isCurrent: z.boolean().optional(),
}).refine((d) => d.startDate <= d.endDate, { message: "startDate must be before or equal to endDate", path: ["endDate"] });

const updateTermSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  startDate: dateSchema.optional(),
  endDate: dateSchema.optional(),
  isCurrent: z.boolean().optional(),
}).refine((d) => Object.keys(d).length > 0, { message: "Provide at least one field to update" });

module.exports = {
  createAcademicYearSchema,
  updateAcademicYearSchema,
  createTermSchema,
  updateTermSchema,
};