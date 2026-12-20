import { AppError } from './errorHandler.js';

export function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      }));
      const err = new AppError(
        details[0]?.message || 'Validation failed',
        400,
        'VALIDATION_ERROR'
      );
      err.details = details;
      return next(err);
    }
    req.validatedBody = result.data;
    return next();
  };
}
