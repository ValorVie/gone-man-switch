## ADDED Requirements

### Requirement: Telegram webhook endpoint
系統 SHALL 提供 `POST /telegram/webhook` 端點，接收來自 Telegram Bot API 的 webhook 請求。系統 SHALL 在啟動時透過 Telegram `setWebhook` API 註冊此端點。

#### Scenario: Webhook registration on startup
- **WHEN** 應用程式啟動，且使用者已設定 Telegram Bot Token
- **THEN** 系統呼叫 `setWebhook` API 註冊 webhook URL（`{SERVER_URL}/telegram/webhook`），帶上 `secret_token` 參數

#### Scenario: Webhook registration failure
- **WHEN** 應用程式啟動，且 `setWebhook` API 呼叫失敗
- **THEN** 系統記錄警告日誌，但不阻擋啟動流程；每日簽到提醒仍發送含 Inline Button 和備用連結的訊息（Inline Button 點擊將無回應，使用者可透過備用連結完成簽到）

### Requirement: Telegram webhook authentication
系統 SHALL 驗證每個 webhook 請求的 `X-Telegram-Bot-Api-Secret-Token` header，確認其值與 `TELEGRAM_WEBHOOK_SECRET` 環境變數一致。

#### Scenario: Valid webhook request
- **WHEN** 收到的 webhook 請求帶有正確的 `X-Telegram-Bot-Api-Secret-Token` header
- **THEN** 系統處理該請求

#### Scenario: Invalid or missing secret token
- **WHEN** 收到的 webhook 請求缺少或帶有錯誤的 `X-Telegram-Bot-Api-Secret-Token` header
- **THEN** 系統回應 HTTP 403 Forbidden，不處理該請求

### Requirement: Telegram inline button checkin
系統 SHALL 在 Telegram 每日簽到提醒訊息中加入 Inline Keyboard Button。使用者按下按鈕後，系統 SHALL 透過 webhook 接收 callback query 並完成簽到。

#### Scenario: User presses inline button
- **WHEN** Telegram 使用者按下「✅ 確認簽到」Inline Button，且 callback_data 格式為 `checkin:<userId>`
- **THEN** 系統呼叫 `doCheckinByUserId(userId)` 完成簽到，並透過 `answerCallbackQuery` 回覆確認訊息

#### Scenario: Unauthorized callback sender
- **WHEN** Telegram 使用者按下 Inline Button，但其 `from.id` 不在目標使用者設定的 Telegram chat ID 清單中
- **THEN** 系統記錄警告日誌，忽略該請求，回應 HTTP 200

#### Scenario: Invalid callback data
- **WHEN** 收到的 callback query 的 `callback_data` 格式無法辨識
- **THEN** 系統忽略該請求，回應 HTTP 200（避免 Telegram 重試）

### Requirement: Telegram inline keyboard message format
透過 Telegram 發送每日簽到提醒時，系統 SHALL 使用 `sendMessage` API 並附帶 `reply_markup` 參數（`InlineKeyboardMarkup`），包含一個「✅ 確認簽到」按鈕。訊息文字中 SHALL 同時附上備用簽到連結。

#### Scenario: Send message with inline keyboard
- **WHEN** 系統透過 Telegram 發送每日簽到提醒
- **THEN** 訊息包含 InlineKeyboardMarkup，按鈕文字為「✅ 確認簽到」，callback_data 為 `checkin:<userId>`，訊息文字中包含 `/checkin/daily/:token` 備用連結
