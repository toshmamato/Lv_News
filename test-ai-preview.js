require("dotenv").config();

const mongoose = require("mongoose");
const connectDatabase = require("./src/config/database");
const News = require("./src/models/News");
const { generateNewsContent } = require("./src/ai/aiService");

async function main() {
  try {
    await connectDatabase();

    const now = new Date();
    const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const news = await News.findOne({
      status: "collected",
      originalPublishedAt: { $gte: cutoff, $lte: now }
    }).sort({ originalPublishedAt: -1 });

    if (!news) {
      console.log("Oxirgi 24 soatda AI uchun mos maqola topilmadi.");
      return;
    }

    console.log("\n===== TANLANGAN MAQOLA =====");
    console.log("Manba:", news.source);
    console.log("Sarlavha:", news.title);
    console.log("Til:", news.originalLanguage || "Aniqlanmagan");
    console.log("Sana:", news.originalPublishedAt);

    console.log("\nGemini ishlayapti...");

    const result = await generateNewsContent(news);

    console.log("\n===== GEMINI NATIJASI =====");
    console.log(JSON.stringify(result, null, 2));

    console.log("\nPreview muvaffaqiyatli. Ma'lumotlar bazaga yozilmadi.");
  } catch (error) {
    console.error("AI preview xatosi:", error.message);
  } finally {
    await mongoose.disconnect();
  }
}

main();
