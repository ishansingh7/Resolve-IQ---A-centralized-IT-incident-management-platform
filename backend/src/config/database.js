import mongoose from 'mongoose';
import { Comment } from '../models/Comment.js';
import { Incident } from '../models/Incident.js';
import { User } from '../models/User.js';

export async function connectDatabase(uri) {
  if (!uri) throw new Error('Set MONGODB_URI before starting ResolveIQ.');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Comment.init(), Incident.init(), User.init()]);
}
