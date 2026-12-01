const News = require("../models/News");
const { generateNewsContent } = require("./aiService");
const logger = require("../utils/logger");

const MAX_AGE_HOURS = 24;
const MAX_ATTEMPTS = 3;
const MIN_TEXT_LENGTH = 80;
const ANNOUNCEMENT_PATTERN = /^e['’]?lon\b/i;

async function processNewsBatch(limit = 5) {
  let processed = 0;
  let failed = 0;
  let rejected = 0;

  const now = new Date();
  const cutoff = new Date(now.getTime() - MAX_AGE_HOURS * 60 * 60 * 1000);

  const invalidResult = await News.updateMany(
    {
      status: "collected",
      $or: [
        { title: ANNOUNCEMENT_PATTERN },
        {
          $and: [
            {
              $expr: {
                $lt: [
                  { $strLenCP: { $ifNull: ["$originalText", ""] } },
                  MIN_TEXT_LENGTH
                ]
              }
            },
            {
              $expr: {
                $lt: [
                  { $strLenCP: { $ifNull: ["$content.en.summary", ""] } },
                  MIN_TEXT_LENGTH
                ]
              }
            }
          ]
        }
      ]
    },
    { $set: { status: "rejected" } }
  );

  rejected += invalidResult.modifiedCount || 0;

  const expiredResult = await News.updateMany(
    {
      status: "collected",
      $or: [
        { originalPublishedAt: { $lt: cutoff } },
        { originalPublishedAt: null },
        { originalPublishedAt: { $gt: now } }
      ]
    },
    {
      $set: { status: "rejected" }
    }
  );

  rejected += expiredResult.modifiedCount || 0;

  for (let i = 0; i < limit; i++) {
    const news = await News.findOneAndUpdate(
      {
        status: "collected",
        originalPublishedAt: {
          $gte: cutoff,
          $lte: now
        },
        processingAttempts: { $lt: MAX_ATTEMPTS },
        title: { $not: ANNOUNCEMENT_PATTERN },
        $or: [
          {
            $expr: {
              $gte: [
                { $strLenCP: { $ifNull: ["$originalText", ""] } },
                MIN_TEXT_LENGTH
              ]
            }
          },
          {
            $expr: {
              $gte: [
                { $strLenCP: { $ifNull: ["$content.en.summary", ""] } },
                MIN_TEXT_LENGTH
              ]
            }
          }
        ]
      },
      {
        $set: { status: "processing" },
        $inc: { processingAttempts: 1 }
      },
      {
        new: true,
        sort: { originalPublishedAt: -1, createdAt: -1 }
      }
    );

    if (!news) break;

    try {
      const result = await generateNewsContent(news);

      news.content = {
        uz: result.uz,
        ru: result.ru,
        en: result.en
      };

      news.category = result.category;
      news.status = "ready";

      await news.save();
      processed++;

      logger.log("News processed successfully", {
        newsId: String(news._id),
        category: news.category,
        attempts: news.processingAttempts
      });
    } catch (error) {
      failed++;

      const nextStatus =
        news.processingAttempts >= MAX_ATTEMPTS
          ? "failed"
          : "collected";

      await News.updateOne(
        { _id: news._id, status: "processing" },
        { $set: { status: nextStatus } }
      );

      logger.error("News AI processing failed", {
        newsId: String(news._id),
        attempts: news.processingAttempts,
        nextStatus,
        error: error.message
      });
    }
  }

  return { processed, failed, rejected };
}

module.exports = { processNewsBatch };
