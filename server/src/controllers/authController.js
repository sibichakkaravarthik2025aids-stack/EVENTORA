import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import RefreshToken from '../models/RefreshToken.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendEmail } from '../services/email.js';
import { createNotification } from '../services/notifications.js';
import { writeAuditLog } from '../services/audit.js';

function createAccessToken(user) {
  return jwt.sign({ role: user.role, emailVerified: Boolean(user.emailVerifiedAt) }, process.env.JWT_SECRET, {
    subject: user.id,
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
  });
}

function createRefreshToken(user, familyId) {
  return jwt.sign({ type: 'refresh', familyId, jti: crypto.randomUUID() }, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET, {
    subject: user.id,
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  });
}

function tokenHash(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function refreshLifetimeMs() {
  const value = process.env.JWT_REFRESH_EXPIRES_IN || '30d';
  const match = /^(\d+)([dh])$/.exec(value);
  if (!match) return 30 * 24 * 60 * 60 * 1000;
  const amount = Number(match[1]);
  return amount * (match[2] === 'h' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000);
}

async function issueSession(user, res, familyId = crypto.randomUUID()) {
  const token = createAccessToken(user);
  const refreshToken = createRefreshToken(user, familyId);
  await RefreshToken.create({
    user: user.id,
    tokenHash: tokenHash(refreshToken),
    familyId,
    expiresAt: new Date(Date.now() + refreshLifetimeMs()),
  });
  res.cookie('eventora_refresh', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: refreshLifetimeMs(),
    path: '/api/auth',
  });
  return { token, user: publicUser(user) };
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    emailVerified: Boolean(user.emailVerifiedAt),
  };
}

export const register = asyncHandler(async (req, res) => {
  const existing = await User.findOne({ email: req.body.email });
  if (existing) throw new AppError('An account with that email already exists', 409);

  const user = await User.create(req.body);
  const verificationToken = crypto.randomBytes(32).toString('hex');
  user.emailVerificationTokenHash = tokenHash(verificationToken);
  user.emailVerificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await user.save();
  const emailResult = await sendEmail({
    to: user.email,
    template: 'verification',
    data: {
      token: verificationToken,
      verificationUrl: `${process.env.CLIENT_URL || 'http://localhost:5173'}/verify-email?token=${verificationToken}`,
    },
    dedupeKey: `verification:${user.id}`,
  });
  if (!emailResult.sent) console.info(emailResult.reason);
  await sendEmail({
    to: user.email,
    template: 'welcome',
    data: { name: user.name },
    dedupeKey: `welcome:${user.id}`,
  });
  await createNotification({
    recipient: user.id,
    type: 'account_registration',
    title: 'Welcome to EVENTORA',
    message: 'Your account was created. Verify your email to secure your profile.',
    link: '/tickets',
    dedupeKey: `registration:${user.id}`,
  });
  await writeAuditLog({
    actor: user.id,
    actorRole: user.role,
    action: 'user.registered',
    targetResource: 'user',
    resourceId: user.id,
    request: req,
  });
  res.status(201).json(await issueSession(user, res));
});

export const login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+password');
  if (!user || !(await user.comparePassword(req.body.password))) {
    throw new AppError('Invalid email or password', 401);
  }
  if (!user.isActive) throw new AppError('This account has been deactivated', 403);
  await writeAuditLog({
    actor: user.id,
    actorRole: user.role,
    action: 'user.login',
    targetResource: 'user',
    resourceId: user.id,
    request: req,
  });
  res.json(await issueSession(user, res));
});

export const me = asyncHandler(async (req, res) => {
  res.json({ user: publicUser(req.user) });
});

