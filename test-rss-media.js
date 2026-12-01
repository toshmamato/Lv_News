require("dotenv").config();

const Parser = require("rss-parser");
const sources = require("./src/news/rssSources");

const parser = new Parser({
  timeout: 20000,
  headers: {
    "User-Agent": "LV-NEWS/1.0 News Aggregator"
  }
});

async function main() {
  console.log("\n===== RSS MEDIA DIAGNOSTICS =====");

  for (const source of sources) {
    try {
      const feed = await parser.parseURL(source.url);
      const item = feed.items?.[0];

      if (!item) {
        console.log(`\n${source.name}: MAQOLA YO'Q`);
        continue;
      }

      console.log(`\n===== ${source.name} =====`);
      console.log("Sarlavha:", item.title);
      console.log("Enclosure:", JSON.stringify(item.enclosure || null));
      console.log("Media content:", JSON.stringify(item["media:content"] || null));
      console.log("Media thumbnail:", JSON.stringify(item["media:thumbnail"] || null));

      const html = String(
        item["content:encoded"] ||
        item.content ||
        item.summary ||
        ""
      );

      console.log("HTML ichida img:", /<img\b/i.test(html));
      console.log("Video belgisi:", /video|mp4|youtube|youtu\.be/i.test(html));
    } catch (error) {
      console.log(`\n${source.name}: XATO - ${error.message}`);
    }
  }
}

main();
