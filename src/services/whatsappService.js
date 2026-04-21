'use strict';

const axios = require('axios');
const logger = require('../utils/logger');

const WA_API_VERSION = 'v21.0';
const WA_CHAR_LIMIT = 4000; // WhatsApp hard limit is 4096; leave headroom

function getBaseUrl() {
  return `https://graph.facebook.com/${WA_API_VERSION}/${process.env.META_PHONE_NUMBER_ID}/messages`;
}

function getHeaders() {
  return {
    Authorization: `Bearer ${process.env.META_ACCESS_TOKEN}`,
    'Content-Type': 'application/json',
  };
}

/**
 * Splits long text into numbered parts if it exceeds WA_CHAR_LIMIT.
 */
function splitText(text) {
  if (text.length <= WA_CHAR_LIMIT) return [text];

  const parts = [];
  let remaining = text;
  while (remaining.length > 0) {
    parts.push(remaining.slice(0, WA_CHAR_LIMIT));
    remaining = remaining.slice(WA_CHAR_LIMIT);
  }
  return parts;
}

/**
 * Sends a text message to a WhatsApp phone number via Meta Cloud API.
 * Splits messages that exceed the character limit.
 */
async function sendText(phone, text) {
  const parts = splitText(text);

  for (let i = 0; i < parts.length; i++) {
    const body_text = parts.length > 1 ? `(${i + 1}/${parts.length}) ${parts[i]}` : parts[i];

    const payload = {
      messaging_product: 'whatsapp',
      to: phone,
      type: 'text',
      text: { body: body_text, preview_url: false },
    };

    try {
      await axios.post(getBaseUrl(), payload, { headers: getHeaders() });
      logger.debug(`Sent message part ${i + 1}/${parts.length} to ${phone}`);
    } catch (err) {
      logger.error(
        `Failed to send message to ${phone}:`,
        err.response?.data || err.message
      );
      throw err;
    }
  }
}

module.exports = { sendText };
