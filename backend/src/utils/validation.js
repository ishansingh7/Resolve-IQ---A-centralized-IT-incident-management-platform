import bcrypt from 'bcryptjs';
import { HttpError } from './HttpError.js';

export function requiredText(value, label, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw new HttpError(400, `${label} must contain 1–${max} characters.`);
  }
  return value.trim();
}

export function normalizeEmail(value) {
  const email = requiredText(value, 'Email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Enter a valid email address.');
  return email;
}

export function validPassword(value) {
  return typeof value === 'string' && value.length >= 8 && Buffer.byteLength(value, 'utf8') <= 72;
}

export async function hashPassword(value) {
  if (!validPassword(value)) throw new HttpError(400, 'Password must contain at least 8 characters and fit within 72 UTF-8 bytes.');
  return bcrypt.hash(value, 12);
}
