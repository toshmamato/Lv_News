const mongoose = require("mongoose");

const newsSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    source: { type: String, required: true },
    sourceUrl: { type: String, required: true, unique: true },
    sourceId: { type: String, default: null },

    eventId: {
      type: String,
      default: null,
      index: true
    },

    eventMatchStatus: {
      type: String,
      enum: ["ungrouped", "candidate", "grouped"],
      default: "ungrouped",
      index: true
    },

    eventMatchScore: {
      type: Number,
      default: 0
    },

    country: { type: String, default: "International", index: true },
    sourceCountry: { type: String, default: "International", index: true },
    region: { type: String, default: "Global", index: true },
    originalLanguage: {
      type: String,
      enum: ["uz", "ru", "en", "other"],
      default: "en"
    },

    category: {
      type: String,
      enum: [
        "uzbekistan", "world", "politics", "technology",
        "business", "sport", "science", "other"
      ],
      default: "other"
    },

    originalText: { type: String, default: "" },

    content: {
      uz: {
        title: { type: String, default: "" },
        summary: { type: String, default: "" }
      },
      ru: {
        title: { type: String, default: "" },
        summary: { type: String, default: "" }
      },
      en: {
        title: { type: String, default: "" },
        summary: { type: String, default: "" }
      }
    },

    imageUrl: { type: String, default: null },
    videoUrl: { type: String, default: null },
    originalPublishedAt: { type: Date, default: null },
    processingAttempts: { type: Number, default: 0 },

    status: {
      type: String,
      enum: [
        "collected", "processing", "ready", "publishing",
        "published", "rejected", "failed"
      ],
      default: "collected",
      index: true
    },

    publishedAt: { type: Date, default: null },
    publishedMessageId: { type: Number, default: null },
    mediaMessageId: { type: Number, default: null },
    textMessageId: { type: Number, default: null },
    notifiedUserIds: { type: [String], default: [] }
  },
  { timestamps: true }
);

newsSchema.index({ status: 1, createdAt: -1 });
newsSchema.index({ category: 1, originalPublishedAt: -1 });
newsSchema.index({ country: 1, originalPublishedAt: -1 });

module.exports = mongoose.model("News", newsSchema);





