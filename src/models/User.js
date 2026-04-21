'use strict';

const mongoose = require('mongoose');
const { Schema } = mongoose;

const userSchema = new Schema(
  {
    phone: { type: String, required: true, unique: true, index: true },
    profileName: { type: String, default: '' },
    messageCount: { type: Number, default: 0 },
    profileJson: { type: Object, default: {} }, // reserved for future memory/profile feature
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.WaUser || mongoose.model('WaUser', userSchema, 'wa_users');
