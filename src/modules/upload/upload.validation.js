const z = require("zod");

const uploadHomeworkAttachmentSchema = z.object({
  fileName: z.string().trim().min(1).max(200).optional(),
  fileData: z.string().min(1, "fileData is required"),
});

const deleteHomeworkAttachmentSchema = z.object({
  publicId: z.string().trim().min(1, "publicId is required").max(300),
  resourceType: z.enum(["image", "video", "raw"]).optional(),
});

module.exports = { uploadHomeworkAttachmentSchema, deleteHomeworkAttachmentSchema };
