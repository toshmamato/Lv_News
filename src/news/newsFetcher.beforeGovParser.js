const Parser = require("rss-parser");
const News = require("../models/News");
const rssSources = require("./rssSources");
const logger = require("../utils/logger");
const { isDuplicateTitle } = require("./duplicateGuard");

const parser = new Parser({
  timeout: 25000,
  headers: {
    "User-Agent": "LV-NEWS/1.0 News Aggregator"
  }
});

function cleanText(text = "") {
  return String(text)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, " ")
    .trim();
}

function validUrl(value) {
  if (!value || typeof value !== "string") return null;

  try {
    const url = new URL(value.trim());

    if (!["http:", "https:"].includes(url.protocol)) return null;

    if (/tracking|pixel|1x1|spacer|placeholder/i.test(url.href)) {
      return null;
    }

    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}

function isVideoUrl(url) {
  return /\.(mp4|mov|webm|m4v|avi)(\?.*)?$/i.test(url || "");
}

function isImageUrl(url) {
  return /\.(jpg|jpeg|png|webp|gif)(\?.*)?$/i.test(url || "");
}

function getPublishedDate(item) {
  const value = item.isoDate || item.pubDate || item.date;

  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function getImageFromHtml(html) {
  const tags = String(html).match(/<img\b[^>]*>/gi) || [];

  for (const tag of tags) {
    const matches = [
      tag.match(/\bdata-src\s*=\s*["']([^"']+)["']/i),
      tag.match(/\bdata-original\s*=\s*["']([^"']+)["']/i),
      tag.match(/\bsrc\s*=\s*["']([^"']+)["']/i),
      tag.match(/\bsrcset\s*=\s*["']([^"']+)["']/i)
    ];

    for (const match of matches) {
      if (!match) continue;

      const candidate = match[1]
        .split(",")[0]
        .trim()
        .split(/\s+/)[0];

      const url = validUrl(candidate);

      if (url && !isVideoUrl(url)) {
        return url;
      }
    }
  }

  return null;
}

function getMedia(item) {
  let imageUrl = null;
  let videoUrl = null;

  const enclosures = [
    item.enclosure,
    ...(Array.isArray(item.enclosures) ? item.enclosures : [])
  ].filter(Boolean);

  for (const enclosure of enclosures) {
    const url = validUrl(enclosure.url);
    const type = String(enclosure.type || "").toLowerCase();

    if (!url) continue;

    if (type.startsWith("video/") || isVideoUrl(url)) {
      if (!/\.m3u8(\?.*)?$/i.test(url)) {
        videoUrl ||= url;
      }
    } else if (type.startsWith("image/") || isImageUrl(url)) {
      imageUrl ||= url;
    }
  }

  const mediaItems = [
    item["media:content"],
    item["media:thumbnail"]
  ].flat().filter(Boolean);

  for (const media of mediaItems) {
    const url = validUrl(media.url || media.$?.url);
    const type = String(media.type || media.$?.type || "").toLowerCase();

    if (!url) continue;

    if (type.startsWith("video/") || isVideoUrl(url)) {
      if (!/\.m3u8(\?.*)?$/i.test(url)) {
        videoUrl ||= url;
      }
    } else if (type.startsWith("image/") || isImageUrl(url)) {
      imageUrl ||= url;
    }
  }

  const html = String(
    item["content:encoded"] ||
    item.content ||
    item.summary ||
    ""
  );

  if (!imageUrl) {
    imageUrl = getImageFromHtml(html);
  }

  return { imageUrl, videoUrl };
}

async function fetchFromSource(source) {
  try {
    const feed = await parser.parseURL(source.url);
    const items = [...(feed.items || [])];

    items.sort((a, b) => {
      const dateA = getPublishedDate(a)?.getTime() || 0;
      const dateB = getPublishedDate(b)?.getTime() || 0;
      return dateB - dateA;
    });

    const maxItems = Math.max(
      1,
      Math.min(Number(source.maxItems) || 20, 100)
    );

    const selectedItems = items.slice(0, maxItems);

    const candidates = selectedItems
      .map(item => ({
        item,
        title: cleanText(item.title || ""),
        sourceUrl: validUrl(item.link)
      }))
      .filter(entry => entry.title && entry.sourceUrl);

    const existing = await News.find({
      sourceUrl: {
        $in: candidates.map(entry => entry.sourceUrl)
      }
    }).select("sourceUrl").lean();

    const existingUrls = new Set(existing.map(news => news.sourceUrl));

    let collected = 0;
    let skipped = 0;
    let errors = 0;
    let imagesFound = 0;
    let videosFound = 0;

    for (const entry of candidates) {
      if (existingUrls.has(entry.sourceUrl)) {
        skipped++;
        continue;
      }

      if (await isDuplicateTitle(source.name, entry.title)) {
        skipped++;
        continue;
      }

      const item = entry.item;

      const originalText = cleanText(
        item["content:encoded"] ||
        item.content ||
        item.summary ||
        item.contentSnippet ||
        ""
      ).slice(0, 12000);

      const description = originalText;

      const { imageUrl, videoUrl } = getMedia(item);

      try {
        await News.create({
          title: entry.title,
          source: source.name,
          sourceUrl: entry.sourceUrl,
          sourceId: item.guid || null,

          country: source.country || "International",
          sourceCountry: source.country || "International",
          region: source.region || "Global",

          originalLanguage: ["uz", "ru", "en"].includes(source.language)
            ? source.language
            : "other",

          category: source.category || "other",

          imageUrl,
          videoUrl,

          originalPublishedAt: getPublishedDate(item),

          originalText,

          content: {
            en: {
              title: entry.title,
              summary: description
            },
            uz: { title: "", summary: "" },
            ru: { title: "", summary: "" }
          },

          status: "collected",
          processingAttempts: 0
        });

        existingUrls.add(entry.sourceUrl);
        collected++;

        if (imageUrl) imagesFound++;
        if (videoUrl) videosFound++;
      } catch (error) {
        errors++;

        if (error.code !== 11000) {
          logger.error(
            `News save failed: ${source.name}`,
            error.message
          );
        }
      }
    }

    const result = {
      source: source.name,
      collected,
      skipped,
      errors,
      imagesFound,
      videosFound,
      checked: selectedItems.length,
      available: items.length
    };

    logger.log("RSS source processed", result);

    return collected;
  } catch (error) {
    logger.error(`RSS source failed: ${source.name}`, error.message);
    return 0;
  }
}

async function fetchAllNews() {
  let total = 0;
  let successfulSources = 0;
  let failedSources = 0;

  for (const source of rssSources) {
    const collected = await fetchFromSource(source);
    total += collected;

    if (collected > 0) {
      successfulSources++;
    }
  }

  logger.log("RSS collection completed", {
    totalCollected: total,
    sourceCount: rssSources.length,
    successfulSources,
    failedSources
  });

  return total;
}

module.exports = {
  fetchAllNews,
  fetchFromSource,
  getMedia,
  validUrl,
  isVideoUrl,
  isImageUrl
};


