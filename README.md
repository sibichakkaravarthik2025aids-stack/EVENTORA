# EVENTORA

EVENTORA is a full-stack event discovery and ticketing platform built with React, Express, MongoDB, JWT, and Razorpay.

## Features

- Attendee registration and login with role-based authorization
- Event discovery, search, category filters, and event details
- Organizer event publishing and dashboard metrics
- Atomic ticket inventory reservation and paid/free bookings
- Razorpay order creation and signature verification
- Expiring inventory reservations and idempotent booking requests
- Admin event approval and organizer submission workflow
- Booking cancellation with Razorpay refunds
- PDF ticket downloads
- Refresh-token sessions and password recovery
- Signed QR tickets with organizer/admin check-in
- Attendee ticket history
- Admin platform metrics and account management

## Run locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `server/.env` and provide real values.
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

The API runs at `http://localhost:5000`.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection URI |
| `JWT_SECRET` | Long random secret for auth and signed ticket payloads |
| `JWT_REFRESH_SECRET` | Separate long random secret for refresh sessions |
| `JWT_EXPIRES_IN` | JWT lifetime, for example `7d` |
| `CLIENT_URL` | Allowed browser origin |
| `PORT` | API port |
| `RAZORPAY_KEY_ID` | Razorpay test/live key ID |
| `RAZORPAY_KEY_SECRET` | Razorpay test/live secret |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay webhook signing secret |
| `SMTP_*` | Optional SMTP credentials for email notifications |

## Verification

```bash
npm run build
npm test
```

For local development, Razorpay test credentials are required only when booking paid events. Free events complete without a payment provider.

See [API documentation](docs/API_DOCUMENTATION.md), [database design](docs/DATABASE_DESIGN.md), and [deployment instructions](docs/DEPLOYMENT.md).
