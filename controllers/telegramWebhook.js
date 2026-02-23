const asyncHandler = require('express-async-handler');
const logger = require('../logger');

const checkinService = require('../services/checkin');
const usersService = require('../services/users');
const telegramService = require('../services/delivery/telegram');
const systemSettings = require('../services/system').getSystemSettings();

exports.handleWebhook = asyncHandler(async (req, res) => {
  const expectedSecretToken = systemSettings.checkin.telegramWebhookSecret;
  const requestSecretToken = req.get('X-Telegram-Bot-Api-Secret-Token');
  if (!expectedSecretToken || requestSecretToken !== expectedSecretToken) {
    res.sendStatus(403);
    return;
  }

  const callbackQuery = req.body?.callback_query;
  const callbackData = callbackQuery?.data;
  if (!callbackData) {
    res.sendStatus(200);
    return;
  }

  const [action, userId] = callbackData.split(':');
  if (action !== 'checkin' || !userId) {
    res.sendStatus(200);
    return;
  }

  try {
    const user = await usersService.getUser(userId);
    if (!user) {
      res.sendStatus(200);
      return;
    }

    // Verify the callback sender matches one of the user's configured Telegram chat IDs
    const senderId = String(callbackQuery.from?.id);
    const configuredChatIds = user.checkinDestinations?.telegram?.chatIds
      ?.replace(/\s/g, '').split(',') || [];
    if (!configuredChatIds.includes(senderId)) {
      logger.warn(`Telegram callback from unauthorized sender ${senderId} for user ${userId}`);
      res.sendStatus(200);
      return;
    }

    await checkinService.doCheckinByUserId(userId);
    const botToken = user.settings?.telegram?.botToken;
    if (botToken) {
      await telegramService.answerCallbackQuery(botToken, callbackQuery.id, '✅ 已簽到！');
    }
  } catch (err) {
    logger.error(`Error handling Telegram callback query: ${err.message}`);
  }

  res.sendStatus(200);
});
