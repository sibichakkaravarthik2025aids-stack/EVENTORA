import OrganizerProfile from '../models/OrganizerProfile.js';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createNotification } from '../services/notifications.js';
import { writeAuditLog } from '../services/audit.js';
import { sendEmail } from '../services/email.js';

function profileCompletion(profile) {
  const fields = [
    profile.organizerName,
    profile.organizationName,
    profile.email,
    profile.contactNumber,
    profile.description,
    profile.address,
    profile.city,
    profile.logoUrl,
  ];
  const completed = fields.filter(Boolean).length;
  return {
    percentage: Math.round((completed / fields.length) * 100),
    missingFields: [
      ['organizerName', 'Organizer name'],
      ['organizationName', 'Organization name'],
      ['email', 'Email'],
      ['contactNumber', 'Contact number'],
      ['description', 'Description'],
      ['address', 'Address'],
      ['city', 'City'],
      ['logoUrl', 'Logo'],
    ].filter(([key]) => !profile[key]).map(([, label]) => label),
  };
}

export const getMyOrganizerProfile = asyncHandler(async (req, res) => {
  const profile = await OrganizerProfile.findOne({ user: req.user.id });
  res.json({ profile, completion: profile ? profileCompletion(profile) : null });
});

export const upsertMyOrganizerProfile = asyncHandler(async (req, res) => {
  const profile = await OrganizerProfile.findOneAndUpdate(
    { user: req.user.id },
    {
      ...req.body,
      user: req.user.id,
      verificationStatus: 'pending',
      verificationReason: undefined,
    },
    { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  res.status(200).json({ profile, completion: profileCompletion(profile) });
});

export const listOrganizerProfiles = asyncHandler(async (_req, res) => {
  const profiles = await OrganizerProfile.find()
    .populate('user', 'name email isActive')
    .sort({ createdAt: -1 });
  res.json({ profiles });
});

export const verifyOrganizerProfile = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('Invalid organizer profile', 400);
  const profile = await OrganizerProfile.findById(req.params.id);
  if (!profile) throw new AppError('Organizer profile not found', 404);
  if (req.body.status === 'rejected' && !req.body.reason) {
    throw new AppError('A rejection reason is required', 400);
  }
  profile.verificationStatus = req.body.status;
  profile.verificationReason = req.body.status === 'rejected' ? req.body.reason : undefined;
  await profile.save();
  await User.updateOne({ _id: profile.user }, { 'organizerProfile.verified': req.body.status === 'verified' });
  await createNotification({
    recipient: profile.user,
    type: `organizer_${req.body.status}`,
    title: req.body.status === 'verified' ? 'Organizer profile verified' : 'Organizer verification update',
    message: req.body.status === 'verified'
      ? 'Your organizer profile is now verified.'
      : `Your organizer profile was rejected. ${req.body.reason || ''}`.trim(),
    link: '/organizer/profile',
    dedupeKey: `organizer-verification:${profile.id}:${req.body.status}`,
  });
  const organizer = await User.findById(profile.user).select('email');
  if (organizer) {
    await sendEmail({
      to: organizer.email,
      template: 'organizer_verification',
      data: { status: req.body.status, reason: req.body.reason || '' },
      dedupeKey: `organizer-verification-email:${profile.id}:${req.body.status}`,
    });
  }
  await writeAuditLog({
    actor: req.user.id,
    actorRole: req.user.role,
    action: 'organizer.verified',
    targetResource: 'organizer_profile',
    resourceId: profile.id,
    metadata: { status: req.body.status },
    request: req,
  });
  res.json({ profile });
});
