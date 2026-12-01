require("dotenv").config();

const db = require("./src/config/database");
const News = require("./src/models/News");

const STOP_WORDS = new Set([
  "the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "as",
  "is", "are", "was", "were", "with", "at", "by", "from",
  "в", "на", "и", "из", "по", "для", "с", "о", "от",
  "бу", "ва", "ҳам", "учун", "билан", "да", "ни", "нинг"
]);

function tokenize(value) {
  return [...new Set(
    value
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .split(/\s+/)
      .filter(word => word.length > 2 && !STOP_WORDS.has(word))
  )];
}

function similarity(a, b) {
  const A = new Set(tokenize(a));
  const B = new Set(tokenize(b));

  if (!A.size || !B.size) return 0;

  const common = [...A].filter(word => B.has(word)).length;
  return common / (A.size + B.size - common);
}

(async () => {
  await db();

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const articles = await News.find({
    status: { $in: ["collected", "ready", "published"] },
    originalPublishedAt: { $gte: since }
  })
    .select("title source sourceUrl originalPublishedAt status")
    .sort({ originalPublishedAt: -1 })
    .limit(500)
    .lean();

  const pairs = [];

  for (let i = 0; i < articles.length; i++) {
    for (let j = i + 1; j < articles.length; j++) {
      const score = similarity(articles[i].title, articles[j].title);

      if (score >= 0.30) {
        pairs.push({
          score,
          first: articles[i],
          second: articles[j]
        });
      }
    }
  }

  pairs.sort((a, b) => b.score - a.score);

  console.log("\n===== DUPLICATE CANDIDATES =====");
  console.log("JAMI MAQOLALAR:", articles.length);
  console.log("EHTIMOLIY JUFTLIKLAR:", pairs.length);

  for (const pair of pairs.slice(0, 30)) {
    console.log("\n------------------------------");
    console.log("O'XSHASHLIK:", (pair.score * 100).toFixed(1) + "%");
    console.log("1-MANBA:", pair.first.source);
    console.log("1-SARLAVHA:", pair.first.title);
    console.log("2-MANBA:", pair.second.source);
    console.log("2-SARLAVHA:", pair.second.title);
    console.log("1-HOLAT:", pair.first.status);
    console.log("2-HOLAT:", pair.second.status);
  }

  console.log("\n===== AUDIT TUGADI =====");
  console.log("HECH QANDAY MA'LUMOT O'ZGARTIRILMADI.");

  await require("mongoose").disconnect();
})().catch(async error => {
  console.error(error);
  await require("mongoose").disconnect();
  process.exit(1);
});
