import * as Sentry from '@sentry/node';

export function notFound(req, _res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
}

export function errorHandler(error, req, res, _next) {
  const statusCode = error.statusCode || 500;
  const isValidationError = error.name === 'ValidationError';
  const payload = {
    message: isValidationError
      ? 'Validation failed'
      : statusCode >= 500
        ? 'Unexpected server error'
        : error.message || 'Unexpected server error',
  };

  if (error.details) payload.details = error.details;
  if (isValidationError) {
    payload.details = Object.fromEntries(
      Object.entries(error.errors).map(([field, issue]) => [field, issue.message]),
    );
  }

  if (statusCode >= 500) {
    Sentry.captureException(error, {
      tags: { correlationId: req.correlationId },
      extra: { method: req.method, path: req.originalUrl },
    });
    console.error('Unhandled application error', {
      correlationId: req.correlationId,
      method: req.method,
      path: req.originalUrl,
      error: {
        name: error.name,
        message: error.message,
        stack: error.stack,
      },
    });
  }
  res.status(statusCode).json({ error: payload });
}
