const connectDatabase = require("./src/config/database");
const mongoose = require("mongoose");
const News = require("./src/models/News");

async function main() {
  try {
    await connectDatabase();

    console.log("\n===== NEWS DATABASE AUDIT =====");

    const statuses = [
      "collected", "processing", "ready",
      "publishing", "published", "rejected", "failed"
    ];

    for (const status of statuses) {
      const count = await News.countDocuments({ status });
      console.log(`${status}: ${count}`);
    }

    console.log(
      "processingAttempts maydoni yo'q:",
      await News.countDocuments({ processingAttempts: { $exists: false } })
    );

    console.log(
      "Sana mavjud emas:",
      await News.countDocuments({ originalPublishedAt: null })
    );

    console.log(
      "Rasm mavjud:",
      await News.countDocuments({ imageUrl: { $ne: null } })
    );

    console.log(
      "Video mavjud:",
      await News.countDocuments({ videoUrl: { $ne: null } })
    );
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
