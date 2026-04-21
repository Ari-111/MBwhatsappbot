'use strict';

const mongoose = require('mongoose');
const logger = require('./logger');

let cached = global._mongooseCache || { conn: null, promise: null };

if (!global._mongooseCache) {
  global._mongooseCache = cached;
}

async function dbConnect() {
  const MONGODB_URI =
    process.env.MONGODB_CONNECTION_URL ||
    process.env.MONGODB_URI ||
    process.env.MONGODB_CONNECTION_URL_PRODUCTION;

  if (!MONGODB_URI) {
    throw new Error(
      'MongoDB connection string not found. Set MONGODB_CONNECTION_URL or MONGODB_URI in .env'
    );
  }

  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    };

    cached.promise = mongoose.connect(MONGODB_URI, opts).then((m) => {
      logger.info('MongoDB connected successfully');
      return m;
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;
    throw err;
  }

  return cached.conn;
}

module.exports = dbConnect;
