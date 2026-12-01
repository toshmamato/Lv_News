const News = require("../models/News");
const User = require("../models/User");
const logger = require("../utils/logger");

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

const LABELS = {
  uz: {
    heading: "YANGI YANGILIK",
    source: "Manba",
    link: "Batafsil o'qish"
  },
  ru: {
    heading: "НОВАЯ НОВОСТЬ",
    source: "Источник",
    link: "Читать подробнее"
  },
  en: {
    heading: "LATEST NEWS",
    source: "Source",
    link: "Read more"
  }
};

async function notifyUsers(bot, news) {
  const users = await User.find({
    language: { $in: ["uz", "ru", "en"] }
  }).select("telegramId language").lean();

  const alreadySent = new Set(
    (news.notifiedUserIds || []).map(String)
  );

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const user of users) {
    const telegramId = String(user.telegramId);
    const language = user.language;

    if (alreadySent.has(telegramId)) {
      skipped++;
      continue;
    }

    const content = news.content?.[language];
    const labels = LABELS[language];

    if (!content?.title || !content?.summary || !labels) {
      failed++;
      logger.error("User news notification skipped: incomplete translation", {
        newsId: String(news._id),
        language
      });
      continue;
    }

    const sourceUrl = /^https?:\/\//i.test(news.sourceUrl || "")
      ? news.sourceUrl
      : "";

    const message = [
      `💎 <b>LV NEWS | ${labels.heading}</b>`,
      "",
      `📰 <b>${escapeHtml(content.title)}</b>`,
      "",
      escapeHtml(content.summary),
      "",
      `🗞 ${labels.source}: ${escapeHtml(news.source || "LV NEWS")}`,
      sourceUrl
        ? `🔗 <a href="${escapeHtml(sourceUrl)}">${labels.link}</a>`
        : "",
      "",
      "📡 <b>LV NEWS</b>"
    ].filter(Boolean).join("\n");

    try {
      await bot.telegram.sendMessage(telegramId, message, {
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true }
      });

      await News.updateOne(
        { _id: news._id },
        { $addToSet: { notifiedUserIds: telegramId } }
      );

      alreadySent.add(telegramId);
      sent++;
    } catch (error) {
      failed++;
      logger.error("Personal news notification failed", {
        newsId: String(news._id),
        telegramId,
        error: error.message
      });
    }
  }

  const result = { sent, failed, skipped };

  logger.log("Personal news notifications completed", {
    newsId: String(news._id),
    ...result
  });

  return result;
}

module.exports = { notifyUsers };
