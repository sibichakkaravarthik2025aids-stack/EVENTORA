import { Router } from 'express';
import {
  forgotPassword,
  login,
  logout,
  me,
  refresh,
  register,
  resendVerification,
  resetPassword,
  verifyEmail,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { issueCsrfToken, requireCsrf } from '../middleware/csrf.js';
import { createRateLimit } from '../middleware/rateLimits.js';
import {
  emailSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  tokenSchema,
  validate,
} from '../utils/validation.js';

const router = Router();
const registerLimit = createRateLimit({ windowMs: 15 * 60 * 1000, limit: 10, message: 'Too many registration attempts' });
const loginLimit = createRateLimit({ windowMs: 15 * 60 * 1000, limit: 20, message: 'Too many login attempts' });
const forgotLimit = createRateLimit({ windowMs: 15 * 60 * 1000, limit: 5, message: 'Too many password recovery attempts' });
const resetLimit = createRateLimit({ windowMs: 15 * 60 * 1000, limit: 10, message: 'Too many password reset attempts' });
const verificationLimit = createRateLimit({ windowMs: 15 * 60 * 1000, limit: 10, message: 'Too many verification attempts' });
const refreshLimit = createRateLimit({ windowMs: 15 * 60 * 1000, limit: 30, message: 'Too many refresh attempts' });
router.get('/csrf-token', issueCsrfToken);
router.post('/register', registerLimit, requireCsrf, validate(registerSchema), register);
router.post('/login', loginLimit, requireCsrf, validate(loginSchema), login);
router.post('/refresh', refreshLimit, requireCsrf, refresh);
router.post('/verify-email', verificationLimit, requireCsrf, validate(tokenSchema), verifyEmail);
router.post('/resend-verification', verificationLimit, requireCsrf, validate(emailSchema), resendVerification);
router.post('/forgot-password', forgotLimit, requireCsrf, validate(emailSchema), forgotPassword);
router.post('/reset-password', resetLimit, requireCsrf, validate(resetPasswordSchema), resetPassword);
router.post('/logout', requireCsrf, requireAuth, logout);
router.get('/me', requireAuth, me);

export default router;
