require("dotenv").config();

const Parser = require("rss-parser");
const sources = require("./src/news/rssSources");
const parser = new Parser({ timeout: 20000 });

(async () => {
  for (const source of sources) {
    try {
      const feed = await parser.parseURL(source.url);
      const item = feed.items?.[0];

      console.log("\n==============================");
      console.log("SOURCE:", source.name);
      console.log("ITEM KEYS:", Object.keys(item || {}));
      console.log("ENCLOSURE:", JSON.stringify(item?.enclosure || null));
      console.log("MEDIA CONTENT:", JSON.stringify(item?.["media:content"] || null));
      console.log("MEDIA THUMBNAIL:", JSON.stringify(item?.["media:thumbnail"] || null));
      console.log("CONTENT:", String(item?.["content:encoded"] || item?.content || item?.summary || "").slice(0, 700));
    } catch (error) {
      console.log(source.name, error.message);
    }
  }
})();
