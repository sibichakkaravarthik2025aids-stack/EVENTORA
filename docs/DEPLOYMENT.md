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

- Razorpay: fully integrated when test/live credentials and webhook secret are configured.
- SMTP: optional; when absent, registration and recovery remain usable but email delivery reports `SMTP is not configured`.
- Cloudinary: not configured in this build; event images currently accept validated image URLs. Add signed server-side upload credentials before enabling direct organizer uploads.
