const z = require("zod");

const createClassSchema = z.object({
  name: z.string().trim().min(1, { message: "Class name is required" }),
  schoolId: z.string().min(1, { message: "School ID is required" }),
  academicYearId: z.string().trim().min(1).optional().nullable(),
});

const updateClassSchema = z
  .object({
    name: z.string().trim().min(1, { message: "Class name is required" }).optional(),
    schoolId: z.string().min(1, { message: "School ID is required" }).optional(),
    academicYearId: z.string().trim().min(1).optional().nullable(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

module.exports = {
  createClassSchema,
  updateClassSchema,
};
