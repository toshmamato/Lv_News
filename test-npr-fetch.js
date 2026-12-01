require("dotenv").config();

const connectDatabase = require("./src/config/database");
const mongoose = require("mongoose");
const { fetchFromSource } = require("./src/news/newsFetcher");
const sources = require("./src/news/rssSources");

(async () => {
  try {
    await connectDatabase();

    const source = sources.find(s => s.name === "NPR News");

    if (!source) {
      throw new Error("NPR News manbasi topilmadi");
    }

    console.log("NPR RSS media yig'ish boshlandi...");

    const result = await fetchFromSource(source);

    console.log("Yangi saqlangan yangiliklar:", result);
  } catch (error) {
    console.error("TEST XATOSI:", error.message);
  } finally {
    await mongoose.disconnect();
    console.log("MongoDB ulanishi yopildi.");
  }
})();
