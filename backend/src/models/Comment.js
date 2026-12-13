import mongoose from 'mongoose';
import { userRef } from './activity.js';

const { Schema, model } = mongoose;

const commentSchema = new Schema({
  incident: { type: Schema.Types.ObjectId, ref: 'Incident', required: true },
  author: { ...userRef, required: true },
  body: { type: String, required: true, maxlength: 2000 },
  recipients: [userRef],
}, { timestamps: true });
commentSchema.index({ incident: 1, createdAt: 1 });
commentSchema.index({ recipients: 1, createdAt: -1 });

export const Comment = model('Comment', commentSchema);
