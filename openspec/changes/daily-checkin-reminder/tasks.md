## 1. 資料庫遷移

- [x] 1.1 在 `db/sqlite.js` 的資料庫初始化中新增 `daily_checkin_token TEXT` 欄位至 `users` 表（ALTER TABLE，nullable，預設 NULL）

## 2. 簽到 Token 與每日簽到路由

- [x] 2.1 在 `services/checkin.js` 新增 `generateDailyCheckinToken()` 函式（使用 `crypto.randomBytes(32).toString('hex')`）
- [x] 2.2 在 `services/checkin.js` 新增 `doCheckinByDailyToken(token)` 函式，查詢 `users.daily_checkin_token` 對應的使用者並呼叫 `doCheckinByUserId()`
- [x] 2.3 在 `services/users.js` 新增 `updateUserDailyCheckinToken(id, token)` 函式
- [x] 2.4 新增 `controllers/dailyCheckin.js`，處理 `GET /checkin/daily/:token`（呼叫 `doCheckinByDailyToken`，無論成功失敗皆顯示簽到成功頁面）
- [x] 2.5 在 `routes/checkin.js` 新增 `GET /daily/:token` 路由，對應到 dailyCheckin controller

## 3. 每日簽到提醒排程工作

- [x] 3.1 在 `services/system.js` 新增 `dailyCheckinJobCron` 設定（環境變數 `DAILY_CHECKIN_JOB_CRON`，預設 `0 9 * * *`）
- [x] 3.2 新增 `jobs/send-daily-checkin-reminders.js`，查詢已啟用每日簽到且 `date(last_checkin_at) < date('now')` 的使用者
- [x] 3.3 在 `send-daily-checkin-reminders.js` 中實作 Email/SMS 管道的每日簽到提醒發送（含日常語氣訊息內容和簽到連結）
- [x] 3.4 在 `send-daily-checkin-reminders.js` 中實作 Telegram 管道的每日簽到提醒發送（含 Inline Keyboard Button 和備用連結）
- [x] 3.5 在 `jobs/jobs.js` 中註冊每日簽到排程工作

## 4. Telegram 雙向通訊（Webhook）

- [x] 4.1 在 `services/system.js` 新增 `telegramWebhookSecret` 設定（環境變數 `TELEGRAM_WEBHOOK_SECRET`）
- [x] 4.2 在 `services/delivery/telegram.js` 新增 `setWebhook(botToken, webhookUrl, secretToken)` 函式
- [x] 4.3 在 `services/delivery/telegram.js` 新增 `answerCallbackQuery(botToken, callbackQueryId, text)` 函式
- [x] 4.4 在 `services/delivery/telegram.js` 修改 `sendMessage` 使其支援 `reply_markup` 參數（InlineKeyboardMarkup）
- [x] 4.5 新增 `controllers/telegramWebhook.js`，處理 `POST /telegram/webhook`：驗證 `X-Telegram-Bot-Api-Secret-Token` header，解析 callback_query，呼叫 `doCheckinByUserId()`，回覆 `answerCallbackQuery`
- [x] 4.6 新增 `routes/telegram.js`，定義 `POST /webhook` 路由
- [x] 4.7 在 `app.js` 中註冊 `/telegram` 路由
- [x] 4.8 在應用程式啟動流程中呼叫 `setWebhook`（於 `jobs/jobs.js` 或 `bin/www` 中，僅在 Telegram 設定存在時執行）

## 5. 使用者設定 UI

- [x] 5.1 在 `controllers/account.js` 新增每日簽到設定的讀取與更新邏輯（啟用/停用、管道選擇、token 產生/重新產生）
- [x] 5.2 在 `routes/account.js` 新增每日簽到設定相關路由（GET 讀取、POST 更新、POST 重新產生 token）
- [x] 5.3 在 `views/account.pug` 新增「每日簽到提醒」設定區塊（啟用開關、管道勾選、當前簽到連結顯示與複製）

## 6. 環境變數與文件

- [x] 6.1 更新 `README.md`，新增 `DAILY_CHECKIN_JOB_CRON` 和 `TELEGRAM_WEBHOOK_SECRET` 環境變數說明
- [x] 6.2 更新 `docker-compose.yml` 範例，加入新環境變數的註解
