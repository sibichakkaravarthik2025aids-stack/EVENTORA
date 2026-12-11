import Event from '../models/Event.js';
import OrganizerProfile from '../models/OrganizerProfile.js';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { deleteImage, uploadImage } from '../services/cloudinary.js';

export const uploadMedia = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('An image file is required', 400);
  const kind = req.params.kind;
  const targetId = req.body.targetId;
  let target;
  let oldPublicId;
  let update;

  if (kind === 'event') {
    if (targetId) {
      target = await Event.findById(targetId);
      if (!target || (req.user.role !== 'admin' && target.organizer.toString() !== req.user.id)) {
        throw new AppError('Event not found', 404);
      }
      oldPublicId = target.coverImagePublicId;
      update = { coverImage: null, coverImagePublicId: null };
    } else {
      update = {};
    }
  } else if (kind === 'organizer-logo') {
    target = await OrganizerProfile.findOne({ user: req.user.id });
    if (!target) throw new AppError('Create your organizer profile first', 404);
    oldPublicId = target.logoPublicId;
    update = { logoUrl: null, logoPublicId: null };
  } else if (kind === 'profile-image') {
    target = await User.findById(req.user.id);
    oldPublicId = target.profileImagePublicId;
    update = { profileImage: null, profileImagePublicId: null };
  } else {
    throw new AppError('Unsupported upload type', 400);
  }

  const result = await uploadImage(req.file.buffer, `eventora/${kind}`);
  try {
    update.coverImage = result.secure_url;
    update.coverImagePublicId = result.public_id;
    update.logoUrl = result.secure_url;
    update.logoPublicId = result.public_id;
    update.profileImage = result.secure_url;
    update.profileImagePublicId = result.public_id;
    if (target) await target.updateOne(update);
  } catch (error) {
    await deleteImage(result.public_id);
    throw error;
  }
  await deleteImage(oldPublicId);
  res.status(201).json({ url: result.secure_url, publicId: result.public_id });
});
