const { loadConfig } = require("../config/env");

const isDevelopment = () => {
  try {
    return loadConfig().nodeEnv === "development";
  } catch {
    return process.env.NODE_ENV === "development";
  }
};

module.exports = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = Number.isInteger(err?.statusCode)
    ? err.statusCode
    : Number.isInteger(err?.status)
      ? err.status
      : 500;
  let message = err?.message || "Internal Server Error";

  // Malformed JSON body (express.json)
  if (err?.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Invalid JSON request body";
  }

  // Body parser payload limit
  if (err?.type === "entity.too.large") {
    statusCode = 413;
    message = "Request payload too large";
  }

  // Prisma errors
  if (err?.code === "P2002") {
    const target = Array.isArray(err.meta?.target)
      ? err.meta.target.join(", ")
      : err.meta?.target || "field";
    message = `Unique constraint failed on field(s): ${target}`;
    statusCode = 409;
  }
  if (err?.code === "P2025") {
    message = "Record not found";
    statusCode = 404;
  }
  if (err?.code === "P2003") {
    const field = err.meta?.field_name || "related record";
    message = `Invalid reference for ${field}`;
    statusCode = 400;
  }
  if (err?.code === "P2023") {
    message = "Invalid identifier format";
    statusCode = 400;
  }

  // JWT errors
  if (err?.name === "JsonWebTokenError") {
    message = "Invalid token";
    statusCode = 401;
  }
  if (err?.name === "TokenExpiredError") {
    message = "Token has expired";
    statusCode = 401;
  }

  const development = isDevelopment();
  const safeMessage =
    statusCode >= 500 && !development ? "Internal Server Error" : message;

  const logPayload = {
    event: statusCode >= 500 ? "http.error" : "http.client_error",
    requestId: req?.id,
    method: req?.method,
    path: req?.originalUrl ? req.originalUrl.split("?")[0] : undefined,
    statusCode,
    message: err?.message || String(err),
    code: err?.code,
    name: err?.name,
  };

  if (statusCode >= 500) {
    if (development) {
      logPayload.stack = err?.stack;
    }
    console.error(JSON.stringify(logPayload));
  } else if (development) {
    console.warn(JSON.stringify(logPayload));
  }

  const payload = {
    status: "error",
    message: safeMessage,
  };

  if (req?.id) {
    payload.requestId = req.id;
  }

  if (development && statusCode >= 500) {
    payload.stack = err?.stack;
  }

  return res.status(statusCode).json(payload);
};
