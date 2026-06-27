/**
 * Photo + Document Handler
 * ─────────────────────────
 * Handles both photos and documents (PDFs, images sent as files).
 *
 * Flow:
 *   Download from Telegram → Upload to backend → Backend does OCR/pdf-parse → AI analysis
 */

const axios   = require('axios');
const FormData= require('form-data');
const api     = require('../services/api.service');

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const API_URL   = process.env.BACKEND_API_URL || 'http://localhost:5000/api';

module.exports = async (ctx) => {
  const chatId = ctx.chat.id;

  if (!api.isLoggedIn(chatId)) {
    return ctx.reply('⚠️ Please login first.\nSend: `LOGIN <phone> <password>`', { parse_mode: 'Markdown' });
  }

  try {
    await ctx.reply('📄 Processing your document... This may take a moment.');

    let fileId, fileName, mimeType;

    if (ctx.message.photo) {
      // Photo — get highest resolution
      const photos = ctx.message.photo;
      fileId   = photos[photos.length - 1].file_id;
      fileName = 'report.jpg';
      mimeType = 'image/jpeg';
    } else if (ctx.message.document) {
      fileId   = ctx.message.document.file_id;
      fileName = ctx.message.document.file_name || 'report.pdf';
      mimeType = ctx.message.document.mime_type || 'application/octet-stream';
    } else {
      return ctx.reply('❌ Please send a photo or document file.');
    }

    // Detect report type from caption
    const caption    = ctx.message.caption || '';
    const reportType = detectReportType(caption, fileName);

    // Download file from Telegram
    const fileInfo = await ctx.telegram.getFile(fileId);
    const fileUrl  = `https://api.telegram.org/file/bot${BOT_TOKEN}/${fileInfo.file_path}`;

    let buffer;
    try {
      const fileRes = await axios.get(fileUrl, {
        responseType: 'arraybuffer',
        timeout:      30000,
      });
      buffer = Buffer.from(fileRes.data);
    } catch (dlErr) {
      return ctx.reply('❌ Could not download file from Telegram. Please try again.');
    }

    // Upload to backend
    const session  = api.getUserSession(chatId);
    const form     = new FormData();
    form.append('report', buffer, { filename: fileName, contentType: mimeType });
    form.append('reportType', reportType);

    let reportId;
    try {
      const response = await axios.post(`${API_URL}/reports`, form, {
        headers: {
          Authorization: `Bearer ${session.token}`,
          ...form.getHeaders(),
        },
        timeout: 60000, // 60s for upload
      });
      reportId = response.data.data.reportId;
    } catch (upErr) {
      const msg = upErr.response?.data?.message || upErr.message;
      console.error('Photo handler upload error:', msg);
      return ctx.reply(
        `❌ Upload failed: ${msg}\n\nPlease try again or upload via the website.`
      );
    }

    const fileTypeName = fileName.toLowerCase().endsWith('.pdf') ? 'PDF' : 'image';

    await ctx.reply(
      `✅ *Report uploaded successfully!*\n\n` +
      `📊 Our AI is analyzing your ${fileTypeName}...\n` +
      `You'll receive the results shortly.\n\n` +
      `Report ID: \`${reportId}\`\n` +
      `Visit the RuralCare website to view detailed analysis.`,
      { parse_mode: 'Markdown' }
    );

    // Poll for results (max 120 seconds)
    pollReportResult(ctx, chatId, reportId, session.token, fileTypeName);

  } catch (error) {
    console.error('Photo handler error:', error.message);
    ctx.reply('❌ Could not process document. Please try again or upload via the website.');
  }
};

function detectReportType(caption, fileName = '') {
  const text = (caption + ' ' + fileName).toLowerCase();
  if (text.includes('blood') || text.includes('खून') || text.includes('cbc') || text.includes('haemoglobin'))
    return 'blood_report';
  if (text.includes('prescription') || text.includes('नुस्खा') || text.includes('rx'))
    return 'prescription';
  if (text.includes('xray') || text.includes('x-ray') || text.includes('x ray') || text.includes('scan'))
    return 'xray';
  return 'other';
}

// Poll backend for OCR + AI results
async function pollReportResult(ctx, chatId, reportId, token, fileTypeName) {
  const MAX_ATTEMPTS = 24;  // 24 × 5s = 120s max
  let   attempts     = 0;

  const interval = setInterval(async () => {
    attempts++;
    try {
      const res    = await axios.get(`${API_URL}/reports/${reportId}`, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 10000,
      });
      const report = res.data.data.report;

      if (report.status === 'completed') {
        clearInterval(interval);

        let message = `📊 *${fileTypeName} Analysis Complete*\n\n`;

        if (report.aiSummary) {
          message += `*Summary:*\n${report.aiSummary}\n\n`;
        }

        if (report.keyFindings?.length > 0) {
          message += `*Key Findings:*\n`;
          report.keyFindings.forEach(f => { message += `• ${f}\n`; });
          message += '\n';
        }

        if (report.abnormalValues?.length > 0) {
          message += `⚠️ *Abnormal Values:*\n`;
          report.abnormalValues.forEach(v => { message += `• ${v}\n`; });
          message += '\n';
        }

        if (report.recommendations?.length > 0) {
          message += `✅ *Recommendations:*\n`;
          report.recommendations.forEach(r => { message += `• ${r}\n`; });
        }

        await ctx.reply(message, { parse_mode: 'Markdown' });

      } else if (report.status === 'failed') {
        clearInterval(interval);
        const reason = report.aiSummary || 'Unknown error';
        await ctx.reply(
          `❌ *Could not analyze this ${fileTypeName}*\n\n` +
          `Reason: ${reason}\n\n` +
          `*Tips:*\n` +
          `• For PDFs: make sure the PDF has selectable text (not a scanned image)\n` +
          `• For images: upload a clear, well-lit photo with all text visible\n` +
          `• Try a different file format if the issue persists`,
          { parse_mode: 'Markdown' }
        );
      } else if (attempts >= MAX_ATTEMPTS) {
        clearInterval(interval);
        await ctx.reply(
          `⏳ Analysis is taking longer than expected.\n` +
          `Visit the RuralCare website to check the status of your report.`
        );
      }
    } catch {
      if (attempts >= MAX_ATTEMPTS) clearInterval(interval);
    }
  }, 5000);
}
