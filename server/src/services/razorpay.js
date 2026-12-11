import crypto from 'crypto';
import Razorpay from 'razorpay';

function getClient() {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new Error('Razorpay credentials are not configured');
  }
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
}

export function createPaymentOrder({ amount, receipt }) {
  return getClient().orders.create({
    amount: Math.round(amount * 100),
    currency: 'INR',
    receipt,
  });
}

export function verifyPaymentSignature({ orderId, paymentId, signature }) {
  if (!process.env.RAZORPAY_KEY_SECRET || typeof signature !== 'string') return false;
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  const supplied = Buffer.from(signature);
  return supplied.length === Buffer.byteLength(expected) &&
    crypto.timingSafeEqual(Buffer.from(expected), supplied);
}

export function verifyWebhookSignature(rawBody, signature) {
  if (!process.env.RAZORPAY_WEBHOOK_SECRET || typeof signature !== 'string') return false;
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');
  const supplied = Buffer.from(signature);
  return supplied.length === Buffer.byteLength(expected) &&
    crypto.timingSafeEqual(Buffer.from(expected), supplied);
}

export function createRefund(paymentId, amount) {
  return getClient().payments.refund(paymentId, {
    amount: Math.round(amount * 100),
  });
}
