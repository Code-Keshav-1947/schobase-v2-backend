const { v2: cloudinary } = require("cloudinary");
const { loadConfig } = require("../config/env");
const { BadRequestError } = require("../utils/errors");

let configured = false;

const ensureCloudinary = () => {
  const config = loadConfig();
  if (!config.cloudinary?.cloudName || !config.cloudinary?.apiKey || !config.cloudinary?.apiSecret) {
    const err = new Error("Cloudinary is not configured");
    err.statusCode = 503;
    throw err;
  }
  if (!configured) {
    cloudinary.config({
      cloud_name: config.cloudinary.cloudName,
      api_key: config.cloudinary.apiKey,
      api_secret: config.cloudinary.apiSecret,
      secure: true,
    });
    configured = true;
  }
  return cloudinary;
};

const uploadHomeworkAttachment = async ({ dataUri, originalName }) => {
  if (!dataUri || typeof dataUri !== "string") {
    throw new BadRequestError("fileData is required");
  }
  // basic guard: expect data URI (base64)
  const mimeMatch = dataUri.match(/^data:([^;]+);base64,/);
  if (!mimeMatch) {
    throw new BadRequestError("fileData must be a base64 data URL");
  }
  const mime = (mimeMatch[1] || "").toLowerCase();
  const cloud = ensureCloudinary();
  const config = loadConfig();
  const folder = (config.cloudinary?.folder ?? "schobase/homework").trim();

  // "auto" lets Cloudinary pick the right resource type (image/video/raw).
  // Some accounts block raw uploads; auto is the safest default.
  const resourceType = "auto";

  try {
    const uploadOptions = {
      resource_type: resourceType,
      use_filename: true,
      unique_filename: true,
      filename_override: originalName ? String(originalName).slice(0, 120) : undefined,
    };
    if (folder) uploadOptions.folder = folder;

    const result = await cloud.uploader.upload(dataUri, uploadOptions);

    return {
      url: result.secure_url || result.url,
      publicId: result.public_id,
      resourceType: result.resource_type,
      format: result.format || null,
      bytes: result.bytes || null,
      originalFilename: result.original_filename || originalName || null,
    };
  } catch (error) {
    // Surface Cloudinary's error details (SDK sometimes throws generic UnexpectedResponse).
    const details = error?.error?.message || error?.message || "Cloudinary upload failed";
    const httpCode = error?.http_code || error?.error?.http_code;
    const err = new Error(httpCode ? `Cloudinary upload failed (${httpCode}): ${details}` : `Cloudinary upload failed: ${details}`);
    err.statusCode = (httpCode && httpCode >= 400 && httpCode < 600) ? httpCode : 502;
    err.cause = error;
    throw err;
  }
};

module.exports = { ensureCloudinary, uploadHomeworkAttachment };
