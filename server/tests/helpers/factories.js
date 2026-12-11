import mongoose from 'mongoose';
import Booking from '../../src/models/Booking.js';
import Event from '../../src/models/Event.js';
import User from '../../src/models/User.js';

let sequence = 0;

function unique(value) {
  sequence += 1;
  return `${value}-${process.pid}-${sequence}`;
}

export async function createUser(overrides = {}) {
  return User.create({
    name: 'Test User',
    email: `${unique('user')}@example.test`,
    password: 'StrongPass1',
    role: 'attendee',
    ...overrides,
  });
}

export async function createEvent(overrides = {}) {
  const now = Date.now();
  return Event.create({
    title: 'Test Event',
    description: 'A sufficiently detailed test event description.',
    category: 'Technology',
    venue: 'Test Venue',
    address: '1 Test Street',
    city: 'Test City',
    startAt: new Date(now + 24 * 60 * 60 * 1000),
    endAt: new Date(now + 25 * 60 * 60 * 1000),
    organizer: new mongoose.Types.ObjectId(),
    ticketTiers: [{ name: 'General', price: 0, capacity: 10 }],
    status: 'published',
    ...overrides,
  });
}

export async function createBooking(overrides = {}) {
  const { event: eventOverride, attendee: attendeeOverride, ...values } = overrides;
  const event = eventOverride || await createEvent();
  const attendee = attendeeOverride || await createUser();
  const tier = event.ticketTiers[0];
  return Booking.create({
    bookingCode: `EVT-${unique('BOOK').replace(/[^A-Z0-9]/gi, '').slice(-10).toUpperCase()}`,
    attendee: attendee.id,
    event: event.id,
    ticketTier: {
      tierId: tier._id,
      name: tier.name,
      unitPrice: tier.price,
    },
    quantity: 1,
    amount: tier.price,
    status: 'confirmed',
    idempotencyKey: unique('idem'),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    ...values,
  });
}
