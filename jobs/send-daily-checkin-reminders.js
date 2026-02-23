const util = require('util');
const logger = require('../logger');

const { getDb } = require('../db/sqlite');
const usersService = require('../services/users');
const deliveryService = require('../services/delivery/delivery');
const systemSettings = require('../services/system').getSystemSettings();

const dailyReminderEmailSubject = "Gone Man's Switch - Daily Check-in Reminder";
const dailyReminderBodyFormat = "Hey! Just a quick daily check-in reminder. Confirm you are still available here: %s";

const sendDailyCheckinReminders = async () => {
  logger.debug('[daily-checkin-reminders] starting...');
  const usersNeedingReminder = await getUsersNeedingDailyCheckinReminder();
  for (const user of usersNeedingReminder) {
    await sendDailyCheckinReminder(user);
  }
  logger.debug('[daily-checkin-reminders] done');
}

const getUsersNeedingDailyCheckinReminder = async () => {
  return getDb().all(`
    SELECT id
    FROM users
    WHERE daily_checkin_token IS NOT NULL
      AND date(last_checkin_at) < date('now')
      AND json_extract(settings, '$.dailyCheckin.enabled') = 1`);
}

const sendDailyCheckinReminder = async ({ id }) => {
  const user = await usersService.getUser(id);
  if (!user || !user.dailyCheckinToken) {
    return;
  }

  const channels = user.settings?.dailyCheckin?.channels;
  if (!Array.isArray(channels) || !channels.length) {
    logger.warn(`Daily check-in reminder skipped for user ${id}: no channels configured`);
    return;
  }

  const dailyCheckinUrl = buildDailyCheckinUrl(user.dailyCheckinToken);
  const plainTextReminder = util.format(dailyReminderBodyFormat, dailyCheckinUrl);

  let reminderDelivered = false;
  if (channels.includes('email') && user.checkinDestinations.email) {
    try {
      await deliveryService.sendMessageByEmail(user.settings.smtp || systemSettings.smtp, {
        ...user.checkinDestinations.email,
        subject: dailyReminderEmailSubject
      }, plainTextReminder);
      reminderDelivered = true;
    } catch (err) {
      logger.error(`Error delivering daily check-in reminder by email: ${err.message}`);
    }
  }

  if (channels.includes('sms') && user.checkinDestinations.sms) {
    try {
      await deliveryService.sendMessageBySMS(user.settings.sms, user.checkinDestinations.sms, plainTextReminder);
      reminderDelivered = true;
    } catch (err) {
      logger.error(`Error delivering daily check-in reminder by SMS: ${err.message}`);
    }
  }

  if (channels.includes('telegram') && user.checkinDestinations.telegram) {
    const htmlReminder = `Hey! Just a quick daily check-in reminder.\n\nTap the button below or use this backup link: ${formatLinkUsingHTML(dailyCheckinUrl)}`;
    const replyMarkup = {
      inline_keyboard: [[{
        text: '✅ 確認簽到',
        callback_data: `checkin:${id}`,
      }]],
    };
    try {
      await deliveryService.sendMessageByTelegram(user.settings.telegram, {
        ...user.checkinDestinations.telegram,
        parseMode: 'HTML',
        replyMarkup,
      }, htmlReminder);
      reminderDelivered = true;
    } catch (err) {
      logger.error(`Error delivering daily check-in reminder by Telegram: ${err.message}`);
    }
  }

  if (reminderDelivered) {
    logger.info(`Daily check-in reminder sent successfully for user ${id}`);
  } else {
    logger.error(`Daily check-in reminder for user ${id} could not be delivered`);
  }
}

const buildDailyCheckinUrl = (token) => {
  return `${systemSettings.checkin.serverUrl}/checkin/daily/${token}`;
}

const formatLinkUsingHTML = (link) => {
  return `<a href="${link}">${link}</a>`;
}

module.exports = {
  sendDailyCheckinReminders,
};
