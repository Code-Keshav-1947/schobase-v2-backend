const z = require("zod");

const createAdminSchema = z.object({
  username: z.string().trim().min(2, "Username must be at least 2 characters long").max(50),
  password: z.string().min(6, "Password must be at least 6 characters long").max(100),
  email: z.string().trim().email("Please provide a valid email address"),
});

const updateAdminSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(2, "Username must be at least 2 characters long")
      .max(50)
      .optional(),
    password: z
      .string()
      .min(6, "Password must be at least 6 characters long")
      .max(100)
      .optional(),
    email: z.string().trim().email("Please provide a valid email address").optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

module.exports = {
  createAdminSchema,
  updateAdminSchema,
};
