# Deployment

## Render API

1. Create a Web Service from this repository.
2. Set the build command to `npm install`.
3. Set the start command to `npm start`.
4. Set `MONGODB_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `CLIENT_URL`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`.
5. Configure SMTP variables when email delivery is required.
6. Add the Render URL as the Razorpay webhook endpoint: `https://<service>/api/payments/razorpay/webhook`.
7. Verify `GET /api/health`.

## Vercel frontend

1. Set the project root to `client`.
2. Build command: `npm run build`.
3. Output directory: `dist`.
4. Configure a rewrite from `/api/*` to the Render API, or set a Vite proxy in a deployment-specific configuration.
5. Set `CLIENT_URL` on Render to the exact Vercel origin.

## MongoDB Atlas

Create a database user with least privilege, allow the Render service network, and use a TLS connection URI. Seed the initial administrator only after setting `ADMIN_EMAIL` and `ADMIN_PASSWORD`:

```bash
npm run seed:admin -w server
```

## External service status

- Razorpay: server-side order creation, payment-signature verification, webhook verification/replay protection, and refunds are implemented. Real provider verification remains pending until test credentials and a webhook endpoint are supplied.
- SMTP: optional; when absent, registration and recovery remain usable but delivery is recorded as failed with `SMTP is not configured`. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and optional `SMTP_FROM` for real delivery.
- Cloudinary: server-side uploads and deletion are implemented for event images, organizer logos, and profile images. Configure `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`; uploads accept JPEG, PNG, and WebP files up to 5 MB. URL-based event cover images remain supported by event validation.
- Local verification: Cloudinary and SMTP adapters have mocked tests; no live provider credentials were used in this workspace.
