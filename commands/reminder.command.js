const api = require('../services/api.service');

module.exports = async (ctx) => {
  const chatId = ctx.chat.id;
  if (!api.isLoggedIn(chatId)) {
    return ctx.reply('⚠️ Please login first. Type /start to begin.');
  }

  try {
    const reminders = await api.getReminders(chatId);

    if (!reminders || reminders.length === 0) {
      return ctx.reply(
        '💊 No active medication reminders.\n\nVisit the RuralCare website to add your medications.'
      );
    }

    let message = `💊 *Your Medication Reminders*\n\n`;
    reminders.forEach((r, i) => {
      message += `${i + 1}. *${r.medicationName}*\n`;
      message += `   Dosage: ${r.dosage || 'As prescribed'}\n`;
      message += `   Times: ${r.reminderTimes.join(', ')}\n\n`;
    });

    ctx.reply(message, { parse_mode: 'Markdown' });
  } catch (e) {
    ctx.reply('❌ Could not fetch reminders. Please try again.');
  }
};
