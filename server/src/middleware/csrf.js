import crypto from 'crypto';
import { AppError } from '../utils/AppError.js';

const CSRF_COOKIE = 'eventora_csrf';
const CSRF_HEADER = 'x-csrf-token';

function allowedOrigins() {
  return new Set(
    (process.env.CLIENT_URLS || process.env.CLIENT_URL || 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  );
}

export function validateOrigin(req, _res, next) {
  const origin = req.get('origin');
  const referer = req.get('referer');
  if (!origin && !referer) return next();

  let candidate = origin;
  if (!candidate) {
    try {
      candidate = new URL(referer).origin;
    } catch {
      return next(new AppError('Request origin is invalid', 403));
    }
  }
  if (!allowedOrigins().has(candidate)) {
    return next(new AppError('Request origin is not allowed', 403));
  }
  next();
}

export function issueCsrfToken(req, res) {
  const token = crypto.randomBytes(32).toString('hex');
  res.cookie(CSRF_COOKIE, token, {
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 2 * 60 * 60 * 1000,
    path: '/',
  });
  res.json({ csrfToken: token });
}

export function requireCsrf(req, _res, next) {
  const cookieToken = req.cookies?.[CSRF_COOKIE];
  const headerToken = req.get(CSRF_HEADER);
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return next(new AppError('Invalid CSRF token', 403));
  }
  next();
}
