import mongoose from 'mongoose';

const refundSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', required: true, index: true },
    providerRefundId: { type: String, unique: true, sparse: true },
    amount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['requested', 'processed', 'failed'], default: 'requested', index: true },
    reason: { type: String, required: true, maxlength: 500 },
  },
  { timestamps: true },
);

export default mongoose.model('Refund', refundSchema);
