import { AppError } from './errorHandler.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function assertUUID(value, fieldName = 'id') {
  if (!value || !UUID_RE.test(String(value))) {
    throw new AppError(400, 'VALIDATION_ERROR', `Invalid ${fieldName} format.`);
  }
  return String(value);
}

export function assertEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Please enter a valid email address.');
  }
  return email;
}

export function assertPositiveInt(value, fieldName = 'quantity', max = 20) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1 || num > max) {
    throw new AppError(400, 'VALIDATION_ERROR', `${fieldName} must be an integer between 1 and ${max}.`);
  }
  return num;
}

export function assertNonNegativeNumber(value, fieldName = 'amount') {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new AppError(400, 'VALIDATION_ERROR', `${fieldName} must be a non-negative number.`);
  }
  return Math.round(num * 100) / 100;
}

export function sanitizeText(value, maxLen = 500) {
  return String(value ?? '').trim().slice(0, maxLen);
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}
