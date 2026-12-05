
const { Redis } = require("ioredis");

const connection = new Redis({
  host: process.env.REDIS_HOST || "redis",
  port: Number(process.env.REDIS_PORT || 6379),
  maxRetriesPerRequest: null,
});

connection.on("error", (error) => {
  console.error("Redis connection error:", error.message);
});

module.exports = connection;
