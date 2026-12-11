import mongoose from 'mongoose';

const wishlistSchema = new mongoose.Schema(
  {
    attendee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
  },
  { timestamps: true },
);

wishlistSchema.index({ attendee: 1, event: 1 }, { unique: true });

export default mongoose.model('Wishlist', wishlistSchema);
