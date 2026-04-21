'use strict';

const User = require('../models/User');
const Message = require('../models/Message');
const { extractMessage } = require('../utils/extractMessage');
const { getSystemPrompt } = require('../utils/systemPrompt');
const { getReply } = require('../services/openaiService');
const { sendText } = require('../services/whatsappService');
const logger = require('../utils/logger');

const WELCOME_MESSAGE =
  'Welcome to Moneybh.ai 💸 India\'s AI financial companion. Ask me anything about money, investments, or financial planning.';

const FALLBACK_MESSAGE =
  'Moneybh is thinking... please try again in a moment 🙏';

const MAX_HISTORY = parseInt(process.env.MAX_HISTORY_MESSAGES || '20', 10);

/**
 * Express handler — responds 200 immediately, then processes async.
 */
async function handleIncoming(req, res) {
  res.sendStatus(200);

  const extracted = extractMessage(req.body);
  if (!extracted) return;

  setImmediate(() =>
    processMessageAsync(extracted).catch((err) =>
      logger.error('processMessageAsync uncaught:', err)
    )
  );
}

async function processMessageAsync({ phone, text, wa_message_id, timestamp, profileName }) {
  // 1. Dedup — skip if we've already processed this message
  const alreadyProcessed = await Message.exists({ wa_message_id });
  if (alreadyProcessed) {
    logger.debug(`Duplicate wa_message_id=${wa_message_id} — skipping`);
    return;
  }

  // 2. Upsert user; detect first-time visitors
  const result = await User.findOneAndUpdate(
    { phone },
    { $setOnInsert: { phone, profileName } },
    { upsert: true, new: true, rawResult: true }
  );
  const isNewUser = !result.lastErrorObject?.updatedExisting;

  if (isNewUser) {
    logger.info(`New user: ${phone} (${profileName})`);
    await sendText(phone, WELCOME_MESSAGE).catch((err) =>
      logger.error('Failed to send welcome message:', err)
    );
  }

  // 3. Load history BEFORE saving new message to keep the array clean
  const historyDocs = await Message.find({ phone })
    .sort({ timestamp: -1 })
    .limit(MAX_HISTORY)
    .lean();
  const history = historyDocs.reverse(); // chronological order

  // 4. Save inbound user message (with wa_message_id for future dedup)
  await Message.create({ phone, role: 'user', content: text, wa_message_id, timestamp });

  // 5. Build the messages array for OpenAI
  const messages = [
    { role: 'system', content: getSystemPrompt() },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: text },
  ];

  // 6. Call OpenAI
  let reply;
  try {
    reply = await getReply(messages);
  } catch (err) {
    logger.error('OpenAI error:', err.message);
    await sendText(phone, FALLBACK_MESSAGE).catch(() => {});
    return;
  }

  // 7. Save assistant reply
  await Message.create({ phone, role: 'assistant', content: reply, timestamp: new Date() });

  // 8. Send reply to user
  await sendText(phone, reply).catch((err) =>
    logger.error('Failed to send reply:', err)
  );

  // 9. Increment message count on user doc
  await User.updateOne({ phone }, { $inc: { messageCount: 1 } });

  logger.info(`Processed message from ${phone} — replied ${reply.length} chars`);
}

module.exports = { handleIncoming };
