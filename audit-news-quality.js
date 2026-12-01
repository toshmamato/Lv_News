require("dotenv").config();

const db = require("./src/config/database");
const News = require("./src/models/News");

(async () => {
  await db();

  console.log("\n===== CORRECT NEWS QUALITY AUDIT =====");

  const articles = await News.find({ status: "collected" })
    .select("title source sourceUrl originalPublishedAt imageUrl createdAt")
    .sort({ originalPublishedAt: -1, createdAt: -1 })
    .limit(20)
    .lean();

  for (let i = 0; i < articles.length; i++) {
    const n = articles[i];

    console.log("\n--- ARTICLE " + (i + 1) + " ---");
    console.log("SOURCE:", n.source);
    console.log("TITLE:", n.title);
    console.log("ORIGINAL DATE:", n.originalPublishedAt || "MISSING");
    console.log("IMAGE:", n.imageUrl || "NO IMAGE");
    console.log("URL:", n.sourceUrl || "MISSING URL");
  }

  console.log("\n===== MISSING FIELD COUNTS =====");
  console.log("URL MISSING:", await News.countDocuments({
    $or: [{ sourceUrl: null }, { sourceUrl: { $exists: false } }, { sourceUrl: "" }]
  }));

  console.log("DATE MISSING:", await News.countDocuments({
    $or: [{ originalPublishedAt: null }, { originalPublishedAt: { $exists: false } }]
  }));

  await require("mongoose").disconnect();
})().catch(async (e) => {
  console.error(e);
  await require("mongoose").disconnect();
  process.exit(1);
});
