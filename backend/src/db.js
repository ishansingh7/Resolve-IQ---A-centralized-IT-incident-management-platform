import mongoose from 'mongoose';
import { Comment, Incident, User } from './models.js';

export async function connectDatabase(uri) {
  if (!uri) throw new Error('Set MONGODB_URI before starting ResolveIQ.');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Comment.init(), Incident.init(), User.init()]);
}
