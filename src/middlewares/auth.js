const jwt = require("jsonwebtoken");
const { UnauthorizedError } = require("../utils/errors");
const { loadConfig } = require("../config/env");

const authenticate = (req, res, next) => {
  try {
    const cookies = req.cookies;
    const cookieToken = cookies && typeof cookies.accessToken === "string" ? cookies.accessToken : null;
    const authHeader = req.headers.authorization;
    const [scheme, bearerToken] =
      typeof authHeader === "string" ? authHeader.split(" ") : [null, null];

    const token =
      scheme === "Bearer" && typeof bearerToken === "string" && bearerToken
        ? bearerToken
        : cookieToken;

    if (!token) {
      throw new UnauthorizedError("Access denied. No token provided.");
    }

    const { accessTokenSecret } = loadConfig();
    const decoded = jwt.verify(token, accessTokenSecret, {
      algorithms: ["HS256"],
    });
    req.user = decoded;
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = { authenticate };