export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.eventora_refresh;
  if (!token) throw new AppError('Refresh session is unavailable', 401);
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET);
  } catch {
    throw new AppError('Refresh session has expired', 401);
  }
  if (payload.type !== 'refresh' || !payload.familyId) {
    throw new AppError('Refresh session is unavailable', 401);
  }
  const user = await User.findById(payload.sub).select('+password');
  if (!user || !user.isActive) {
    throw new AppError('Refresh session is unavailable', 401);
  }
  const hash = tokenHash(token);
  const record = await RefreshToken.findOneAndUpdate(
    { tokenHash: hash, revokedAt: { $exists: false }, expiresAt: { $gt: new Date() } },
    { revokedAt: new Date() },
    { returnDocument: 'after' },
  );
  if (!record) {
    const reused = await RefreshToken.findOne({ tokenHash: hash });
    if (reused) {
      await RefreshToken.updateMany(
        { familyId: reused.familyId, revokedAt: { $exists: false } },
        { revokedAt: new Date() },
      );
    }
    throw new AppError('Refresh session reuse detected', 401);
  }
  const nextToken = createRefreshToken(user, payload.familyId);
  const nextHash = tokenHash(nextToken);
  await RefreshToken.create({
    user: user.id,
    tokenHash: nextHash,
    familyId: payload.familyId,
    expiresAt: new Date(Date.now() + refreshLifetimeMs()),
  });
  record.replacedByHash = nextHash;
  await record.save();
  res.cookie('eventora_refresh', nextToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: refreshLifetimeMs(),
    path: '/api/auth',
  });
  res.json({ token: createAccessToken(user), user: publicUser(user) });
});

export const logout = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies?.eventora_refresh;
  if (refreshToken) {
    await RefreshToken.updateMany(
      { tokenHash: tokenHash(refreshToken), revokedAt: { $exists: false } },
      { revokedAt: new Date() },
    );
  }
  res.clearCookie('eventora_refresh', { path: '/api/auth' });
  await writeAuditLog({
    actor: req.user.id,
    actorRole: req.user.role,
    action: 'user.logout',
    targetResource: 'user',
    resourceId: req.user.id,
    request: req,
  });
  res.status(204).end();
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    emailVerificationTokenHash: tokenHash(req.body.token),
    emailVerificationExpiresAt: { $gt: new Date() },
  });
  if (!user) throw new AppError('Verification token is invalid or expired', 400);
  user.emailVerifiedAt = new Date();
  user.emailVerificationTokenHash = undefined;
  user.emailVerificationExpiresAt = undefined;
  await user.save();
  await createNotification({
    recipient: user.id,
    type: 'email_verified',
    title: 'Email verified',
    message: 'Your email address has been verified.',
    link: '/tickets',
    dedupeKey: `email-verified:${user.id}`,
  });
  res.json({ message: 'Email verified' });
});

export const resendVerification = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (user && !user.emailVerifiedAt) {
    const token = crypto.randomBytes(32).toString('hex');
    user.emailVerificationTokenHash = tokenHash(token);
    user.emailVerificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();
    await sendEmail({
      to: user.email,
      template: 'verification',
      data: {
        token,
        verificationUrl: `${process.env.CLIENT_URL || 'http://localhost:5173'}/verify-email?token=${token}`,
      },
      dedupeKey: `verification-resend:${user.id}:${user.emailVerificationExpiresAt.getTime()}`,
    });
  }
  res.json({ message: 'If an unverified account exists, a new verification email has been sent.' });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (user) {
    const token = crypto.randomBytes(32).toString('hex');
    const passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    user.passwordResetTokenHash = tokenHash(token);
    user.passwordResetExpiresAt = passwordResetExpiresAt;
    await user.save();
    const emailResult = await sendEmail({
      to: user.email,
      template: 'password_reset',
      data: {
        token,
        resetUrl: `${process.env.CLIENT_URL || 'http://localhost:5173'}/forgot-password?token=${token}`,
      },
      dedupeKey: `password-reset:${user.id}:${passwordResetExpiresAt}`,
    });
    if (!emailResult.sent) console.info(emailResult.reason);
  }
  res.json({ message: 'If an account exists, password reset instructions have been sent.' });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash(req.body.token),
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+password');
  if (!user) throw new AppError('Reset token is invalid or expired', 400);
  user.password = req.body.password;
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  await user.save();
  await RefreshToken.updateMany({ user: user.id, revokedAt: { $exists: false } }, { revokedAt: new Date() });
  res.json({ message: 'Password updated' });
});
