# EVENTORA Monitoring and Backup Guide

## Application health

- `GET /api/health` is a liveness check and does not require database connectivity.
- `GET /api/ready` verifies MongoDB connectivity and returns HTTP 503 when unavailable.
- Request logs are JSON and include correlation ID, method, path, status, and duration.
- Server 5xx responses are captured by Sentry when `SENTRY_DSN` is configured.
- Frontend errors are captured by Sentry when `VITE_SENTRY_DSN` is configured.

Configure these alerts:

- Application downtime: no successful health response for 2 minutes.
- Database failure: readiness checks fail twice.
- Repeated server errors: 5xx rate above 5% for 5 minutes.
- Payment webhook failures: repeated 4xx/5xx responses or replay anomalies.
- Email failures: delivery records remain failed after retries.
- Storage failures: Cloudinary upload/delete errors or orphaned records.

## MongoDB Atlas backups

1. Enable continuous or scheduled backups in Atlas.
2. Retain daily backups for at least 30 days and weekly backups for at least 90 days.
3. Apply a longer retention policy for regulatory or contractual requirements.
4. Restrict restore privileges to designated operators.
5. Use a non-production restore target for verification.

## Restore procedure

1. Stop application writes or place the app in maintenance mode.
2. Record the incident and select a verified backup timestamp.
3. Restore into a separate Atlas cluster/database.
4. Verify collection counts, indexes, user access, recent bookings, and payment records.
5. Update the application connection string only after approval.
6. Restart the application and run the smoke checklist.
7. Keep the original cluster available until verification is complete.

Never perform a destructive restore against production without explicit authorization.

## Backup verification checklist

- [ ] Backup completed successfully.
- [ ] Snapshot timestamp is documented.
- [ ] Restore to a non-production target succeeded.
- [ ] Collection and index counts match expectations.
- [ ] Authentication and authorization still work.
- [ ] Booking, payment, and audit records are readable.
- [ ] No secrets or personal data were copied into logs or reports.
