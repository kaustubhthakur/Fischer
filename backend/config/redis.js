
const { Redis } = require("ioredis");

const connection = new Redis({
  host: process.env.REDIS_HOST || "localhost",
  port: Number(process.env.REDIS_PORT || 6379),
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
  lazyConnect: false,
});

connection.on("connect", () => {
  console.log("Redis connecting");
});

connection.on("ready", () => {
  console.log("Redis connected");
});

connection.on("error", (error) => {
  console.error("Redis connection error:", error.message);
});

connection.on("close", () => {
  console.log("Redis connection closed");
});

module.exports = connection;
