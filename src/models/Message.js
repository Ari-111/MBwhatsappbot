'use strict';

const mongoose = require('mongoose');
const { Schema } = mongoose;

const messageSchema = new Schema(
  {
    phone: { type: String, required: true, index: true },
    role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
    content: { type: String, required: true },
    // Only set on inbound user messages — used for deduplication
    wa_message_id: { type: String, sparse: true, unique: true, index: true },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

// Compound index for efficient history retrieval per phone
messageSchema.index({ phone: 1, timestamp: -1 });

module.exports =
  mongoose.models.WaMessage ||
  mongoose.model('WaMessage', messageSchema, 'wa_messages');
