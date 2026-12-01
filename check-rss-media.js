require("dotenv").config();

const Parser = require("rss-parser");
const sources = require("./src/news/rssSources");

const parser = new Parser({ timeout: 20000 });

(async () => {
  for (const source of sources) {
    try {
      const feed = await parser.parseURL(source.url);
      let images = 0;
      let videos = 0;

      for (const item of feed.items || []) {
        const html = String(
          item["content:encoded"] || item.content || item.summary || ""
        );

        if (/<img[^>]+src=/i.test(html) || item.enclosure?.type?.startsWith("image/")) {
          images++;
        }

        if (item.enclosure?.type?.startsWith("video/")) {
          videos++;
        }
      }

      console.log("\nManba:", source.name);
      console.log("Maqolalar:", feed.items?.length || 0);
      console.log("Rasmli:", images);
      console.log("Videoli:", videos);
    } catch (error) {
      console.log("\nManba:", source.name, "| XATO:", error.message);
    }
  }
})();
