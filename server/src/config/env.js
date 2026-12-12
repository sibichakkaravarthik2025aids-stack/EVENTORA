import dotenv from 'dotenv';

// Load the workspace-level .env beside the root package.json/.env.example.
dotenv.config({ path: new URL('../../../.env', import.meta.url) });

const required = ['MONGODB_URI', 'JWT_SECRET', 'JWT_REFRESH_SECRET'];

function requireCompleteGroup(name, keys) {
  const configured = keys.filter((key) => process.env[key]);
  if (configured.length > 0 && configured.length !== keys.length) {
    throw new Error(`${name} requires all of: ${keys.join(', ')}`);
  }
}

function configuredOrigins() {
  return (process.env.CLIENT_URLS || process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function validateEnvironment() {
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  if (process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters');
  }
  if (process.env.JWT_REFRESH_SECRET.length < 32) {
    throw new Error('JWT_REFRESH_SECRET must be at least 32 characters');
  }
  if (process.env.JWT_SECRET === process.env.JWT_REFRESH_SECRET) {
    throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be different');
  }

  requireCompleteGroup('Razorpay', ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET']);
  requireCompleteGroup('SMTP', ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS']);
  requireCompleteGroup('Cloudinary', ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']);

  if (process.env.NODE_ENV === 'production') {
    if (!process.env.CLIENT_URL) {
      throw new Error('CLIENT_URL is required in production');
    }
    for (const origin of configuredOrigins()) {
      let url;
      try {
        url = new URL(origin);
      } catch {
        throw new Error(`Invalid production origin: ${origin}`);
      }
      if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/') {
        throw new Error(`Production origins must be HTTPS URLs without credentials or paths: ${origin}`);
      }
    }
    if (process.env.TRUST_PROXY && !/^(?:true|false|\d+|(?:[a-z0-9.-]+,?)+)$/i.test(process.env.TRUST_PROXY)) {
      throw new Error('TRUST_PROXY is invalid');
    }
  }
}
