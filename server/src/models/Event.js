import mongoose from 'mongoose';

const ticketTierSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    capacity: { type: Number, required: true, min: 1 },
    sold: { type: Number, default: 0, min: 0 },
  },
  { _id: true },
);

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, maxlength: 5000 },
    category: { type: String, required: true, index: true },
    venue: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true, index: true },
    startAt: { type: Date, required: true, index: true },
    endAt: { type: Date, required: true },
    coverImage: { type: String, trim: true },
    coverImagePublicId: { type: String, trim: true },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ticketTiers: { type: [ticketTierSchema], required: true, validate: (tiers) => tiers.length > 0 },
    status: {
      type: String,
      enum: ['draft', 'pending_approval', 'published', 'rejected', 'suspended', 'cancelled'],
      default: 'draft',
      index: true,
    },
    rejectionReason: { type: String, trim: true, maxlength: 500 },
    bookingOpensAt: Date,
    bookingClosesAt: Date,
    refundPolicy: { type: String, trim: true, maxlength: 3000 },
    terms: { type: String, trim: true, maxlength: 3000 },
    mapsUrl: { type: String, trim: true },
    featured: { type: Boolean, default: false },
    averageRating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

eventSchema.index({ title: 'text', description: 'text', city: 'text', category: 'text' });

export default mongoose.model('Event', eventSchema);
