import { isProduction } from '../config/env.js';

export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export function notFoundHandler(req, res, next) {
  next(
    new AppError(
      `Route not found: ${req.method} ${req.originalUrl}`,
      404,
      'NOT_FOUND'
    )
  );
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'An unexpected error occurred';

  // Handle CORS rejection
  if (message.includes('not allowed by CORS')) {
    statusCode = 403;
    code = 'CORS_FORBIDDEN';
  }

  // Handle invalid JSON request body
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Request body contains invalid JSON';
  }

  // Handle common Prisma client errors
  if (err.code === 'P2002') {
    statusCode = 409;
    code = 'DUPLICATE_RECORD';
    message = 'A record with the provided unique value already exists';
  } else if (err.code === 'P2025') {
    statusCode = 404;
    code = 'RECORD_NOT_FOUND';
    message = 'The requested record was not found';
  } else if (err.code === 'P2003') {
    statusCode = 400;
    code = 'INVALID_REFERENCE';
    message = 'A referenced record does not exist';
  } else if (err.code === 'P2023') {
    statusCode = 400;
    code = 'INVALID_ID';
    message = 'The provided identifier is invalid';
  } else if (err.name === 'PrismaClientInitializationError') {
    statusCode = 503;
    code = 'DATABASE_UNAVAILABLE';
    message = 'Database connection is currently unavailable';
  }

  if (!isProduction && statusCode >= 500) {
    console.error('[Server Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message:
        isProduction && statusCode >= 500 && !err.isOperational
          ? 'Internal server error'
          : message,
      ...(err.details ? { details: err.details } : {}),
    },
    ...(isProduction ? {} : { stack: err.stack }),
  });
}
