import mongoose from 'mongoose';
import Event from '../models/Event.js';
import OrganizerProfile from '../models/OrganizerProfile.js';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { deleteImage, uploadImage } from '../services/cloudinary.js';

export const uploadMedia = asyncHandler(async (req, res) => {
  const kind = req.params.kind;
  const targetId = req.body.targetId;
  let target;
  let oldPublicId;
  let update;

  if (kind === 'event') {
    if (req.user.role === 'attendee') throw new AppError('Only organizers can upload event images', 403);
    if (!targetId) throw new AppError('An event is required', 400);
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
    if (req.user.role === 'attendee') throw new AppError('Only organizers can upload organization logos', 403);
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
  if (oldPublicId) {
    try {
      await deleteImage(oldPublicId);
    } catch (error) {
      console.error(`Failed to delete replaced image ${oldPublicId}`, error);
    }
  }
  res.status(201).json({ url: result.secure_url, publicId: result.public_id });
});

export const deleteMedia = asyncHandler(async (req, res) => {
  const kind = req.params.kind;
  let target;
  let publicId;
  let update;

  if (kind === 'event') {
    if (req.user.role === 'attendee') throw new AppError('Only organizers can delete event images', 403);
    if (!req.body.targetId || !mongoose.isValidObjectId(req.body.targetId)) {
      throw new AppError('An event is required', 400);
    }
    target = await Event.findById(req.body.targetId);
    if (!target || (req.user.role !== 'admin' && target.organizer.toString() !== req.user.id)) {
      throw new AppError('Event not found', 404);
    }
    publicId = target.coverImagePublicId;
    update = { coverImage: null, coverImagePublicId: null };
  } else if (kind === 'organizer-logo') {
    if (req.user.role === 'attendee') throw new AppError('Only organizers can delete organization logos', 403);
    target = await OrganizerProfile.findOne({ user: req.user.id });
    if (!target) throw new AppError('Organizer profile not found', 404);
    publicId = target.logoPublicId;
    update = { logoUrl: null, logoPublicId: null };
  } else if (kind === 'profile-image') {
    target = await User.findById(req.user.id);
    publicId = target.profileImagePublicId;
    update = { profileImage: null, profileImagePublicId: null };
  } else {
    throw new AppError('Unsupported upload type', 400);
  }

  if (!publicId) throw new AppError('No uploaded image exists', 404);
  await deleteImage(publicId);
  await target.updateOne(update);
  res.status(204).end();
});
