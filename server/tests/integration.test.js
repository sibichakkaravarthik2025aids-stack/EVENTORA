import mongoose from 'mongoose';
import crypto from 'crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import Event from '../src/models/Event.js';
import User from '../src/models/User.js';
import AuditLog from '../src/models/AuditLog.js';
import Booking from '../src/models/Booking.js';
import EmailDelivery from '../src/models/EmailDelivery.js';
import Notification from '../src/models/Notification.js';
import OrganizerProfile from '../src/models/OrganizerProfile.js';
import Payment from '../src/models/Payment.js';
import Reservation from '../src/models/Reservation.js';
import Wishlist from '../src/models/Wishlist.js';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from './helpers/database.js';
import { createBooking, createEvent, createUser } from './helpers/factories.js';
import { csrfRequest, login, register } from './helpers/http.js';
import { releaseExpiredReservations } from '../src/jobs/releaseReservations.js';
import { sendEmail } from '../src/services/email.js';
import { createNotification } from '../src/services/notifications.js';

describe('EVENTORA database workflows', () => {
  let mongo;
  let app;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'integration-secret-that-is-at-least-32-characters-long';
    process.env.JWT_REFRESH_SECRET = 'integration-refresh-secret-that-is-at-least-32-characters';
    const database = await startTestDatabase();
    mongo = database.mongo;
    app = createApp();
  }, 120000);

  afterAll(async () => {
    await stopTestDatabase(mongo);
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  async function verifyUser(email) {
    await User.updateOne({ email }, { emailVerifiedAt: new Date() });
  }

  test('rotates refresh sessions and revokes a reused token family', async () => {
    const registration = await register(app, {
      name: 'Refresh User',
      email: 'refresh@example.com',
      password: 'StrongPass1',
    });
    const originalCookie = registration.cookies[0];
    const rotated = await csrfRequest(app, 'post', '/api/auth/refresh', { cookie: originalCookie });
    expect(rotated.status).toBe(200);
    const rotatedCookie = rotated.headers['set-cookie'][0];

    const reused = await csrfRequest(app, 'post', '/api/auth/refresh', { cookie: originalCookie });
    expect(reused.status).toBe(401);

    const revoked = await csrfRequest(app, 'post', '/api/auth/refresh', { cookie: rotatedCookie });
    expect(revoked.status).toBe(401);
  });

  test('logout revokes the active refresh session', async () => {
    const registration = await register(app, {
      name: 'Logout User',
      email: 'logout@example.com',
      password: 'StrongPass1',
    });
    const logout = await csrfRequest(app, 'post', '/api/auth/logout', {
      cookie: registration.cookies,
      headers: { Authorization: `Bearer ${registration.token}` },
    });
    expect(logout.status).toBe(204);

    const refresh = await csrfRequest(app, 'post', '/api/auth/refresh', { cookie: registration.cookies[0] });
    expect(refresh.status).toBe(401);
  });

  test('registers a user with a hashed password and rejects duplicate email', async () => {
    const first = await register(app, {
      name: 'Registration User',
      email: 'registration@example.com',
      password: 'StrongPass1',
    });
    expect(first.user).not.toHaveProperty('password');
    expect(first.token).toEqual(expect.any(String));
    expect(first.verificationEmailSent).toBe(false);

    const stored = await User.findOne({ email: 'registration@example.com' }).select('+password');
    expect(stored.password).not.toBe('StrongPass1');
    await expect(stored.comparePassword('StrongPass1')).resolves.toBe(true);
    expect(stored.emailVerificationTokenHash).toEqual(expect.any(String));
    expect(await EmailDelivery.countDocuments({ to: stored.email })).toBeGreaterThan(0);

    const duplicate = await csrfRequest(app, 'post', '/api/auth/register', { body: {
      name: 'Duplicate User',
      email: 'registration@example.com',
      password: 'StrongPass1',
    } });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.message).toBe('An account with that email already exists');
  });

  test('registration, organizer approval, wishlist, and notifications work together', async () => {
    const organizerRegistration = await register(app, {
      name: 'Organizer One',
      email: 'organizer@example.com',
      password: 'StrongPass1',
      role: 'organizer',
    });
    const attendeeRegistration = await register(app, {
      name: 'Attendee One',
      email: 'attendee@example.com',
      password: 'StrongPass1',
    });
    await verifyUser(organizerRegistration.user.email);
    await verifyUser(attendeeRegistration.user.email);
    const organizer = organizerRegistration;
    const attendee = attendeeRegistration;
    const admin = await User.create({
      name: 'Admin',
      email: 'admin@example.com',
      password: 'StrongPass1',
      role: 'admin',
    });
    const adminLogin = await login(app, admin.email, 'StrongPass1');

    const eventResponse = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${organizer.token}`)
      .send({
        title: 'Integration Event',
        description: 'A sufficiently detailed integration event description.',
        category: 'Technology',
        venue: 'Test Hall',
        address: '1 Test Street',
        city: 'Test City',
        startAt: new Date(Date.now() + 86400000).toISOString(),
        endAt: new Date(Date.now() + 90000000).toISOString(),
        ticketTiers: [{ name: 'General', price: 0, capacity: 10 }],
      });
    expect(eventResponse.status).toBe(201);
    expect(eventResponse.body.event.status).toBe('pending_approval');

    const approval = await request(app)
      .patch(`/api/events/${eventResponse.body.event._id}/review`)
      .set('Authorization', `Bearer ${adminLogin.token}`)
      .send({ status: 'published' });
    expect(approval.status).toBe(200);

    const add = await request(app)
      .post(`/api/wishlist/${eventResponse.body.event._id}`)
      .set('Authorization', `Bearer ${attendee.token}`);
    expect(add.status).toBe(201);
    const duplicate = await request(app)
      .post(`/api/wishlist/${eventResponse.body.event._id}`)
      .set('Authorization', `Bearer ${attendee.token}`);
    expect(duplicate.status).toBe(409);

    const wishlist = await request(app)
      .get('/api/wishlist')
      .set('Authorization', `Bearer ${attendee.token}`);
    expect(wishlist.body.items).toHaveLength(1);

    const notifications = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${attendee.token}`);
    expect(notifications.body.unreadCount).toBeGreaterThan(0);
  });

  test('prevents concurrent overselling and allows eligible review', async () => {
    const organizerRegistration = await register(app, {
      name: 'Organizer Two',
      email: 'organizer2@example.com',
      password: 'StrongPass1',
      role: 'organizer',
    });
    const attendeeOneRegistration = await register(app, {
      name: 'Attendee One',
      email: 'attendee1@example.com',
      password: 'StrongPass1',
    });
    const attendeeTwoRegistration = await register(app, {
      name: 'Attendee Two',
      email: 'attendee2@example.com',
      password: 'StrongPass1',
    });
    await verifyUser(organizerRegistration.user.email);
    await verifyUser(attendeeOneRegistration.user.email);
    await verifyUser(attendeeTwoRegistration.user.email);
    const organizer = organizerRegistration;
    const attendeeOne = attendeeOneRegistration;
    const attendeeTwo = attendeeTwoRegistration;
    const event = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${organizer.token}`)
      .send({
        title: 'Capacity Event',
        description: 'A sufficiently detailed capacity event description.',
        category: 'Sports',
        venue: 'Arena',
        address: '2 Test Street',
        city: 'Test City',
        startAt: new Date(Date.now() + 86400000).toISOString(),
        endAt: new Date(Date.now() + 90000000).toISOString(),
        ticketTiers: [{ name: 'General', price: 0, capacity: 1 }],
        status: 'draft',
      });
    await mongoose.connection.collection('events').updateOne(
      { _id: new mongoose.Types.ObjectId(event.body.event._id) },
      { $set: { status: 'published' } },
    );

    const payload = {
      eventId: event.body.event._id,
      tierId: event.body.event.ticketTiers[0]._id,
      quantity: 1,
    };
    const first = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${attendeeOne.token}`)
      .set('Idempotency-Key', 'capacity-key-one')
      .send(payload);
    const second = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${attendeeTwo.token}`)
      .set('Idempotency-Key', 'capacity-key-two')
      .send(payload);
    expect(first.status).toBe(201);
    expect(second.status).toBe(409);

    await mongoose.connection.collection('events').updateOne(
      { _id: new mongoose.Types.ObjectId(event.body.event._id) },
      { $set: { endAt: new Date(Date.now() - 1000), startAt: new Date(Date.now() - 86400000) } },
    );
    const review = await request(app)
      .post(`/api/reviews/event/${event.body.event._id}`)
      .set('Authorization', `Bearer ${attendeeOne.token}`)
      .send({ rating: 5, comment: 'Excellent event and smooth check-in.' });
    expect(review.status).toBe(201);
    expect(review.body.review.rating).toBe(5);
    expect(review.body.review.status).toBe('pending');

    const admin = await User.create({
      name: 'Review Admin',
      email: 'review-admin@example.com',
      password: 'StrongPass1',
      role: 'admin',
    });
    const adminLogin = await login(app, admin.email, 'StrongPass1');
    const moderation = await request(app)
      .patch(`/api/reviews/${review.body.review._id}/moderate`)
      .set('Authorization', `Bearer ${adminLogin.token}`)
      .send({ status: 'approved' });
    expect(moderation.status).toBe(200);
    const updatedEvent = await Event.findById(event.body.event._id);
    expect(updatedEvent.averageRating).toBe(5);
    expect(updatedEvent.reviewCount).toBe(1);
  });

  test('wishlist CRUD, ownership, and duplicate prevention are isolated per user', async () => {
    const owner = await createUser({ email: 'wishlist-owner@example.test', emailVerifiedAt: new Date() });
    const other = await createUser({ email: 'wishlist-other@example.test', emailVerifiedAt: new Date() });
    const organizer = await createUser({ role: 'organizer', email: 'wishlist-organizer@example.test' });
    const event = await createEvent({ organizer: organizer.id });
    const ownerSession = await login(app, owner.email, 'StrongPass1');
    const otherSession = await login(app, other.email, 'StrongPass1');

    const add = await request(app)
      .post(`/api/wishlist/${event.id}`)
      .set('Authorization', `Bearer ${ownerSession.token}`);
    expect(add.status).toBe(201);
    expect((await request(app)
      .post(`/api/wishlist/${event.id}`)
      .set('Authorization', `Bearer ${ownerSession.token}`)).status).toBe(409);
    expect((await request(app)
      .get(`/api/wishlist/${event.id}/status`)
      .set('Authorization', `Bearer ${ownerSession.token}`)).body.saved).toBe(true);
    expect((await request(app)
      .get('/api/wishlist')
      .set('Authorization', `Bearer ${otherSession.token}`)).body.items).toHaveLength(0);

    expect((await request(app)
      .delete(`/api/wishlist/${event.id}`)
      .set('Authorization', `Bearer ${otherSession.token}`)).status).toBe(404);
    expect((await request(app)
      .delete(`/api/wishlist/${event.id}`)
      .set('Authorization', `Bearer ${ownerSession.token}`)).status).toBe(204);
    expect(await Wishlist.countDocuments()).toBe(0);
  });

  test('notifications enforce ownership, deduplicate, and support read/delete operations', async () => {
    const owner = await createUser({ email: 'notification-owner@example.test' });
    const other = await createUser({ email: 'notification-other@example.test' });
    const ownerSession = await login(app, owner.email, 'StrongPass1');
    const otherSession = await login(app, other.email, 'StrongPass1');
    const notification = await createNotification({
      recipient: owner.id,
      type: 'test',
      title: 'Test notification',
      message: 'Test message',
      dedupeKey: 'notification-test',
    });
    await createNotification({
      recipient: owner.id,
      type: 'test',
      title: 'Duplicate',
      message: 'Duplicate',
      dedupeKey: 'notification-test',
    });
    expect(await Notification.countDocuments({ recipient: owner.id })).toBe(1);

    expect((await request(app)
      .patch(`/api/notifications/${notification.id}/read`)
      .set('Authorization', `Bearer ${otherSession.token}`)).status).toBe(404);
    expect((await request(app)
      .patch(`/api/notifications/${notification.id}/read`)
      .set('Authorization', `Bearer ${ownerSession.token}`)).status).toBe(200);
    expect((await request(app)
      .get('/api/notifications/unread-count')
      .set('Authorization', `Bearer ${ownerSession.token}`)).body.unreadCount).toBe(0);
    expect((await request(app)
      .delete(`/api/notifications/${notification.id}`)
      .set('Authorization', `Bearer ${ownerSession.token}`)).status).toBe(204);
  });

  test('organizer profile verification, audit access, and analytics enforce roles', async () => {
    const organizer = await createUser({ role: 'organizer', email: 'profile-organizer@example.test' });
    const attendee = await createUser({ role: 'attendee', email: 'profile-attendee@example.test' });
    const admin = await createUser({ role: 'admin', email: 'profile-admin@example.test' });
    const organizerSession = await login(app, organizer.email, 'StrongPass1');
    const attendeeSession = await login(app, attendee.email, 'StrongPass1');
    const adminSession = await login(app, admin.email, 'StrongPass1');
    const profilePayload = {
      organizerName: 'Test Organizer',
      organizationName: 'Test Organization',
      email: organizer.email,
      contactNumber: '+91 9000000000',
      description: 'A sufficiently detailed organizer profile description.',
      address: '1 Organization Street',
      city: 'Chennai',
    };

    const saved = await request(app)
      .put('/api/organizers/me')
      .set('Authorization', `Bearer ${organizerSession.token}`)
      .send(profilePayload);
    expect(saved.status).toBe(200);
    expect(saved.body.completion.percentage).toBeGreaterThan(0);

    const verification = await request(app)
      .patch(`/api/organizers/${saved.body.profile._id}/verify`)
      .set('Authorization', `Bearer ${adminSession.token}`)
      .send({ status: 'verified' });
    expect(verification.status).toBe(200);
    expect((await OrganizerProfile.findById(saved.body.profile._id)).verificationStatus).toBe('verified');
    expect((await request(app)
      .get('/api/audit-logs')
      .set('Authorization', `Bearer ${attendeeSession.token}`)).status).toBe(403);
    expect((await request(app)
      .get('/api/audit-logs')
      .set('Authorization', `Bearer ${adminSession.token}`)).status).toBe(200);
    expect((await request(app)
      .get('/api/analytics/admin')
      .set('Authorization', `Bearer ${attendeeSession.token}`)).status).toBe(403);
    expect((await request(app)
      .get('/api/analytics/admin')
      .set('Authorization', `Bearer ${adminSession.token}`)).status).toBe(200);

    const audit = await AuditLog.create({
      actor: admin.id,
      actorRole: 'admin',
      action: 'test.action',
      targetResource: 'test',
      resourceId: admin.id,
    });
    await expect(AuditLog.updateOne({ _id: audit.id }, { action: 'changed' })).rejects.toThrow('immutable');
  });

  test('attendee reports are restricted to events owned by the organizer', async () => {
    const organizerOne = await createUser({ role: 'organizer', email: 'report-owner@example.test' });
    const organizerTwo = await createUser({ role: 'organizer', email: 'report-other@example.test' });
    const attendee = await createUser({ email: 'report-attendee@example.test' });
    const eventOne = await createEvent({ organizer: organizerOne.id, title: 'Owned Event' });
    const eventTwo = await createEvent({ organizer: organizerTwo.id, title: 'Other Event' });
    await createBooking({ event: eventOne, attendee });
    await createBooking({ event: eventTwo, attendee });
    const session = await login(app, organizerOne.email, 'StrongPass1');

    const attendees = await request(app)
      .get('/api/dashboard/organizer/attendees')
      .set('Authorization', `Bearer ${session.token}`);
    expect(attendees.status).toBe(200);
    expect(attendees.body.bookings).toHaveLength(1);
    expect(attendees.body.bookings[0].event.title).toBe('Owned Event');

    const report = await request(app)
      .get(`/api/dashboard/organizer/events/${eventTwo.id}/report.pdf`)
      .set('Authorization', `Bearer ${session.token}`);
    expect(report.status).toBe(404);
  });

  test('email delivery records retries are deduplicated without SMTP', async () => {
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    const result = await sendEmail({
      to: 'test-recipient@example.test',
      template: 'welcome',
      data: { name: 'Test' },
      dedupeKey: 'email-test-dedupe',
    });
    expect(result.sent).toBe(false);
    expect(await EmailDelivery.countDocuments({ dedupeKey: 'email-test-dedupe' })).toBe(1);
    const duplicate = await sendEmail({
      to: 'test-recipient@example.test',
      template: 'welcome',
      data: { name: 'Test' },
      dedupeKey: 'email-test-dedupe',
    });
    expect(duplicate.reason).toBe('Duplicate email suppressed');
  });

  test('payment verification and webhook replay protection are consistent', async () => {
    process.env.RAZORPAY_KEY_SECRET = 'integration-razorpay-secret';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'integration-webhook-secret';
    const attendee = await createUser({ email: 'payment-attendee@example.test', emailVerifiedAt: new Date() });
    const organizer = await createUser({ role: 'organizer', email: 'payment-organizer@example.test' });
    const event = await createEvent({ organizer: organizer.id, ticketTiers: [{ name: 'Paid', price: 100, capacity: 10 }] });
    const tier = event.ticketTiers[0];
    const booking = await Booking.create({
      bookingCode: 'EVT-PAYMENT01',
      attendee: attendee.id,
      event: event.id,
      ticketTier: { tierId: tier.id, name: tier.name, unitPrice: tier.price },
      quantity: 1,
      amount: 100,
      status: 'payment_pending',
      idempotencyKey: 'payment-test-idempotency',
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      payment: { orderId: 'order_test_1' },
    });
    await Payment.create({
      booking: booking.id,
      orderId: 'order_test_1',
      amount: 100,
      status: 'created',
    });
    const session = await login(app, attendee.email, 'StrongPass1');
    const paymentId = 'pay_test_1';
    const signature = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`order_test_1|${paymentId}`)
      .digest('hex');
    const verified = await request(app)
      .post('/api/bookings/verify-payment')
      .set('Authorization', `Bearer ${session.token}`)
      .send({
        bookingId: booking.id,
        razorpay_order_id: 'order_test_1',
        razorpay_payment_id: paymentId,
        razorpay_signature: signature,
      });
    expect(verified.status).toBe(200);
    expect((await Booking.findById(booking.id)).status).toBe('confirmed');

    await Booking.updateOne({ _id: booking.id }, { status: 'payment_pending', payment: { orderId: 'order_test_1' } });
    await Payment.updateOne({ orderId: 'order_test_1' }, { status: 'created', $unset: { webhookEventId: 1 } });
    const payload = JSON.stringify({
      id: 'evt_test_1',
      event: 'payment.captured',
      payload: { payment: { entity: { id: paymentId, order_id: 'order_test_1' } } },
    });
    const webhookSignature = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(payload)
      .digest('hex');
    const webhook = await request(app)
      .post('/api/payments/razorpay/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', webhookSignature)
      .send(payload);
    expect(webhook.status).toBe(200);
    const replay = await request(app)
      .post('/api/payments/razorpay/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', webhookSignature)
      .send(payload);
    expect(replay.status).toBe(200);
    expect(await Payment.countDocuments({ webhookEventId: 'evt_test_1' })).toBe(1);
  });

  test('handles failed and cancelled webhooks while rejecting invalid payloads', async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = 'integration-webhook-secret';
    const attendee = await createUser({ email: 'webhook-attendee@example.test', emailVerifiedAt: new Date() });
    const organizer = await createUser({ role: 'organizer', email: 'webhook-organizer@example.test' });
    const event = await createEvent({ organizer: organizer.id, ticketTiers: [{ name: 'Paid', price: 100, capacity: 10 }] });

    async function createPending(orderId) {
      const booking = await Booking.create({
        bookingCode: `EVT-${orderId}`,
        attendee: attendee.id,
        event: event.id,
        ticketTier: { tierId: event.ticketTiers[0].id, name: 'Paid', unitPrice: 100 },
        quantity: 1,
        amount: 100,
        status: 'payment_pending',
        idempotencyKey: `idem-${orderId}`,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        payment: { orderId },
      });
      await Payment.create({ booking: booking.id, orderId, amount: 100, status: 'created' });
      return booking;
    }

    async function postWebhook(id, eventName, orderId, paymentId = `pay-${orderId}`) {
      const payload = JSON.stringify({
        id,
        event: eventName,
        payload: { payment: { entity: { id: paymentId, order_id: orderId } } },
      });
      const signature = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(payload).digest('hex');
      return request(app)
        .post('/api/payments/razorpay/webhook')
        .set('Content-Type', 'application/json')
        .set('X-Razorpay-Signature', signature)
        .send(payload);
    }

    const failedBooking = await createPending('order_failed');
    expect((await postWebhook('evt_failed', 'payment.failed', 'order_failed')).status).toBe(200);
    expect((await Booking.findById(failedBooking.id)).status).toBe('failed');
    expect((await Payment.findOne({ orderId: 'order_failed' })).status).toBe('failed');

    const cancelledBooking = await createPending('order_cancelled');
    expect((await postWebhook('evt_cancelled', 'payment.cancelled', 'order_cancelled')).status).toBe(200);
    expect((await Booking.findById(cancelledBooking.id)).status).toBe('failed');
    expect((await Payment.findOne({ orderId: 'order_cancelled' })).status).toBe('failed');

    const unknownBooking = await createPending('order_unknown');
    expect((await postWebhook('evt_unknown', 'payment.refunded', 'order_unknown')).status).toBe(200);
    expect((await Payment.findOne({ orderId: 'order_unknown' })).status).toBe('created');
    expect((await Booking.findById(unknownBooking.id)).status).toBe('payment_pending');

    const malformed = '{"event":';
    const malformedSignature = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(malformed).digest('hex');
    const malformedResponse = await request(app)
      .post('/api/payments/razorpay/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', malformedSignature)
      .send(malformed);
    expect(malformedResponse.status).toBe(400);
    expect(malformedResponse.body.error.message).toBe('Invalid webhook payload');
  });

  test('ticket expiration and duplicate check-in are atomic', async () => {
    const attendee = await createUser({ email: 'ticket-attendee@example.test' });
    const organizer = await createUser({ role: 'organizer', email: 'ticket-organizer@example.test' });
    const event = await createEvent({ organizer: organizer.id });
    const booking = await createBooking({
      event,
      attendee,
      status: 'payment_pending',
      expiresAt: new Date(Date.now() - 1000),
    });
    await Reservation.create({
      booking: booking.id,
      event: event.id,
      tierId: event.ticketTiers[0].id,
      quantity: 1,
      expiresAt: new Date(Date.now() - 1000),
      status: 'active',
    });
    await Event.updateOne(
      { _id: event.id },
      { $set: { 'ticketTiers.0.sold': 1 } },
    );
    await releaseExpiredReservations();
    expect((await Booking.findById(booking.id)).status).toBe('expired');
    expect((await Reservation.findOne({ booking: booking.id })).status).toBe('released');

    const checkedIn = await createBooking({ event, attendee, status: 'confirmed', bookingCode: 'EVT-CHECKIN001' });
    const session = await login(app, organizer.email, 'StrongPass1');
    const first = await request(app)
      .post('/api/dashboard/check-in/code')
      .set('Authorization', `Bearer ${session.token}`)
      .send({ bookingCode: checkedIn.bookingCode });
    expect(first.status).toBe(200);
    const duplicate = await request(app)
      .post('/api/dashboard/check-in/code')
      .set('Authorization', `Bearer ${session.token}`)
      .send({ bookingCode: checkedIn.bookingCode });
    expect(duplicate.status).toBe(409);
  });
});
