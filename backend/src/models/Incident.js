import mongoose from 'mongoose';
import { CATEGORIES, STATUSES } from '@resolveiq/shared/incidents';
import { POLICIES } from '@resolveiq/shared/sla';
import { activitySchema, userRef } from './activity.js';

const { Schema, model } = mongoose;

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

export const Incident = model('Incident', incidentSchema);
