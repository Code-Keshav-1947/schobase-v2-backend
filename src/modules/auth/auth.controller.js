const authService = require("./auth.service");
const { UnauthorizedError } = require("../../utils/errors");
const { loadConfig } = require("../../config/env");

const refreshCookieOptions = {
  httpOnly: true,
  secure: loadConfig().nodeEnv !== "development",
  sameSite: "strict",
  path: "/",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

const accessCookieOptions = {
  ...refreshCookieOptions,
  maxAge: 15 * 60 * 1000,
};

const getRefreshTokenFromRequest = (req) =>
  req.body?.refreshToken || req.cookies?.refreshToken;

const setAuthCookies = (res, { accessToken, refreshToken }) => {
  res.cookie("refreshToken", refreshToken, refreshCookieOptions);
  res.cookie("accessToken", accessToken, accessCookieOptions);
};

const login = async (req, res, next) => {
  try {
    const { identifier, password } = req.body;
    const result = await authService.login(identifier, password);
    setAuthCookies(res, result);
    res.json({ accessToken: result.accessToken, refreshToken: result.refreshToken });
  } catch (error) {
    next(error);
  }
};

const refreshToken = async (req, res, next) => {
  try {
    const token = getRefreshTokenFromRequest(req);
    const result = await authService.refreshToken(token);
    setAuthCookies(res, result);
    res.json(result);
  } catch (error) {
    next(error);
  }
};

const logout = async (req, res, next) => {
  try {
    const token = getRefreshTokenFromRequest(req);
    await authService.revokeRefreshToken(token);
    res.clearCookie("refreshToken");
    res.clearCookie("accessToken");
    res.json({ message: "Logged out successfully" });
  } catch (error) {
    next(error);
  }
};

const getMe = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      throw new UnauthorizedError("Unauthorized");
    }
    const user = await authService.getMe(userId);
    res.json(user);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  login,
  refreshToken,
  logout,
  getMe,
};
