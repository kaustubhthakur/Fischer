
const rateLimit = require("express-rate-limit");
const { RedisStore } = require("rate-limit-redis");
const redis = require("../config/redis");

const createStore = (prefix) => {
  return new RedisStore({
    sendCommand: (...args) => redis.call(...args),
    prefix,
  });
};

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  store: createStore("rl:global:"),
  message: {
    error: "Too many requests. Please try again later.",
  },
  skip: (req) => req.path === "/health",
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  store: createStore("rl:auth:"),
  message: {
    error: "Too many authentication attempts. Try again later.",
  },
});

module.exports = {
  globalLimiter,
  authLimiter,
};
