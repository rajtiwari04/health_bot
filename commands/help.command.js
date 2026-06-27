module.exports = async (ctx) => {
  ctx.reply(
    `🏥 *RuralCare AI - Help*\n\n` +
    `*Commands:*\n` +
    `• /start - Start the bot\n` +
    `• /symptom - Report symptoms for AI analysis\n` +
    `• /history - View your recent health records\n` +
    `• /reminder - View medication reminders\n` +
    `• /appointment - Book a doctor appointment\n` +
    `• /report - Upload blood report or prescription\n\n` +
    `*Quick Actions:*\n` +
    `• Just type your symptoms in any language\n` +
    `• Send a voice note to describe symptoms\n` +
    `• Send a photo of your medical report\n\n` +
    `*Supported Languages:*\n` +
    `Hindi • English • Bhojpuri • Awadhi\n` +
    `Bengali • Marathi • Tamil • Telugu`,
    { parse_mode: 'Markdown' }
  );
};
