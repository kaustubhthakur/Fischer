const http = require("http");

const env = require("./config/env");
const app = require("./app");
const pool = require("./pool");
const redis = require("./config/redis");

const server = http.createServer(app);

server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;
server.requestTimeout = 120000;

server.listen(env.port, "0.0.0.0", () => {
  console.log(`Fischer API running on port ${env.port}...`);
});

let shuttingDown = false;

const shutdown = (signal, exitCode = 0) => {
  if (shuttingDown) return;

  shuttingDown = true;
  app.locals.shuttingDown = true;
  process.exitCode = exitCode;

  console.log(`${signal} received. Closing server...`);

  const forceExit = setTimeout(() => {
    console.error("Forced shutdown");
    process.exit(1);
  }, 10000);

  forceExit.unref();

  const dropConnections = setTimeout(() => server.closeAllConnections(), 8000);
  dropConnections.unref();

  server.close(async (err) => {
    if (err) {
      console.error("Server shutdown failed:", err);
      process.exitCode = 1;
    }

    const results = await Promise.allSettled([pool.end(), redis.quit()]);

    for (const result of results) {
      if (result.status === "rejected") {
        console.error("Shutdown resource error:", result.reason);
        process.exitCode = 1;
      }
    }

    clearTimeout(forceExit);
    process.exit(process.exitCode);
  });

  server.closeIdleConnections();
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled rejection:", reason);
  shutdown("unhandledRejection", 1);
});

process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err);
  shutdown("uncaughtException", 1);
});