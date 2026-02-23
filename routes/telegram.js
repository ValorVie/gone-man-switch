var express = require('express');
var router = express.Router();

const telegramWebhookController = require('../controllers/telegramWebhook');

router.post('/webhook', telegramWebhookController.handleWebhook);

module.exports = router;
