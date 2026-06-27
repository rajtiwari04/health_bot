module.exports = async (ctx) => {
  ctx.session = ctx.session || {};
  ctx.session.awaitingReport = true;
  ctx.reply(
    `📄 *Upload Medical Report*\n\n` +
    `Please send a photo or PDF of:\n` +
    `• Blood report\n` +
    `• Prescription\n` +
    `• X-ray or scan report\n\n` +
    `Our AI will analyze and explain the report in simple language.`
  );
};
