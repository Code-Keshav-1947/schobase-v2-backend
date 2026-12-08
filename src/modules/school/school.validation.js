const { z } = require("zod");

const createSchoolSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  address: z.string().trim().min(1, "Address is required"),
  email: z.string().trim().email("Invalid email address"),
  phone: z.string().trim().min(1, "Phone number is required"),
  website: z.preprocess(
    (val) => (typeof val === "string" && val.trim() === "" ? undefined : val),
    z.string().trim().url("Invalid website URL").optional()
  ),

  establishedYear: z.preprocess(
    (val) => (val === "" || val === null ? undefined : val),
    z.coerce
      .number({ invalid_type_error: "Established year must be a number" })
      .int("Established year must be a whole number")
      .min(1800, "Established year must be a valid year")
      .refine((year) => year <= new Date().getFullYear(), {
        message: "Established year cannot be in the future",
      })
      .optional()
  ),
});

const updateSchoolSchema = createSchoolSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

module.exports = {
  createSchoolSchema,
  updateSchoolSchema,
};
