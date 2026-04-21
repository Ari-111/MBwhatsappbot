'use strict';

const OpenAI = require('openai');
const logger = require('../utils/logger');

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const MODEL = process.env.OPENAI_MODEL || 'gpt-4.1-mini';

/**
 * @param {Array<{role: string, content: string}>} messages
 * @returns {Promise<string>} assistant reply text
 */
async function getReply(messages) {
  logger.debug(`Calling OpenAI model=${MODEL} messages=${messages.length}`);

  const response = await openai.chat.completions.create({
    model: MODEL,
    messages,
    temperature: 0.7,
    stream: false,
  });

  return response.choices[0].message.content;
}

module.exports = { getReply };
