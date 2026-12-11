import mongoose from 'mongoose';

const reservationSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    tierId: { type: mongoose.Schema.Types.ObjectId, required: true },
    quantity: { type: Number, required: true, min: 1 },
    expiresAt: { type: Date, required: true, index: true },
    status: { type: String, enum: ['active', 'released', 'consumed'], default: 'active', index: true },
  },
  { timestamps: true },
);

reservationSchema.index({ event: 1, tierId: 1, status: 1 });

export default mongoose.model('Reservation', reservationSchema);
