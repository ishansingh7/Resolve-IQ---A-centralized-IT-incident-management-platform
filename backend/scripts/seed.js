import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/database.js';
import { User } from '../src/models/User.js';
import { hashPassword, normalizeEmail, validPassword } from '../src/utils/validation.js';

const accounts = [
  { name: 'ResolveIQ Administrator', role: 'administrator', email: process.env.SEED_ADMIN_EMAIL, passwordKey: 'SEED_ADMIN_PASSWORD' },
  { name: 'ResolveIQ Engineer', role: 'engineer', email: process.env.SEED_ENGINEER_EMAIL, passwordKey: 'SEED_ENGINEER_PASSWORD' },
];

try {
  await connectDatabase(process.env.MONGODB_URI);
  const pending = [];
  for (const { name, role, email: rawEmail, passwordKey } of accounts) {
    const email = normalizeEmail(rawEmail);
    const existing = await User.findOne({ email });
    if (existing) {
      if (existing.role !== role) throw new Error(`${email} already belongs to a ${existing.role}. Use another address.`);
      console.log(`${role} account already exists.`);
      continue;
    }
    const password = process.env[passwordKey];
    if (!validPassword(password)) throw new Error(`${passwordKey} must contain at least 8 characters and fit within 72 UTF-8 bytes.`);
    pending.push({ name, role, email, password });
  }

  for (const { password, ...account } of pending) {
    await User.create({ ...account, passwordHash: await hashPassword(password) });
    console.log(`Created ${account.role} account.`);
  }
} finally {
  await mongoose.disconnect();
}
