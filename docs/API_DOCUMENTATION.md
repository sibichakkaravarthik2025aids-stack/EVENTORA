# EVENTORA API

All endpoints are under `/api`. JSON errors use:

```json
{
  "error": {
    "message": "Validation failed",
    "details": {}
  }
}
```

## Authentication and security

Access tokens are returned in JSON and held in frontend memory. Refresh tokens are HttpOnly cookies. State-changing authenticated requests require `X-CSRF-Token`, matching the `eventora_csrf` cookie.

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/auth/csrf-token` | No | Issues a CSRF cookie and token |
| `POST` | `/auth/register` | CSRF | Register attendee or organizer |
| `POST` | `/auth/login` | CSRF | Login and create a session |
| `POST` | `/auth/refresh` | CSRF + refresh cookie | Rotate refresh token and return a new access token |
| `POST` | `/auth/logout` | CSRF + bearer | Revoke the active refresh session |
| `POST` | `/auth/verify-email` | CSRF | Verify an emailed token |
| `POST` | `/auth/resend-verification` | CSRF | Resend verification without account enumeration |
| `POST` | `/auth/forgot-password` | CSRF | Request password reset |
| `POST` | `/auth/reset-password` | CSRF | Reset password and revoke refresh sessions |
| `GET` | `/auth/me` | Bearer | Return current user |

Register request:

```json
{
  "name": "Attendee Name",
  "email": "attendee@example.com",
  "password": "StrongPass1",
  "role": "attendee"
}
```

## Events

| Method | Endpoint | Auth/role | Description |
| --- | --- | --- | --- |
| `GET` | `/events` | No | Public events; supports search, category, city, date, maxPrice, sort, page, limit |
| `GET` | `/events/:id` | No | Published event details |
| `POST` | `/events` | Organizer/admin | Create event |
| `PATCH` | `/events/:id` | Owner organizer/admin | Update event |
| `DELETE` | `/events/:id` | Owner organizer/admin | Delete non-published event |
| `GET` | `/events/organizer/mine` | Organizer/admin | Owned events |
| `GET` | `/events/admin/all` | Admin | All events |
| `PATCH` | `/events/:id/review` | Admin | Publish, reject, suspend, or cancel |

## Bookings and payments

| Method | Endpoint | Auth/role | Description |
| --- | --- | --- | --- |
| `POST` | `/bookings` | Verified bearer | Create booking; requires `Idempotency-Key` |
| `POST` | `/bookings/verify-payment` | Verified bearer | Verify Razorpay signature |
| `GET` | `/bookings/mine` | Bearer | Current attendee bookings |
| `POST` | `/bookings/:id/cancel` | Bearer owner | Cancel eligible booking |
| `GET` | `/bookings/:id/ticket.pdf` | Bearer owner | Download confirmed ticket |
| `GET` | `/bookings/ticket/:code` | Organizer/admin | Look up owned ticket |
| `POST` | `/payments/razorpay/webhook` | Razorpay signature | Process captured/failed payments |

## Wishlist, reviews, and notifications

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/wishlist` | Bearer | Paginated wishlist |
| `GET` | `/wishlist/:eventId/status` | Bearer | Saved status |
| `POST` | `/wishlist/:eventId` | Bearer | Add event |
| `DELETE` | `/wishlist/:eventId` | Bearer | Remove event |
| `GET` | `/reviews/event/:eventId` | No | Approved reviews; supports sort, page, limit |
| `POST` | `/reviews/event/:eventId` | Verified bearer | Submit pending review |
| `PATCH` | `/reviews/:id` | Bearer owner | Edit review |
| `DELETE` | `/reviews/:id` | Bearer owner | Delete review |
| `GET` | `/reviews/moderation` | Admin | Pending reviews |
| `PATCH` | `/reviews/:id/moderate` | Admin | Approve/reject review |
| `GET` | `/notifications` | Bearer | Paginated notifications |
| `GET` | `/notifications/unread-count` | Bearer | Unread count |
| `PATCH` | `/notifications/read-all` | Bearer | Mark all read |
| `PATCH` | `/notifications/:id/read` | Bearer owner | Mark one read |
| `DELETE` | `/notifications/:id` | Bearer owner | Delete one |
| `DELETE` | `/notifications` | Bearer | Delete all |

## Organizer and admin

| Method | Endpoint | Auth/role | Description |
| --- | --- | --- | --- |
| `GET` | `/organizers/me` | Organizer/admin | Current profile and completion |
| `PUT` | `/organizers/me` | Organizer/admin | Create/update profile |
| `GET` | `/organizers` | Admin | Profiles |
| `PATCH` | `/organizers/:id/verify` | Admin | Verify/reject profile |
| `GET` | `/dashboard/organizer/attendees` | Organizer/admin | Filtered/paginated attendees |
| `GET` | `/dashboard/organizer/attendees.csv` | Organizer/admin | Filtered CSV export |
| `GET` | `/dashboard/organizer/events/:eventId/report.pdf` | Organizer/admin owner | Event PDF report |
| `GET` | `/dashboard/admin` | Admin | Platform summary |
| `GET` | `/dashboard/admin/users` | Admin | Users |
| `PATCH` | `/dashboard/admin/users/:id` | Admin | Activate/deactivate user |
| `GET` | `/audit-logs` | Admin | Search/filter/paginated immutable logs |
| `GET` | `/analytics/admin` | Admin | Aggregated platform analytics |
| `GET` | `/analytics/organizer` | Organizer/admin | Owned-event analytics |

## Media

| Method | Endpoint | Auth/role | Description |
| --- | --- | --- | --- |
| `POST` | `/uploads/:kind` | Bearer | Upload `event`, `organizer-logo`, or `profile-image` |
| `DELETE` | `/uploads/:kind` | Bearer | Delete owned uploaded image |

Uploads are limited to 5 MB and JPEG, PNG, or WebP. Cloudinary credentials remain server-side.
