import mongoose from 'mongoose';

const emailDeliverySchema = new mongoose.Schema(
  {
    dedupeKey: { type: String, required: true, unique: true, index: true },
    to: { type: String, required: true },
    subject: { type: String, required: true },
    template: { type: String, required: true },
    status: { type: String, enum: ['pending', 'sent', 'failed'], default: 'pending', index: true },
    attempts: { type: Number, default: 0 },
    lastError: String,
  },
  { timestamps: true },
);

export default mongoose.model('EmailDelivery', emailDeliverySchema);
