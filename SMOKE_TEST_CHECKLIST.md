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
