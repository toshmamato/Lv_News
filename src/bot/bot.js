const { Telegraf, Markup } = require("telegraf");
const config = require("../config/env");
const logger = require("../utils/logger");
const News = require("../models/News");
const User = require("../models/User");
const { notifyUsers } = require("../news/userNewsNotifier");

const bot = new Telegraf(config.botToken);

function isAdmin(ctx) {
  return config.adminIds.includes(String(ctx.from?.id));
}

function isPrivate(ctx) {
  return ctx.chat?.type === "private";
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function createNewsPost(news) {
  const sourceUrl = /^https?:\/\//i.test(news.sourceUrl || "")
    ? news.sourceUrl
    : null;

  const sourceLink = sourceUrl
    ? `🔗 <a href="${escapeHtml(sourceUrl)}">Asl maqolani o'qish</a>`
    : "";

  return (
    `🌍 <b>${escapeHtml(news.content.uz.title)}</b>\n\n` +
    `${escapeHtml(news.content.uz.summary)}\n\n` +
    `🇷🇺 <b>${escapeHtml(news.content.ru.title)}</b>\n\n` +
    `${escapeHtml(news.content.ru.summary)}\n\n` +
    `🇬🇧 <b>${escapeHtml(news.content.en.title)}</b>\n\n` +
    `${escapeHtml(news.content.en.summary)}\n\n` +
    `━━━━━━━━━━━━━━\n` +
    `📰 Manba: ${escapeHtml(news.source)}\n` +
    `${sourceLink}\n` +
    `📡 LV NEWS`
  );
}

const LANGUAGES = {
  uz: {
    welcome: "Assalomu alaykum! LV NEWS rasmiy botiga xush kelibsiz.",
    channel: "Yangiliklar kanalimiz:"
  },
  ru: {
    welcome: "Здравствуйте! Добро пожаловать в официальный бот LV NEWS.",
    channel: "Наш новостной канал:"
  },
  en: {
    welcome: "Hello! Welcome to the official LV NEWS bot.",
    channel: "Our news channel:"
  }
};

function languageKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback("🇺🇿 O‘zbekcha", "lang_uz"),
      Markup.button.callback("🇷🇺 Русский", "lang_ru")
    ],
    [
      Markup.button.callback("🇬🇧 English", "lang_en")
    ]
  ]);
}

function channelKeyboard(language) {
  const labels = {
    uz: "📢 Kanalga qo‘shilish",
    ru: "📢 Перейти в канал",
    en: "📢 Join the channel"
  };

  return Markup.inlineKeyboard([
    [
      Markup.button.url(
        labels[language] || labels.uz,
        "https://t.me/Lv_News_Official"
      )
    ]
  ]);
}

bot.start(async (ctx) => {
  if (!isPrivate(ctx)) return;

  const user = await User.findOne({
    telegramId: String(ctx.from.id)
  });

  if (user && LANGUAGES[user.language]) {
    const lang = LANGUAGES[user.language];

    const commands = isAdmin(ctx)
      ? "/admin — Admin panel\n/status — System status\n/pending — Pending news\n/post Matn — Send a post\n/language — Change language"
      : "/language — Change language";

    return ctx.reply(
      `${lang.welcome}\n\n${lang.channel} @Lv_News_Official\n\n${commands}`,
      channelKeyboard(user.language)
    );
  }

  await ctx.reply(
    "🌍 LV NEWS\n\nTilni tanlang / Выберите язык / Choose your language:",
    languageKeyboard()
  );
});

