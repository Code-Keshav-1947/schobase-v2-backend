const express = require("express");
const errorHandler = require("./middlewares/errorHandler");
const { NotFoundError } = require("./utils/errors");
const db = require("./modules/prisma/db");
const cookieParser = require("cookie-parser");
const { loadConfig } = require("./config/env");
const requestContext = require("./middlewares/requestContext");
const securityHeaders = require("./middlewares/securityHeaders");

// Import route modules
const authRoutes = require("./modules/auth/auth.routes");
const adminRoutes = require("./modules/admin/admin.routes");
const schoolAdminRoutes = require("./modules/school-admin/school-admin.routes");
const studentRoutes = require("./modules/student/student.routes");
const schoolRoutes = require("./modules/school/school.routes");
const classRoutes = require("./modules/class/class.routes");
const teacherRoutes = require("./modules/teacher/teacher.routes");
const notificationRoutes = require("./modules/notification/notification.routes");
const attendanceRoutes = require("./modules/attendance/attendance.routes");
const homeworkRoutes = require("./modules/homework/homework.routes");
const feesRoutes = require("./modules/fees/fees.routes");
const uploadRoutes = require("./modules/upload/upload.routes");
const academicRoutes = require("./modules/academic/academic.routes");
const devRoutes = require("./modules/dev/dev.routes");

const config = loadConfig();

const app = express();
app.disable("x-powered-by");
if (config.trustProxy !== false) {
  app.set("trust proxy", config.trustProxy);
}

app.use(requestContext);
app.use(securityHeaders);

const allowedOrigins = new Set(config.corsOrigins);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    res.header("Access-Control-Allow-Origin", origin);
    res.header("Vary", "Origin");
    res.header("Access-Control-Allow-Credentials", "true");
    res.header(
      "Access-Control-Allow-Methods",
      "GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS"
    );
    res.header(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, X-Request-ID"
    );
    res.header(
      "Access-Control-Expose-Headers",
      "X-Request-ID, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After"
    );
  }

  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) {
      return res.status(403).json({
        status: "error",
        message: "Origin not allowed by CORS policy",
      });
    }
    if (origin) {
      res.header("Access-Control-Max-Age", "600");
    }
    return res.sendStatus(204);
  }

  if (origin && !allowedOrigins.has(origin)) {
    return res.status(403).json({
      status: "error",
      message: "Origin not allowed by CORS policy",
    });
  }

  next();
});

// Middleware to parse cookies
app.use(cookieParser());

app.use(express.json({ limit: config.bodyLimit }));
app.use(express.urlencoded({ extended: true, limit: config.bodyLimit }));

// Health check route (process liveness; does not verify DB)
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    timestamp: new Date().toISOString(),
    healthy: true,
  });
});

// Readiness check (verifies DB connectivity)
app.get("/ready", async (req, res) => {
  let timeout;
  try {
    await Promise.race([
      db.$queryRaw`SELECT 1`,
      new Promise((_, reject) => {
        timeout = setTimeout(
          () => reject(new Error("Database readiness check timed out")),
          2000
        );
      }),
    ]);
    res.status(200).json({
      status: "ok",
      timestamp: new Date().toISOString(),
      ready: true,
      checks: { database: "up" },
    });
  } catch (error) {
    res.status(503).json({
      status: "error",
      timestamp: new Date().toISOString(),
      ready: false,
      checks: { database: "down" },
      requestId: req.id,
    });
  } finally {
    clearTimeout(timeout);
  }
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/admins", adminRoutes);
app.use("/api/school-admins", schoolAdminRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/classes", classRoutes);
app.use("/api/schools", schoolRoutes);
app.use("/api/teachers", teacherRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/homework", homeworkRoutes);
app.use("/api/fees", feesRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/academic", academicRoutes);
if (config.enableDevRoutes) {
  app.use("/api/dev", devRoutes);
}
// Catch 404 for undefined routes
app.use((req, res, next) => {
  next(new NotFoundError(`Route ${req.originalUrl} not found`));
});

// Global Error handling middleware
app.use(errorHandler);

const connectDatabase = async () => {
  await db.$connect();
  console.log(JSON.stringify({ event: "db.connected" }));
};

module.exports = app;
module.exports.connectDatabase = connectDatabase;
module.exports.config = config;
