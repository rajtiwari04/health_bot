/**
 * voice.handler.js
 * ─────────────────
 * Voice notes → download → send to backend STT endpoint → AI analysis
 *
 * NOTE: Faster-Whisper runs as a Python sidecar service.
 * The backend /api/chat/voice endpoint handles the actual transcription.
 */

const axios  = require('axios');
const api    = require('../services/api.service');

const BOT_TOKEN  = process.env.TELEGRAM_BOT_TOKEN;
const API_URL    = process.env.BACKEND_API_URL || 'http://localhost:5000/api';

module.exports = async (ctx) => {
  const chatId = ctx.chat.id;

  if (!api.isLoggedIn(chatId)) {
    return ctx.reply('⚠️ Please login first. Type /start');
  }

  try {
    await ctx.reply('🎙️ Processing your voice message...');
    await ctx.sendChatAction('typing');

    // Get file URL from Telegram
    const fileId   = ctx.message.voice.file_id;
    const fileInfo = await ctx.telegram.getFile(fileId);
    const fileUrl  = `https://api.telegram.org/file/bot${BOT_TOKEN}/${fileInfo.file_path}`;

    // Download audio buffer
    const audioResponse = await axios.get(fileUrl, { responseType: 'arraybuffer' });
    const audioBuffer   = Buffer.from(audioResponse.data);

    // Send to backend voice endpoint
    const session = api.getUserSession(chatId);
    const FormData = require('form-data');
    const form = new FormData();
    form.append('audio', audioBuffer, { filename: 'voice.ogg', contentType: 'audio/ogg' });

    const response = await axios.post(`${API_URL}/chat/voice`, form, {
      headers: {
        Authorization: `Bearer ${session.token}`,
        ...form.getHeaders(),
      },
    });

    const { transcript, aiResponse, language } = response.data.data;

    await ctx.reply(
      `🎙️ *You said:*\n_${transcript}_\n\n` +
      `🤖 *RuralCare AI:*\n${aiResponse}`,
      { parse_mode: 'Markdown' }
    );
  } catch (error) {
    console.error('Voice handler error:', error.message);
    ctx.reply('❌ Could not process voice message. Please try typing your symptoms instead.');
  }
};
