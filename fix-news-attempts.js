const connectDatabase = require("./src/config/database");
const mongoose = require("mongoose");
const News = require("./src/models/News");

async function main() {
  try {
    await connectDatabase();

    const result = await News.updateMany(
      { processingAttempts: { $exists: false } },
      { $set: { processingAttempts: 0 } }
    );

    console.log("Moslashtirilgan hujjatlar:", result.modifiedCount);

    const remaining = await News.countDocuments({
      processingAttempts: { $exists: false }
    });

    console.log("Maydoni hali yo'q hujjatlar:", remaining);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
