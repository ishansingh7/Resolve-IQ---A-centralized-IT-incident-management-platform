import mongoose from 'mongoose';
import { CATEGORIES, STATUSES } from '@resolveiq/shared/incidents';
import { ROLES } from '@resolveiq/shared/roles';
import { POLICIES } from '@resolveiq/shared/sla';

const { Schema, model } = mongoose;
const userRef = { type: Schema.Types.ObjectId, ref: 'User' };

const activitySchema = new Schema({
  actor: { ...userRef, required: true },
  action: { type: String, required: true },
  at: { type: Date, required: true },
  recipients: [userRef],
});

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, required: true, enum: ROLES, default: 'employee' },
  active: { type: Boolean, default: true },
  sessionVersion: { type: Number, default: 0, select: false },
  activity: [activitySchema],
}, { timestamps: true, optimisticConcurrency: true });

const incidentSchema = new Schema({
  title: { type: String, required: true, maxlength: 120 },
  description: { type: String, required: true, maxlength: 4000 },
  category: { type: String, enum: CATEGORIES, required: true },
  reporter: { ...userRef, required: true, immutable: true },
  assignee: { ...userRef, default: null },
  impact: { type: Number, min: 1, max: 5, validate: Number.isInteger, required: true, immutable: true },
  urgency: { type: Number, min: 1, max: 5, validate: Number.isInteger, required: true, immutable: true },
  priority: { type: String, enum: POLICIES.map(policy => policy.priority), required: true, immutable: true },
  score: { type: Number, required: true, immutable: true },
  slaHours: { type: Number, required: true, immutable: true },
  slaDeadline: { type: Date, required: true, immutable: true },
  status: { type: String, enum: STATUSES, default: 'Open' },
  resolvedAt: { type: Date, default: null },
  resolution: { type: String, default: '', maxlength: 2000 },
  activity: [activitySchema],
}, { timestamps: true, optimisticConcurrency: true });
incidentSchema.index({ reporter: 1, createdAt: -1 });
incidentSchema.index({ assignee: 1, createdAt: -1 });
incidentSchema.index({ createdAt: -1 });
incidentSchema.index({ 'activity.recipients': 1 });

const commentSchema = new Schema({
  incident: { type: Schema.Types.ObjectId, ref: 'Incident', required: true },
  author: { ...userRef, required: true },
  body: { type: String, required: true, maxlength: 2000 },
  recipients: [userRef],
}, { timestamps: true });
commentSchema.index({ incident: 1, createdAt: 1 });
commentSchema.index({ recipients: 1, createdAt: -1 });

const slaPolicySchema = new Schema({
  _id: String,
  targets: { type: Map, of: Number },
  activity: [activitySchema],
}, { versionKey: false });

export const User = model('User', userSchema);
export const Incident = model('Incident', incidentSchema);
export const Comment = model('Comment', commentSchema);
export const SlaPolicy = model('SlaPolicy', slaPolicySchema);
