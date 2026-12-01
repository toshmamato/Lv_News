require("dotenv").config();

const db = require("./src/config/database");
const News = require("./src/models/News");

function normalizeTitle(value) {
  return value
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

(async () => {
  await db();

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const articles = await News.find({
    originalPublishedAt: { $gte: since }
  })
    .select("title source sourceUrl status originalPublishedAt")
    .lean();

  const groups = new Map();

  for (const article of articles) {
    const key = article.source + "|" + normalizeTitle(article.title);

    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(article);
  }

  const duplicates = [...groups.values()]
    .filter(group => group.length > 1);

  console.log("\n===== SAME SOURCE DUPLICATES =====");
  console.log("TEKSHIRILGAN:", articles.length);
  console.log("TAKRORIY GURUHLAR:", duplicates.length);

  for (const group of duplicates) {
    console.log("\n------------------------------");
    console.log("MANBA:", group[0].source);
    console.log("SARLAVHA:", group[0].title);
    console.log("SONI:", group.length);

    for (const item of group) {
      console.log("ID:", item._id);
      console.log("HOLAT:", item.status);
      console.log("URL:", item.sourceUrl);
      console.log("SANA:", item.originalPublishedAt);
    }
  }

  console.log("\nAUDIT TUGADI. MA'LUMOTLAR O'ZGARTIRILMADI.");

  await require("mongoose").disconnect();
})().catch(async error => {
  console.error(error);
  await require("mongoose").disconnect();
  process.exit(1);
});
