const env = require("./config/env");

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const compression = require("compression");
const morgan = require("morgan");

const pool = require("./pool");
const redis = require("./config/redis");
const verifyToken = require("./middlewares/auth");
const { globalLimiter, authLimiter } = require("./middlewares/rateLimiter");

const authRouter = require("./routes/auth");
const userRouter = require("./routes/users");
const noteRouter = require("./routes/notes");
const noteFileRouter = require("./routes/noteFile");
const noteShareRouter = require("./routes/noteShare");
const noteEdgeRouter = require("./routes/noteEdge");
const clusterRouter = require("./routes/cluster");
const noteLinkRouter = require("./routes/noteLink");

const app = express();

app.locals.shuttingDown = false;

app.disable("x-powered-by");

if (env.trustProxy) {
  app.set("trust proxy", 1);
}

app.use(helmet());
app.use(compression());

app.use(
  morgan(env.isProduction ? "combined" : "dev", {
    skip: (req) => req.path === "/health" || req.path === "/ready",
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || env.frontendOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 600,
  })
);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());

const withTimeout = (promise, ms) => {
  let timer;

  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Timed out")), ms);
  });

  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "fischer-api",
  });
});

app.get("/ready", async (req, res) => {
  if (app.locals.shuttingDown) {
    return res.status(503).json({ status: "shutting_down" });
  }

  const [db, cache] = await Promise.allSettled([
    withTimeout(pool.query("SELECT 1"), 2000),
    withTimeout(redis.ping(), 2000),
  ]);

  const checks = {
    database: db.status === "fulfilled" ? "ok" : "down",
    redis: cache.status === "fulfilled" ? "ok" : "down",
  };

  const ready = Object.values(checks).every((value) => value === "ok");

  return res.status(ready ? 200 : 503).json({
    status: ready ? "ok" : "degraded",
    checks,
  });
});

app.use(globalLimiter);

app.use("/auth", authLimiter, authRouter);
app.use("/user", userRouter);

app.use("/notes", verifyToken, [
  noteFileRouter,
  noteShareRouter,
  noteEdgeRouter,
  noteLinkRouter,
  noteRouter,
]);
app.use("/clusters", clusterRouter);

app.use((req, res) => {
  res.status(404).json({
    error: "Route not found",
  });
});

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "Request payload too large" });
  }

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON body" });
  }

  if (err.name === "MulterError") {
    const status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    return res.status(status).json({ error: err.message });
  }

  const candidate = err.status || err.statusCode;
  const status =
    Number.isInteger(candidate) && candidate >= 400 && candidate < 600
      ? candidate
      : 500;

  if (status >= 500) {
    console.error(err);
  }

  return res.status(status).json({
    error: status < 500 ? err.message : "Internal server error",
  });
});

module.exports = app;