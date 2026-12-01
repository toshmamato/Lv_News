const mongoose = require("mongoose");

const adminSchema = new mongoose.Schema(
  {
    telegramId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    username: {
      type: String,
      default: null,
    },
    fullName: {
      type: String,
      default: null,
    },
    role: {
      type: String,
      enum: ["owner", "admin", "editor"],
      default: "admin",
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Admin", adminSchema);
