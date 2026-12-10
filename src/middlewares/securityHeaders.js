const { loadConfig } = require("../config/env");

const securityHeaders = (req, res, next) => {
  res.removeHeader("X-Powered-By");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()"
  );
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");

  if (req.originalUrl.startsWith("/api/auth")) {
    res.setHeader("Cache-Control", "no-store");
  }

  if (loadConfig().nodeEnv !== "development" && req.secure) {
    res.setHeader(
      "Strict-Transport-Security",
      "max-age=15552000; includeSubDomains"
    );
  }

  next();
};

module.exports = securityHeaders;
