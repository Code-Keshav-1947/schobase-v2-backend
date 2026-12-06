const z = require("zod");

const createStudentSchema = z
  .object({
    username: z.string().min(3, "Username must be at least 3 characters long"),
    email: z.string().email("Invalid email address"),
    password: z.string().min(6, "Password must be at least 6 characters long"),
    confirmPassword: z
      .string()
      .min(6, "Confirm Password must be at least 6 characters long"),
    name: z.string().min(1, "Name is required"),
    schoolId: z.string().min(1, "School ID is required"),
    classId: z.string().min(1, "Class ID is required"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match with confirm password",
  });

const updateStudentSchema = z
  .object({
    username: z
      .string()
      .min(3, "Username must be at least 3 characters long")
      .optional(),
    email: z.string().email("Invalid email address").optional(),
    password: z
      .string()
      .min(6, "Password must be at least 6 characters long")
      .optional(),
    confirmPassword: z
      .string()
      .min(6, "Confirm Password must be at least 6 characters long")
      .optional(),
    name: z.string().min(1, "Name is required").optional(),
    schoolId: z.string().min(1, "School ID is required").optional(),
    classId: z.string().min(1, "Class ID is required").optional(),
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
    }
  );

module.exports = {
  createStudentSchema,
  updateStudentSchema,
};
