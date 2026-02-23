## Why

目前系統唯一的「日常簽到」機制是使用者登入網站瀏覽，透過 checkin middleware 隱式更新 `last_checkin_at`。這導致使用者必須頻繁開啟瀏覽器登入系統才能維持「活躍」狀態，否則就會觸發第一道防禦（簽到通知）。對於已設定較短簽到頻率（例如 3 天）的使用者，每天手動登入的摩擦過高，需要一個更輕量的主動簽到機制。

## What Changes

- 新增「每日簽到提醒」排程工作（cron job），每天主動透過使用者已設定的傳送管道（Email、SMS、Telegram）發送簽到提醒
- 只對「今天尚未簽到」的使用者發送提醒，避免打擾已活躍的使用者
- 每個使用者擁有一組長期簽到 token，用於產生免登入的簽到連結
- 新增 `GET /checkin/daily/:token` 路由，點擊即完成簽到，不需登入
- Telegram 管道使用 Inline Keyboard Button，使用者按下按鈕即可簽到，不需跳轉瀏覽器
- 新增 `POST /telegram/webhook` 端點，接收 Telegram Callback Query 完成簽到
- 使用者帳戶設定頁面新增「每日簽到提醒」區塊，可啟用/停用並選擇管道
- 每日簽到提醒與現有的第一道防禦通知共存：語氣不同（日常 vs. 警告），互不取代

## Capabilities

### New Capabilities
- `daily-checkin`: 每日主動簽到提醒功能，包含排程工作、簽到 token 管理、免登入簽到路由
- `telegram-webhook`: Telegram Bot 雙向通訊能力，接收 Inline Button callback 並處理簽到

### Modified Capabilities

（無現有 spec 需要修改）

## Impact

- **資料庫**：`users` 表新增 `daily_checkin_token` 和 `daily_checkin_enabled` 等欄位
- **路由**：新增 `/checkin/daily/:token` 和 `/telegram/webhook`
- **排程**：新增每日簽到 cron job，新增環境變數 `DAILY_CHECKIN_JOB_CRON`
- **Telegram 服務**：從單向發送改為支援雙向（Inline Keyboard + Webhook），需在啟動時呼叫 `setWebhook` API
- **環境變數**：新增 `DAILY_CHECKIN_JOB_CRON`、`TELEGRAM_WEBHOOK_SECRET`
- **UI**：帳戶設定頁面新增每日簽到提醒設定區塊
- **相依性**：無新增外部套件（Telegram Bot API 和現有 HTTP 能力足夠）
