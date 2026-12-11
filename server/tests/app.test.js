import request from 'supertest';
import { createApp } from '../src/app.js';
import { createTicketPayload, verifyTicketPayload } from '../src/services/tickets.js';
import { verifyPaymentSignature, verifyWebhookSignature } from '../src/services/razorpay.js';
import { renderEmailTemplate } from '../src/services/emailTemplates.js';

describe('EVENTORA API contracts', () => {
  const app = createApp();

  beforeAll(() => {
    process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-characters-long';
    process.env.RAZORPAY_KEY_SECRET = 'test-razorpay-secret';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'test-webhook-secret';
  });

  test('reports API health', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  test('rejects unauthenticated booking requests', async () => {
    const response = await request(app).post('/api/bookings').send({});
    expect(response.status).toBe(401);
  });

  test('rejects malformed registration before database access', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: 'short',
    });
    expect(response.status).toBe(400);
    expect(response.body.error.details).toHaveProperty('email');
  });

  test('creates and verifies signed QR ticket payloads', () => {
    const booking = {
      bookingCode: 'EVT-TEST123',
      event: { toString: () => 'event-id' },
      attendee: { toString: () => 'attendee-id' },
    };
    const payload = createTicketPayload(booking);
    expect(verifyTicketPayload(payload)).toBe(true);
    expect(verifyTicketPayload({ ...payload, bookingCode: 'EVT-TAMPERED' })).toBe(false);
  });

  test('rejects malformed payment signatures', () => {
    expect(verifyPaymentSignature({
      orderId: 'order_123',
      paymentId: 'pay_123',
      signature: 'tampered',
    })).toBe(false);
  });

  test('rejects malformed webhook signatures', () => {
    expect(verifyWebhookSignature(Buffer.from('{}'), 'tampered')).toBe(false);
  });

  test('rejects invalid password reset payloads', async () => {
    const response = await request(app).post('/api/auth/reset-password').send({
      token: 'short',
      password: 'short',
    });
    expect(response.status).toBe(400);
  });

  test('renders escaped responsive email templates', () => {
    const template = renderEmailTemplate('event_rejection', {
      eventTitle: '<script>alert(1)</script>',
      reason: 'Use <b>safe</b> text',
    });
    expect(template.subject).toBe('Your EVENTORA event needs changes');
    expect(template.html).toContain('&lt;script&gt;');
    expect(template.html).not.toContain('<script>');
  });
});
