require("dotenv").config();

const Parser = require("rss-parser");
const sources = require("./src/news/rssSources");
const parser = new Parser({ timeout: 20000 });

(async () => {
  const source = sources.find(s => s.name === "NPR News");
  const feed = await parser.parseURL(source.url);

  for (const item of feed.items.slice(0, 3)) {
    console.log("\nTITLE:", item.title);
    console.log("HTML:", String(item["content:encoded"] || "").slice(0, 1200));
  }
})();
