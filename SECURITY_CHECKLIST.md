# EVENTORA Security Checklist

## Implemented controls

- Short-lived JWT access tokens and hashed rotating refresh-token sessions.
- Separate access/refresh secrets with startup validation.
- HttpOnly refresh cookies and CSRF protection for state-changing requests.
- Origin allowlisting and credentials-aware CORS.
- bcrypt password hashing and role/email-verification authorization.
- MongoDB operator rejection and schema validation.
- Helmet security headers and a 1 MB JSON request limit.
- Upload MIME/signature validation, 5 MB limit, and ownership checks.
- Razorpay payment/webhook signatures and webhook replay protection.
- Atomic inventory updates and duplicate check-in prevention.
- Immutable audit records for normal application operations.
- Generic production 500 responses and correlation IDs.
- Optional Sentry integration with PII collection disabled.
- CSV formula neutralization for exported attendee data.

## Production verification

Production verification remains intentionally unchecked because deployment is out of scope. Local security verification completed: CORS/origin validation, CSRF enforcement, JWT/refresh rotation and reuse rejection, role restrictions, request sanitization, upload MIME/signature/size checks, payment/webhook signature checks, duplicate check-in protection, generic errors/correlation IDs, and dependency audit were exercised by the automated suites.

- [ ] Confirm `NODE_ENV=production`.
- [ ] Confirm every JWT secret is unique and at least 32 characters.
- [ ] Confirm frontend origins use HTTPS and contain no credentials or paths.
- [ ] Confirm `TRUST_PROXY` matches the actual hosting topology.
- [ ] Confirm CORS includes only the deployed Vercel origin.
- [ ] Confirm cookies are Secure and SameSite=None in production.
- [ ] Confirm no secrets appear in GitHub logs, application responses, or reports.
- [ ] Confirm all provider credentials are in Render/Vercel environment variables.
- [ ] Confirm MongoDB network access and database roles are least privilege.
- [ ] Confirm Sentry DSN is configured only if error tracking is required.
- [ ] Confirm payment and webhook secrets are test-mode until production launch.
- [ ] Confirm rate limits and authentication endpoints are monitored.
- [ ] Confirm dependency audit remains clean before each release.

## Secret rotation

1. Generate a replacement secret outside the repository.
2. Add it as a new environment variable or rotate during a maintenance window.
3. Deploy the backend.
4. Revoke active refresh sessions if rotating `JWT_REFRESH_SECRET`.
5. Verify login, refresh, and protected requests.
6. Remove the old secret from the hosting provider.
7. Rotate provider credentials separately and verify their integrations.

Never place real credentials in `.env.example`, source files, CI logs, screenshots, or issue reports.
