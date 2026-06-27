module.exports = async (ctx) => {
  ctx.reply(
    `📅 *Appointment Booking*\n\n` +
    `To book a doctor appointment, please visit:\n` +
    `🌐 *RuralCare Website*\n\n` +
    `You can also call your nearest health center.\n\n` +
    `_Telemedicine appointments can be booked online._`,
    { parse_mode: 'Markdown' }
  );
};
