const Parser = require("rss-parser");
const axios = require("axios");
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


function decodeHtmlEntities(value = "") {
  const entities = {
    amp: 38, nbsp: 32, quot: 34, apos: 39,
    lt: 60, gt: 62, ouml: 246, uuml: 252,
    auml: 228, euml: 235, ccedil: 231,
    rsquo: 8217, lsquo: 8216, rdquo: 8221,
    ldquo: 8220, mdash: 8212, ndash: 8211,
    hellip: 8230
  };

  return String(value).replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (match, entity) => {
      if (entity[0] === "#") {
        const number = entity[1].toLowerCase() === "x"
          ? parseInt(entity.slice(2), 16)
          : Number(entity.slice(1));

        try {
          return String.fromCodePoint(number);
        } catch {
          return match;
        }
      }

      const code = entities[entity.toLowerCase()];
      return code === undefined ? match : String.fromCodePoint(code);
    }
  );
}

function isAnnouncement(title = "") {
  return /^e['\u2019\u0060]?lon\b/i.test(String(title).trim());
}

async function fetchArticleText(url) {
  try {
    const response = await axios.get(url, {
      timeout: 15000,
      maxContentLength: 5 * 1024 * 1024,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": "uz,ru,en;q=0.9"
      }
    });

    const html = String(response.data || "");
    const payloads = [];
    const regex = /self\.__next_f\.push\(\[1,("(?:\\.|[^"\\])*")\]\)/g;

    let match;

    while ((match = regex.exec(html)) !== null) {
      try {
        payloads.push(JSON.parse(match[1]));
      } catch {}
    }

    const serialized = payloads.join("\n");

    const paragraphs = [
      ...serialized.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)
    ]
      .map(item => cleanText(item[1]))
      .filter(text => text.length > 30);

    const result = paragraphs.join("\n\n").trim();

    return result.length >= 80 ? result.slice(0, 12000) : "";
  } catch (error) {
    logger.warn("Article page extraction failed", {
      url,
      error: error.message
    });

    return "";
  }
}

function cleanText(text = "") {
  return decodeHtmlEntities(
    String(text).replace(/<[^>]*>/g, " ")
  ).replace(/\s+/g, " ").trim();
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

      let originalText = cleanText(
        item["content:encoded"] ||
        item.content ||
        item.summary ||
        item.contentSnippet ||
        ""
      ).slice(0, 12000);

      if (
        originalText.length < 250 &&
        new URL(entry.sourceUrl).hostname.toLowerCase() === "gov.uz"
      ) {
        const pageText = await fetchArticleText(entry.sourceUrl);

        if (pageText.length > originalText.length) {
          originalText = pageText;
        }
      }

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

          status: isAnnouncement(entry.title) ? "rejected" : "collected",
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
  fetchArticleText,
  getMedia,
  validUrl,
  isVideoUrl,
  isImageUrl
};


