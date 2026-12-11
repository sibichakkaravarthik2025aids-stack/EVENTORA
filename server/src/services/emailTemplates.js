function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function formatCurrency(value = 0, currency = 'INR') {
  return `${currency} ${Number(value).toLocaleString('en-IN')}`;
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'long', timeStyle: 'short' }) : '';
}

const subjects = {
  welcome: 'Welcome to EVENTORA',
  verification: 'Verify your EVENTORA account',
  password_reset: 'Reset your EVENTORA password',
  booking_confirmation: 'Your EVENTORA booking is confirmed',
  payment_confirmation: 'Payment confirmed for your EVENTORA booking',
  payment_failure: 'Your EVENTORA payment failed',
  ticket_delivery: 'Your EVENTORA digital ticket',
  booking_cancellation: 'Your EVENTORA booking was cancelled',
  refund_confirmation: 'Your EVENTORA refund is complete',
  event_update: 'An EVENTORA event has changed',
  event_approval: 'Your EVENTORA event was approved',
  event_rejection: 'Your EVENTORA event needs changes',
  event_cancellation: 'Your EVENTORA event was cancelled',
  organizer_verification: 'Organizer verification update',
};

export function renderEmailTemplate(template, data = {}) {
  const safe = Object.fromEntries(Object.entries(data).map(([key, value]) => [key, escapeHtml(value)]));
  const content = {
    welcome: `<p>Welcome, <strong>${safe.name}</strong>. Discover events and keep every ticket in one place.</p>`,
    verification: `<p>Verify your email address to secure your account.</p><p><a href="${safe.verificationUrl}">Verify email</a></p><p>Or use this token: <code>${safe.token}</code></p>`,
    password_reset: `<p>Use the link below within 30 minutes to reset your password:</p><p><a href="${safe.resetUrl}">Reset password</a></p><p>Or use this token: <code>${safe.token}</code></p>`,
    booking_confirmation: `<p>Your booking <strong>${safe.bookingCode}</strong> for <strong>${safe.eventTitle}</strong> is confirmed.</p><p>${safe.ticketType} × ${safe.quantity}</p>`,
    payment_confirmation: `<p>We received <strong>${formatCurrency(data.amount, data.currency)}</strong> for booking <strong>${safe.bookingCode}</strong>.</p>`,
    payment_failure: `<p>Payment for booking <strong>${safe.bookingCode}</strong> failed. Your reservation was not confirmed.</p>`,
    ticket_delivery: `<p>Your digital ticket for <strong>${safe.eventTitle}</strong> is ready.</p><p><strong>${safe.bookingCode}</strong> · ${formatDate(data.eventDate)} · ${safe.venue}</p>`,
    booking_cancellation: `<p>Booking <strong>${safe.bookingCode}</strong> has been cancelled.</p><p>${safe.reason}</p>`,
    refund_confirmation: `<p>A refund of <strong>${formatCurrency(data.amount, data.currency)}</strong> for booking <strong>${safe.bookingCode}</strong> has been processed.</p>`,
    event_update: `<p><strong>${safe.eventTitle}</strong> has been updated. Please review the latest event details.</p>`,
    event_approval: `<p><strong>${safe.eventTitle}</strong> was approved and is now published.</p>`,
    event_rejection: `<p><strong>${safe.eventTitle}</strong> was not approved.</p><p>${safe.reason}</p>`,
    event_cancellation: `<p><strong>${safe.eventTitle}</strong> has been cancelled.</p><p>${safe.reason}</p>`,
    organizer_verification: `<p>Your organizer profile status is <strong>${safe.status}</strong>.</p><p>${safe.reason}</p>`,
  }[template];

  if (!content) throw new Error(`Unknown email template: ${template}`);
  return {
    subject: subjects[template],
    html: `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>body{margin:0;background:#f6f3fb;font-family:Arial,sans-serif;color:#171427}.card{max-width:620px;margin:32px auto;background:#fff;border-radius:16px;overflow:hidden}.brand{padding:24px;background:#160b2d;color:#fff;font-weight:bold;font-size:20px}.body{padding:28px;line-height:1.65}.footer{padding:18px 28px;background:#f6f3fb;color:#706d7d;font-size:12px}code{background:#eee8ff;padding:4px 8px;border-radius:6px}</style></head><body><div class="card"><div class="brand">EVENTORA</div><div class="body">${content}</div><div class="footer">This is an automated EVENTORA notification. Please do not reply.</div></div></body></html>`,
    text: content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
  };
}
