/** Creates the administrator from ADMIN_EMAIL and ADMIN_PASSWORD, or resets that administrator's password. */
import 'dotenv/config';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import { register } from '../validators/auth.js';

const { ADMIN_NAME: name = 'Store Administrator', ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
const input = register.safeParse({ name, email, password });
if (!input.success || password.length < 12) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env first. The password needs at least 12 characters with a letter and a number.');
  process.exit(1);
}
await connectDB();
const user = (await User.findOne({ email: input.data.email }).select('+passwordHash')) ?? new User({ email: input.data.email, name });
if (!user.isNew && user.role !== 'admin') {
  console.error('That email belongs to a customer account. Use a different ADMIN_EMAIL.');
  await disconnectDB();
  process.exit(1);
}
const isNew = user.isNew;
user.set({ name, role: 'admin', isActive: true, passwordHash: await User.hashPassword(password), tokenVersion: (user.tokenVersion ?? 0) + 1 });
await user.save();
console.log(`${isNew ? 'Created' : 'Updated'} administrator ${user.email}. Sign in at /admin/login, then remove ADMIN_PASSWORD from .env.`);
await disconnectDB();
