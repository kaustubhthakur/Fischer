
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const http = require("http");
const helmet = require("helmet");

const {
  globalLimiter,
  authLimiter,
} = require("./middlewares/rateLimiter");

const authRouter = require("./routes/auth");
const userRouter = require("./routes/users");
const noteRouter = require("./routes/notes")
const noteFileRouter = require("./routes/noteFile");
const noteShareRouter = require("./routes/noteShare");
const noteEdgeRouter = require("./routes/noteEdge");
const clusterRouter = require("./routes/cluster");
const PORT = process.env.PORT || 8081;
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is required");
}

const app = express();

app.disable("x-powered-by");

if (process.env.TRUST_PROXY === "1") {
  app.set("trust proxy", 1);
}

app.use(helmet());

app.use(
  cors({
    origin: FRONTEND_URL,
    credentials: true,
  })
);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());

app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "fischer-api",
  });
});

app.use(globalLimiter);

app.use("/auth", authLimiter);

app.use("/auth", authRouter);
app.use("/user", userRouter);
app.use("/notes",noteRouter)
app.use("/notes", noteFileRouter);
app.use("/notes", noteShareRouter);
app.use("/notes", noteEdgeRouter);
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
    return res.status(413).json({
      error: "Request payload too large",
    });
  }

  console.error(err);

  res.status(err.status || 500).json({
    error:
      err.status && err.status < 500
        ? err.message
        : "Internal server error",
  });
});

const server = http.createServer(app);

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Fischer API running on port ${PORT}...`);
});

let shuttingDown = false;

const shutdown = (signal) => {
  if (shuttingDown) return;

  shuttingDown = true;

  console.log(`${signal} received. Closing server...`);

  const forceExit = setTimeout(() => {
    console.error("Forced shutdown");
    process.exit(1);
  }, 10000);

  forceExit.unref();

  server.close(async (err) => {
    if (err) {
      console.error("Server shutdown failed:", err);
      process.exitCode = 1;
    }

    const pool = require("./pool");
    const redis = require("./config/redis");

    const results = await Promise.allSettled([
      pool.end(),
      redis.quit(),
    ]);

    for (const result of results) {
      if (result.status === "rejected") {
        console.error("Shutdown resource error:", result.reason);
        process.exitCode = 1;
      }
    }

    clearTimeout(forceExit);
  });
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
