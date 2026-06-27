const api = require('../services/api.service');

module.exports = async (ctx) => {
  const chatId = ctx.chat.id;
  if (!api.isLoggedIn(chatId)) {
    return ctx.reply('⚠️ Please login first. Type /start to begin.');
  }

  try {
    await ctx.reply('⏳ Fetching your health history...');
    const records = await api.getHealthHistory(chatId);

    if (!records || records.length === 0) {
      return ctx.reply('📋 No health records found yet.\nUse /symptom to report your first symptoms!');
    }

    let message = `📋 *Your Recent Health Records*\n\n`;
    records.forEach((r, i) => {
      const date = new Date(r.createdAt).toLocaleDateString('en-IN');
      const risk = { low: '🟢', medium: '🟡', high: '🔴', emergency: '🚨' }[r.riskLevel] || '⚪';
      message += `${i + 1}. ${risk} *${date}*\n`;
      message += `   ${r.symptoms.substring(0, 80)}...\n`;
      message += `   Risk: ${r.riskLevel.toUpperCase()}\n\n`;
    });

    ctx.reply(message, { parse_mode: 'Markdown' });
  } catch (e) {
    ctx.reply('❌ Could not fetch history. Please try again.');
  }
};
