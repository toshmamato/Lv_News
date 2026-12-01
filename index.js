const http = require("http");
const config = require("./src/config/env");
const connectDatabase = require("./src/config/database");
const { startBot, bot } = require("./src/bot/bot");
const app = require("./src/server/app");
const logger = require("./src/utils/logger");
const mongoose = require("mongoose");

const {
  startNewsScheduler,
  stopNewsScheduler
} = require("./src/news/newsScheduler");

const server = http.createServer(app);

let shuttingDown = false;

async function startServer() {
  try {
    await connectDatabase();
    await startBot();
    startNewsScheduler();

    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(config.port, "0.0.0.0", resolve);
    });

    logger.log("LV NEWS production services are running", {
      environment: config.nodeEnv,
      port: config.port
    });
  } catch (err) {
    logger.error("Application startup failed", err.message);
    process.exit(1);
  }
}

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;

  logger.log(`${signal} received. Shutting down...`);

  try {
    await stopNewsScheduler();

    bot.stop(signal);

    if (server.listening) {
      await new Promise(resolve => server.close(resolve));
    }

    await mongoose.disconnect();

    logger.log("LV NEWS services stopped successfully");
    process.exit(0);
  } catch (err) {
    logger.error("Shutdown error", err.message);
    process.exit(1);
  }
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

startServer();
