require("dotenv").config();

let app;
try {
  app = require("./src/app");
} catch (error) {
  console.error(
    JSON.stringify({
      event: "startup.config_failed",
      message: error && error.message ? error.message : String(error),
    })
  );
  process.exit(1);
}

const db = require("./src/modules/prisma/db");
const { config, connectDatabase } = app;

let server;
let shuttingDown = false;

const shutdown = async (signal, exitCode = 0) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(JSON.stringify({ event: "server.shutdown", signal }));

  const forceExit = setTimeout(() => {
    console.error(
      JSON.stringify({
        event: "server.shutdown_timeout",
        signal,
        timeoutMs: 10000,
      })
    );
    process.exit(1);
  }, 10000);
  forceExit.unref();

  try {
    if (server && server.listening) {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
        if (typeof server.closeIdleConnections === "function") {
          server.closeIdleConnections();
        }
      });
    }
    await db.$disconnect();
    console.log(JSON.stringify({ event: "server.stopped", signal }));
    process.exit(exitCode);
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "server.shutdown_error",
        signal,
        message: error && error.message ? error.message : String(error),
      })
    );
    process.exit(1);
  }
};

async function start() {
  server = app.listen(config.port, "0.0.0.0", () => {
    console.log(
      JSON.stringify({
        event: "server.started",
        port: config.port,
        nodeEnv: config.nodeEnv,
      })
    );
  });

  // Keep HTTP connections healthy behind load balancers.
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  server.on("error", (error) => {
    console.error(
      JSON.stringify({
        event: "server.listen_error",
        message: error && error.message ? error.message : String(error),
      })
    );
    shutdown("listen_error", 1);
  });

  // Do not block liveness on the database. /ready gates traffic until Prisma
  // can reach PostgreSQL, and Prisma retries on demand.
  try {
    await connectDatabase();
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "db.connect_failed",
        message: error && error.message ? error.message : String(error),
      })
    );
  }
}

process.on("SIGTERM", () => shutdown("SIGTERM", 0));
process.on("SIGINT", () => shutdown("SIGINT", 0));
process.on("unhandledRejection", (reason) => {
  console.error(
    JSON.stringify({
      event: "process.unhandled_rejection",
      message: reason && reason.message ? reason.message : String(reason),
    })
  );
  shutdown("unhandledRejection", 1);
});
process.on("uncaughtException", (error) => {
  console.error(
    JSON.stringify({
      event: "process.uncaught_exception",
      message: error && error.message ? error.message : String(error),
      stack: config.nodeEnv === "development" ? error.stack : undefined,
    })
  );
  shutdown("uncaughtException", 1);
});

start().catch((error) => {
  console.error(
    JSON.stringify({
      event: "server.start_failed",
      message: error && error.message ? error.message : String(error),
    })
  );
  process.exit(1);
});
