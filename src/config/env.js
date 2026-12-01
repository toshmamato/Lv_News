const dotenv = require("dotenv");

dotenv.config();

const required = [
  "BOT_TOKEN",
  "MONGODB_URI",
  "NEWS_CHANNEL_ID",
  "WEBHOOK_SECRET",
];

for (const key of required) {
  if (!process.env[key]) {
    throw new Error(`Missing environment variable: ${key}`);
  }
}

const adminIds = (process.env.ADMIN_IDS || "")
  .split(",")
  .map((id) => id.trim())
  .filter(Boolean);

if (!adminIds.length) {
  throw new Error("At least one ADMIN_IDS value is required");
}

module.exports = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 4000,
  botToken: process.env.BOT_TOKEN,
  mongoUri: process.env.MONGODB_URI,
  adminIds,
  newsChannelId: process.env.NEWS_CHANNEL_ID,
  ownChannelId: process.env.OWN_CHANNEL_ID || null,
  ordersChannelId: process.env.ORDERS_CHANNEL_ID || null,
  webhookSecret: process.env.WEBHOOK_SECRET,
};

