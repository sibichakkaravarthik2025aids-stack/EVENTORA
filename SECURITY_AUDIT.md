# EVENTORA Security Audit

## Implemented controls

- Short-lived access tokens are retained only in frontend memory.
- Refresh tokens are HttpOnly, SameSite, Secure in production, and persisted as hashed rotating sessions.
- Refresh-token reuse revokes the affected token family.
- Password reset and logout revoke refresh sessions.
- CSRF cookies/tokens protect state-changing requests.
- Origin validation and configured CORS restrict browser callers.
- bcrypt password hashing, JWT verification, inactive-account checks, and role authorization are enforced on the server.
- Email verification is required for booking and review creation.
- Route-specific rate limits protect authentication, upload, payment, and review endpoints.
- MongoDB operators are rejected in request bodies, query strings, and parameters.
- Pagination, date, numeric, and schema inputs are validated.
- Helmet adds secure HTTP headers.
- Uploads are limited to 5 MB, MIME allowlisted, signature-validated, and ownership checked.
- Cloudinary secrets remain server-side.
- Payment and webhook signatures are verified; webhook replay is suppressed.
- Booking inventory uses atomic updates and idempotency keys.
- Duplicate check-in uses an atomic update.
- Audit logs are immutable through normal application operations and exclude passwords/tokens/secrets.

## Known risks and limitations

- Live external-service security must be verified after credentials are configured.
- Browser access tokens are memory-only but are lost on page reload; refresh-cookie rotation restores them.
- MongoDB transactions are not used because local/test deployments may be standalone; atomic updates and compensation are used instead.
- Email delivery is reported as failed when SMTP is absent and is never claimed as live-verified.
- A production reverse proxy must correctly set trusted proxy settings if IP-based controls are added.
- Deployment-specific CSP, TLS, and secret rotation remain the operator's responsibility.
