require("dotenv").config();

const db = require("./src/config/database");
const News = require("./src/models/News");

(async () => {
  await db();

  console.log("\n===== LV NEWS DATABASE AUDIT =====");

  console.log("JAMI:", await News.countDocuments());

  for (const s of [
    "collected",
    "processing",
    "ready",
    "publishing",
    "published",
    "rejected",
    "failed"
  ]) {
    console.log(s.toUpperCase() + ":", await News.countDocuments({ status: s }));
  }

  console.log("RASMLI:", await News.countDocuments({
    imageUrl: { $exists: true, $ne: null }
  }));

  console.log("VIDEOLI:", await News.countDocuments({
    videoUrl: { $exists: true, $ne: null }
  }));

  console.log("\n===== SOURCE STATISTICS =====");

  const stats = await News.aggregate([
    {
      $group: {
        _id: "$source",
        count: { $sum: 1 },
        ready: {
          $sum: {
            $cond: [{ $eq: ["$status", "ready"] }, 1, 0]
          }
        },
        published: {
          $sum: {
            $cond: [{ $eq: ["$status", "published"] }, 1, 0]
          }
        }
      }
    },
    { $sort: { count: -1 } }
  ]);

  console.table(stats);

  await require("mongoose").disconnect();
})().catch(async (e) => {
  console.error(e);
  await require("mongoose").disconnect();
  process.exit(1);
});
