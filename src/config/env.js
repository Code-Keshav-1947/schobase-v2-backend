const z = require("zod");

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "staging", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().trim().min(1, "DATABASE_URL is required"),
  ACCESS_TOKEN_SECRET: z
    .string()
    .trim()
    .min(32, "ACCESS_TOKEN_SECRET must be at least 32 characters"),
  CORS_ORIGIN: z.string().trim().min(1).default("http://localhost:3001"),
  TRUST_PROXY: z.string().trim().optional(),
  BODY_LIMIT: z
    .string()
    .trim()
    .regex(
      /^\d+(?:\.\d+)?(?:b|kb|mb|gb)$/i,
      "BODY_LIMIT must be a size such as 256kb or 1mb"
    )
    .default("10mb"),
  RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(15 * 60 * 1000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  LOG_REQUESTS: z.string().trim().optional(),
  ENABLE_DEV_ROUTES: z.string().trim().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().trim().optional(),
  CLOUDINARY_API_KEY: z.string().trim().optional(),
  CLOUDINARY_API_SECRET: z.string().trim().optional(),
  CLOUDINARY_FOLDER: z.string().trim().optional(),
});

let cachedConfig;

const parseTrustProxy = (value) => {
  if (!value) return false;
  if (value === "true") return true;
  if (value === "false") return false;
  if (/^\d+$/.test(value)) return Number(value);
  return value;
};

const parseBoolean = (value, fallback) => {
  if (value === undefined || value === "") return fallback;
  return value.toLowerCase() === "true" || value === "1";
};

const loadConfig = () => {
  if (cachedConfig) return cachedConfig;

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "environment"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  const env = parsed.data;

  cachedConfig = Object.freeze({
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    databaseUrl: env.DATABASE_URL,
    accessTokenSecret: env.ACCESS_TOKEN_SECRET,
    corsOrigins: env.CORS_ORIGIN.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
    trustProxy: parseTrustProxy(env.TRUST_PROXY),
    bodyLimit: env.BODY_LIMIT,
    rateLimit: Object.freeze({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      authMax: env.AUTH_RATE_LIMIT_MAX,
    }),
    logRequests: parseBoolean(env.LOG_REQUESTS, env.NODE_ENV !== "test"),
    enableDevRoutes: parseBoolean(
      env.ENABLE_DEV_ROUTES,
      env.NODE_ENV === "development"
    ),
    cloudinary: Object.freeze({
      cloudName: env.CLOUDINARY_CLOUD_NAME || "",
      apiKey: env.CLOUDINARY_API_KEY || "",
      apiSecret: env.CLOUDINARY_API_SECRET || "",
      folder: env.CLOUDINARY_FOLDER !== undefined ? env.CLOUDINARY_FOLDER : "schobase/homework",
    }),
  });

  return cachedConfig;
};

module.exports = { loadConfig };
