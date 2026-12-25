import multer from 'multer';
import env from '../config/env.js';
import AppError from '../utils/AppError.js';

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

/** Files stay in memory until the storage service has verified and re-encoded them. */
export const uploadImages = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadMb * 1024 * 1024, files: 8 },
  fileFilter: (_req, file, done) => (ALLOWED.has(file.mimetype)
    ? done(null, true)
    : done(new AppError(415, 'Only JPG, PNG, WebP and AVIF images can be uploaded.'))),
}).array('images', 8);
