const connectDatabase = require("./src/config/database");
const mongoose = require("mongoose");
const News = require("./src/models/News");

async function main() {
  try {
    await connectDatabase();

    const items = await News.find()
      .sort({ createdAt: -1 })
      .limit(12)
      .select("title source sourceUrl imageUrl videoUrl originalPublishedAt originalLanguage status")
      .lean();

    console.log("\n===== OXIRGI 12 TA YANGILIK =====");

    for (const item of items) {
      console.log({
        title: item.title,
        source: item.source,
        status: item.status,
        imageUrl: item.imageUrl,
        videoUrl: item.videoUrl,
        date: item.originalPublishedAt,
        language: item.originalLanguage
      });
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
