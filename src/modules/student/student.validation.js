const z = require("zod");

const createStudentSchema = z
  .object({
    username: z.string().trim().min(3, "Username must be at least 3 characters long"),
    email: z.string().trim().email("Invalid email address"),
    password: z.string().min(6, "Password must be at least 6 characters long"),
    confirmPassword: z
      .string()
      .min(6, "Confirm Password must be at least 6 characters long"),
    name: z.string().trim().min(1, "Name is required"),
    extraInfo: z.string().trim().optional(),
    schoolId: z.string().min(1, "School ID is required"),
    classId: z.string().min(1, "Class ID is required"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match with confirm password",
    path: ["confirmPassword"],
  });

const updateStudentSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, "Username must be at least 3 characters long")
      .optional(),
    email: z.string().trim().email("Invalid email address").optional(),
    password: z
      .string()
      .min(6, "Password must be at least 6 characters long")
      .optional(),
    confirmPassword: z
      .string()
      .min(6, "Confirm Password must be at least 6 characters long")
      .optional(),
    name: z.string().trim().min(1, "Name is required").optional(),
    extraInfo: z.string().trim().optional(),
    schoolId: z.string().min(1, "School ID is required").optional(),
    classId: z.string().min(1, "Class ID is required").optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  })
  .refine(
    (data) => {
      if (data.password || data.confirmPassword) {
        return data.password === data.confirmPassword;
      }
      return true;
    },
    {
      message: "Passwords do not match",
      path: ["confirmPassword"],
    }
  );

module.exports = {
  createStudentSchema,
  updateStudentSchema,
};
