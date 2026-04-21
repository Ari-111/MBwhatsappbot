'use strict';

const crypto = require('crypto');
const logger = require('../utils/logger');

function verifySignature(req, res, next) {
  const signature = req.headers['x-hub-signature-256'];

  if (!signature) {
    logger.warn('Missing x-hub-signature-256 header');
    return res.status(401).json({ error: 'Missing signature' });
  }

  const appSecret = process.env.META_APP_SECRET;
  if (!appSecret) {
    logger.error('META_APP_SECRET not configured');
    return res.status(500).json({ error: 'Server misconfiguration' });
  }

  const expected = crypto
    .createHmac('sha256', appSecret)
    .update(req.rawBody)
    .digest('hex');

  const provided = signature.startsWith('sha256=')
    ? signature.slice(7)
    : signature;

  const expectedBuf = Buffer.from(expected, 'hex');
  const providedBuf = Buffer.from(provided, 'hex');

  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    logger.warn('Signature mismatch — possible forged request');
    return res.status(401).json({ error: 'Invalid signature' });
  }

  next();
}

module.exports = verifySignature;
