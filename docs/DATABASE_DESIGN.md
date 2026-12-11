# Database design

EVENTORA uses MongoDB with Mongoose. Core collections and relationships:

| Collection | Purpose |
| --- | --- |
| `users` | Authentication, roles, profiles, and session reset state |
| `events` | Event details, approval state, venue, and embedded ticket tiers |
| `reservations` | Temporary inventory holds with scheduled release |
| `bookings` | Idempotent purchase records and signed ticket state |
| `payments` | Razorpay orders, captures, webhook deduplication |
| `refunds` | Refund requests and provider outcomes |
| `reviews` | Attendee reviews with unique event-attendee constraint |
| `wishlists` | Unique attendee-event saved items |
| `notifications` | In-app user notifications |
| `auditlogs` | Administrative actions and actor metadata |

Important constraints:

- Ticket inventory is changed atomically with an availability predicate.
- Reservations consume inventory until payment confirmation or scheduled expiry.
- Booking idempotency keys are unique per request.
- Payment order IDs and webhook event IDs are unique.
- Review and wishlist uniqueness prevents duplicate records.
- Event and booking indexes support public discovery and attendee queries.

MongoDB transactions are not required for the current atomic inventory flow. The test suite can start a MongoDB Memory Server replica set with `MONGOMS_REPLICA_SET=true` or use `MONGODB_URI_TEST` pointing to a replica-set test database for future transaction-based workflows.
