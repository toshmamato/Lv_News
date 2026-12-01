const News = require("../models/News");
const config = require("../config/env");
const logger = require("../utils/logger");
const { bot } = require("../bot/bot");
const { notifyUsers } = require("./userNewsNotifier");

const MAX_AGE_HOURS = 24;

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function isDefinitiveTelegramError(error) {
  return Number.isInteger(error?.response?.error_code);
}

function categoryHashtag(category) {
  const tags = {
    uzbekistan: "#Uzbekistan",
    world: "#WorldNews",
    politics: "#Politics",
    technology: "#Technology",
    business: "#Business",
    sport: "#Sport",
    science: "#Science",
    other: "#News"
  };

  return tags[category] || "#News";
}

function buildPost(news) {
  const uz = news.content?.uz || {};
  const ru = news.content?.ru || {};
  const en = news.content?.en || {};

  const sourceUrl = /^https?:\/\//i.test(news.sourceUrl || "")
    ? news.sourceUrl
    : "";

  return [
    "💎 <b>LV NEWS | PREMIUM</b>",
    "",
    `🌍 <b>${escapeHtml(uz.title)}</b>`,
    escapeHtml(uz.summary),
    "",
    `🇷🇺 <b>${escapeHtml(ru.title)}</b>`,
    escapeHtml(ru.summary),
    "",
    `🇬🇧 <b>${escapeHtml(en.title)}</b>`,
    escapeHtml(en.summary),
    "",
    "━━━━━━━━━━━━━━━━",
    `📰 Манба / Источник / Source: ${escapeHtml(news.source)}`,
    sourceUrl
      ? `🔗 <a href="${escapeHtml(sourceUrl)}">Asl maqola / Оригинал / Original</a>`
      : "",
    `${categoryHashtag(news.category)} #LVNEWS`,
    "🌐 <b>LV NEWS — WORLD MEDIA</b>"
  ].filter(Boolean).join("\n");
}

async function sendMedia(news, markAttempted) {
  const caption = `💎 LV NEWS | PREMIUM\n\n${escapeHtml(news.content?.uz?.title || news.title)}`;

  if (news.videoUrl) {
    try {
      markAttempted();

      return await bot.telegram.sendVideo(
        config.newsChannelId,
        news.videoUrl,
        { caption, parse_mode: "HTML" }
      );
    } catch (error) {
      if (!isDefinitiveTelegramError(error)) {
        throw error;
      }

      logger.error("Video rejected by Telegram; trying image", error.message);
    }
  }

  if (news.imageUrl) {
    try {
      markAttempted();

      return await bot.telegram.sendPhoto(
        config.newsChannelId,
        news.imageUrl,
        { caption, parse_mode: "HTML" }
      );
    } catch (error) {
      if (!isDefinitiveTelegramError(error)) {
        throw error;
      }

      logger.error("Image rejected by Telegram; continuing with text", error.message);
    }
  }

  return null;
}

async function publishNewsBatch(limit = 5) {
  let published = 0;
  let failed = 0;
  let mediaFailed = 0;
  let skipped = 0;

  const now = new Date();
  const cutoff = new Date(now.getTime() - MAX_AGE_HOURS * 60 * 60 * 1000);

  for (let i = 0; i < limit; i++) {
    const news = await News.findOneAndUpdate(
      {
        status: "ready",
        originalPublishedAt: {
          $gte: cutoff,
          $lte: now
        }
      },
      { $set: { status: "publishing" } },
      {
        new: true,
        sort: { originalPublishedAt: -1, createdAt: -1 }
      }
    );

    if (!news) break;

    let deliveryAttempted = false;

    const markAttempted = () => {
      deliveryAttempted = true;
    };

    try {
      if (
        !news.content?.uz?.title ||
        !news.content?.uz?.summary ||
        !news.content?.ru?.title ||
        !news.content?.ru?.summary ||
        !news.content?.en?.title ||
        !news.content?.en?.summary
      ) {
        throw new Error("Uch tildagi sarlavha yoki matn to'liq emas");
      }

      if (!news.mediaMessageId && (news.videoUrl || news.imageUrl)) {
        const mediaMessage = await sendMedia(news, markAttempted);

        if (mediaMessage?.message_id) {
          news.mediaMessageId = mediaMessage.message_id;
          await news.save();
        } else {
          mediaFailed++;
        }
      }

      if (!news.textMessageId) {
        markAttempted();

        const textMessage = await bot.telegram.sendMessage(
          config.newsChannelId,
          buildPost(news),
          {
            parse_mode: "HTML",
            link_preview_options: { is_disabled: true }
          }
        );

        news.textMessageId = textMessage.message_id;
        await news.save();
      }

      news.status = "published";
      news.publishedAt = new Date();
      news.publishedMessageId =
        news.mediaMessageId || news.textMessageId;

      await news.save();

      published++;

      try {
        await notifyUsers(bot, news);
      } catch (notificationError) {
        logger.error("Personal notifications failed", {
          newsId: String(news._id),
          error: notificationError.message
        });
      }

      logger.log("News automatically published", {
        newsId: String(news._id),
        mediaMessageId: news.mediaMessageId,
        textMessageId: news.textMessageId
      });
    } catch (error) {
      failed++;

      const alreadySent =
        Boolean(news.mediaMessageId) ||
        Boolean(news.textMessageId);

      const uncertainDelivery =
        deliveryAttempted &&
        !isDefinitiveTelegramError(error);

      if (alreadySent || uncertainDelivery) {
        logger.error("Publishing needs manual delivery check", {
          newsId: String(news._id),
          mediaMessageId: news.mediaMessageId,
          textMessageId: news.textMessageId,
          error: error.message
        });
      } else {
        await News.updateOne(
          { _id: news._id, status: "publishing" },
          { $set: { status: "ready" } }
        );

        logger.error("News publishing failed; returned to ready", {
          newsId: String(news._id),
          error: error.message
        });
      }
    }
  }

  const result = { published, failed, mediaFailed, skipped };

  logger.log("Automatic publishing batch completed", result);

  return result;
}

module.exports = { publishNewsBatch };

