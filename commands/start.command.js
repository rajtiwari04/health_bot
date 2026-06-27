
const api = require('../services/api.service');

module.exports = async (ctx) => {
  const chatId = ctx.chat.id;

  if (api.isLoggedIn(chatId)) {
    const session = api.getUserSession(chatId);
    return ctx.reply(
      `✅ *Welcome back, ${session.user.fullName}!*\n\n` +
      `🏥 RuralCare AI is here to help you.\n\n` +
      `*Quick Actions:*\n` +
      `• Just type your symptoms in any language\n` +
      `• Send a voice note 🎙️\n` +
      `• Send a photo of your medical report 📄\n\n` +
      `*Commands:*\n` +
      `/symptom — Structured symptom analysis\n` +
      `/history — Recent health records\n` +
      `/reminder — Medication reminders\n` +
      `/appointment — Book appointment\n` +
      `/report — Upload medical report\n` +
      `/help — All commands`,
      { parse_mode: 'Markdown' }
    );
  }

  ctx.reply(
    `🏥 *Welcome to RuralCare AI!*\n` +
    `_Multilingual healthcare assistant for rural India_\n\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `*New user? Link your account:*\n\n` +
    `1️⃣ Register at the RuralCare website\n` +
    `2️⃣ Come back here and send:\n\n` +
    `\`LINK <phone> <password>\`\n\n` +
    `*Example:*\n` +
    `\`LINK 9876543210 mypassword\`\n\n` +
    `This will:\n` +
    `✅ Link your Telegram account\n` +
    `✅ Send your verification OTP automatically\n` +
    `✅ Enable all notifications\n\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `*Already linked? Login with:*\n` +
    `\`LOGIN <phone> <password>\``,
    { parse_mode: 'Markdown' }
  );
};
