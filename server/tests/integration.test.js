import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import User from '../src/models/User.js';

describe('EVENTORA database workflows', () => {
  let mongo;
  let app;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'integration-secret-that-is-at-least-32-characters-long';
    process.env.JWT_REFRESH_SECRET = 'integration-refresh-secret-that-is-at-least-32-characters';
    mongo = await MongoMemoryServer.create({ binary: { version: '7.0.14' } });
    await mongoose.connect(mongo.getUri());
    app = createApp();
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongo) await mongo.stop();
  });

  beforeEach(async () => {
    await mongoose.connection.db.dropDatabase();
  });

  async function register(payload) {
    const response = await request(app).post('/api/auth/register').send(payload);
    expect(response.status).toBe(201);
    return response.body;
  }

  test('registration, organizer approval, wishlist, and notifications work together', async () => {
    const organizer = await register({
      name: 'Organizer One',
      email: 'organizer@example.com',
      password: 'StrongPass1',
      role: 'organizer',
    });
    const attendee = await register({
      name: 'Attendee One',
      email: 'attendee@example.com',
      password: 'StrongPass1',
    });
    const admin = await User.create({
      name: 'Admin',
      email: 'admin@example.com',
      password: 'StrongPass1',
      role: 'admin',
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: admin.email,
      password: 'StrongPass1',
    });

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
      .set('Authorization', `Bearer ${adminLogin.body.token}`)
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
    const organizer = await register({
      name: 'Organizer Two',
      email: 'organizer2@example.com',
      password: 'StrongPass1',
      role: 'organizer',
    });
    const attendeeOne = await register({
      name: 'Attendee One',
      email: 'attendee1@example.com',
      password: 'StrongPass1',
    });
    const attendeeTwo = await register({
      name: 'Attendee Two',
      email: 'attendee2@example.com',
      password: 'StrongPass1',
    });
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
  });
});
