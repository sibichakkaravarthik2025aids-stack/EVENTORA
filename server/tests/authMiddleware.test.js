import { requireRole, requireVerified } from '../src/middleware/auth.js';

function runMiddleware(middleware, req) {
  return new Promise((resolve) => {
    middleware(req, {}, (error) => resolve(error));
  });
}

describe('authentication middleware', () => {
  test('requireRole permits an allowed role', async () => {
    const error = await runMiddleware(requireRole('organizer', 'admin'), {
      user: { role: 'organizer' },
    });

    expect(error).toBeUndefined();
  });

  test('requireRole rejects a missing or unauthorized role', async () => {
    const missingUserError = await runMiddleware(requireRole('admin'), {});
    const unauthorizedError = await runMiddleware(requireRole('admin'), {
      user: { role: 'organizer' },
    });

    expect(missingUserError.statusCode).toBe(403);
    expect(unauthorizedError.statusCode).toBe(403);
  });

  test('requireVerified permits a verified user', async () => {
    const error = await runMiddleware(requireVerified, {
      user: { emailVerifiedAt: new Date() },
    });

    expect(error).toBeUndefined();
  });

  test('requireVerified rejects an unverified user', async () => {
    const error = await runMiddleware(requireVerified, {
      user: { emailVerifiedAt: null },
    });

    expect(error.statusCode).toBe(403);
  });
});
