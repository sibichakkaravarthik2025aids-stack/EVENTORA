# EVENTORA Production Smoke Test Checklist

Do not mark any item passed until it has been executed against the deployed environment.

| # | Workflow | Expected result | Actual result | Status | Evidence / issue |
| --- | --- | --- | --- | --- | --- |
| 1 | Registration | Account created and verification email sent | Pending | Not run | |
| 2 | Email verification | Account becomes verified | Pending | Not run | |
| 3 | Login/logout | Session issued and revoked | Pending | Not run | |
| 4 | Refresh rotation | Refresh token rotates and reuse is rejected | Pending | Not run | |
| 5 | Event creation | Organizer can create a pending event | Pending | Not run | |
| 6 | Event approval | Admin can publish or reject event | Pending | Not run | |
| 7 | Event listing/search | Published events and filters work | Pending | Not run | |
| 8 | Ticket booking | Inventory reserves and booking is created | Pending | Not run | |
| 9 | Razorpay test payment | Test payment completes without real funds | Pending | Not run | |
| 10 | Webhook processing | Payment status updates once | Pending | Not run | |
| 11 | Booking confirmation | Confirmed booking appears in tickets | Pending | Not run | |
| 12 | Ticket PDF | PDF downloads with correct booking data | Pending | Not run | |
| 13 | QR display | Signed QR ticket is visible | Pending | Not run | |
| 14 | QR check-in | Organizer/admin can check in once | Pending | Not run | |
| 15 | Duplicate check-in | Second check-in is rejected | Pending | Not run | |
| 16 | Refund/cancellation | Booking and payment status update consistently | Pending | Not run | |
| 17 | Organizer dashboard | Metrics and event reports are accurate | Pending | Not run | |
| 18 | Admin dashboard | Authorization and moderation work | Pending | Not run | |
| 19 | Notifications | Unread count and read/delete actions work | Pending | Not run | |
| 20 | Analytics | Organizer/admin analytics match data | Pending | Not run | |
| 21 | Cloudinary upload/delete | Test image is uploaded and removed | Pending | Not run | |
| 22 | Email delivery | Provider confirms delivery to test recipient | Pending | Not run | |

Record request correlation IDs and relevant Sentry or application-log links in the evidence column.

## Local verification record

This workspace does not contain a deployed environment or provider credentials, so the production rows above remain **Not run**. The following locally executable coverage was run successfully instead: backend unit/security tests (44), database workflow integration tests (13), replica transaction test (1), frontend tests (15), Playwright browser tests (4), and the frontend production build. Razorpay live/test-provider, SMTP delivery, Cloudinary provider, and deployed end-to-end smoke rows require user-supplied test credentials and a deployed URL; they are intentionally not marked passed.

## Local automated acceptance evidence

| Area | Result | Evidence |
| --- | --- | --- |
| Registration, login/logout, refresh rotation, invalid credentials, protected access | PASS | Backend integration/security tests; frontend auth and protected-route tests; E2E invalid-login/protected-route tests |
| Email verification and password-reset token paths | PASS | Backend integration/security tests; SMTP delivery itself remains blocked |
| Event creation, approval, listing/search, and authorization | PASS | Backend integration tests and E2E event listing/filter tests |
| Booking, inventory reservation, ticket/QR generation, and duplicate check-in prevention | PASS | Backend integration tests |
| Payment signature, successful/failed/cancelled/duplicate/invalid webhook handling | PASS | Backend integration and unit tests; no live Razorpay request |
| Refund state transitions | PASS | Backend integration coverage; provider refund call remains unverified |
| Notifications, dashboards, analytics, admin and organizer authorization | PASS | Backend integration tests and protected-route coverage |
| Upload validation and mocked Cloudinary adapter behavior | PASS | Backend adapter tests and frontend ImageUpload tests; live Cloudinary remains blocked |
| SMTP delivery to a real recipient | BLOCKED | No SMTP configuration in local environment |
| Razorpay test API/refund | BLOCKED | No Razorpay test credentials in local environment |
| Cloudinary real upload/replacement/deletion | BLOCKED | No Cloudinary credentials in local environment |
