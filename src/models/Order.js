const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    externalOrderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    customer: {
      name: { type: String, required: true },
      phone: { type: String, required: true },
      email: { type: String, default: null },
    },
    items: [
      {
        productId: { type: String, default: null },
        name: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
        price: { type: Number, required: true, min: 0 },
      },
    ],
    total: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: "UZS",
    },
    address: {
      type: String,
      default: null,
    },
    location: {
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
      mapUrl: { type: String, default: null },
    },
    status: {
      type: String,
      enum: ["new", "confirmed", "processing", "shipped", "delivered", "cancelled"],
      default: "new",
      index: true,
    },
    source: {
      type: String,
      default: "L VISION",
    },
    notificationSent: {
      type: Boolean,
      default: false,
    },
    notifiedAdminIds: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);

orderSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Order", orderSchema);
