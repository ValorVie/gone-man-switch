# Gone Man's Switch

Gone Man's Switch is a simple web application that allows you to create **messages** that will be delivered when you are absent (gone) for a certain period.

Topics in this page:
- [Features](#features)
- [Installation / Setup](#installation--setup)
- [Local Development](#local-development)
- [Documentation](#documentation)
  - [Messages](#messages)
  - [Account Module](#account-module)
    - [Daily Check-in Reminders](#daily-check-in-reminders)
    - [Telegram Webhook](#telegram-webhook-for-inline-button-support)
  - [System Module](#system-module)
  - [Users Module](#users-module)
- [FAQ](#faq)
- [Say Thanks](#say-thanks)
- [Screenshots](#screenshots)

## Features

<img src="./public/images/icon.png" width="48">

- Create messages that will be delivered when you are absent (gone) for a certain period
- Receive check-in notifications via Email, SMS or Telegram
- Daily check-in reminders: receive a daily reminder to confirm you are still available, with a one-click check-in link (no login required). Telegram users can check in directly with an inline button without leaving the app
- Deliver messages through via Email, SMS or Telegram
- Choose to encrypt the content of your messages
- Test your settings with testing Emails, SMS and Telegram messages
- Manage users

## Installation / Setup

> [!NOTE]
> These instructions require Docker and optionally Docker Compose. However, you can follow a bare-metal installation by simply installing Node.js and following the steps in the [_Local Development_](#local-development) section

To install the latest version of the system using docker you can simply run:
```bash
docker run --name gonemanswitch -v ./:/app/data -p 3000:3000 --restart on-failure jhonderson/gone-man-switch:latest
```

You can also use docker-compose, creating a `docker-compose.yml` file, like [the one in this repo](./docker-compose.yml):
```yaml
version: '3.8'
services:
  gone-man-switch:
    container_name: gonemanswitch
    volumes:
    # The path to the left is the path where you want to store the SQLite database file
      - './:/app/data'
    ports:
      - '3000:3000'
    environment:
      - 'SERVER_URL=https://yourcustomdomain'
      - 'COOKIE_SESSION_SECRET=any-secret-random-string-will-do'
      - 'MESSAGE_ENCRYPTION_PASSWORD=any-secret-string-will-do'
      # Daily check-in reminders (optional)
      # - 'DAILY_CHECKIN_JOB_CRON=0 9 * * *'
      # Telegram inline button support (optional, requires HTTPS)
      # - 'TELEGRAM_WEBHOOK_SECRET=any-secret-random-string-will-do'
      # SMTP configuration (this example uses Microsoft SMTP)
      # - 'SMTP_HOST=smtp-mail.outlook.com'
      # - 'SMTP_PORT=587'
      # - 'SMTP_SECURE=false'
      # - 'SMTP_FROM=youremail@hotmail.com'
      # - 'SMTP_USERNAME=youremail@hotmail.com'
      # - 'SMTP_PASSWORD=your-app-password'
      # - 'SMTP_AUTH_MECHANISM=Login'
    restart: on-failure
    image: jhonderson/gone-man-switch:latest
```

And running `docker-compose up -d`.

Just like that the system will be up and running in http://localhost:3000, and you can use the username `admin` and password `password` to log in (the default password can be customized).

However, for the system to be fully functional we recommend completing the following settings:
- Configure at least one delivery channel, it could be either SMTP (Email), SMS or Telegram. SMTP can be configured at Account level settings (i.e per user) or at a system level (accessible by all users) through environment variables. SMS and Telegram need to be configured in the Account level settings. See more information about account level settings in [this section](#account-level-settings). These are the environment variables to configure SMTP at a system level:
  - `SMTP_HOST`: Hostname or IP address to connect to
  - `SMTP_PORT`: Port to connect to
  - `SMTP_SECURE`:  if true the connection will use TLS when connecting to server. If `false` (the default) then TLS is used if server supports the STARTTLS extension. In most cases set this value to true if you are connecting to port 465. For port 587 or 25 keep it `false`
  - `SMTP_FROM`:  The email address of the sender. All email addresses can be plain `sender@server.com` or formatted `"Sender Name" sender@server.com`
  - `SMTP_USERNAME`: Username
  - `SMTP_PASSWORD`: Password for the user, or application password
  - `SMTP_AUTH_MECHANISM`: Indicates the authetication type
- Configure the following environment variables:
  - `SERVER_URL`: This the url used by the system to generate external links, such as the link sent for you to check-in, or the link sent to recipients to decrypt a message. Relevant when you exposing this application to the public. It defaults to `http://localhost:3000`
  - `COOKIE_SESSION_SECRET`: Secret used by the [cookie-session](https://www.npmjs.com/package/cookie-session) library to sign the cookie session and prevent tampering. Any secret random string will sufice
  - `MESSAGE_ENCRYPTION_PASSWORD`: Encryption password used to encrypt the content of messages for which encryption was configured as **Encrypt using system encryption password**. Any secret string will sufice

Additional environment variables you can configure:
- `DEFAULT_ADMIN_USER_PASSWORD`: Password of the default user/account created by the system the first time it starts. Default value is `password`
- `COOKIE_SESSION_MAX_AGE_DAYS`: Maximum number of days the session will last. Default value is 2 days
- `SQLITE_DB_PATH`: SQLite database path
- `CHECKIN_NOTIFICATIONS_JOB_CRON`: [Cron schedule expression](https://www.npmjs.com/package/node-schedule#cron-style-scheduling) for the job that sends check-in notifications. It runs daily at 5:00 pm UTC by default (`0 17 * * *`)
- `MESSAGES_JOB_CRON`: [Cron schedule expression](https://www.npmjs.com/package/node-schedule#cron-style-scheduling) for the job that delivers messages. It runs daily at 6:00 pm UTC by default (`0 18 * * *`)
- `DAILY_CHECKIN_JOB_CRON`: [Cron schedule expression](https://www.npmjs.com/package/node-schedule#cron-style-scheduling) for the daily check-in reminder job. It runs daily at 9:00 am UTC by default (`0 9 * * *`)
- `TELEGRAM_WEBHOOK_SECRET`: Shared secret used to validate incoming Telegram webhook requests (`X-Telegram-Bot-Api-Secret-Token`)

Unless you plan to respond to your check-in notifications from within your local network, we recommend exposing this web application to the public using a reverse proxy and your custom domain provider.

## Local Development

> [!NOTE]
> Make sure you have Node.js >=v18 installed

Download or checkout this repository:
```
git clone https://github.com/jhonderson/gone-man-switch.git
```

Install dependencies:
```
npm install
```

Configure any environment variable you want in the file `.env`, and start the system:
```
node ./bin/www
```

The system will be up and running in http://localhost:3000

## Documentation

### Messages

A message consists of three sections:
- Content: The actual message content you want to send to people
- Destinations: a message has one or more destinations: Email, SMS or Telegram message
- Check-in configuration: Here you specify how often you want the system to check on you by sending you check-in notifications, and the maximum amount of time the system will wait for you to respond back before delivering the message

#### Destination: Email, SMS or Telegram

Check-in notifications and Messages can be delivered via Email, SMS or Telegram:
- Email: You can specify a comma-separated list of destination emails (recipients), the subject of the email, and an optional attachment file (maximum size supported is 20MB)
- SMS: You can specify a SMS service provider (currently only Twilio is supported) and a comma-separated list of destination phone numbers
- Telegram: You can specify a comma-separated list of chat-ids where the messages will be delivered. See how to get the chat ids in the [_Telegram_](#telegram) section

See how to configure the system to support Emails (SMTP), SMS or Telegram in the section [_Account Level Settings_](#account-level-settings).

#### Check-in Configuration

Check-in configuration section has two entries:
- _Send me a check-in notification if I am absent for more than_: Period of inactivity after which the check-in notification will be sent
- _Deliver this message if I don't respond to my check-in notification after_: If the check-in notification is not responded by this time, the message will be delivered

Simple right?

#### Message Content Encryption

By default, the message content is stored as plain text in the system's database. However, you can choose to encrypt it, these are the available encryption options:

| Option                                   | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Recipients receive                                                                                                                                                                                                         | Message content is stored internally as | Can the system decrypt the message content by itself? |
|------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------|-------------------------------------------------------|
| Unencrypted                              |  The message content is stored as plain text in the system database.  Use this option if you are not sending sensitive information such  as passwords, or if you are confident that nobody will have access  to the system's database.                                                                                                                                                                                                                                                        | The same message you type in the content field                                                                                                                                                                             | Plain text in the database              | Yes                                                   |
| Encrypt using system encryption password |  The message content is stored in encrypted format in the system database.  The encryption password comes from the system environment variable MESSAGE_ENCRYPTION_PASSWORD. This adds a layer of protection in  the sense that to be able to read the message content the intruder  would not only need to have access to the system's database, but also to  the system environment variables, and know the system's  encryption logic.                                                      | The same message you type in the content field                                                                                                                                                                             | Encrypted format in the database        | Yes                                                   |
| Encrypt using custom encryption password |  The message content is stored in encrypted format in the system database.  The encryption password comes from the user when creating/updating the message. Because  this encryption password is not stored anywhere, the recipients will have to  enter this encryption password when reading the message.  This is the most secure option, but if they don't manage to guess your  encryption password with the hint you gave them, they won't be able to see the content  of your message. | A standard message containing a link to decrypt the message and the encryption password hint. Once the recipient opens the link, the system will ask for the encryption password and then show the message content content | Encrypted format in the database        | No                                                    |

### Account Module

Using the account module you can:
- Update your account information (such as username), or change your password
- Update your check-in destinations. These are the delivery channels the system will use to send you check-in notifications
- Configure daily check-in reminders. See more in the [_Daily Check-in Reminders_](#daily-check-in-reminders) section
- Update your account level settings: Configuration for SMTP, SMS and Telegram
- Test your settings by sending test Emails, SMS and telegram messages

#### Check-in Destinations

This is where you specify where should the system send you check-in notifications:
- Email: Specify a comma-separated list of destination emails (recipients)
- SMS: Specify a SMS service provider and a comma-separated list of destination phone numbers
- Telegram: Specify a comma-separated list of Telegram chat-ids where the messages will be delivered. See how to get the chat ids in the [_Telegram_](#telegram) section

#### Daily Check-in Reminders

Instead of relying solely on logging into the website to stay active, you can enable **daily check-in reminders**. When enabled, the system will send you a daily reminder through your chosen channels (Email, SMS, or Telegram) if you haven't checked in yet that day. This is the easiest way to stay active without having to log in every day.

##### Setup

To enable daily check-in reminders, go to _Account > Daily Check-in Reminders_ and:
1. Check **Enable daily check-in reminders**
2. Select which channels you want to receive reminders on (Email, SMS, Telegram). Only channels you have already configured in your [check-in destinations](#check-in-destinations) will be available
3. Save your settings

Once enabled, you will see your personal **Daily Check-in Link**. You can bookmark this link for quick one-click access — clicking it will check you in without requiring login.

##### How it works

1. Every day (by default at 9:00 AM UTC, configurable via `DAILY_CHECKIN_JOB_CRON`), the system checks if you have been active today
2. If you **have** already been active (logged in or checked in), no reminder is sent
3. If you **haven't**, the system sends a reminder through your selected channels:
   - **Email / SMS**: Contains a check-in link — click it to confirm you are still available
   - **Telegram**: Contains an inline **"✅ 確認簽到"** button — tap the button directly in Telegram to check in instantly without opening a browser. A backup link is also included in case the button doesn't work

##### Daily reminders vs. Check-in notifications

| | Daily Check-in Reminders | Check-in Notifications |
|---|---|---|
| **Purpose** | Routine daily attendance | Urgent alert after prolonged absence |
| **When sent** | Every day if not yet active | After your configured absence period (e.g., 3 days) |
| **Tone** | Casual and friendly | Urgent |
| **Consequence of ignoring** | None by itself, but may eventually trigger a check-in notification | If not responded within the grace period, your messages will be delivered |

Both can coexist — the daily reminders help you avoid triggering the check-in notifications entirely.

##### Telegram inline button

For the Telegram inline button to work, you need to configure a webhook. See the [Telegram Webhook](#telegram-webhook-for-inline-button-support) section for setup instructions.

Without the webhook, daily check-in reminders via Telegram will still be sent with a backup link, but the inline button won't respond.

##### Testing

A test script is included to verify daily check-in reminders are working:

```bash
# Docker
docker exec -it gonemanswitch node /app/scripts/test-daily-checkin.js [username]

# Local development
node scripts/test-daily-checkin.js [username]
```

The script will:
1. Temporarily set your `last_checkin_at` to yesterday (simulating inactivity)
2. Trigger the daily check-in reminder job
3. Wait for you to click the check-in button in Telegram (or the link in Email/SMS)
4. Verify that the check-in was recorded on the server
5. Restore your `last_checkin_at` to now

> [!NOTE]
> Do not open the website while running this script, as logging in will also update your activity status and interfere with the test results.

#### Account Level Settings

This is where you specify the configuration parameters needed by the system to send Emails, SMS or Telegram messages. You don't have to configure all channels, but you should configure at least one so that your check-in notifications and messages can be delivered. Because these settings are per user, each user will have to setup it's own information.

##### SMTP

Store the SMTP configuration entries in _Account > Account Level Settings > SMTP_:
- host: Hostname or IP address to connect to
- port: Port to connect to
- secure:  if true the connection will use TLS when connecting to server. If `false` (the default) then TLS is used if server supports the STARTTLS extension. In most cases set this value to true if you are connecting to port 465. For port 587 or 25 keep it `false` (i.e unchecked)
- from:  The email address of the sender. All email addresses can be plain `sender@server.com` or formatted `"Sender Name" sender@server.com`
- username: Username
- password: Password for the user, or application password
- auth mechanism: Indicates the authetication type

You can read more about SMTP configuration options [here](https://nodemailer.com/smtp/). You can validate your SMTP settings by using the feature [_Test Your Settings_](#test-your-settings).

##### Twilio

Configuration parameters needed to send SMS messages through Twilio:
- Account SID: Account string unique identifier
- Auth Token: Account authorization token
- From Number: Phone number you bought from Twilio. It will be used as the source number of the SMS messages the system sends

Follow [this Twilio tutorial](https://www.twilio.com/docs/messaging/quickstart/node) to see how to obtain those three values from your Twilio console.

Once you get those values, store them in _Account > Account Level Settings > Twilio_

##### Telegram

The first step is creating a Telegram Bot so that the system can send messages through it:
1. Follow the [How Do I Create a Bot guide](https://core.telegram.org/bots#how-do-i-create-a-bot) to create a Telegram Bot
2. Get your bot token with [Obtain Your Bot Token guide](https://core.telegram.org/bots/tutorial#obtain-your-bot-token)

Your Bot token should look like this:
```bash
9581632541:AAFD81qewr3ouhsdg0983n3aasdf2l3k4a
```

Store your token in the **Bot Token** (_Account > Account Level Settings > Telegram_) field

To retrieve the chat id of a particular conversation you need to:
- Share the Bot with the Telegram user you want to send messages to. It can be you or someone else
- Make this person send a message to your Bot, it can be anything
- Replace the place holder with your Bot token here `https://api.telegram.org/bot<REPLACE_THIS_WITH_YOUR_BOT_TOKEN>/getUpdates`. Paste the resultant URL in your browser and open it
- The chat id will be in the field `result[0].message.chat.id``

For instance, if the result were this:
```json
{
  "result": [
    {
      "message": {
        "from": {
          "id": 222222222,
          // ...
        },
        "chat": {
          "id": 123456789,
          // ...
        },
          // ...
      }
    }
  ]
}
```
Your chat-id would be `123456789`.

##### Telegram Webhook (for Inline Button support)

If you want the Telegram inline button in daily check-in reminders to work, you need to configure a webhook so the system can receive button clicks from Telegram.

**Prerequisites:**
- Your application must be accessible via a **public HTTPS URL** (Telegram only sends webhooks to HTTPS endpoints)
- `SERVER_URL` environment variable must be set to your public URL (e.g., `https://yourdomain.com`)

**Setup:**

1. Set the `TELEGRAM_WEBHOOK_SECRET` environment variable to any secret random string. This is used to validate that incoming webhook requests are genuinely from Telegram (via the `X-Telegram-Bot-Api-Secret-Token` header)
2. Restart the application — the webhook will be registered automatically on startup for all configured Telegram bot tokens

**How it works:**

When a user taps the inline "✅ 確認簽到" button in Telegram:
1. Telegram sends a callback query to `https://your-server-url/telegram/webhook`
2. The system verifies the webhook secret and the sender's identity
3. The system updates the user's last check-in time
4. The system sends a "✅ 已簽到！" confirmation toast back to Telegram

**Security:**
- The webhook secret prevents unauthorized requests from reaching your server
- The sender's Telegram user ID is verified against the user's configured chat IDs, preventing other users from checking in on someone else's behalf

**Troubleshooting:**
- If the inline button doesn't respond, verify that `TELEGRAM_WEBHOOK_SECRET` is set and `SERVER_URL` points to your public HTTPS URL
- You can check the webhook status using the Telegram Bot API: `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getWebhookInfo`. Look for `last_error_date` and `last_error_message` fields to diagnose delivery issues
- Without the webhook, the inline button won't work, but the backup check-in link in the message will always function

#### Test Your Settings

You can check if your settings (SMTP, SMS and Telegram) are valid by going to _Account > Account Level Settings > Test Your Settings_. You can send test Emails, SMS and Telegram messages. The system will let you know of any error while sending these messages.

### System Module

Using the system module you can see the current system settings configured through environment variables.

### Users Module

Using the users module you create, edit and delete users. New users can login and user the system too. There are 2 type of users:
- `ADMIN`: They can create and manage messages, update their account, and access the modules Users and System, meaning they can manage users, see the system information, and send test emails.
- `USER`: They can create and manage messages, and update their account.

## Say Thanks

Do you find the project useful? consider giving it a ⭐, contributing to the project or buying me a coffee.

<a href="https://www.buymeacoffee.com/jhonderson" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" style="height: 50px !important;width: 180px !important;" ></a>

## FAQ

### Can you show me an example of how it works?

Let's say you create a message with the following information:
- Content: `Hello, here is some important information I want you to have...`
- Destinations:
  - Email:
    - Recipients: `bob@hotmail.com, lily@gmail.com`
    - Subject: `Important message for you`
- Check-in Configuration:
  - Send me a check-in notification if I am absent for more than: `6 Months`
  - Deliver this message if I don't respond to my check-in notification after: `10 Days`

After 6 months of absence (you don't login to Gone Man's Switch) you will receive a check-in notification like this:
```
  Hello,

  Could you please confirm you are still available using the following link?: http://localhost:3000/checkin/loooooongcode

  Thanks!
```

Then 2 things may happen:
1. If you confirm the notification by clicking the link within 10 days of receiving it, the message won't be delivered and you will get another notification 6 months later.
1. If you do not confirm the notification within 10 days of receiving it, the message will be delivered to the recipients via email (to `bob@hotmail.com, lily@gmail.com`) and deleted from the system. 

### My check-in notifications/messages are not being delievered

1. Make sure your delivery destination settings are valid by sending a testing email, sms or telegram message in _Account > Account Level Settings > Test Your Settings_.
2. Check the system logs by running `docker logs gonemanswitch`. All important messages, including errors, will be in the logs. For instance, the message `Message with id xxx could not be delivered` means that there was a problem delivering your message, and you will also see more details about the problem: `Error delivering message by SMS: <more details>`.
3. Keep in mind that every time you interact with the website (I.e you open the website while logged in), the system will interprete that as you being available and will mark your checkin notifications as acknowledged. So for a message to be delivered you need to stop interacting with the website for as long as the time period you configure in the message section *Send me a check-in notification if I am absent for more than...*, plus the time period at *Deliver this message if I don't respond to my check-in notification after...*
4. There could be 1 day of delay in receiving your check-in notification: Let's say you create a message on December 9th, specifying that you want to receive check-in notifications if you are absent for more than **1 day**. Let's also say that you logout the same day at 5:01 pm UTC and you stop interacting with the system. By default the check-in notifications job will run on December 10th at 5:00 pm UTC, but since it hasn't been a day since your last interaction, but 23 hours and 59 minutes only, the check-in notification won't be delivered on December 10th as you would expect, and it will be delivered on December 11th 5:00 pm instead.

### Do I have to log in every day to stay active?

No. There are three ways to stay active without logging in:

1. **Daily check-in reminders** (recommended): Enable in _Account > Daily Check-in Reminders_. You will receive a daily notification via Email, SMS, or Telegram. Click the link or tap the Telegram button to confirm you are still available — no login required.
2. **Bookmark your daily check-in link**: Once daily reminders are enabled, you will see a personal check-in link in the settings page. Bookmark it for one-click check-in from any device.
3. **Use the check-in link from notifications**: When you receive a check-in notification (the urgent one after your absence period), clicking the link will also mark you as active.

See the [Daily Check-in Reminders](#daily-check-in-reminders) section for setup instructions.

### What is the difference between daily check-in reminders and check-in notifications?

These are two separate systems that serve different purposes:

- **Daily check-in reminders** are proactive. They are sent every day (if you haven't been active yet) as a low-friction way to maintain your activity status. They have a casual, friendly tone and missing one has no direct consequence.
- **Check-in notifications** are reactive. They are triggered only after your configured absence period (e.g., 3 days without any activity). They are a more urgent alert, and if you don't respond within the configured grace period, your messages will be delivered to the recipients.

Both can coexist — enabling daily reminders helps you avoid ever triggering the urgent check-in notifications. Think of daily reminders as a gentle nudge, and check-in notifications as the actual safety mechanism.

### Telegram messages / webhooks are failing with "fetch failed" in Docker

This is typically caused by Node.js 20+'s "Happy Eyeballs" algorithm (`autoSelectFamily`), which tries both IPv4 and IPv6 connections simultaneously. In Docker networks that can resolve IPv6 DNS but cannot route IPv6 traffic, this causes all outbound HTTPS requests to time out.

The application includes a built-in fix (`setDefaultAutoSelectFamily(false)` in `bin/www`) that disables this behavior. If you are running a custom setup and encounter this issue, you can also set the following in your Docker environment:
```yaml
environment:
  - 'NODE_OPTIONS=--dns-result-order=ipv4first'
```

You can verify the issue by running inside the container:
```bash
# This should work (wget has its own fallback):
wget -q -O - https://api.telegram.org/

# This will fail if the issue is present:
node -e "fetch('https://api.telegram.org/').then(r => console.log(r.status)).catch(e => console.error(e.cause?.code))"
```

### What happens to the message information once it is delivered?

Once delivered, the message information is deleted from the system.

### Is the message content store as plain text?

By default yes, but you can choose to encrypt it using either the server encryption password or a custom encryption password provided by you. See more in the [_Message Content Encryption_](#message-content-encryption) section.

### Can I configure encryption for attachments?

The system doesn't support encrypting attachments at the moment. But you are welcome to encrypt the attachment before uploading it and providing information to the recipients on how to decrypt it.

### How do I know if my SMTP configurations are valid?

You can send a test email from the web UI. See more in the [_Test Your Settings_](#test-your-settings) section.

### Can I invite other users to use my system instance?

Yes, as an administrator you can create other users. Those users can log in and configure their messages. See more in the [_Users Module_](#users-module) section.

## Screenshots

Login:

<img src="./screenshots/login.png" width="700">

Home:

<img src="./screenshots/home.png" width="700">

System:

<img src="./screenshots/system.png" width="700">
