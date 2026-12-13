import { MANAGED_ROLES, ROLE_LABELS } from '@resolveiq/shared/roles';
import mongoose from 'mongoose';
import { Incident } from '../models/Incident.js';
import { SlaPolicy } from '../models/SlaPolicy.js';
import { User } from '../models/User.js';
import { hashPassword, normalizeEmail, requiredText } from '../utils/validation.js';
import { HttpError } from '../utils/HttpError.js';

function directoryEntry({ _id, name, email, role, active, createdAt }) {
  return { _id, name, email, role, active: active !== false, createdAt };
}

function managedRole(role) {
  if (!MANAGED_ROLES.includes(role)) throw new HttpError(400, 'Select Employee or IT Engineer.');
  return role;
}

export async function listUsers(_req, res) {
  const users = await User.find().select('name email role active createdAt').sort({ name: 1, email: 1 }).lean();
  res.json(users.map(directoryEntry));
}

export async function createUser(req, res) {
  const name = requiredText(req.body?.name, 'Name', 80);
  const email = normalizeEmail(req.body?.email);
  const role = managedRole(req.body?.role);
  const passwordHash = await hashPassword(req.body?.password);
  const user = await User.create({ name, email, role, passwordHash, activity: [{
    actor: req.user._id, action: `Created ${ROLE_LABELS[role]} account`, at: new Date(),
  }] });
  res.status(201).json(directoryEntry(user));
}

export async function updateUser(req, res) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) throw new HttpError(404, 'Account not found.');
  const user = await User.findById(req.params.id).select('+sessionVersion');
  if (!user) throw new HttpError(404, 'Account not found.');
  if (!MANAGED_ROLES.includes(user.role)) throw new HttpError(403, 'Only employee and IT engineer accounts can be managed here.');

  const { name, role, active } = req.body ?? {};
  const changes = [];
  if (name !== undefined && name !== user.name) {
    user.name = requiredText(name, 'Name', 80);
    changes.push('changed the name');
  }
  if (role !== undefined && role !== user.role) {
    user.role = managedRole(role);
    changes.push(`changed the role to ${ROLE_LABELS[role]}`);
  }
  if (active !== undefined && typeof active !== 'boolean') throw new HttpError(400, 'Select an account status.');
  if (active !== undefined && active !== (user.active !== false)) {
    user.active = active;
    changes.push(active ? 'activated the account' : 'deactivated the account');
  }
  if (changes.length) {
    if (user.isModified('role') || user.isModified('active')) user.sessionVersion += 1;
    user.activity.push({ actor: req.user._id, action: `Administrator ${changes.join(', ')}`, at: new Date() });
    await user.save();
  }
  res.json(directoryEntry(user));
}

const AUDIT_LIMIT = 100;

function auditEntries(model, type, subject) {
  return model.aggregate([
    { $project: { activity: 1, subject } },
    { $unwind: '$activity' },
    { $sort: { 'activity.at': -1, 'activity._id': -1 } },
    { $limit: AUDIT_LIMIT },
    { $project: {
      _id: '$activity._id', targetId: '$_id', type: { $literal: type }, subject: 1,
      actor: '$activity.actor', action: '$activity.action', at: '$activity.at',
    } },
  ]);
}

export async function listAudit(_req, res) {
  const entries = (await Promise.all([
    auditEntries(Incident, 'Incident', '$title'),
    auditEntries(User, 'Account', '$name'),
    auditEntries(SlaPolicy, 'SLA policy', { $literal: 'Resolution targets' }),
  ])).flat().sort((left, right) => right.at - left.at || String(right._id).localeCompare(String(left._id))).slice(0, AUDIT_LIMIT);
  res.json(await User.populate(entries, { path: 'actor', model: User, select: 'name role' }));
}
