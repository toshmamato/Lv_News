require("dotenv").config();

const mongoose = require("mongoose");
const connectDatabase = require("./src/config/database");
const News = require("./src/models/News");

async function main() {
  try {
    await connectDatabase();

    const result = await News.aggregate([
      {
        $group: {
          _id: "$source",
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      }
    ]);

    console.log("\n===== DATABASE SOURCES =====");
    console.table(result);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(console.error);
