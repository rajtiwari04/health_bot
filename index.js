require('dotenv').config();
const { Telegraf, session } = require('telegraf');
const { message } = require('telegraf/filters');

// Commands
const startCommand       = require('./commands/start.command');
const helpCommand        = require('./commands/help.command');
const symptomCommand     = require('./commands/symptom.command');
const historyCommand     = require('./commands/history.command');
const reminderCommand    = require('./commands/reminder.command');
const appointmentCommand = require('./commands/appointment.command');
const reportCommand      = require('./commands/report.command');

// Handlers
const textHandler  = require('./handlers/text.handler');
const voiceHandler = require('./handlers/voice.handler');
const photoHandler = require('./handlers/photo.handler');

const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN, {
  // Longer timeouts for unstable networks (important for India)
  telegram: {
    apiRoot:         'https://api.telegram.org',
    webhookReply:    false,
  },
  handlerTimeout: 90_000, // 90 second handler timeout
});

// Session middleware
bot.use(session());

// ─── Commands ─────────────────────────────────────────────────────────────────
bot.command('start',       startCommand);
bot.command('help',        helpCommand);
bot.command('symptom',     symptomCommand);
bot.command('history',     historyCommand);
bot.command('reminder',    reminderCommand);
bot.command('appointment', appointmentCommand);
bot.command('report',      reportCommand);

// ─── Message handlers ─────────────────────────────────────────────────────────
bot.on(message('text'),     textHandler);
bot.on(message('voice'),    voiceHandler);
bot.on(message('photo'),    photoHandler);
bot.on(message('document'), photoHandler); // PDFs as documents

// ─── Error handler ────────────────────────────────────────────────────────────
bot.catch((err, ctx) => {
  console.error('Bot error:', err.message);
  // Don't crash on individual message errors
  try {
    ctx.reply('❌ Something went wrong. Please try again or type /help');
  } catch { /* ignore send errors */ }
});

// ─── Launch with retry logic ──────────────────────────────────────────────────
async function startBot(retryCount = 0) {
  const MAX_RETRIES = 10;
  const RETRY_DELAY = Math.min(5000 * (retryCount + 1), 60000); // max 60s

  try {
    console.log(`🤖 Starting RuralCare Telegram Bot (attempt ${retryCount + 1})...`);

    await bot.launch({
      allowedUpdates: ['message', 'callback_query'],
      dropPendingUpdates: true, // Ignore messages received while bot was offline
    });

    console.log('✅ RuralCare Telegram Bot is running!');
    console.log(`Bot username: @${bot.botInfo?.username}`);
  } catch (err) {
    if (err.code === 'ETIMEDOUT' || err.code === 'ECONNREFUSED' || err.message?.includes('timeout')) {
      if (retryCount < MAX_RETRIES) {
        console.error(`❌ Network error (${err.code || 'TIMEOUT'}). Retrying in ${RETRY_DELAY / 1000}s... (${retryCount + 1}/${MAX_RETRIES})`);
        console.log('💡 If this keeps failing, check your internet connection or use a VPN.');
        setTimeout(() => startBot(retryCount + 1), RETRY_DELAY);
      } else {
        console.error('❌ Max retries reached. Could not connect to Telegram API.');
        console.error('📱 Possible reasons:');
        console.error('   1. Telegram is blocked in your region — try a VPN');
        console.error('   2. No internet connection');
        console.error('   3. Invalid bot token in .env file');
        process.exit(1);
      }
    } else {
      // Non-network error (e.g. invalid token) — fail immediately
      console.error('❌ Bot startup failed:', err.message);
      process.exit(1);
    }
  }
}

// Handle bot disconnections during runtime
bot.telegram.on?.('error', (err) => {
  console.error('Telegram connection error:', err.message);
});

startBot();

// Graceful shutdown
process.once('SIGINT',  () => { console.log('Stopping bot...'); bot.stop('SIGINT'); });
process.once('SIGTERM', () => { console.log('Stopping bot...'); bot.stop('SIGTERM'); });

// Restart on uncaught errors instead of crashing
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err.message);
  // Don't exit — let the bot keep running
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason);
  // Don't exit
});
