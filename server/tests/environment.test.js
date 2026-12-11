import { validateEnvironment } from '../src/config/env.js';

describe('production environment validation', () => {
  const originalEnvironment = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnvironment };
  });

  function validEnvironment() {
    process.env.NODE_ENV = 'test';
    process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/eventora_test';
    process.env.JWT_SECRET = 'test-access-secret-that-is-at-least-32-characters';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-that-is-at-least-32-characters';
  }

  test('accepts a valid development environment', () => {
    validEnvironment();
    expect(() => validateEnvironment()).not.toThrow();
  });

  test('rejects shared JWT secrets', () => {
    validEnvironment();
    process.env.JWT_REFRESH_SECRET = process.env.JWT_SECRET;
    expect(() => validateEnvironment()).toThrow('must be different');
  });

  test('rejects incomplete provider configuration', () => {
    validEnvironment();
    process.env.SMTP_HOST = 'smtp.example.test';
    expect(() => validateEnvironment()).toThrow('SMTP requires all');
  });

  test('requires HTTPS frontend origins in production', () => {
    validEnvironment();
    process.env.NODE_ENV = 'production';
    process.env.CLIENT_URL = 'http://localhost:5173';
    expect(() => validateEnvironment()).toThrow('must be HTTPS');
  });
});
