import mongoose from 'mongoose';
import { activitySchema } from './activity.js';

const { Schema, model } = mongoose;

const slaPolicySchema = new Schema({
  _id: String,
  targets: { type: Map, of: Number },
  activity: [activitySchema],
}, { versionKey: false });

export const SlaPolicy = model('SlaPolicy', slaPolicySchema);
