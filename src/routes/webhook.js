'use strict';

const express = require('express');
const verifySignature = require('../middleware/verifySignature');
const { handleIncoming } = require('../controllers/messageController');

const router = express.Router();

// Meta Cloud API webhook verification handshake
router.get('/', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === process.env.META_VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }

  return res.status(403).json({ error: 'Verification failed' });
});

// Incoming messages from Meta Cloud API
router.post('/', verifySignature, handleIncoming);

module.exports = router;
