import mongoose from 'mongoose';
import { ROLES } from '@resolveiq/shared/roles';
import { activitySchema } from './activity.js';

const { Schema, model } = mongoose;

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, required: true, enum: ROLES, default: 'employee' },
  active: { type: Boolean, default: true },
  sessionVersion: { type: Number, default: 0, select: false },
  activity: [activitySchema],
}, { timestamps: true, optimisticConcurrency: true });

export const User = model('User', userSchema);
