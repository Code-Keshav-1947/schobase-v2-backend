const { UnauthorizedError, ForbiddenError } = require("../utils/errors");

const roleBasedAccess = (allowedRoles = []) => {
  return (req, res, next) => {
    try {
      const userRole = req.user?.role;
      if (!userRole) {
        throw new UnauthorizedError("Access denied. User role not found.");
      }

      const normalizedUserRole = String(userRole).toLowerCase();
      const normalizedAllowedRoles = allowedRoles.map((role) =>
        String(role).toLowerCase()
      );

      if (!normalizedAllowedRoles.includes(normalizedUserRole)) {
        throw new ForbiddenError("Access denied. Insufficient permissions.");
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

module.exports = roleBasedAccess;
