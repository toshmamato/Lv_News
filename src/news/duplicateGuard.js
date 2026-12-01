const News = require("../models/News");

const STOP_WORDS = new Set([
  "the", "a", "an", "and", "or", "of", "to", "in", "on", "for",
  "is", "are", "was", "were", "with", "at", "by", "from",
  "в", "на", "и", "из", "по", "для", "с", "о", "от",
  "бу", "ва", "ҳам", "учун", "билан", "да", "ни", "нинг"
]);

function normalizeTitle(value = "") {
  return String(value)
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function titleSimilarity(a, b) {
  const A = new Set(
    normalizeTitle(a).split(" ").filter(w => w.length > 2 && !STOP_WORDS.has(w))
  );

  const B = new Set(
    normalizeTitle(b).split(" ").filter(w => w.length > 2 && !STOP_WORDS.has(w))
  );

  if (!A.size || !B.size) return 0;

  const common = [...A].filter(word => B.has(word)).length;
  return common / (A.size + B.size - common);
}

async function isDuplicateTitle(sourceName, title) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const recent = await News.find({
    source: sourceName,
    originalPublishedAt: { $gte: since },
    status: { $nin: ["rejected", "failed"] }
  })
    .select("title")
    .lean();

  return recent.some(article =>
    titleSimilarity(article.title, title) >= 0.90
  );
}

module.exports = {
  normalizeTitle,
  titleSimilarity,
  isDuplicateTitle
};
