import { renderEmailTemplate } from '../src/services/emailTemplates.js';

const templates = [
  'welcome',
  'verification',
  'password_reset',
  'booking_confirmation',
  'payment_confirmation',
  'payment_failure',
  'ticket_delivery',
  'booking_cancellation',
  'refund_confirmation',
  'event_update',
  'event_approval',
  'event_rejection',
  'event_cancellation',
  'organizer_verification',
];

describe('email templates', () => {
  test.each(templates)('renders %s with text and HTML fallbacks', (template) => {
    const result = renderEmailTemplate(template, {
      name: 'User',
      token: 'token',
      verificationUrl: 'https://example.test/verify',
      resetUrl: 'https://example.test/reset',
      bookingCode: 'EVT-123',
      eventTitle: '<script>alert(1)</script>',
      reason: '<b>reason</b>',
      amount: 100,
      currency: 'INR',
      eventDate: new Date('2030-01-01T10:00:00Z'),
      venue: 'Hall',
      status: 'verified',
    });
    expect(result.subject).toBeTruthy();
    expect(result.html).toContain('<!doctype html>');
    expect(result.text).toBeTruthy();
    expect(result.html).not.toContain('<script>');
  });
});
