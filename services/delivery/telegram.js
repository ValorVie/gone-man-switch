const sendMessage = async ({ botToken }, {
  chatId: chat_id,
  text,
  parseMode: parse_mode,
  replyMarkup,
}) => {
  if (!botToken) {
    throw new Error("Can't send Telegram message because bot-token is missing");
  }
  const reply_markup = replyMarkup ? JSON.stringify(replyMarkup) : undefined;
  const body = { chat_id, text, parse_mode, reply_markup };
  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.status == 200;
}

const setWebhook = async (botToken, webhookUrl, secretToken) => {
  if (!botToken) {
    throw new Error("Can't set Telegram webhook because bot-token is missing");
  }
  if (!webhookUrl) {
    throw new Error("Can't set Telegram webhook because webhook URL is missing");
  }
  const body = { url: webhookUrl, secret_token: secretToken };
  const res = await fetch(`https://api.telegram.org/bot${botToken}/setWebhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.status == 200;
}

const answerCallbackQuery = async (botToken, callbackQueryId, text) => {
  if (!botToken) {
    throw new Error("Can't answer callback query because bot-token is missing");
  }
  if (!callbackQueryId) {
    throw new Error("Can't answer callback query because callback query id is missing");
  }
  const body = { callback_query_id: callbackQueryId, text };
  const res = await fetch(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.status == 200;
}

module.exports = {
  sendMessage,
  setWebhook,
  answerCallbackQuery,
}
