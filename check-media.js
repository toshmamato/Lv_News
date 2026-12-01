require("dotenv").config();

const mongoose = require("mongoose");
const News = require("./src/models/News");

async function checkMedia() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const total = await News.countDocuments();
    const images = await News.countDocuments({
      imageUrl: { $type: "string", $ne: "" }
    });
    const videos = await News.countDocuments({
      videoUrl: { $type: "string", $ne: "" }
    });

    console.log("\n===== LV NEWS MEDIA CHECK =====");
    console.log("Jami yangiliklar:", total);
    console.log("Rasmli yangiliklar:", images);
    console.log("Videoli yangiliklar:", videos);
  } catch (error) {
    console.error("XATO:", error.message);
  } finally {
    await mongoose.disconnect();
  }
}

checkMedia();
