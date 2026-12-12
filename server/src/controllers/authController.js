
import crypto from 'crypto';
import jwt from 'jsonwebtoken';

import User from '../models/User.js';
import RefreshToken from '../models/RefreshToken.js';

import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

import { sendEmail } from '../services/email.js';
import { createNotification } from '../services/notifications.js';
import { writeAuditLog } from '../services/audit.js';

// ==========================================
// TOKEN HELPERS
// ==========================================

function createAccessToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is missing in .env');
  }

  return jwt.sign(
    {
      role: user.role,
      emailVerified: Boolean(user.emailVerifiedAt),
    },
    process.env.JWT_SECRET,
    {
      subject: user.id,
      expiresIn: process.env.JWT_EXPIRES_IN || '15m',
    }
  );
}

function createRefreshToken(user, familyId) {
  return jwt.sign(
    {
      type: 'refresh',
      familyId,
      jti: crypto.randomUUID(),
    },
    process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET,
    {
      subject: user.id,
      expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
    }
  );
}

function tokenHash(token) {
  return crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');
}

function refreshLifetimeMs() {
  const value = process.env.JWT_REFRESH_EXPIRES_IN || '30d';
  const match = /^(\d+)([dh])$/.exec(value);

  if (!match) {
    return 30 * 24 * 60 * 60 * 1000;
  }

  const amount = Number(match[1]);

  return amount * (
    match[2] === 'h'
      ? 60 * 60 * 1000
      : 24 * 60 * 60 * 1000
  );
}

// ==========================================
// COOKIE HELPER
// ==========================================

function setRefreshCookie(res, token) {
  const lifetime = refreshLifetimeMs();

  res.cookie('eventora_refresh', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: lifetime,
    path: '/api/auth',
  });
}

// ==========================================
// PUBLIC USER
// ==========================================

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    emailVerified: Boolean(user.emailVerifiedAt),
  };
}

// ==========================================
// CREATE SESSION
// ==========================================

async function issueSession(user, res, familyId = crypto.randomUUID()) {
  const token = createAccessToken(user);
  const refreshToken = createRefreshToken(user, familyId);

  await RefreshToken.create({
    user: user.id,
    tokenHash: tokenHash(refreshToken),
    familyId,
    expiresAt: new Date(Date.now() + refreshLifetimeMs()),
  });

  setRefreshCookie(res, refreshToken);

  return {
    token,
    user: publicUser(user),
  };
}

// ==========================================
// REGISTER
// ==========================================

export const register = asyncHandler(async (req, res) => {
  const existing = await User.findOne({
    email: req.body.email,
  });

  if (existing) {
    throw new AppError(
      'An account with that email already exists',
      409
    );
  }

  const user = await User.create(req.body);

  const verificationToken = crypto
    .randomBytes(32)
    .toString('hex');

  user.emailVerificationTokenHash = tokenHash(verificationToken);

  user.emailVerificationExpiresAt = new Date(
    Date.now() + 24 * 60 * 60 * 1000
  );

  await user.save();

  const emailResult = await sendEmail({
    to: user.email,
    template: 'verification',
    data: {
      token: verificationToken,
      verificationUrl: `${
        process.env.CLIENT_URL || 'http://localhost:5173'
      }/verify-email?token=${verificationToken}`,
    },
    dedupeKey: `verification:${user.id}`,
  });

  if (!emailResult.sent) {
    console.info('[REGISTER] Verification email not sent:', emailResult.reason);
  }

  await sendEmail({
    to: user.email,
    template: 'welcome',
    data: {
      name: user.name,
    },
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

  const session = await issueSession(user, res);

  res.status(201).json({
    ...session,
    verificationEmailSent: emailResult.sent,
  });
});

// ==========================================
// LOGIN
// ==========================================

export const login = asyncHandler(async (req, res) => {
  try {
    console.log('[AUTH] Login started');

    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is missing in server .env');
    }

    const user = await User.findOne({
      email: req.body.email,
    }).select('+password');

    if (!user || !(await user.comparePassword(req.body.password))) {
      throw new AppError('Invalid email or password', 401);
    }

    if (!user.isActive) {
      throw new AppError('This account has been deactivated', 403);
    }

    console.log('[AUTH] User verified');

    await writeAuditLog({
      actor: user.id,
      actorRole: user.role,
      action: 'user.login',
      targetResource: 'user',
      resourceId: user.id,
      request: req,
    });

    console.log('[AUTH] Audit log completed');

    const session = await issueSession(user, res);

    console.log('[AUTH] Session created successfully');

    return res.json(session);

  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error('[AUTH LOGIN ERROR]', error);
    }

    throw error;
  }
});

// ==========================================
// CURRENT USER
// ==========================================

