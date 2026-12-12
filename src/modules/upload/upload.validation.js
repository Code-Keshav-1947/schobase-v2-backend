const z = require("zod");

const uploadHomeworkAttachmentSchema = z.object({
  fileName: z.string().trim().min(1).max(200).optional(),
  fileData: z.string().min(1, "fileData is required"),
});

module.exports = { uploadHomeworkAttachmentSchema };
