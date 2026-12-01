require("dotenv").config();

const mongoose = require("mongoose");
const connectDatabase = require("../config/database");
const News = require("../models/News");
const { processNewsBatch } = require("./newsProcessor");

async function test() {
  try {
    await connectDatabase();

    console.log("\n===== LV NEWS AI PROCESSOR =====\n");

    const before = await News.countDocuments({ status: "collected" });
    console.log("AI kutayotgan yangiliklar:", before);

    const result = await processNewsBatch(5);

    const ready = await News.countDocuments({ status: "ready" });
    const remaining = await News.countDocuments({ status: "collected" });

    console.log("\n===== NATIJA =====");
    console.log("Muvaffaqiyatli:", result.processed);
    console.log("Xatolik:", result.failed);
    console.log("Tayyor yangiliklar jami:", ready);
    console.log("Qolgan yangiliklar:", remaining);
  } catch (error) {
    console.error("AI test xatosi:", error.message);
  } finally {
    await mongoose.disconnect();
  }
}

test();
