## ADDED Requirements

### Requirement: Daily checkin reminder job
系統 SHALL 提供每日簽到提醒排程工作，依據 `DAILY_CHECKIN_JOB_CRON` 環境變數設定的 cron 表達式執行（預設 `0 9 * * *`，每天 09:00 UTC）。執行時 SHALL 查詢所有已啟用每日簽到且今天尚未簽到的使用者，透過其選擇的管道發送簽到提醒。

#### Scenario: Send reminder to inactive user
- **WHEN** 每日簽到 cron job 執行，且使用者已啟用每日簽到，且 `last_checkin_at` 的日期早於今天
- **THEN** 系統透過使用者選擇的管道（Email、SMS、Telegram）發送每日簽到提醒

#### Scenario: Skip already active user
- **WHEN** 每日簽到 cron job 執行，且使用者已啟用每日簽到，且 `last_checkin_at` 的日期為今天
- **THEN** 系統不發送每日簽到提醒給該使用者

#### Scenario: Skip user without daily checkin enabled
- **WHEN** 每日簽到 cron job 執行，且使用者未啟用每日簽到（`daily_checkin_token` 為 NULL）
- **THEN** 系統不發送每日簽到提醒給該使用者

### Requirement: Daily checkin token
每個使用者 SHALL 擁有一組長期簽到 token（`daily_checkin_token`），在首次啟用每日簽到功能時產生。Token SHALL 使用 `crypto.randomBytes(32).toString('hex')` 產生。使用者 SHALL 可在帳戶設定中重新產生 token，使舊 token 立即失效。

#### Scenario: Token generated on first enable
- **WHEN** 使用者首次啟用每日簽到功能，且 `daily_checkin_token` 為 NULL
- **THEN** 系統產生新的隨機 token 並儲存至 `users.daily_checkin_token`

#### Scenario: Regenerate token
- **WHEN** 使用者在帳戶設定中點擊「重新產生簽到連結」
- **THEN** 系統產生新的隨機 token 覆寫舊值，舊 token 立即失效

### Requirement: Daily checkin route
系統 SHALL 提供 `GET /checkin/daily/:token` 路由，接受長期簽到 token 作為參數。此路由不需登入即可使用。

#### Scenario: Valid token checkin
- **WHEN** 使用者訪問 `/checkin/daily/:token`，且 token 對應到一個有效使用者
- **THEN** 系統更新該使用者的 `last_checkin_at` 為當前時間，清除該使用者的待處理簽到通知，並顯示簽到成功頁面

#### Scenario: Invalid token
- **WHEN** 使用者訪問 `/checkin/daily/:token`，且 token 無法對應到任何使用者
- **THEN** 系統顯示簽到成功頁面（不洩露 token 是否有效）

### Requirement: Daily checkin reminder content
每日簽到提醒的內容 SHALL 與現有第一道防禦的簽到通知使用不同的語氣。每日提醒使用日常輕鬆語氣，第一道防禦使用正式警告語氣。

#### Scenario: Email daily reminder content
- **WHEN** 系統透過 Email 發送每日簽到提醒
- **THEN** 郵件內容包含日常語氣的問候和簽到連結 `/checkin/daily/:token`

#### Scenario: SMS daily reminder content
- **WHEN** 系統透過 SMS 發送每日簽到提醒
- **THEN** 簡訊內容包含簽到連結 `/checkin/daily/:token`

#### Scenario: Telegram daily reminder content
- **WHEN** 系統透過 Telegram 發送每日簽到提醒
- **THEN** 訊息包含 Inline Keyboard Button（「✅ 確認簽到」）以及備用簽到連結

### Requirement: Daily checkin user settings
使用者 SHALL 可在帳戶設定頁面管理每日簽到提醒設定，包含：啟用/停用開關，以及選擇接收管道（Email、SMS、Telegram，可多選）。管道選項 SHALL 複用使用者已設定的 checkin destinations。

#### Scenario: Enable daily checkin
- **WHEN** 使用者在帳戶設定中啟用每日簽到提醒並選擇管道
- **THEN** 系統儲存設定至 `users.settings.dailyCheckin`，並產生 `daily_checkin_token`（若尚未存在）

#### Scenario: Disable daily checkin
- **WHEN** 使用者在帳戶設定中停用每日簽到提醒
- **THEN** 系統更新 `users.settings.dailyCheckin.enabled` 為 false，但保留 token 不刪除

#### Scenario: Display settings page
- **WHEN** 使用者進入帳戶設定頁面
- **THEN** 頁面顯示每日簽到提醒的啟用狀態、已選管道、以及當前簽到連結（可複製）
