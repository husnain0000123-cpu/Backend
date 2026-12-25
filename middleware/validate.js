import AppError from '../utils/AppError.js';

/**
 * Validates request parts against zod schemas. Controllers read only `req.valid`, which holds
 * parsed values with the declared types, so query operators such as {"$gt": ""} never reach MongoDB.
 */
const validate = (schemas) => (req, _res, next) => {
  const errors = {};
  req.valid = {};
  for (const [part, schema] of Object.entries(schemas)) {
    const result = schema.safeParse(req[part] ?? {});
    if (result.success) req.valid[part] = result.data;
    else for (const issue of result.error.issues) errors[issue.path.join('.') || part] ??= issue.message;
  }
  if (Object.keys(errors).length) {
    return next(new AppError(400, Object.values(errors)[0], { code: 'VALIDATION', errors }));
  }
  return next();
};
export default validate;
