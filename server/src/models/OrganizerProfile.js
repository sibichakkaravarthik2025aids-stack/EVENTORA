import mongoose from 'mongoose';

const organizerProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    organizerName: { type: String, required: true, trim: true, maxlength: 120 },
    organizationName: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    contactNumber: { type: String, required: true, trim: true, maxlength: 30 },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    website: { type: String, trim: true, maxlength: 300 },
    logoUrl: { type: String, trim: true, maxlength: 1000 },
    logoPublicId: { type: String, trim: true, maxlength: 500 },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    socialLinks: {
      facebook: { type: String, trim: true, maxlength: 300 },
      instagram: { type: String, trim: true, maxlength: 300 },
      linkedin: { type: String, trim: true, maxlength: 300 },
      twitter: { type: String, trim: true, maxlength: 300 },
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
      index: true,
    },
    verificationReason: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true },
);

export default mongoose.model('OrganizerProfile', organizerProfileSchema);
