import mongoose from 'mongoose';
import PDFDocument from 'pdfkit';
import Booking from '../models/Booking.js';
import Event from '../models/Event.js';
import Payment from '../models/Payment.js';
import Refund from '../models/Refund.js';
import Reservation from '../models/Reservation.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createPaymentOrder, createRefund, verifyPaymentSignature } from '../services/razorpay.js';
import { createBookingCode, createQrCode } from '../services/tickets.js';
import { createNotification } from '../services/notifications.js';
import { writeAuditLog } from '../services/audit.js';
import { sendEmail } from '../services/email.js';

async function sendBookingEmails({ booking, event, recipient, includePayment = false }) {
  const common = {
    bookingCode: booking.bookingCode,
    eventTitle: event.title,
    ticketType: booking.ticketTier.name,
    quantity: booking.quantity,
    eventDate: event.startAt,
    venue: event.venue,
  };
  await sendEmail({
    to: recipient.email,
    template: 'booking_confirmation',
    data: common,
    dedupeKey: `booking-email:${booking.id}`,
  });
  if (includePayment) {
    await sendEmail({
      to: recipient.email,
      template: 'payment_confirmation',
      data: { bookingCode: booking.bookingCode, amount: booking.amount, currency: booking.currency },
      dedupeKey: `payment-email:${booking.id}`,
    });
  }
  await sendEmail({
    to: recipient.email,
    template: 'ticket_delivery',
    data: common,
    dedupeKey: `ticket-email:${booking.id}`,
  });
}

export const createBooking = asyncHandler(async (req, res) => {
  const { eventId, tierId, quantity } = req.body;
  const idempotencyKey = req.get('Idempotency-Key');
  if (!idempotencyKey || idempotencyKey.length < 16 || idempotencyKey.length > 128) {
    throw new AppError('A unique Idempotency-Key header is required', 400);
  }

  const existing = await Booking.findOne({ idempotencyKey, attendee: req.user.id });
  if (existing) {
    if (existing.status !== 'payment_pending') {
      return res.status(200).json({ booking: existing, paymentRequired: false });
    }
    const payment = await Payment.findOne({ booking: existing._id });
    if (!payment) throw new AppError('The pending payment record is unavailable', 409);
    const event = await Event.findById(existing.event);
    return res.status(200).json({
      booking: existing,
      paymentRequired: true,
      razorpay: {
        keyId: process.env.RAZORPAY_KEY_ID,
        orderId: payment.orderId,
        amount: Math.round(payment.amount * 100),
        currency: payment.currency,
        name: 'EVENTORA',
        description: `${event?.title || 'Event'} - ${existing.ticketTier.name}`,
      },
    });
  }

  if (!mongoose.isValidObjectId(eventId) || !mongoose.isValidObjectId(tierId)) {
    throw new AppError('Invalid event or ticket tier', 400);
  }

  const event = await Event.findOne({ _id: eventId, status: 'published', startAt: { $gt: new Date() } });
  if (!event) throw new AppError('Event is not available for booking', 404);

  const tier = event.ticketTiers.id(tierId);
  if (!tier) throw new AppError('Ticket tier not found', 404);
  if (event.bookingOpensAt && event.bookingOpensAt > new Date()) {
    throw new AppError('Booking has not opened for this event', 409);
  }
  if (event.bookingClosesAt && event.bookingClosesAt <= new Date()) {
    throw new AppError('Booking has closed for this event', 409);
  }

  const updated = await Event.findOneAndUpdate(
    {
      _id: eventId,
      status: 'published',
      'ticketTiers._id': tierId,
      $expr: {
        $lte: [
          {
            $add: [
              {
                $getField: {
                  field: 'sold',
                  input: {
                    $arrayElemAt: [
                      {
                        $filter: {
                          input: '$ticketTiers',
                          as: 'ticket',
                          cond: { $eq: ['$$ticket._id', new mongoose.Types.ObjectId(tierId)] },
                        },
                      },
                      0,
                    ],
                  },
                },
              },
              quantity,
            ],
          },
          {
            $getField: {
              field: 'capacity',
              input: {
                $arrayElemAt: [
                  {
                    $filter: {
                      input: '$ticketTiers',
                      as: 'ticket',
                      cond: { $eq: ['$$ticket._id', new mongoose.Types.ObjectId(tierId)] },
                    },
                  },
                  0,
                ],
              },
            },
          },
        ],
      },
    },
    { $inc: { 'ticketTiers.$[tier].sold': quantity } },
    { arrayFilters: [{ 'tier._id': tierId }], returnDocument: 'after' },
  );
  if (!updated) throw new AppError('Tickets were just sold out', 409);

  const amount = Math.round(tier.price * quantity * 100) / 100;
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
  let booking;
  try {
    booking = await Booking.create({
      bookingCode: createBookingCode(),
      attendee: req.user.id,
      event: eventId,
      ticketTier: { tierId, name: tier.name, unitPrice: tier.price },
      quantity,
      amount,
      idempotencyKey,
      expiresAt,
      status: amount === 0 ? 'confirmed' : 'payment_pending',
    });
    await Reservation.create({
      booking: booking._id,
      event: eventId,
      tierId,
      quantity,
      expiresAt,
    });
    await writeAuditLog({
      actor: req.user.id,
      actorRole: req.user.role,
      action: 'booking.created',
      targetResource: 'booking',
      resourceId: booking.id,
      metadata: { eventId, quantity, amount },
      request: req,
    });
  } catch (error) {
    await Event.updateOne(
      { _id: eventId },
      { $inc: { 'ticketTiers.$[tier].sold': -quantity } },
      { arrayFilters: [{ 'tier._id': tierId }] },
    );
    throw error;
  }

  if (amount === 0) {
    booking.qrCode = await createQrCode(booking);
    await booking.save();
    await Reservation.updateOne({ booking: booking._id }, { status: 'consumed' });
    await sendBookingEmails({ booking, event, recipient: req.user });
    await createNotification({
      recipient: req.user.id,
      type: 'booking_confirmed',
      title: 'Booking confirmed',
      message: `Your ticket for ${event.title} is ready.`,
      link: '/tickets',
      dedupeKey: `booking-confirmed:${booking.id}`,
    });
    return res.status(201).json({ booking, paymentRequired: false });
  }

  let order;
  try {
    order = await createPaymentOrder({ amount, receipt: booking.bookingCode });
    booking.payment.orderId = order.id;
    await booking.save();
    await Payment.create({
      booking: booking._id,
      orderId: order.id,
      amount,
      currency: order.currency,
    });
  } catch (error) {
    await Reservation.deleteOne({ booking: booking._id });
    await Booking.deleteOne({ _id: booking._id });
    await Event.updateOne(
      { _id: eventId },
      { $inc: { 'ticketTiers.$[tier].sold': -quantity } },
      { arrayFilters: [{ 'tier._id': tierId }] },
    );
    throw error;
  }
  res.status(201).json({
    booking,
    paymentRequired: true,
    razorpay: {
      keyId: process.env.RAZORPAY_KEY_ID,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      name: 'EVENTORA',
      description: `${event.title} - ${tier.name}`,
      prefill: { name: req.user.name, email: req.user.email },
    },
  });
});

