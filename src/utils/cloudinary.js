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

const destroyAsset = async ({ publicId, resourceType }) => {
  if (!publicId || typeof publicId !== "string") {
    throw new BadRequestError("publicId is required");
  }
  const cloud = ensureCloudinary();
  const result = await cloud.uploader.destroy(publicId, {
    resource_type: resourceType || "image",
    invalidate: true,
  });
  return { result: result.result };
};

const deleteHomeworkAttachment = async ({ publicId, resourceType }) => {
  const types = [];
  if (resourceType) types.push(resourceType);
  for (const type of ["image", "video", "raw"]) {
    if (!types.includes(type)) types.push(type);
  }

  let last = { result: "not found" };
  for (const type of types) {
    try {
      const res = await destroyAsset({ publicId, resourceType: type });
      if (res.result === "ok") return res;
      last = res;
    } catch (error) {
      if (error.statusCode === 503) throw error;
      last = { result: "error", message: error.message };
    }
  }
  return last;
};

const parseCloudinaryAssetUrl = (url) => {
  if (!url || typeof url !== "string") return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "res.cloudinary.com") return null;
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts.length < 4) return null;
    const [cloudName, resourceType, deliveryType, ...rest] = parts;
    const config = loadConfig();
    if (config.cloudinary?.cloudName && cloudName !== config.cloudinary.cloudName) return null;
    if (!["image", "video", "raw"].includes(resourceType)) return null;
    if (!["upload", "private", "authenticated"].includes(deliveryType)) return null;

    const versionIndex = rest.findIndex((part) => /^v\d+$/.test(part));
    const pathParts = versionIndex >= 0 ? rest.slice(versionIndex + 1) : rest;
    if (!pathParts.length) return null;

    let publicId = pathParts.join("/");
    // Raw assets include the extension in the public id; images/videos don't.
    if (resourceType !== "raw") publicId = publicId.replace(/\.[a-z0-9]{1,6}$/i, "");
    return { publicId, resourceType };
  } catch {
    return null;
  }
};

// Best-effort cleanup for a stored attachment URL. External links are skipped.
const deleteCloudinaryAssetByUrl = async (url) => {
  const asset = parseCloudinaryAssetUrl(url);
  if (!asset) return { result: "skipped" };
  return await deleteHomeworkAttachment(asset);
};

module.exports = {
  ensureCloudinary,
  uploadHomeworkAttachment,
  deleteHomeworkAttachment,
  deleteCloudinaryAssetByUrl,
};
