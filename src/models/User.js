const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    telegramId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    language: {
      type: String,
      enum: ["uz", "ru", "en"],
      default: "uz"
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("User", userSchema);

