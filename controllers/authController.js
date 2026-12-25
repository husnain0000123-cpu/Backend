import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { endSession, startSession } from '../middleware/auth.js';

// Compared against when the email is unknown, so response time does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('no-such-account', 12);

export async function register(req, res) {
  const { password, ...details } = req.valid.body;
  if (await User.exists({ email: details.email })) throw new AppError(409, 'An account with this email already exists.', { errors: { email: 'An account with this email already exists.' } });
  const user = await User.create({ ...details, passwordHash: await User.hashPassword(password), lastLoginAt: new Date() });
  startSession(res, user);
  res.status(201).json({ user });
}

const signIn = (adminOnly) => async (req, res) => {
  const { email, password } = req.valid.body;
  const user = await User.findOne({ email }).select('+passwordHash');
  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !matches || (adminOnly && user.role !== 'admin')) throw new AppError(401, 'Incorrect email or password.');
  if (!user.isActive) throw new AppError(403, 'This account has been deactivated. Please contact us.');
  user.lastLoginAt = new Date();
  await user.save();
  startSession(res, user);
  res.json({ user });
};
export const login = signIn(false);
export const adminLogin = signIn(true);

export function logout(_req, res) {
  endSession(res);
  res.json({ message: 'Signed out.' });
}
/** Returns null for visitors, so that a first page load is not reported as an error. */
export const me = (req, res) => res.set('Cache-Control', 'no-store').json({ user: req.user });

export async function updateProfile(req, res) {
  req.user.set(req.valid.body);
  await req.user.save();
  res.json({ user: req.user });
}
export async function changeEmail(req, res) {
  const { email, currentPassword } = req.valid.body;
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!(await user.checkPassword(currentPassword))) throw new AppError(400, 'Your current password is incorrect.', { errors: { currentPassword: 'Your current password is incorrect.' } });
  if (await User.exists({ email, _id: { $ne: user._id } })) throw new AppError(409, 'An account with this email already exists.', { errors: { email: 'An account with this email already exists.' } });
  user.email = email;
  await user.save();
  res.json({ user });
}
export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.valid.body;
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!(await user.checkPassword(currentPassword))) throw new AppError(400, 'Your current password is incorrect.', { errors: { currentPassword: 'Your current password is incorrect.' } });
  user.passwordHash = await User.hashPassword(newPassword);
  user.tokenVersion += 1; // Signs out every other device.
  await user.save();
  startSession(res, user);
  res.json({ message: 'Password changed.' });
}
