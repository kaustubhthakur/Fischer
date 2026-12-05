
const { Queue } = require("bullmq");
const connection = require("../config/redis");

const documentQueue = new Queue("document-processing", {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 5000,
    },
    removeOnComplete: 100,
    removeOnFail: 500,
  },
});

module.exports = documentQueue;
