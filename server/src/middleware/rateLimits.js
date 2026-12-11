import rateLimit from 'express-rate-limit';

export function createRateLimit({ windowMs, limit, message }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: { message } },
  });
}
