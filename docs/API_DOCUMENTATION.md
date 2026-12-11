# EVENTORA API

All application endpoints are under `/api`. Responses use `{ "error": { "message", "details" } }` for failures.

## Authentication

- `POST /auth/register` - register attendee or organizer
- `POST /auth/login` - create access and refresh sessions
- `POST /auth/refresh` - rotate the HttpOnly refresh session
- `POST /auth/logout` - revoke the refresh session
- `POST /auth/verify-email` - verify an emailed token
- `POST /auth/forgot-password` - request a reset token
- `POST /auth/reset-password` - set a new password
- `GET /auth/me` - current authenticated user

## Events

- `GET /events` - paginated public events; supports `search`, `category`, `city`, `date`, `maxPrice`, `sort`, `page`, and `limit`
- `GET /events/:id` - public event details
- `POST /events` - organizer/admin event submission
- `PATCH /events/:id` - edit a draft or pending event
- `DELETE /events/:id` - delete an owned event
- `GET /events/organizer/mine` - organizer event inventory
- `GET /events/admin/all` - all events for administrators
- `PATCH /events/:id/review` - approve, reject, or suspend an event

## Bookings and tickets

- `POST /bookings` - reserve tickets; requires `Idempotency-Key`
- `POST /bookings/verify-payment` - verify a Razorpay payment signature
- `GET /bookings/mine` - attendee bookings
- `POST /bookings/:id/cancel` - cancel eligible confirmed booking
- `GET /bookings/:id/ticket.pdf` - download an authenticated confirmed ticket
- `GET /bookings/ticket/:code` - organizer/admin ticket lookup

## Payments and dashboards

- `POST /payments/razorpay/webhook` - verified Razorpay webhook endpoint
- `GET /dashboard/organizer` - organizer metrics and bookings
- `POST /dashboard/check-in` - signed QR check-in
- `POST /dashboard/check-in/code` - booking-code check-in
- `GET /dashboard/admin` - platform metrics
- `GET /dashboard/admin/users` - user administration
- `PATCH /dashboard/admin/users/:id` - enable or disable a user

Authentication uses `Authorization: Bearer <access-token>`. Refresh tokens are HttpOnly cookies and must be sent with credentials.
