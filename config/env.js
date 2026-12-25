import 'dotenv/config';

const isProduction = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test';

const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}. See backend/.env.example.`);
  return value;
};
const number = (name, fallback) => {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isFinite(value)) throw new Error(`Environment variable ${name} must be a number.`);
  return value;
};
const secret = (name) => {
  const value = required(name);
  if (value.length < 32) throw new Error(`${name} must be at least 32 characters long.`);
  return value;
};

const env = {
  isProduction,
  isTest,
  port: number('PORT', 5000),
  mongoUri: required('MONGODB_URI'),
  jwtSecret: secret('JWT_SECRET'),
  csrfSecret: secret('CSRF_SECRET'),
  jwtExpiresDays: number('JWT_EXPIRES_DAYS', 7),
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean),
  cookieSameSite: (process.env.COOKIE_SAMESITE || 'lax').toLowerCase(),
  // Number of reverse proxies in front of the app; needed for correct client IPs in rate limiting.
  trustProxy: number('TRUST_PROXY', 0),
  authRateLimit: number('AUTH_RATE_LIMIT', 10),
  storageDriver: process.env.STORAGE_DRIVER || 'local',
  maxUploadMb: number('MAX_UPLOAD_MB', 5),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
    folder: process.env.CLOUDINARY_FOLDER || 'photocopier-store',
  },
  storeTimezone: process.env.STORE_TIMEZONE || 'Asia/Karachi',
  serveFrontend: process.env.SERVE_FRONTEND === 'true',
};

if (!['lax', 'strict', 'none'].includes(env.cookieSameSite)) throw new Error('COOKIE_SAMESITE must be lax, strict or none.');
if (!['local', 'database', 'cloudinary'].includes(env.storageDriver)) throw new Error('STORAGE_DRIVER must be local, database or cloudinary.');
if (env.storageDriver === 'cloudinary') ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'].forEach(required);

export default env;
