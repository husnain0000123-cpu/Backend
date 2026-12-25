import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';

const COOKIE = 'session';
const cookieOptions = () => ({
  httpOnly: true,
  secure: env.isProduction || env.cookieSameSite === 'none',
  sameSite: env.cookieSameSite,
  path: '/',
});

export function startSession(res, user) {
  const token = jwt.sign({ sub: user.id, v: user.tokenVersion }, env.jwtSecret, { expiresIn: `${env.jwtExpiresDays}d`, algorithm: 'HS256' });
  res.cookie(COOKIE, token, { ...cookieOptions(), maxAge: env.jwtExpiresDays * 864e5 });
}
export const endSession = (res) => res.clearCookie(COOKIE, cookieOptions());

/** Resolves the current user from the session cookie, or null. The database decides role and status. */
async function resolveUser(req) {
  const token = req.cookies?.[COOKIE];
  if (!token) return null;
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
  const user = await User.findById(payload.sub);
  return user && user.isActive && user.tokenVersion === payload.v ? user : null;
}

export const optionalAuth = async (req, _res, next) => {
  req.user = await resolveUser(req);
  next();
};
export const requireAuth = async (req, _res, next) => {
  req.user = await resolveUser(req);
  if (!req.user) throw new AppError(401, 'Please sign in to continue.', { code: 'UNAUTHENTICATED' });
  next();
};
export const requireAdmin = [requireAuth, (req, _res, next) => {
  if (req.user.role !== 'admin') throw new AppError(403, 'You do not have access to this area.', { code: 'FORBIDDEN' });
  next();
}];
