#!/usr/bin/env node

/**
 * Test script for daily check-in reminders.
 *
 * This script:
 * 1. Sets your last_checkin_at to yesterday (simulating inactivity)
 * 2. Triggers the daily check-in reminder job
 * 3. Restores your last_checkin_at to now
 *
 * Prerequisites:
 * - Enable daily check-in reminders in Account > Daily Check-in Reminder
 * - Do NOT open the website while running this script
 *
 * Usage (local):
 *   node scripts/test-daily-checkin.js [username]
 *
 * Usage (Docker):
 *   docker exec gonemanswitch node /app/data/scripts/test-daily-checkin.js [username]
 */

// Disable Happy Eyeballs (autoSelectFamily) to prevent IPv6 connection
// timeouts in Docker networks that resolve IPv6 DNS but can't route IPv6 traffic
require('net').setDefaultAutoSelectFamily(false);

const path = require('path');
const fs = require('fs');

// Detect project root: try __dirname/.. first (local), then /app (Docker)
const localRoot = path.resolve(__dirname, '..');
const dockerRoot = '/app';
const projectRoot = fs.existsSync(path.join(localRoot, 'db', 'sqlite.js')) ? localRoot : dockerRoot;

console.log(`Project root: ${projectRoot}`);

try { require('dotenv').config({ path: path.join(projectRoot, '.env') }); } catch (_) {}

const { initializeDatabase, getDb } = require(path.join(projectRoot, 'db', 'sqlite'));
const { sendDailyCheckinReminders } = require(path.join(projectRoot, 'jobs', 'send-daily-checkin-reminders'));

const username = process.argv[2] || 'admin';

async function main() {
  await initializeDatabase();
  const db = getDb();

  const user = await db.get(
    `SELECT id, username, last_checkin_at, daily_checkin_token,
            json_extract(settings, '$.dailyCheckin.enabled') AS dailyCheckinEnabled,
            json_extract(settings, '$.dailyCheckin.channels') AS dailyCheckinChannels
     FROM users WHERE username = ?`,
    username
  );

  if (!user) {
    console.error(`User '${username}' not found.`);
    process.exit(1);
  }

  console.log(`User: ${user.username} (${user.id})`);
  console.log(`Daily checkin enabled: ${user.dailyCheckinEnabled ? 'Yes' : 'No'}`);
  console.log(`Daily checkin channels: ${user.dailyCheckinChannels || 'None'}`);
  console.log(`Daily checkin token: ${user.daily_checkin_token ? user.daily_checkin_token.substring(0, 8) + '...' : 'Not set'}`);
  console.log(`Current last_checkin_at: ${user.last_checkin_at}`);

  if (!user.daily_checkin_token) {
    console.error('\nDaily check-in is not enabled. Please enable it in Account > Daily Check-in Reminder first.');
    process.exit(1);
  }

  if (!user.dailyCheckinEnabled) {
    console.error('\nDaily check-in is disabled. Please enable it in Account > Daily Check-in Reminder first.');
    process.exit(1);
  }

  // Set last_checkin_at to yesterday
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  await db.run('UPDATE users SET last_checkin_at = ? WHERE id = ?', yesterday, user.id);
  console.log(`\nSet last_checkin_at to: ${yesterday}`);

  // Trigger the daily checkin job
  console.log('\nTriggering daily check-in reminder job...\n');
  try {
    await sendDailyCheckinReminders();
    console.log('\nJob completed. Check your configured channels for the reminder.');
  } catch (err) {
    console.error(`\nJob failed: ${err.message}`);
  }

  // Wait for user to test the check-in button, then verify
  const readline = require('readline');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  await new Promise(resolve => {
    rl.question('\nPress Enter after clicking the check-in button in Telegram to verify...', resolve);
  });
  rl.close();

  // Check if last_checkin_at was updated by the button click
  const updated = await db.get('SELECT last_checkin_at FROM users WHERE id = ?', user.id);
  const wasCheckedIn = updated.last_checkin_at !== yesterday;
  console.log(`\nlast_checkin_at is now: ${updated.last_checkin_at}`);
  console.log(`Was yesterday:          ${yesterday}`);
  console.log(wasCheckedIn
    ? `\nCheck-in button WORKED - last_checkin_at was updated.`
    : `\nCheck-in button DID NOT update last_checkin_at.`);

  // Restore last_checkin_at
  await db.run('UPDATE users SET last_checkin_at = ? WHERE id = ?', new Date().toISOString(), user.id);
  console.log(`Restored last_checkin_at to now.`);
}

main().then(() => process.exit(0)).catch(err => {
  console.error(err);
  process.exit(1);
});
