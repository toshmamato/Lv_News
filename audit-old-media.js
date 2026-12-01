require("dotenv").config();

const Parser = require("rss-parser");
const mongoose = require("mongoose");
const connectDatabase = require("./src/config/database");
const News = require("./src/models/News");
const sources = require("./src/news/rssSources");

const parser = new Parser({
  timeout: 20000,
  headers: { "User-Agent": "LV-NEWS/1.0" }
});

function normalizeUrl(value) {
  try {
    const url = new URL(value);
    url.hash = "";
    url.pathname = url.pathname.replace(/\/+$/, "");
    return url.toString().toLowerCase();
  } catch {
    return String(value || "").trim().toLowerCase();
  }
}

async function main() {
  try {
    await connectDatabase();

    const savedNews = await News.find({})
      .select("source sourceUrl imageUrl videoUrl")
      .lean();

    const exactUrls = new Set(savedNews.map(n => n.sourceUrl).filter(Boolean));
    const normalizedUrls = new Set(
      savedNews.map(n => normalizeUrl(n.sourceUrl)).filter(Boolean)
    );

    console.log("\nBazadagi jami maqolalar:", savedNews.length);

    for (const source of sources) {
      try {
        const feed = await parser.parseURL(source.url);
        const items = feed.items || [];

        let exact = 0;
        let normalized = 0;

        for (const item of items) {
          if (!item.link) continue;

          if (exactUrls.has(item.link)) exact++;
          if (normalizedUrls.has(normalizeUrl(item.link))) normalized++;
        }

        const savedForSource = savedNews.filter(
          n => n.source === source.name
        );

        console.log({
          source: source.name,
          rssItems: items.length,
          savedInDatabase: savedForSource.length,
          exactMatches: exact,
          normalizedMatches: normalized,
          sampleRssUrl: items[0]?.link || null,
          sampleDatabaseUrl: savedForSource[0]?.sourceUrl || null
        });
      } catch (error) {
        console.log({
          source: source.name,
          error: error.message
        });
      }
    }

    console.log("\nDiagnostika tugadi. MongoDB o'zgartirilmadi.");
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(error => {
  console.error("Audit xatosi:", error.message);
  process.exitCode = 1;
});
