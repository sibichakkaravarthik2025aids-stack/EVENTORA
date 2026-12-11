export function notFound(req, _res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
}

export function errorHandler(error, _req, res, _next) {
  const statusCode = error.statusCode || 500;
  const isValidationError = error.name === 'ValidationError';
  const payload = {
    message: isValidationError ? 'Validation failed' : error.message || 'Unexpected server error',
  };

  if (error.details) payload.details = error.details;
  if (isValidationError) {
    payload.details = Object.fromEntries(
      Object.entries(error.errors).map(([field, issue]) => [field, issue.message]),
    );
  }

  if (statusCode >= 500) console.error(error);
  res.status(statusCode).json({ error: payload });
}
