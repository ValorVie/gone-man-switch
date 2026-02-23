const { sendCheckinNotifications } = require("./send-checkin-notifications");
const { sendDailyCheckinReminders } = require('./send-daily-checkin-reminders');
const { sendMessages } = require("./send-messages");
const { initializeDatabaseData } = require("./initialize-db-data");
const schedule = require('node-schedule');
const logger = require('../logger');

const { getDb } = require('../db/sqlite');
const telegramService = require('../services/delivery/telegram');

const systemSettings = require('../services/system').getSystemSettings();

const recurrentJobs = [
    {
        interval: systemSettings.checkin.checkinNotificationsJobCron,
        jobFunc: sendCheckinNotifications,
        jobInstance: null,
    },
    {
        interval: systemSettings.checkin.messagesJobCron,
        jobFunc: sendMessages,
        jobInstance: null,
    },
    {
        interval: systemSettings.checkin.dailyCheckinJobCron,
        jobFunc: sendDailyCheckinReminders,
        jobInstance: null,
    }
];

const initBackgroundJobs = async function () {
    for (const job of recurrentJobs) {
        const jobInstance = schedule.scheduleJob(job.interval, job.jobFunc);
        job.jobInstance = jobInstance;
    }
    await initializeDatabaseData();
    await initializeTelegramWebhook();
};

const initializeTelegramWebhook = async () => {
    if (!systemSettings.checkin.telegramWebhookSecret) {
        return;
    }

    const rows = await getDb().all(`
        SELECT DISTINCT json_extract(settings, '$.telegram.botToken') AS botToken
        FROM users
        WHERE json_extract(settings, '$.telegram.botToken') IS NOT NULL`);
    const telegramBotTokens = rows.map(r => r.botToken).filter(Boolean);

    if (!telegramBotTokens.length) {
        return;
    }

    const webhookUrl = `${systemSettings.checkin.serverUrl}/telegram/webhook`;
    for (const botToken of telegramBotTokens) {
        try {
            const webhookSet = await telegramService.setWebhook(botToken, webhookUrl, systemSettings.checkin.telegramWebhookSecret);
            if (!webhookSet) {
                logger.warn('Telegram webhook registration failed for one bot token');
            }
        } catch (err) {
            logger.warn(`Telegram webhook registration failed: ${err.message}`);
        }
    }
}

module.exports = {
    initBackgroundJobs
};