for (const language of ["uz", "ru", "en"]) {
  bot.action(`lang_${language}`, async (ctx) => {
    if (!isPrivate(ctx)) {
      return ctx.answerCbQuery();
    }

    try {
      await User.findOneAndUpdate(
        { telegramId: String(ctx.from.id) },
        { $set: { language } },
        { upsert: true, returnDocument: "after" }
      );

      const selected = LANGUAGES[language];

      await ctx.answerCbQuery("Til saqlandi!");

      const adminCommands = {
        uz: "/admin — Admin panel\n/status — Tizim holati\n/pending — Tasdiqlash navbati\n/post Matn — Kanalga post yuborish\n/language — Tilni o‘zgartirish",
        ru: "/admin — Панель администратора\n/status — Статус системы\n/pending — Очередь новостей\n/post Текст — Отправить публикацию\n/language — Изменить язык",
        en: "/admin — Admin panel\n/status — System status\n/pending — Pending news\n/post Text — Publish a post\n/language — Change language"
      };

      const regularCommands = {
        uz: "/language — Tilni o‘zgartirish",
        ru: "/language — Изменить язык",
        en: "/language — Change language"
      };

      const commands = isAdmin(ctx)
        ? adminCommands[language]
        : regularCommands[language];

      await ctx.editMessageText(
        `${selected.welcome}\n\n${selected.channel} @Lv_News_Official\n\n${commands}`,
        channelKeyboard(language)
      );
    } catch (error) {
      logger.error("Language selection failed", error.message);
      await ctx.answerCbQuery("Xatolik yuz berdi. Qayta urinib ko‘ring.");
    }
  });
}

bot.command("language", async (ctx) => {
  if (!isPrivate(ctx)) return;

  await ctx.reply(
    "🌍 Tilni tanlang / Выберите язык / Choose your language:",
    languageKeyboard()
  );
});

bot.command("admin", async (ctx) => {
  if (!isPrivate(ctx) || !isAdmin(ctx)) {
    return ctx.reply("Bu buyruq faqat adminlar uchun.");
  }

  await ctx.reply(
    "LV NEWS — ADMIN PANEL\n\nKerakli bo'limni tanlang:",
    Markup.inlineKeyboard([
      [Markup.button.callback("📊 Tizim holati", "admin_status")],
      [Markup.button.callback("📰 Yangiliklarni ko'rish", "admin_pending")],
      [Markup.button.callback("📢 Post yuborish yo'riqnomasi", "admin_post_help")]
    ])
  );
});

bot.command("status", async (ctx) => {
  if (!isPrivate(ctx) || !isAdmin(ctx)) {
    return ctx.reply("Ruxsat berilmagan.");
  }

  const mongoose = require("mongoose");

  const dbStatus = mongoose.connection.readyState === 1
    ? "Ulangan"
    : "Ulanmagan";

  const statuses = [
    "collected",
    "processing",
    "ready",
    "publishing",
    "published",
    "rejected",
    "failed"
  ];

  const counts = await News.aggregate([
    { $match: { status: { $in: statuses } } },
    { $group: { _id: "$status", count: { $sum: 1 } } }
  ]);

  const stats = Object.fromEntries(
    counts.map((item) => [item._id, item.count])
  );

  const count = (status) => stats[status] || 0;

  await ctx.reply(
    "?? <b>LV NEWS SYSTEM STATUS</b>\n\n" +
    "?? Telegram bot: Ishlayapti\n" +
    "?? MongoDB: " + dbStatus + "\n" +
    "?? News channel: " + escapeHtml(config.newsChannelId) + "\n\n" +
    "?? Yig'ilgan: " + count("collected") + "\n" +
    "?? AI ishlayapti: " + count("processing") + "\n" +
    "??? Tasdiqlash kutilmoqda: " + count("ready") + "\n" +
    "?? Nashr jarayonida: " + count("publishing") + "\n" +
    "? Nashr qilingan: " + count("published") + "\n" +
    "? Rad etilgan: " + count("rejected") + "\n" +
    "?? Xatolik: " + count("failed"),
    { parse_mode: "HTML" }
  );
});
bot.command("pending", async (ctx) => {
  if (!isPrivate(ctx) || !isAdmin(ctx)) {
    return ctx.reply("Ruxsat berilmagan.");
  }

  const total = await News.countDocuments({ status: "ready" });

  if (!total) {
    return ctx.reply("Tasdiqlash uchun tayyor yangilik yo'q.");
  }

  const newsList = await News.find({ status: "ready" })
    .sort({ originalPublishedAt: -1, createdAt: -1 })
    .limit(5);

  await ctx.reply(`📋 Tasdiqlash navbatida: ${total} ta\n\nQuyida dastlabki ${newsList.length} ta yangilik:`);

  for (const news of newsList) {
    await ctx.reply(
      `📰 <b>${escapeHtml(news.content.uz.title)}</b>\n\n` +
      `${escapeHtml(news.content.uz.summary)}\n\n` +
      `🇷🇺 ${escapeHtml(news.content.ru.title)}\n\n` +
      `🇬🇧 ${escapeHtml(news.content.en.title)}\n\n` +
      `📰 Manba: ${escapeHtml(news.source)}`,
      {
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [[
            {
              text: "✅ Tasdiqlash va kanalga chiqarish",
              callback_data: `publish_news_${news._id}`
            }
          ], [
            {
              text: "❌ Rad etish",
              callback_data: `reject_news_${news._id}`
            }
          ]]
        }
      }
    );
  }
});

