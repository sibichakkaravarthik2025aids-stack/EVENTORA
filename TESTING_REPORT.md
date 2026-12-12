# EVENTORA Testing Report

## Verified commands

Run from the repository root:

```powershell
npm ci
npm run test:unit
npm run test:integration
$env:MONGOMS_REPLICA_SET='true'; npm run test:replica
npm run test -w client
npm run test:e2e
npm run build
npm audit --omit=dev
```

## Actual results

- Backend unit/contract/security/environment tests: **44 passed**.
- Database integration tests: **13 passed**.
- Replica-set transaction test: **1 passed**.
- Frontend component tests: **15 passed** across 7 test files.
- Playwright E2E tests: **4 passed**.
- Frontend production build: **passed**.
- Production dependency audit: **0 vulnerabilities**.
- ESLint/TypeScript: **not configured**; this JavaScript project has no lint or type-check script, and no new static-check dependency was added.

Latest local run: backend unit/security/template/setup tests **44 passed**, database integration tests **13 passed**, replica transaction test **1 passed**, frontend tests **15 passed**, Playwright E2E tests **4 passed**, and the frontend production build **passed**.

## Registration debugging evidence

With no local `.env` present, `npm start` exits before opening port 5000 with `Missing required environment variables: MONGODB_URI, JWT_SECRET, JWT_REFRESH_SECRET`. The frontend previously converted this network failure to `Something went wrong`. The Axios client now reports that the EVENTORA server cannot be reached, while preserving safe backend validation and duplicate-email messages. The integration suite independently verifies the actual registration route with CSRF, MongoDB, hashing, verification-token storage, duplicate handling, and session response.

## Database test modes

### MongoDB Memory Server

```powershell
npm run test:integration
$env:MONGOMS_REPLICA_SET='true'; npm run test:replica
```

The default MongoDB version is `7.0.14`. Set `MONGOMS_SYSTEM_BINARY` to a local `mongod.exe` to avoid downloading a binary.

### Dedicated test database

```powershell
$env:MONGODB_URI_TEST='mongodb://127.0.0.1:27017/eventora_test'
npm run test:integration
```

For transactions, the URI must include a replica-set name:

```powershell
$env:MONGODB_URI_TEST='mongodb://127.0.0.1:27017/eventora_test?replicaSet=eventora-test-rs'
npm run test:replica
```

The test helper rejects production database URIs, missing `test` database names, and `NODE_ENV=production`.

## External integration tests

External tests are intentionally opt-in:

```powershell
$env:EVENTORA_EXTERNAL_TESTS='true'
$env:MONGODB_URI_TEST='mongodb://.../eventora_test'
$env:RAZORPAY_KEY_ID='rzp_test_...'
$env:RAZORPAY_KEY_SECRET='...'
$env:CLOUDINARY_CLOUD_NAME='...'
$env:CLOUDINARY_API_KEY='...'
$env:CLOUDINARY_API_SECRET='...'
$env:SMTP_HOST='...'
$env:SMTP_USER='...'
$env:SMTP_PASS='...'
$env:SMTP_TEST_TO='safe-recipient@example.test'
npm run test:external
```

The external suite is not claimed passed because no authorized credentials are available. When enabled, it creates one test-mode Razorpay order, uploads/deletes one Cloudinary test image, and sends one email only to `SMTP_TEST_TO`. Adapter-level SMTP and Cloudinary behavior is covered by mocked local tests.

## Browser tests

Install Chromium once:

```powershell
npx playwright install chromium
npm run test:e2e
```

The suite uses intercepted API responses and does not require production users or data.

## CI

GitHub Actions runs unit, integration, replica, frontend, build, audit, and E2E checks on each push and pull request. External tests run only through manual `workflow_dispatch`.
