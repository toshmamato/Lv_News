const express = require("express");
const crypto = require("crypto");
const Order = require("../models/Order");
const config = require("../config/env");
const { bot } = require("../bot/bot");
const logger = require("../utils/logger");

const router = express.Router();

function verifySignature(rawBody, signature) {
  if (!Buffer.isBuffer(rawBody) || typeof signature !== "string") {
    return false;
  }

  const received = signature.replace(/^sha256=/i, "").trim();

  if (!/^[a-f0-9]{64}$/i.test(received)) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", config.webhookSecret)
    .update(rawBody)
    .digest();

  const actual = Buffer.from(received, "hex");

  return actual.length === expected.length &&
    crypto.timingSafeEqual(actual, expected);
}

function validText(value, maxLength = 300) {
  return typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= maxLength;
}

function validateOrder(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return "Invalid JSON object";
  }

  if (!validText(data.orderId, 100)) return "Invalid orderId";
  if (!data.customer || typeof data.customer !== "object") {
    return "Customer information is required";
  }

  if (!validText(data.customer.name, 150)) return "Invalid customer name";
  if (!validText(data.customer.phone, 40)) return "Invalid customer phone";

  if (!Array.isArray(data.items) || data.items.length < 1 || data.items.length > 50) {
    return "Order must contain 1 to 50 items";
  }

  for (const item of data.items) {
    if (!item || !validText(item.name, 200)) return "Invalid item name";
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 10000) {
      return "Invalid item quantity";
    }
    if (typeof item.price !== "number" || !Number.isFinite(item.price) || item.price < 0) {
      return "Invalid item price";
    }
  }

  if (typeof data.total !== "number" || !Number.isFinite(data.total) || data.total < 0) {
    return "Invalid order total";
  }

  if (data.address != null && (typeof data.address !== "string" || data.address.length > 1000)) {
    return "Invalid address";
  }

  if (data.location != null) {
    const { latitude, longitude, mapUrl } = data.location;

    if (
      latitude != null &&
      (typeof latitude !== "number" || latitude < -90 || latitude > 90)
    ) return "Invalid latitude";

    if (
      longitude != null &&
      (typeof longitude !== "number" || longitude < -180 || longitude > 180)
    ) return "Invalid longitude";

    if (mapUrl != null && (typeof mapUrl !== "string" || mapUrl.length > 1000)) {
      return "Invalid map URL";
    }
  }

  return null;
}

function formatOrder(order) {
  const lines = [
    "🛍 YANGI L VISION BUYURTMASI",
    "",
    `Buyurtma: ${order.externalOrderId}`,
    `Mijoz: ${order.customer.name}`,
    `Telefon: ${order.customer.phone}`,
  ];

  if (order.customer.email) {
    lines.push(`Email: ${order.customer.email}`);
  }

  lines.push("", "📦 MAHSULOTLAR:");

  for (const item of order.items) {
    lines.push(
      `• ${item.name} — ${item.quantity} dona × ${item.price.toLocaleString("en-US")} ${order.currency}`
    );
  }

  lines.push(
    "",
    `💰 Jami: ${order.total.toLocaleString("en-US")} ${order.currency}`
  );

  if (order.address) {
    lines.push(`📍 Manzil: ${order.address}`);
  }

  if (order.location?.mapUrl) {
    lines.push(`Xarita: ${order.location.mapUrl}`);
  } else if (
    typeof order.location?.latitude === "number" &&
    typeof order.location?.longitude === "number"
  ) {
    lines.push(
      `Xarita: https://www.google.com/maps?q=${order.location.latitude},${order.location.longitude}`
    );
  }

  lines.push(
    "",
    `Sana: ${order.createdAt.toLocaleString("uz-UZ", { timeZone: "Asia/Tashkent" })}`
  );

  return lines.join("\n");
}

async function notifyOrderChannel(order) {
  if (!config.ordersChannelId) {
    logger.error("Orders channel ID is not configured");
    return false;
  }

  try {
    const message = formatOrder(order);

    await bot.telegram.sendMessage(
      config.ordersChannelId,
      message,
      { disable_web_page_preview: true }
    );

    order.notificationSent = true;
    await order.save();

    logger.log("Order sent to Telegram channel", {
      orderId: order.externalOrderId,
      channel: config.ordersChannelId,
    });

    return true;
  } catch (err) {
    logger.error("Order channel notification failed", err.message);
    return false;
  }
}

router.post(
  "/",
  express.raw({ type: "application/json", limit: "256kb" }),
  async (req, res) => {
    try {
      const signature = req.get("x-lvision-signature");

      if (!verifySignature(req.body, signature)) {
        return res.status(401).json({
          success: false,
          message: "Invalid webhook signature",
        });
      }

      let data;

      try {
        data = JSON.parse(req.body.toString("utf8"));
      } catch {
        return res.status(400).json({
          success: false,
          message: "Invalid JSON",
        });
      }

      const validationError = validateOrder(data);

      if (validationError) {
        return res.status(400).json({
          success: false,
          message: validationError,
        });
      }

      let order = await Order.findOne({
        externalOrderId: data.orderId,
      });

      if (!order) {
        try {
          order = await Order.create({
            externalOrderId: data.orderId,
            customer: {
              name: data.customer.name.trim(),
              phone: data.customer.phone.trim(),
              email: data.customer.email || null,
            },
            items: data.items.map((item) => ({
              productId: item.productId || null,
              name: item.name.trim(),
              quantity: item.quantity,
              price: item.price,
            })),
            total: data.total,
            currency: data.currency || "UZS",
            address: data.address || null,
            location: data.location || undefined,
            source: "L VISION",
          });
        } catch (err) {
          if (err.code !== 11000) throw err;

          order = await Order.findOne({
            externalOrderId: data.orderId,
          });
        }
      }

      if (!order) {
        throw new Error("Could not save or retrieve order");
      }

      if (!order.notificationSent) {
        await notifyOrderChannel(order);
      }

      logger.log("L VISION order received", {
        orderId: order.externalOrderId,
        notificationSent: order.notificationSent,
      });

      return res.status(200).json({
        success: true,
        orderId: order.externalOrderId,
        notificationSent: order.notificationSent,
      });
    } catch (err) {
      logger.error("Order webhook failed", err.message);

      return res.status(500).json({
        success: false,
        message: "Order processing failed",
      });
    }
  }
);

module.exports = router;

