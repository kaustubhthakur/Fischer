
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const http = require("http");
const helmet = require("helmet");
const { globalLimiter, authLimiter } = require("./middlewares/rateLimiter");
const authRouter = require("./routes/auth");
const userRouter = require("./routes/users");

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
app.use(helmet());
app.use(globalLimiter);
app.use("/auth", authLimiter);
app.use("/auth", authRouter);
app.use("/user", userRouter);

app.use((req, res) => {
  res.status(404).json({
    error: "Route not found",
  });
});

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  console.error(err);

  res.status(err.status || 500).json({
    error: err.status && err.status < 500
      ? err.message
      : "Internal server error",
  });
});

const server = http.createServer(app);

server.listen(PORT, () => {
  console.log(`Fischer API running on port ${PORT}`);
});

const shutdown = (signal) => {
  console.log(`${signal} received. Closing server...`);

  server.close((err) => {
    if (err) {
      console.error("Server shutdown failed:", err);
      process.exit(1);
    }

    console.log("Server closed");
    process.exit(0);
  });

  setTimeout(() => {
    console.error("Forced shutdown");
    process.exit(1);
  }, 10000).unref();
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
