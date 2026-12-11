# EVENTORA Deployment Guide

## Local startup

```powershell
npm ci
Copy-Item .env.example server\.env
docker compose up -d mongo
npm run dev
```

The API runs at `http://localhost:5000`; the frontend runs at `http://localhost:5173`.

## Render backend

The repository includes `render.yaml`. In the Render dashboard:

1. Create a Blueprint from the repository or create a Web Service.
2. Use `npm ci` as the build command and `npm start` as the start command.
3. Set `NODE_ENV=production`.
4. Set `MONGODB_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `CLIENT_URL`, and `CLIENT_URLS`.
5. Set `TRUST_PROXY=1` when Render is the only proxy.
6. Add Razorpay, SMTP, Cloudinary, and Sentry variables only when those integrations are used.
7. Verify `https://<render-service>/api/health` and `/api/ready`.

Generate secrets locally without printing them:

```powershell
[Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }))
```

Use a different value for each JWT secret.

## Vercel frontend

1. Set the project root to `client`.
2. Build command: `npm run build`.
3. Output directory: `dist`.
4. Set `VITE_API_BASE_URL=https://<render-service>/api`.
5. Set `VITE_SENTRY_DSN` only if frontend error tracking is required.
6. Deploy. `client/vercel.json` supplies SPA fallback routing.

The frontend uses credentials with cross-origin API requests, so the exact Vercel origin must be included in Render `CLIENT_URL`/`CLIENT_URLS`.

## MongoDB Atlas

1. Create a dedicated database, for example `eventora`.
2. Create a least-privilege user with read/write access only to that database.
3. Allow only required application networks; prefer a fixed egress/IP allowlist.
4. Require TLS and use the Atlas connection URI.
5. Store the URI only in Render environment variables.
6. Seed the first administrator only after setting `ADMIN_EMAIL` and `ADMIN_PASSWORD`:

```powershell
npm run seed:admin -w server
```

## Razorpay webhook

Configure the webhook in the Razorpay dashboard with:

```text
https://<render-service>/api/payments/razorpay/webhook
```

Enable payment captured, payment failed, and refund events as required. Store the signing secret in `RAZORPAY_WEBHOOK_SECRET`. Use test-mode keys until end-to-end test payment verification succeeds.

## GitHub Actions secrets

Create a protected `external-test` environment and add:

- `MONGODB_URI_TEST`
- `RAZORPAY_TEST_KEY_ID`
- `RAZORPAY_TEST_KEY_SECRET`
- `CLOUDINARY_TEST_CLOUD_NAME`
- `CLOUDINARY_TEST_API_KEY`
- `CLOUDINARY_TEST_API_SECRET`
- `SMTP_TEST_HOST`
- `SMTP_TEST_USER`
- `SMTP_TEST_PASS`
- `SMTP_TEST_TO`

The external workflow is manual and never deploys.

## Deployment verification

```powershell
Invoke-RestMethod https://<render-service>/api/health
Invoke-RestMethod https://<render-service>/api/ready
```

Then execute [SMOKE_TEST_CHECKLIST.md](SMOKE_TEST_CHECKLIST.md).