bot.action("admin_pending", async (ctx) => {
  if (!isPrivate(ctx) || !isAdmin(ctx)) {
    return ctx.answerCbQuery("Ruxsat berilmagan.");
  }

  await ctx.answerCbQuery();
  await ctx.reply("Tayyor yangiliklarni ko'rish uchun /pending buyrug'ini yuboring.");
});

bot.action(/^publish_news_([a-f0-9]{24})$/, async (ctx) => {
  if (!isPrivate(ctx) || !isAdmin(ctx)) {
    return ctx.answerCbQuery("Ruxsat berilmagan.");
  }

  const newsId = ctx.match[1];

  const news = await News.findOneAndUpdate(
    { _id: newsId, status: "ready" },
    { $set: { status: "publishing" } },
    { new: true }
  );

  if (!news) {
    return ctx.answerCbQuery("Bu yangilik allaqachon ko'rib chiqilgan.");
  }

  try {
    if (
      !news.content?.uz?.title ||
      !news.content?.uz?.summary ||
      !news.content?.ru?.title ||
      !news.content?.ru?.summary ||
      !news.content?.en?.title ||
      !news.content?.en?.summary
    ) {
      throw new Error("Uch tildagi yangilik matni to'liq emas.");
    }

    if (!news.mediaMessageId && (news.videoUrl || news.imageUrl)) {
      let mediaMessage = null;

      if (news.videoUrl) {
        try {
          mediaMessage = await ctx.telegram.sendVideo(
            config.newsChannelId,
            news.videoUrl
          );
        } catch (error) {
          logger.error("Video sending failed", error.message);
        }
      }

      if (!mediaMessage && news.imageUrl) {
        try {
          mediaMessage = await ctx.telegram.sendPhoto(
            config.newsChannelId,
            news.imageUrl
          );
        } catch (error) {
          logger.error("Image sending failed", error.message);
        }
      }

      if (mediaMessage?.message_id) {
        news.mediaMessageId = mediaMessage.message_id;

        await News.updateOne(
          { _id: news._id, status: "publishing" },
          { $set: { mediaMessageId: mediaMessage.message_id } }
        );
      }
    }

    if (!news.textMessageId) {
      const sent = await ctx.telegram.sendMessage(
        config.newsChannelId,
        createNewsPost(news),
        {
          parse_mode: "HTML",
          link_preview_options: { is_disabled: true }
        }
      );

      news.textMessageId = sent.message_id;

      await News.updateOne(
        { _id: news._id, status: "publishing" },
        { $set: { textMessageId: sent.message_id } }
      );
    }

    const publishedMessageId =
      news.mediaMessageId || news.textMessageId;

    const result = await News.updateOne(
      { _id: news._id, status: "publishing" },
      {
        $set: {
          status: "published",
          publishedAt: new Date(),
          publishedMessageId
        }
      }
    );

    if (!result.modifiedCount) {
      throw new Error("Yangilik holatini published qilib saqlab bo'lmadi.");
    }

    try {
      await notifyUsers(bot, news);
    } catch (notificationError) {
      logger.error("Admin personal notifications failed", {
        newsId: String(news._id),
        error: notificationError.message
      });
    }

    await ctx.answerCbQuery("Yangilik kanalga joylandi!");

    await ctx.editMessageReplyMarkup({
      inline_keyboard: []
    });

    await ctx.reply(
      "Yangilik muvaffaqiyatli e'lon qilindi.\nID: " + news._id
    );

    logger.log("News published by admin", {
      newsId: String(news._id),
      mediaMessageId: news.mediaMessageId,
      textMessageId: news.textMessageId,
      adminId: ctx.from.id
    });

  } catch (error) {
    const telegramMessageSent =
      Boolean(news.mediaMessageId || news.textMessageId);

    if (telegramMessageSent) {
      logger.error("Publishing needs manual recovery", {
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

      logger.error("Admin publishing failed", {
        newsId: String(news._id),
        error: error.message
      });
    }

    await ctx.answerCbQuery("Nashr jarayonida xatolik yuz berdi.");

    await ctx.reply(
      telegramMessageSent
        ? "?? Telegram'ga xabar yuborilgan. Takroriy post chiqmasligi uchun maqola publishing holatida qoldi. Admin tekshiruvi kerak.\nID: " + news._id
        : "? Yangilik yuborilmadi. Xatolik: " + error.message
    );
  }
});
bot.action(/^reject_news_([a-f0-9]{24})$/, async (ctx) => {
  if (!isPrivate(ctx) || !isAdmin(ctx)) {
    return ctx.answerCbQuery("Ruxsat berilmagan.");
  }

  const news = await News.findOneAndUpdate(
    { _id: ctx.match[1], status: "ready" },
    { $set: { status: "rejected" } },
    { returnDocument: "after" }
  );

  if (!news) {
    return ctx.answerCbQuery("Bu yangilik allaqachon ko'rib chiqilgan.");
  }

  await ctx.answerCbQuery("Yangilik rad etildi.");
  await ctx.editMessageReplyMarkup({ inline_keyboard: [] });
  await ctx.reply(`❌ Yangilik rad etildi.\nID: ${news._id}`);

  logger.log("News rejected", { newsId: String(news._id) });
});

bot.command("post", async (ctx) => {
  if (!isPrivate(ctx) || !isAdmin(ctx)) {
    return ctx.reply("Ruxsat berilmagan.");
  }

  if (!config.ownChannelId) {
    return ctx.reply(
      "Ikkinchi kanal sozlanmagan. OWN_CHANNEL_ID qiymatini .env faylida to'ldiring."
    );
  }

  const text = ctx.message.text.replace(/^\/post(?:@\w+)?\s*/i, "").trim();

  if (!text) {
    return ctx.reply("Masalan:\n/post Bugungi muhim yangiliklar!");
  }

  try {
    const sent = await ctx.telegram.sendMessage(config.ownChannelId, text, {
      link_preview_options: { is_disabled: false }
    });

    logger.log("Admin channel post published", {
      messageId: sent.message_id,
      adminId: ctx.from.id
    });

    await ctx.reply("Post kanalga muvaffaqiyatli joylandi.");
  } catch (error) {
    logger.error("Channel publishing failed", error.message);
    await ctx.reply("Post yuborilmadi. Bot kanal administratori ekanini tekshiring.");
  }
});

bot.action("admin_status", async (ctx) => {
  if (!isPrivate(ctx) || !isAdmin(ctx)) {
    return ctx.answerCbQuery("Ruxsat berilmagan.");
  }

  await ctx.answerCbQuery();
  await ctx.reply("Tizim holatini ko'rish uchun /status buyrug'ini yuboring.");
});

bot.action("admin_post_help", async (ctx) => {
  if (!isPrivate(ctx) || !isAdmin(ctx)) {
    return ctx.answerCbQuery("Ruxsat berilmagan.");
  }

  await ctx.answerCbQuery();
  await ctx.reply("Kanalga post yuborish:\n\n/post Post matni");
});

bot.on("message", async (ctx) => {
  const chat = ctx.chat;

  if (!chat || !["group", "supergroup"].includes(chat.type)) {
    return;
  }

  logger.log("Forum topic diagnostic", {
    chatId: chat.id,
    chatTitle: chat.title || null,
    messageId: ctx.message.message_id,
    messageThreadId: ctx.message.message_thread_id ?? null,
    text: ctx.message.text || null
  });
});
bot.catch((err, ctx) => {
  logger.error(`Telegram update error: ${ctx.updateType}`, err.message);
});

async function startBot() {
  await bot.telegram.setMyCommands([
    { command: "start", description: "Botni ishga tushirish" },
    { command: "language", description: "Tilni o'zgartirish" },
    { command: "admin", description: "Admin panel" },
    { command: "status", description: "Tizim holati" },
    { command: "pending", description: "Tasdiqlash navbati" },
    { command: "post", description: "Kanalga post yuborish" }
  ]);

  bot.launch().catch((err) => {
    logger.error("Telegram bot launch failed", err.message);
  });

  logger.log("LV NEWS Telegram bot launch requested");
}

module.exports = { bot, startBot };











