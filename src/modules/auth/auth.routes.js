const router = require("express").Router();
const { login, refreshToken, logout, getMe } = require("./auth.controller");
const { validate } = require("../../middlewares/validate");
const { loginSchema, refreshTokenSchema } = require("./auth.validation");
const { authenticate } = require("../../middlewares/auth");
const { createRateLimit } = require("../../middlewares/rateLimit");
const { loadConfig } = require("../../config/env");

const config = loadConfig();

const loginRateLimit = createRateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.authMax,
  keyGenerator: (req) => {
    const identifier =
      req.body && typeof req.body.identifier === "string"
        ? req.body.identifier.trim().toLowerCase().slice(0, 128)
        : "";
    return `${req.ip}:${identifier}`;
  },
  message: "Too many login attempts, please try again later.",
});

const refreshRateLimit = createRateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.authMax,
  message: "Too many token refresh attempts, please try again later.",
});

router.post("/login", loginRateLimit, validate(loginSchema), login);
router.post(
  "/refresh-token",
  refreshRateLimit,
  validate(refreshTokenSchema),
  refreshToken
);
router.post("/logout", logout);
router.get("/me", authenticate, getMe);

module.exports = router;
