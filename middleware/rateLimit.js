import crypto from 'node:crypto';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import env from '../config/env.js';
import RateLimit from '../models/RateLimit.js';

/** Counts in the database, so a limit holds across restarts and several running copies of the API. */
class DatabaseStore {
  constructor(name) { this.name = name; }

  init({ windowMs }) { this.windowMs = windowMs; }

  // Hashed, so no addresses are stored in a readable form.
  id(key) { return `${this.name}:${crypto.createHmac('sha256', env.csrfSecret).update(key).digest('hex')}`; }

  async increment(key, retry = true) {
    const now = new Date();
    const active = { $gt: ['$resetAt', now] };
    try {
      const entry = await RateLimit.findOneAndUpdate({ _id: this.id(key) }, [{ $set: {
        hits: { $cond: [active, { $add: ['$hits', 1] }, 1] },
        resetAt: { $cond: [active, '$resetAt', new Date(now.getTime() + this.windowMs)] },
      } }], { upsert: true, returnDocument: 'after', updatePipeline: true }).lean();
      return { totalHits: entry.hits, resetTime: entry.resetAt };
    } catch (error) {
      if (error.code === 11000 && retry) return this.increment(key, false); // Two first requests at once.
      throw error;
    }
  }

  async decrement(key) { await RateLimit.updateOne({ _id: this.id(key), hits: { $gt: 0 } }, { $inc: { hits: -1 } }); }

  async resetKey(key) { await RateLimit.deleteOne({ _id: this.id(key) }); }
}

const limiter = (windowMinutes, limit, message, extra = {}) => rateLimit({
  windowMs: windowMinutes * 60_000, limit, standardHeaders: 'draft-7', legacyHeaders: false,
  handler: (_req, res) => res.status(429).json({ message, code: 'RATE_LIMITED' }),
  ...extra,
});

export const apiLimiter = limiter(15, env.isProduction ? 1000 : 20_000, 'Too many requests. Please slow down.');
/** Counts failed sign-ins only, for each account and network. */
export const loginLimiter = limiter(15, env.authRateLimit, 'Too many failed attempts. Please try again in 15 minutes.', {
  skipSuccessfulRequests: true, store: new DatabaseStore('login'),
  keyGenerator: (req) => `${ipKeyGenerator(req.ip ?? '')}|${String(req.body?.email ?? '').trim().toLowerCase()}`,
});
/** Counts wrong current passwords when a signed-in user changes their email or password. */
export const passwordLimiter = limiter(15, env.authRateLimit, 'Too many failed attempts. Please try again in 15 minutes.', {
  skipSuccessfulRequests: true, store: new DatabaseStore('password'), keyGenerator: (req) => String(req.user._id),
});
export const registerLimiter = limiter(60, env.authRateLimit * 2, 'Too many accounts created from this network. Please try again later.', { store: new DatabaseStore('register') });
export const pushTestLimiter = limiter(15, 10, 'Too many test alerts. Please try again later.', { store: new DatabaseStore('push-test'), keyGenerator: (req) => String(req.user._id) });
export const inquiryLimiter = limiter(60, env.authRateLimit * 2, 'Too many messages sent. Please try again later.', { store: new DatabaseStore('inquiry') });
