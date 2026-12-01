const cron = require("node-cron");
const { fetchAllNews } = require("./newsFetcher");
const { processNewsBatch } = require("../ai/newsProcessor");
const { publishNewsBatch } = require("./newsPublisher");
const logger = require("../utils/logger");

let scheduledTask = null;
let activeCycle = null;

async function runNewsCycle() {
  if (activeCycle) {
    logger.log("News cycle skipped: previous cycle is still running");
    return activeCycle;
  }

  const cycle = (async () => {
    try {
      logger.log("Automatic news cycle started");

      const collected = await fetchAllNews();
      logger.log("RSS collection completed", { collected });

      const aiResult = await processNewsBatch(5);
      logger.log("AI processing completed", aiResult);

      const publishResult = await publishNewsBatch(5);
      logger.log("Automatic publishing completed", publishResult);

      logger.log("Automatic news cycle completed");
    } catch (error) {
      logger.error("Automatic news cycle failed", error.message);
    }
  })();

  activeCycle = cycle;

  try {
    await cycle;
  } finally {
    if (activeCycle === cycle) {
      activeCycle = null;
    }
  }
}

function startNewsScheduler() {
  if (scheduledTask) {
    logger.log("News scheduler is already running");
    return;
  }

  scheduledTask = cron.schedule("*/5 * * * *", runNewsCycle);

  logger.log("Automatic news system scheduled: every 5 minutes");

  runNewsCycle();
}

async function stopNewsScheduler() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
    logger.log("News scheduler stopped");
  }

  if (activeCycle) {
    logger.log("Waiting for active news cycle to finish");
    await activeCycle;
  }
}

module.exports = {
  startNewsScheduler,
  stopNewsScheduler,
  runNewsCycle
};
