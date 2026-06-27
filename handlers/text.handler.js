/**
 * Text Message Handler
 * ─────────────────────
 * Handles all text messages sent to the bot.
 *
 * Commands handled here (not slash commands):
 *   LINK <phone> <password>  → links account + sends OTP to this chat
 *   LOGIN <phone> <password> → logs in (for returning users already linked)
 *   OTP <code>               → legacy manual OTP entry (not needed now)
 *   anything else            → AI health chat
 */

const api = require('../services/api.service');

module.exports = async (ctx) => {
  const chatId = ctx.chat.id;
  const text   = ctx.message.text.trim();
  ctx.session  = ctx.session || {};

  const upper = text.toUpperCase();

  // ── LINK command: links Telegram account + sends OTP automatically ──────────
  if (upper.startsWith('LINK ')) {
    const parts = text.split(' ');
    if (parts.length < 3) {
      return ctx.reply(
        '❌ Format: `LINK <phone> <password>`\n\nExample: `LINK 9116269380 mypassword`',
        { parse_mode: 'Markdown' }
      );
    }

    const phone    = parts[1];
    const password = parts.slice(2).join(' ');

    await ctx.reply('⏳ Linking your account...');

    try {
      const result = await api.linkAndSendOTP(phone, password, chatId);
      api.saveUserSession(chatId, result.token, result.user);
      ctx.session.sessionId = null;

      return ctx.reply(
        `✅ *Telegram Linked Successfully!*\n\n` +
        `Welcome, *${result.user.fullName}*! 🎉\n\n` +
        `📨 *Your OTP has been sent above.* ↑\n` +
        `Enter it on the RuralCare website:\n` +
        `Profile → Telegram Verification → Enter OTP\n\n` +
        `_OTP is valid for 10 minutes._`,
        { parse_mode: 'Markdown' }
      );
    } catch (err) {
      return ctx.reply(
        `❌ *Linking failed*\n\n${err.message}\n\n` +
        `Make sure you registered at the RuralCare website first.`,
        { parse_mode: 'Markdown' }
      );
    }
  }

  // ── LOGIN command: for already-linked users who need to re-authenticate ─────
  if (upper.startsWith('LOGIN ')) {
    const parts = text.split(' ');
    if (parts.length < 3) {
      return ctx.reply(
        '❌ Format: `LOGIN <phone> <password>`',
        { parse_mode: 'Markdown' }
      );
    }

    const phone    = parts[1];
    const password = parts.slice(2).join(' ');

    await ctx.reply('⏳ Logging in...');

    try {
      const { user, token } = await api.loginByPhone(phone, password);
      api.saveUserSession(chatId, token, user);
      ctx.session.sessionId = null;

      return ctx.reply(
        `✅ *Login successful!*\n\nWelcome, *${user.fullName}*!\n\n` +
        `🏥 You can now:\n` +
        `• Type your symptoms in any language\n` +
        `• Send a voice note 🎙️\n` +
        `• Send a photo of a medical report 📄\n` +
        `• Use /symptom for structured analysis\n` +
        `• Use /help for all commands`,
        { parse_mode: 'Markdown' }
      );
    } catch (err) {
      return ctx.reply('❌ Login failed. Check your phone number and password.');
    }
  }

  // ── Not logged in ────────────────────────────────────────────────────────────
  if (!api.isLoggedIn(chatId)) {
    return ctx.reply(
      `👋 *Welcome to RuralCare AI!*\n\n` +
      `To get started:\n\n` +
      `*Already registered on the website?*\n` +
      `Send: \`LINK <phone> <password>\`\n\n` +
      `*Example:*\n` +
      `\`LINK 9876543210 mypassword\`\n\n` +
      `This will link your Telegram and send your verification OTP automatically.\n\n` +
      `_Don't have an account? Visit the RuralCare website to register._`,
      { parse_mode: 'Markdown' }
    );
  }

  // ── Symptom analysis mode (triggered by /symptom command) ───────────────────
  if (ctx.session.awaitingSymptoms) {
    ctx.session.awaitingSymptoms = false;
    await ctx.reply('🔍 Analyzing your symptoms...');

    try {
      const { analysis } = await api.analyzeSymptoms(chatId, text);
      const riskEmoji = { low: '🟢', medium: '🟡', high: '🔴', emergency: '🚨' }[analysis.riskLevel] || '⚪';

      let response = `${riskEmoji} *Symptom Analysis*\n\n`;
      response    += `*Summary:*\n${analysis.aiSummary}\n\n`;

      if (analysis.isEmergency) {
        response += `🚨 *EMERGENCY* — Please seek medical help immediately!\n📞 Call 108 (Free ambulance)\n\n`;
      }

      if (analysis.homeRemedies?.length > 0) {
        response += `🌿 *Home Remedies:*\n`;
        analysis.homeRemedies.forEach(r => { response += `• ${r}\n`; });
        response += '\n';
      }

      if (analysis.recommendedActions?.length > 0) {
        response += `✅ *Recommended Actions:*\n`;
        analysis.recommendedActions.forEach(a => { response += `• ${a}\n`; });
      }

      return ctx.reply(response, { parse_mode: 'Markdown' });
    } catch {
      return ctx.reply('❌ Could not analyze symptoms. Please try again.');
    }
  }

  // ── General AI chat ──────────────────────────────────────────────────────────
  try {
    await ctx.sendChatAction('typing');

    if (!ctx.session.sessionId) {
      ctx.session.sessionId = require('crypto').randomUUID();
    }

    const { response } = await api.sendChatMessage(chatId, text, ctx.session.sessionId);
    await ctx.reply(response);
  } catch (err) {
    if (err.message === 'NOT_LOGGED_IN') {
      ctx.session = {};
      ctx.reply(
        '⚠️ Session expired.\nPlease login again:\n`LOGIN <phone> <password>`',
        { parse_mode: 'Markdown' }
      );
    } else {
      ctx.reply('❌ Could not process your message. Please try again.');
    }
  }
};
