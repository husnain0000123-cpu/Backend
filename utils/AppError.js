export default class AppError extends Error {
  constructor(status, message, { code, errors } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}
export const notFound = (what = 'Resource') => new AppError(404, `${what} not found.`);
