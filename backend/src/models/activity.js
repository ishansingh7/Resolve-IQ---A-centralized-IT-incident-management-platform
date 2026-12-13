import mongoose from 'mongoose';

const { Schema } = mongoose;
export const userRef = { type: Schema.Types.ObjectId, ref: 'User' };

export const activitySchema = new Schema({
  actor: { ...userRef, required: true },
  action: { type: String, required: true },
  at: { type: Date, required: true },
  recipients: [userRef],
});
