import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
  {
    bookingCode: { type: String, required: true, unique: true, index: true },
    attendee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    ticketTier: {
      tierId: { type: mongoose.Schema.Types.ObjectId, required: true },
      name: { type: String, required: true },
      unitPrice: { type: Number, required: true, min: 0 },
    },
    quantity: { type: Number, required: true, min: 1, max: 10 },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    status: {
      type: String,
      enum: ['pending', 'payment_pending', 'confirmed', 'cancelled', 'expired', 'refund_pending', 'refunded', 'failed'],
      default: 'pending',
      index: true,
    },
    idempotencyKey: { type: String, required: true, unique: true, index: true },
    expiresAt: { type: Date, required: true, index: true },
    payment: {
      provider: { type: String, default: 'razorpay' },
      orderId: String,
      paymentId: String,
      signature: String,
    },
    qrCode: String,
    checkedInAt: Date,
    cancellationReason: String,
    cancelledAt: Date,
  },
  { timestamps: true },
);

export default mongoose.model('Booking', bookingSchema);
