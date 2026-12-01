const Parser = require("rss-parser");

const parser = new Parser({
  timeout: 15000,
  headers: { "User-Agent": "LV-NEWS/1.0" }
});

const feeds = [
  { name: "Gazeta.uz", url: "https://www.gazeta.uz/ru/rss/" },
  { name: "UzNews", url: "https://uznews.uz/rss" },
  { name: "Nuz.uz", url: "https://nuz.uz/feed/" },
  { name: "UzNet Press UZ", url: "https://uznet.press/rss/today_uz.xml" },
  { name: "UzNet Press RU", url: "https://uznet.press/rss/today_ru.xml" },
  { name: "The Guardian World", url: "https://www.theguardian.com/world/rss" },
  { name: "Sky News World", url: "https://feeds.skynews.com/feeds/rss/world.xml" },
  { name: "France 24", url: "https://www.france24.com/en/rss" },
  { name: "Euronews", url: "https://www.euronews.com/rss" },
  { name: "New York Times World", url: "https://rss.nytimes.com/services/xml/rss/nyt/World.xml" },
  { name: "ABC Australia", url: "https://www.abc.net.au/news/feed/45910/rss.xml" },
  { name: "CBC Canada", url: "https://www.cbc.ca/webfeed/rss/rss-topstories" }
];

(async () => {
  const working = [];
  const failed = [];

  console.log("\n===== LV NEWS GLOBAL RSS TEST =====\n");

  for (const feed of feeds) {
    try {
      const result = await parser.parseURL(feed.url);
      const count = result.items?.length || 0;

      if (count > 0) {
        working.push({ name: feed.name, url: feed.url, count });
        console.log(`[OK] ${feed.name}: ${count} ta maqola`);
      } else {
        failed.push(feed.name);
        console.log(`[EMPTY] ${feed.name}: maqola topilmadi`);
      }
    } catch (error) {
      failed.push(feed.name);
      console.log(`[ERROR] ${feed.name}: ${error.message}`);
    }
  }

  console.log("\n===== NATIJA =====");
  console.log("Ishlaydigan manbalar:", working.length);
  console.log("Xato yoki bo'sh manbalar:", failed.length);

  console.log("\n===== ISHLAYDIGAN MANBALAR =====");
  console.log(JSON.stringify(working, null, 2));

  console.log("\n===== TEKSHIRISH TUGADI =====");
})();
