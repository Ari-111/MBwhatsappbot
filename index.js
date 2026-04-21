'use strict';

require('dotenv').config();

const express = require('express');
const dbConnect = require('./src/utils/dbConnect');
const webhookRouter = require('./src/routes/webhook');
const logger = require('./src/utils/logger');

const app = express();
const PORT = process.env.PORT || 3002;

// Parse JSON and capture raw body for HMAC signature verification
app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);

// Health check
app.get('/health', (_req, res) => res.json({ ok: true, service: 'whatsapp-bot' }));

// Webhook routes
app.use('/webhook', webhookRouter);

// Start
(async () => {
  try {
    await dbConnect();
    app.listen(PORT, () => {
      logger.info(`WhatsApp bot listening on port ${PORT}`);
    });
  } catch (err) {
    logger.error('Failed to start server:', err);
    process.exit(1);
  }
})();
