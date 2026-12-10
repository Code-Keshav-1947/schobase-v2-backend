const crypto = require("crypto");
const { loadConfig } = require("../config/env");

const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,64}$/;

const requestContext = (req, res, next) => {
  const incomingId = req.headers["x-request-id"];
  const requestId =
    typeof incomingId === "string" && SAFE_REQUEST_ID.test(incomingId)
      ? incomingId
      : crypto.randomUUID();

  req.id = requestId;
  res.setHeader("X-Request-ID", requestId);

  const startedAt = process.hrtime.bigint();
  res.on("finish", () => {
    if (!loadConfig().logRequests) return;

    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    console.log(
      JSON.stringify({
        event: "http.request",
        requestId,
        method: req.method,
        path: req.originalUrl.split("?")[0],
        status: res.statusCode,
        durationMs: Math.round(durationMs * 100) / 100,
        ip: req.ip,
      })
    );
  });

  next();
};

module.exports = requestContext;
