
const { Worker } = require("bullmq");
const connection = require("../config/redis");

const worker = new Worker(
  "document-processing",
  async (job) => {
    switch (job.name) {
      case "process-document": {
        const { documentId, userId } = job.data;

        console.log("Processing document:", documentId, userId);

        return {
          documentId,
          status: "received",
        };
      }

      default:
        throw new Error(`Unsupported job: ${job.name}`);
    }
  },
  {
    connection,
    concurrency: 2,
  }
);

worker.on("completed", (job) => {
  console.log(`Job ${job.id} completed`);
});

worker.on("failed", (job, error) => {
  console.error(`Job ${job?.id} failed:`, error.message);
});

const shutdown = async () => {
  await worker.close();
  await connection.quit();
  process.exit(0);
};

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
