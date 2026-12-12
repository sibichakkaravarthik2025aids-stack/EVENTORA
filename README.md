# EVENTORA

EVENTORA is a full-stack event discovery and ticketing platform built with React, Express, MongoDB, JWT, and Razorpay.

## Features

- Attendee/organizer registration with email verification and secure password recovery
- Short-lived in-memory access tokens, rotating HttpOnly refresh cookies, CSRF protection, and rate limits
- Event discovery, search, category filters, and event details
- Organizer event publishing and dashboard metrics
- Atomic ticket inventory reservation and paid/free bookings
- Razorpay order creation and signature verification
- Expiring inventory reservations and idempotent booking requests
- Admin event approval and organizer submission workflow
- Booking cancellation with Razorpay refunds
- PDF ticket downloads
- Wishlist, reviews, ratings, notifications, organizer profiles, audit logs, and analytics
- Cloudinary image upload/replacement/deletion with server-side ownership and file validation
- Signed QR tickets with organizer/admin check-in
- Attendee ticket history
- Admin platform metrics and account management

## Run locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `server/.env` and provide local values. Use separate long random JWT secrets.
3. Start MongoDB locally with Docker:
   ```bash
   docker compose up -d mongo
   ```
   Or use a MongoDB Atlas connection string.
4. Start both applications:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:5173`.

To create the first administrator, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `server/.env`, then run:

```bash
npm run seed:admin -w server
```

To add the demo catalog with 15 future events in every category, run:

```bash
npm run seed:events -w server
```

The API runs at `http://localhost:5000`.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection URI |
| `JWT_SECRET` | Long random secret for auth and signed ticket payloads |
| `JWT_REFRESH_SECRET` | Separate long random secret for refresh sessions |
| `JWT_EXPIRES_IN` | Short access-token lifetime, for example `15m` |
| `CLIENT_URL` | Allowed browser origin |
| `PORT` | API port |
| `RAZORPAY_KEY_ID` | Razorpay test/live key ID |
| `RAZORPAY_KEY_SECRET` | Razorpay test/live secret |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay webhook signing secret |
| `SMTP_*` | Optional SMTP credentials for email notifications |
| `CLOUDINARY_*` | Cloudinary credentials for media uploads |
| `MONGODB_URI_TEST` | Optional isolated MongoDB URI used by integration tests |
| `MONGOMS_VERSION` | MongoDB Memory Server version; defaults to `7.0.14` |
| `MONGOMS_SYSTEM_BINARY` | Optional path to a preinstalled `mongod` binary |
| `MONGOMS_REPLICA_SET` | Set to `true` for transaction-capable memory-server tests |
| `EVENTORA_EXTERNAL_TESTS` | Must be `true` before optional external provider tests run |
| `SMTP_TEST_TO` | Explicit safe recipient for optional SMTP tests |

## Verification

```bash
npm run test:unit
npm run test:integration
npm run test:replica
npm run test:external
npm run build
npm run test -w client
```

The integration suite uses `MONGODB_URI_TEST` when set. Otherwise it uses `mongodb-memory-server`; a compatible MongoDB binary must be available or downloadable. `MONGODB_URI_TEST` must contain a database name with `test` and cannot match the application database URI. External tests require explicit test credentials and never run by default.

For local development, Razorpay test credentials are required only when booking paid events. Free events complete without a payment provider.

See [API documentation](docs/API_DOCUMENTATION.md), [database design](docs/DATABASE_DESIGN.md), [testing report](TESTING_REPORT.md), [security audit](SECURITY_AUDIT.md), [production readiness report](PRODUCTION_READINESS_REPORT.md), [deployment guide](DEPLOYMENT_GUIDE.md), [security checklist](SECURITY_CHECKLIST.md), [monitoring and backup guide](MONITORING_AND_BACKUP_GUIDE.md), and [smoke test checklist](SMOKE_TEST_CHECKLIST.md).
