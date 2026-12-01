const express = require("express");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const orderWebhook = require("../orders/webhook");

const app = express();

app.disable("x-powered-by");
app.use(helmet());

app.get("/health", (req, res) => {
  res.json({
    success: true,
    service: "LV NEWS",
    status: "running",
    timestamp: new Date().toISOString(),
  });
});

app.use(
  "/webhooks/lvision/orders",
  rateLimit({
    windowMs: 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  }),
  orderWebhook
);

app.use((err, req, res, next) => {
  console.error("HTTP server error:", err.message);

  if (res.headersSent) {
    return next(err);
  }

  res.status(err.status || 500).json({
    success: false,
    message: err.status === 413
      ? "Request body is too large"
      : "Internal server error",
  });
});

module.exports = app;
