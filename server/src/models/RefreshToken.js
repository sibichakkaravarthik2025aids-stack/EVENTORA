import mongoose from 'mongoose';

const refreshTokenSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    familyId: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true, expires: 0 },
    replacedByHash: String,
    revokedAt: Date,
  },
  { timestamps: true },
);

export default mongoose.model('RefreshToken', refreshTokenSchema);
