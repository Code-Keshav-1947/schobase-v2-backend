const { uploadHomeworkAttachment, deleteHomeworkAttachment } = require("../../utils/cloudinary");

const uploadHomeworkAttachmentHandler = async (req, res, next) => {
  try {
    const { fileName, fileData } = req.body;
    const result = await uploadHomeworkAttachment({ dataUri: fileData, originalName: fileName });
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
};

const deleteHomeworkAttachmentHandler = async (req, res, next) => {
  try {
    const { publicId, resourceType } = req.body;
    const result = await deleteHomeworkAttachment({ publicId, resourceType });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

module.exports = { uploadHomeworkAttachmentHandler, deleteHomeworkAttachmentHandler };
