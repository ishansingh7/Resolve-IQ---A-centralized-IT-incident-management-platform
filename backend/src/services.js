import bcrypt from 'bcryptjs';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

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

export function scopeFor(user) {
  if (user.role === 'administrator') return {};
  return user.role === 'engineer' ? { assignee: user._id } : { reporter: user._id };
}

export function actionsFor(user, incident) {
  const allowed = [];
  const administrator = user.role === 'administrator';
  const assignedEngineer = user.role === 'engineer' && String(incident.assignee?._id ?? incident.assignee) === String(user._id);
  const reporter = user.role === 'employee' && String(incident.reporter?._id ?? incident.reporter) === String(user._id);
  if ((administrator || assignedEngineer) && incident.assignee && ['Open', 'Reopened'].includes(incident.status)) allowed.push('In Progress');
  if ((administrator || assignedEngineer) && incident.status === 'In Progress') allowed.push('Resolved');
  if (administrator || reporter) {
    if (incident.status === 'Resolved') allowed.push('Closed', 'Reopened');
    if (incident.status === 'Closed') allowed.push('Reopened');
  }
  return allowed;
}
