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

- Backend unit/contract/security/environment tests: **41 passed**.
- Database integration tests: **11 passed**.
- Replica-set transaction test: **1 passed**.
- Frontend component tests: **1 passed**.
- Playwright E2E tests: **4 passed**.
- Frontend production build: **passed**.
- Production dependency audit: **0 vulnerabilities**.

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

These tests are not claimed passed because no authorized credentials are available. They create one test-mode Razorpay order, upload/delete one Cloudinary test image, and send one email only to `SMTP_TEST_TO`.

## Browser tests

Install Chromium once:

```powershell
npx playwright install chromium
npm run test:e2e
```

The suite uses intercepted API responses and does not require production users or data.

## CI

GitHub Actions runs unit, integration, replica, frontend, build, audit, and E2E checks on each push and pull request. External tests run only through manual `workflow_dispatch`.