export const verifyPayment = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ _id: req.body.bookingId, attendee: req.user.id });
  if (!booking) throw new AppError('Pending booking not found', 404);
  if (booking.status === 'confirmed' && booking.payment.paymentId === req.body.razorpay_payment_id) {
    return res.json({ booking });
  }
  if (booking.status !== 'payment_pending') throw new AppError('Booking is not awaiting payment', 409);
  if (booking.payment.orderId !== req.body.razorpay_order_id) {
    throw new AppError('Payment order does not match this booking', 400);
  }
  if (!verifyPaymentSignature({
    orderId: req.body.razorpay_order_id,
    paymentId: req.body.razorpay_payment_id,
    signature: req.body.razorpay_signature,
  })) {
    throw new AppError('Payment signature verification failed', 400);
  }

  booking.status = 'confirmed';
  booking.payment.paymentId = req.body.razorpay_payment_id;
  booking.payment.signature = req.body.razorpay_signature;
  booking.qrCode = await createQrCode(booking);
  await booking.save();
  await Reservation.updateOne({ booking: booking._id }, { status: 'consumed' });
  await Payment.updateOne(
    { orderId: req.body.razorpay_order_id },
    { paymentId: req.body.razorpay_payment_id, status: 'captured' },
  );
  await createNotification({
    recipient: req.user.id,
    type: 'payment_confirmed',
    title: 'Payment confirmed',
    message: `Your booking ${booking.bookingCode} is confirmed.`,
    link: '/tickets',
    dedupeKey: `payment-confirmed:${booking.id}`,
  });
  const event = await Event.findById(booking.event);
  await sendBookingEmails({ booking, event, recipient: req.user, includePayment: true });
  await writeAuditLog({
    actor: req.user.id,
    actorRole: req.user.role,
    action: 'payment.verified',
    targetResource: 'booking',
    resourceId: booking.id,
    metadata: { paymentId: req.body.razorpay_payment_id },
    request: req,
  });
  res.json({ booking });
});

