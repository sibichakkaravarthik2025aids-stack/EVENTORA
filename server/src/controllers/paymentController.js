import Booking from '../models/Booking.js';
import Payment from '../models/Payment.js';
import Reservation from '../models/Reservation.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createQrCode } from '../services/tickets.js';
import { verifyWebhookSignature } from '../services/razorpay.js';
import { createNotification } from '../services/notifications.js';
import { sendEmail } from '../services/email.js';
import User from '../models/User.js';
import { writeAuditLog } from '../services/audit.js';

export const razorpayWebhook = asyncHandler(async (req, res) => {
  const signature = req.get('X-Razorpay-Signature');
  if (!verifyWebhookSignature(req.body, signature)) {
    throw new AppError('Invalid webhook signature', 400);
  }

  const payload = JSON.parse(req.body.toString('utf8'));
  const eventId = payload.event;
  const entity = payload.payload?.payment?.entity;
  if (!entity?.order_id) return res.json({ received: true });

  const payment = await Payment.findOne({ orderId: entity.order_id });
  if (!payment) return res.json({ received: true });
  if (payment.webhookEventId === payload.id) return res.json({ received: true });

  payment.webhookEventId = payload.id;
  payment.rawWebhook = payload;
  payment.paymentId = entity.id;
  payment.status = eventId === 'payment.captured' ? 'captured' : 'failed';
  await payment.save();

  const booking = await Booking.findById(payment.booking);
  if (booking && eventId === 'payment.captured' && booking.status === 'payment_pending') {
    booking.status = 'confirmed';
    booking.payment.paymentId = entity.id;
    booking.qrCode = await createQrCode(booking);
    await booking.save();
    await Reservation.updateOne({ booking: booking._id }, { status: 'consumed' });
  } else if (booking && eventId === 'payment.failed') {
    booking.status = 'failed';
    await booking.save();
    await createNotification({
      recipient: booking.attendee,
      type: 'payment_failed',
      title: 'Payment failed',
      message: `Payment for ${booking.bookingCode} failed. You can retry from your bookings.`,
      link: '/tickets',
      dedupeKey: `payment-failed:${booking.id}`,
    });
    const attendee = await User.findById(booking.attendee).select('email');
    if (attendee) {
      await sendEmail({
        to: attendee.email,
        template: 'payment_failure',
        data: { bookingCode: booking.bookingCode },
        dedupeKey: `payment-failure-email:${booking.id}`,
      });
    }
    await writeAuditLog({
      actor: booking.attendee,
      actorRole: 'attendee',
      action: eventId === 'payment.captured' ? 'payment.captured' : 'payment.failed',
      targetResource: 'payment',
      resourceId: payment.id,
      metadata: { bookingId: booking.id, webhookEventId: payload.id },
      request: req,
    });
  }

  res.json({ received: true });
});
