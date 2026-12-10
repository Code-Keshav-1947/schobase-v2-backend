const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const { loadConfig } = require("../../config/env");

const globalForPrisma = globalThis;
const config = loadConfig();

const adapter = new PrismaPg({
  connectionString: config.databaseUrl,
});

const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    adapter,
    log:
      config.nodeEnv === "development"
        ? ["query", "info", "warn", "error"]
        : ["error"],
  });

if (config.nodeEnv !== "production") {
  globalForPrisma.prisma = prisma;
}
module.exports = prisma;
