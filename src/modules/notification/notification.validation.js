const z = require("zod");

const createNotificationSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(120),
    message: z.string().trim().min(1, "Message is required").max(1000),
    type: z.string().trim().min(1).max(50).optional(),
    userId: z.string().min(1).optional(),
    schoolId: z.string().min(1).optional(),
    broadcastAll: z.boolean().optional(),
  })
  .refine((data) => !(data.userId && data.schoolId), {
    message: "Provide either userId or schoolId, not both",
  })
  .refine((data) => !(data.broadcastAll && (data.userId || data.schoolId)), {
    message: "broadcastAll cannot be combined with userId or schoolId",
  });

module.exports = {
  createNotificationSchema,
};
