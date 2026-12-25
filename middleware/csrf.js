import crypto from 'node:crypto';
import env from '../config/env.js';
import AppError from '../utils/AppError.js';

const COOKIE = 'csrf';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const sign = (nonce) => crypto.createHmac('sha256', env.csrfSecret).update(nonce).digest('hex');
const isGenuine = (token) => {
  const [nonce, signature] = String(token).split('.');
  if (!nonce || !signature) return false;
  const expected = Buffer.from(sign(nonce));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
};

/** Signed double-submit token: the same value must arrive in a cookie and in the X-CSRF-Token header. */
export function issueCsrfToken(req, res) {
  let token = req.cookies?.[COOKIE];
  if (!token || !isGenuine(token)) {
    const nonce = crypto.randomBytes(24).toString('hex');
    token = `${nonce}.${sign(nonce)}`;
    res.cookie(COOKIE, token, {
      httpOnly: true, sameSite: env.cookieSameSite, path: '/',
      secure: env.isProduction || env.cookieSameSite === 'none',
    });
  }
  res.set('Cache-Control', 'no-store').json({ csrfToken: token });
}

export function csrfProtection(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  const cookie = req.cookies?.[COOKIE];
  const header = req.get('x-csrf-token');
  if (!cookie || !header || cookie !== header || !isGenuine(cookie)) {
    return next(new AppError(403, 'Your session security token has expired. Please try again.', { code: 'CSRF_INVALID' }));
  }
  return next();
}
