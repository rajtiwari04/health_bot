/**
 * Bot API Service
 * ───────────────
 * All HTTP calls from the Telegram bot to the backend REST API.
 */

const axios = require('axios');

const API_URL = process.env.BACKEND_API_URL || 'http://localhost:5000/api';

// In-memory token store: telegramChatId → { token, user }
const userSessions = new Map();

function getHeaders(chatId) {
  const session = userSessions.get(String(chatId));
  if (!session) return null;
  return { Authorization: `Bearer ${session.token}` };
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

// For already-linked users (LOGIN command)
async function loginByPhone(phone, password) {
  const res = await axios.post(`${API_URL}/auth/login`, { phone, password });
  return res.data.data; // { user, token }
}

// For NEW linking (LINK command) — links + sends OTP automatically
async function linkAndSendOTP(phone, password, telegramChatId) {
  const res = await axios.post(`${API_URL}/auth/link-telegram-otp`, {
    phone,
    password,
    telegramChatId: String(telegramChatId),
  });
  return res.data.data; // { user, token, otpSent }
}

function saveUserSession(chatId, token, user) {
  userSessions.set(String(chatId), { token, user });
}

function getUserSession(chatId) {
  return userSessions.get(String(chatId)) || null;
}

function isLoggedIn(chatId) {
  return userSessions.has(String(chatId));
}

// ─── Chat ─────────────────────────────────────────────────────────────────────

async function sendChatMessage(chatId, message, sessionId) {
  const headers = getHeaders(chatId);
  if (!headers) throw new Error('NOT_LOGGED_IN');

  const res = await axios.post(
    `${API_URL}/chat/message`,
    { message, sessionId, fromTelegram: true },
    { headers }
  );
  return res.data.data;
}

async function analyzeSymptoms(chatId, symptoms) {
  const headers = getHeaders(chatId);
  if (!headers) throw new Error('NOT_LOGGED_IN');

  const res = await axios.post(`${API_URL}/chat/analyze-symptoms`, { symptoms }, { headers });
  return res.data.data;
}

// ─── Health History ───────────────────────────────────────────────────────────

async function getHealthHistory(chatId) {
  const headers = getHeaders(chatId);
  if (!headers) throw new Error('NOT_LOGGED_IN');

  const res = await axios.get(`${API_URL}/patient/health-history?limit=5`, { headers });
  return res.data.data.records;
}

// ─── Reports ─────────────────────────────────────────────────────────────────

async function uploadReport(chatId, fileBuffer, fileName, reportType) {
  const headers = getHeaders(chatId);
  if (!headers) throw new Error('NOT_LOGGED_IN');

  const FormData = require('form-data');
  const form     = new FormData();
  form.append('report', fileBuffer, { filename: fileName });
  form.append('reportType', reportType || 'other');

  const res = await axios.post(`${API_URL}/reports/upload`, form, {
    headers: { ...headers, ...form.getHeaders() },
  });
  return res.data.data;
}

// ─── Reminders ────────────────────────────────────────────────────────────────

async function getReminders(chatId) {
  const headers = getHeaders(chatId);
  if (!headers) throw new Error('NOT_LOGGED_IN');

  const res = await axios.get(`${API_URL}/patient/medication-reminders`, { headers });
  return res.data.data.reminders;
}

// ─── Report poll ──────────────────────────────────────────────────────────────

async function getReportStatus(chatId, reportId) {
  const headers = getHeaders(chatId);
  if (!headers) throw new Error('NOT_LOGGED_IN');

  const res = await axios.get(`${API_URL}/reports/${reportId}`, { headers });
  return res.data.data.report;
}

module.exports = {
  loginByPhone,
  linkAndSendOTP,
  saveUserSession,
  getUserSession,
  isLoggedIn,
  sendChatMessage,
  analyzeSymptoms,
  getHealthHistory,
  uploadReport,
  getReminders,
  getReportStatus,
};
