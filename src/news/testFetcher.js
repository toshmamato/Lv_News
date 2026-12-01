const connectDatabase = require("../config/database");
const mongoose = require("mongoose");
const { fetchAllNews } = require("./newsFetcher");

async function test() {
  try {
    await connectDatabase();

    console.log("\n===== RSS NEWS TEST =====\n");

    const total = await fetchAllNews();

    console.log(`\nTest finished. New articles: ${total}`);
  } catch (error) {
    console.error("RSS test failed:", error.message);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

test();