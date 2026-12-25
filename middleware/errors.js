import mongoose from 'mongoose';
import multer from 'multer';
import env from '../config/env.js';
import AppError from '../utils/AppError.js';

export const notFoundHandler = (req, _res, next) => next(new AppError(404, `No endpoint matches ${req.method} ${req.path}.`));

function normalise(error) {
  if (error instanceof AppError) return error;
  if (error instanceof mongoose.Error.ValidationError) {
    const errors = Object.fromEntries(Object.entries(error.errors).map(([key, e]) => [key, e.message]));
    return new AppError(400, Object.values(errors)[0], { code: 'VALIDATION', errors });
  }
  if (error instanceof mongoose.Error.CastError) return new AppError(400, `Invalid ${error.path}.`);
  if (error?.code === 11000) {
    const field = Object.keys(error.keyPattern ?? {})[0] ?? 'value';
    return new AppError(409, `That ${field} is already in use.`, { code: 'DUPLICATE', errors: { [field]: 'Already in use.' } });
  }
  if (error instanceof multer.MulterError) {
    const messages = { LIMIT_FILE_SIZE: `Each image must be smaller than ${env.maxUploadMb} MB.`, LIMIT_FILE_COUNT: 'Upload at most 8 images at a time.' };
    return new AppError(400, messages[error.code] ?? 'The upload could not be processed.');
  }
  if (error?.type === 'entity.parse.failed') return new AppError(400, 'The request body is not valid JSON.');
  if (error?.type === 'entity.too.large') return new AppError(413, 'The request is too large.');
  return null;
}

// Express recognises error handlers by their four parameters.
export function errorHandler(error, req, res, _next) {
  const known = normalise(error);
  if (!known) console.error(`${req.method} ${req.originalUrl}`, error);
  const { status, message, code, errors } = known ?? { status: 500, message: 'Something went wrong on our side. Please try again.' };
  res.status(status).json({ message, code, errors });
}
