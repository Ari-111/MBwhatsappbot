'use strict';

/**
 * Parses the Meta Cloud API webhook payload.
 * Returns null for non-message events (delivery receipts, read receipts, etc.)
 * Returns { phone, text, wa_message_id, timestamp, profileName } for user text messages.
 */
function extractMessage(body) {
  try {
    const entry = body?.entry?.[0];
    const change = entry?.changes?.[0];
    const value = change?.value;

    if (!value) return null;

    const messages = value.messages;
    if (!messages || messages.length === 0) return null;

    const msg = messages[0];

    // Only handle text messages for now; ignore image, audio, sticker, etc.
    if (msg.type !== 'text') return null;

    const text = msg.text?.body;
    if (!text) return null;

    const phone = msg.from;
    const wa_message_id = msg.id;
    const timestamp = new Date(parseInt(msg.timestamp, 10) * 1000);
    const profileName = value.contacts?.[0]?.profile?.name || '';

    return { phone, text, wa_message_id, timestamp, profileName };
  } catch {
    return null;
  }
}

module.exports = { extractMessage };
