import { AppError } from '../utils/AppError.js';

function containsMongoOperator(value) {
  if (!value || typeof value !== 'object') return false;
  return Object.entries(value).some(([key, nested]) =>
    key.startsWith('$') || key.includes('.') || containsMongoOperator(nested),
  );
}

export function rejectMongoOperators(req, _res, next) {
  if (containsMongoOperator(req.body) || containsMongoOperator(req.query) || containsMongoOperator(req.params)) {
    return next(new AppError('Invalid request parameters', 400));
  }
  next();
}