export const me = asyncHandler(async (req, res) => {
  res.json({
    user: publicUser(req.user),
  });
});

// ==========================================
// REFRESH TOKEN
// ==========================================

export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.eventora_refresh;

  if (!token) {
    throw new AppError('Refresh session is unavailable', 401);
  }

  let payload;

  try {
    payload = jwt.verify(
      token,
      process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET
    );
  } catch {
    throw new AppError('Refresh session has expired', 401);
  }

  if (payload.type !== 'refresh' || !payload.familyId) {
    throw new AppError('Refresh session is unavailable', 401);
  }

  const user = await User.findById(payload.sub);

  if (!user || !user.isActive) {
    throw new AppError('Refresh session is unavailable', 401);
  }

  const hash = tokenHash(token);

  const record = await RefreshToken.findOneAndUpdate(
    {
      tokenHash: hash,
      revokedAt: { $exists: false },
      expiresAt: { $gt: new Date() },
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    },
    {
      returnDocument: 'after',
    }
  );

  if (!record) {
    const reused = await RefreshToken.findOne({
      tokenHash: hash,
    });

    if (reused) {
      await RefreshToken.updateMany(
        {
          familyId: reused.familyId,
          revokedAt: { $exists: false },
        },
        {
          $set: {
            revokedAt: new Date(),
          },
        }
      );

      throw new AppError('Refresh session reuse detected', 401);
    }

    throw new AppError('Refresh session is unavailable', 401);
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

  setRefreshCookie(res, nextToken);

  res.json({
    token: createAccessToken(user),
    user: publicUser(user),
  });
});

// ==========================================
// LOGOUT
// ==========================================

export const logout = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies?.eventora_refresh;

  if (refreshToken) {
    await RefreshToken.updateMany(
      {
        tokenHash: tokenHash(refreshToken),
        revokedAt: { $exists: false },
      },
      {
        $set: {
          revokedAt: new Date(),
        },
      }
    );
  }

  res.clearCookie('eventora_refresh', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/api/auth',
  });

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

// ==========================================
// VERIFY EMAIL
// ==========================================

export const verifyEmail = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    emailVerificationTokenHash: tokenHash(req.body.token),
    emailVerificationExpiresAt: {
      $gt: new Date(),
    },
  });

  if (!user) {
    throw new AppError('Verification token is invalid or expired', 400);
  }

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

  res.json({
    message: 'Email verified',
  });
});

// ==========================================
// RESEND VERIFICATION
// ==========================================

export const resendVerification = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    email: req.body.email,
  });

  if (user && !user.emailVerifiedAt) {
    const token = crypto
      .randomBytes(32)
      .toString('hex');

    user.emailVerificationTokenHash = tokenHash(token);

    user.emailVerificationExpiresAt = new Date(
      Date.now() + 24 * 60 * 60 * 1000
    );

    await user.save();

    await sendEmail({
      to: user.email,
      template: 'verification',
      data: {
        token,
        verificationUrl: `${
          process.env.CLIENT_URL || 'http://localhost:5173'
        }/verify-email?token=${token}`,
      },
      dedupeKey: `verification-resend:${user.id}:${user.emailVerificationExpiresAt.getTime()}`,
    });
  }

  res.json({
    message: 'If an unverified account exists, a new verification email has been sent.',
  });
});

// ==========================================
// FORGOT PASSWORD
// ==========================================

export const forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    email: req.body.email,
  });

  if (user) {
    const token = crypto
      .randomBytes(32)
      .toString('hex');

    const passwordResetExpiresAt = new Date(
      Date.now() + 30 * 60 * 1000
    );

    user.passwordResetTokenHash = tokenHash(token);
    user.passwordResetExpiresAt = passwordResetExpiresAt;

    await user.save();

    const emailResult = await sendEmail({
      to: user.email,
      template: 'password_reset',
      data: {
        token,
        resetUrl: `${
          process.env.CLIENT_URL || 'http://localhost:5173'
        }/forgot-password?token=${token}`,
      },
      dedupeKey: `password-reset:${user.id}:${passwordResetExpiresAt}`,
    });

    if (!emailResult.sent) {
      console.info('[PASSWORD RESET] Email not sent:', emailResult.reason);
    }
  }

  res.json({
    message: 'If an account exists, password reset instructions have been sent.',
  });
});

// ==========================================
// RESET PASSWORD
// ==========================================

export const resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash(req.body.token),
    passwordResetExpiresAt: {
      $gt: new Date(),
    },
  }).select('+password');

  if (!user) {
    throw new AppError('Reset token is invalid or expired', 400);
  }

  user.password = req.body.password;
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;

  await user.save();

  await RefreshToken.updateMany(
    {
      user: user.id,
      revokedAt: { $exists: false },
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    }
  );

  res.json({
    message: 'Password updated',
  });
});
