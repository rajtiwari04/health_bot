module.exports = async (ctx) => {
  ctx.session = ctx.session || {};
  ctx.session.awaitingSymptoms = true;
  ctx.reply(
    `🩺 *Symptom Checker*\n\n` +
    `Please describe your symptoms in detail.\n` +
    `You can write in Hindi, English, or your local language.\n\n` +
    `_Example: "Mujhe 2 din se bukhaar hai aur sar dard ho raha hai"_`,
    { parse_mode: 'Markdown' }
  );
};