export const myBookings = asyncHandler(async (req, res) => {
  const bookings = await Booking.find({ attendee: req.user.id })
    .populate('event', 'title startAt venue address city coverImage')
    .sort({ createdAt: -1 });
  res.json({ bookings });
});

export const bookingByCode = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ bookingCode: req.params.code })
    .populate('event', 'title startAt venue organizer')
    .populate('attendee', 'name email');
  if (!booking) throw new AppError('Ticket not found', 404);
  if (booking.event.organizer.toString() !== req.user.id && req.user.role !== 'admin') {
    throw new AppError('You cannot inspect this ticket', 403);
  }
  res.json({ booking });
});

export const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ _id: req.params.id, attendee: req.user.id });
  if (!booking) throw new AppError('Booking not found', 404);
  if (booking.status !== 'confirmed') throw new AppError('Only confirmed bookings can be cancelled', 409);

  const event = await Event.findById(booking.event);
  if (!event || event.startAt <= new Date()) {
    throw new AppError('This booking is no longer eligible for cancellation', 409);
  }

  booking.status = booking.amount > 0 ? 'refund_pending' : 'cancelled';
  booking.cancellationReason = req.body.reason;
  booking.cancelledAt = new Date();
  await booking.save();
  await Event.updateOne(
    { _id: booking.event },
    { $inc: { 'ticketTiers.$[tier].sold': -booking.quantity } },
    { arrayFilters: [{ 'tier._id': booking.ticketTier.tierId }] },
  );

  if (booking.amount > 0) {
    const payment = await Payment.findOne({ booking: booking._id, status: 'captured' });
    if (!payment) throw new AppError('The captured payment could not be found', 409);
    const refund = await Refund.create({
      booking: booking._id,
      payment: payment._id,
      amount: booking.amount,
      reason: req.body.reason,
    });
    try {
      const providerRefund = await createRefund(payment.paymentId, booking.amount);
      refund.providerRefundId = providerRefund.id;
      refund.status = 'processed';
      await refund.save();
      booking.status = 'refunded';
      await booking.save();
      payment.status = 'refunded';
      await payment.save();
    } catch (error) {
      refund.status = 'failed';
      await refund.save();
      throw error;
    }
  }

  await createNotification({
    recipient: req.user.id,
    type: 'booking_cancelled',
    title: 'Booking cancelled',
    message: `Your booking ${booking.bookingCode} was cancelled.`,
    link: '/tickets',
    dedupeKey: `booking-cancelled:${booking.id}`,
  });
  await sendEmail({
    to: req.user.email,
    template: 'booking_cancellation',
    data: { bookingCode: booking.bookingCode, reason: req.body.reason },
    dedupeKey: `booking-cancellation-email:${booking.id}`,
  });
  if (booking.status === 'refunded') {
    await sendEmail({
      to: req.user.email,
      template: 'refund_confirmation',
      data: { bookingCode: booking.bookingCode, amount: booking.amount, currency: booking.currency },
      dedupeKey: `refund-email:${booking.id}`,
    });
  }
  await writeAuditLog({
    actor: req.user.id,
    actorRole: req.user.role,
    action: 'booking.cancelled',
    targetResource: 'booking',
    resourceId: booking.id,
    metadata: { reason: req.body.reason, refundRequested: booking.amount > 0 },
    request: req,
  });
  res.json({ booking });
});

export const downloadTicket = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ _id: req.params.id, attendee: req.user.id, status: 'confirmed' })
    .populate('event', 'title startAt venue address city');
  if (!booking) throw new AppError('Confirmed ticket not found', 404);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${booking.bookingCode}.pdf"`);
  const document = new PDFDocument({ margin: 48, size: 'A4' });
  document.pipe(res);
  document.fontSize(24).fillColor('#35136e').text('EVENTORA', { align: 'center' });
  document.moveDown().fontSize(18).fillColor('#171427').text(booking.event.title);
  document.moveDown().fontSize(12).fillColor('#514d5d')
    .text(`Booking: ${booking.bookingCode}`)
    .text(`Ticket: ${booking.ticketTier.name} × ${booking.quantity}`)
    .text(`Date: ${new Date(booking.event.startAt).toLocaleString()}`)
    .text(`Venue: ${booking.event.venue}, ${booking.event.address}, ${booking.event.city}`);
  if (booking.qrCode) {
    const qr = Buffer.from(booking.qrCode.split(',')[1], 'base64');
    document.moveDown().image(qr, { fit: [220, 220], align: 'center' });
  }
  document.moveDown().fontSize(10).text('Present this ticket at the venue. This QR code is uniquely signed.', { align: 'center' });
  document.end();
});
