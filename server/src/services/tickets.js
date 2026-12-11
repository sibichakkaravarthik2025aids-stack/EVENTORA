import crypto from 'crypto';
import QRCode from 'qrcode';

export function createBookingCode() {
  return `EVT-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

export function createTicketPayload(booking) {
  const payload = {
    bookingCode: booking.bookingCode,
    eventId: booking.event.toString(),
    attendeeId: booking.attendee.toString(),
  };
  const signature = crypto
    .createHmac('sha256', process.env.JWT_SECRET)
    .update(JSON.stringify(payload))
    .digest('hex');
  return { ...payload, signature };
}

export function createQrCode(booking) {
  return QRCode.toDataURL(JSON.stringify(createTicketPayload(booking)), {
    errorCorrectionLevel: 'H',
    margin: 2,
    width: 420,
  });
}

export function verifyTicketPayload(payload) {
  if (!payload || typeof payload !== 'object') return false;
  const { signature, ...content } = payload;
  const expected = crypto
    .createHmac('sha256', process.env.JWT_SECRET)
    .update(JSON.stringify(content))
    .digest('hex');
  if (typeof signature !== 'string') return false;
  const supplied = Buffer.from(signature);
  return supplied.length === Buffer.byteLength(expected) &&
    crypto.timingSafeEqual(Buffer.from(expected), supplied);
}
