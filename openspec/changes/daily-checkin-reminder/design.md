## Context

目前系統的簽到機制僅依賴使用者主動登入網站，透過 `middlewares/checkin.js` 每 60 分鐘隱式更新 `users.last_checkin_at`。另一條路徑是收到第一道防禦通知後點擊一次性連結簽到。但缺乏「日常主動提醒」機制，使用者必須記得頻繁登入。

現有架構：
- 排程系統使用 `node-schedule`（`jobs/jobs.js`）
- 傳送管道已支援 Email、SMS、Telegram（`services/delivery/`）
- Telegram 目前為單向發送（`sendMessage` API），無 Webhook 接收能力
- 簽到服務已有 `doCheckinByUserId()` 可直接透過 userId 完成簽到
- `users` 表已有 `last_checkin_at`、`checkin_destinations`、`settings` 等欄位

## Goals / Non-Goals

**Goals:**
- 提供每日低摩擦的簽到機制，避免使用者觸發第一道防禦
- 支援所有現有管道（Email、SMS、Telegram）發送每日簽到提醒
- Telegram 管道提供 Inline Button 體驗，免跳轉瀏覽器
- 只對「今天尚未簽到」的使用者發送，不打擾活躍使用者
- 使用者可自行啟用/停用此功能並選擇管道

**Non-Goals:**
- 不改動現有的第一道/第二道防禦機制
- 不新增 PWA 或 Service Worker
- 不新增外部套件依賴
- 不支援 Telegram Bot 的其他指令（如 `/status`），僅處理 callback query

## Decisions

### 1. 簽到 Token 機制：長期 Token（方式 B）

**選擇：** 每個使用者一組長期隨機 token，存於 `users.daily_checkin_token`。

**替代方案考慮：**
- 每日一次性 token（方式 A）：每天寫入+清理 DB，對日常簽到場景過重
- HMAC 簽章（方式 C）：無狀態但實作複雜度高，over-engineering

**理由：** 簽到不是敏感操作（最壞情況是他人幫你簽到），長期 token 最簡單且可加書籤。使用者可隨時在帳戶設定中重新產生 token 使舊的失效。Token 在首次啟用每日簽到時透過 `crypto.randomBytes(32).toString('hex')` 產生。

### 2. 每日簽到路由：`GET /checkin/daily/:token`

**選擇：** 新增獨立路由，與現有的 `GET /checkin/:notificationId` 分開。

**理由：** 兩者的驗證邏輯不同——現有路由查 `checkin_notifications` 表，新路由查 `users.daily_checkin_token`。分開路由避免混淆語意，也方便未來各自調整（例如每日簽到不需要 2 秒防 SPAM 延遲）。

### 3. Telegram 雙向通訊：Webhook 模式

**選擇：** 使用 Telegram `setWebhook` API 註冊 webhook endpoint。

**替代方案考慮：**
- Long Polling：不需公開 endpoint，但需要常駐 polling 程序，與現有的 Express 架構不搭

**理由：** 使用者已有公開 HTTPS URL（`SERVER_URL`），直接複用 Express 路由接收 webhook 最自然。

**實作要點：**
- Webhook endpoint：`POST /telegram/webhook`
- 在應用程式啟動時（`bin/www` 或 `jobs/jobs.js`）呼叫 `setWebhook`
- 使用 `TELEGRAM_WEBHOOK_SECRET` 作為 `secret_token`，Telegram 會在每次 webhook 請求的 `X-Telegram-Bot-Api-Secret-Token` header 帶上此值供驗證
- Inline Keyboard Button 的 `callback_data` 格式：`checkin:<userId>`

### 4. 每日簽到提醒的設定儲存

**選擇：** 擴展現有 `users.settings` JSON 欄位，新增 `dailyCheckin` 區塊。

```json
{
  "smtp": { ... },
  "sms": { ... },
  "telegram": { ... },
  "dailyCheckin": {
    "enabled": true,
    "channels": ["email", "telegram"]
  }
}
```

**理由：** 複用現有的 JSON 設定模式，不需新增資料表或欄位（除了 `daily_checkin_token`）。與現有的 `updateUserSettings` 流程一致。

### 5. 每日簽到 Cron Job

**選擇：** 新增獨立的排程工作 `jobs/send-daily-checkin-reminders.js`，透過環境變數 `DAILY_CHECKIN_JOB_CRON` 設定（預設 `0 9 * * *`，每天 09:00 UTC）。

**查詢邏輯：**
```sql
SELECT id FROM users
WHERE daily_checkin_token IS NOT NULL
  AND date(last_checkin_at) < date('now')
```

只撈已啟用每日簽到（有 token）且今天尚未簽到的使用者。

### 6. Telegram 訊息格式

**選擇：** 發送帶有 Inline Keyboard 的訊息，同時在文字中附上備用簽到連結。

**理由：** Inline Button 提供最佳體驗，但備用連結確保 callback 失敗時使用者仍可簽到。

## Risks / Trade-offs

- **[風險] Telegram Webhook 設定失敗** → 降級處理：若 `setWebhook` 失敗僅記錄警告，Telegram 管道仍發送含連結的訊息（無 Inline Button），使用者可透過連結簽到
- **[風險] 長期 token 外洩** → 影響有限：簽到非敏感操作；使用者可在帳戶設定重新產生 token
- **[風險] 多個使用者共用同一 Telegram Bot** → callback_data 帶 userId 確保正確識別；webhook 驗證 `secret_token` 防止偽造請求
- **[取捨] 每日提醒與第一道防禦可能在同一天發送** → 接受此行為：兩者語氣和目的不同，不做額外邏輯排除

## Migration Plan

1. 資料庫遷移：`users` 表新增 `daily_checkin_token TEXT` 欄位（nullable，預設 NULL）
2. 部署時無需特殊處理——新欄位 nullable，舊使用者預設未啟用
3. 使用者在帳戶設定中主動啟用後才開始收到每日簽到提醒
4. 回滾策略：移除 cron job 和路由即可，`daily_checkin_token` 欄位可保留不影響系統

## Open Questions

（目前無未解問題）
