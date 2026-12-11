import mongoose from 'mongoose';
import Event from '../models/Event.js';
import Wishlist from '../models/Wishlist.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { paginationFromQuery } from '../utils/validation.js';

export const getWishlist = asyncHandler(async (req, res) => {
  const { page, limit } = paginationFromQuery(req.query, { defaultLimit: 12, maxLimit: 50 });
  const filter = { attendee: req.user.id };
  const [items, total] = await Promise.all([
    Wishlist.find(filter)
      .populate({
        path: 'event',
        select: 'title category city venue startAt endAt coverImage ticketTiers status averageRating',
      })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Wishlist.countDocuments(filter),
  ]);
  res.json({
    items: items.filter((item) => item.event),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const addWishlistEvent = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.eventId)) throw new AppError('Invalid event', 400);
  const event = await Event.findById(req.params.eventId);
  if (!event) throw new AppError('Event not found', 404);
  try {
    const item = await Wishlist.create({ attendee: req.user.id, event: event._id });
    res.status(201).json({ item });
  } catch (error) {
    if (error.code === 11000) throw new AppError('Event is already in your wishlist', 409);
    throw error;
  }
});

export const removeWishlistEvent = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.eventId)) throw new AppError('Invalid event', 400);
  const item = await Wishlist.findOneAndDelete({ attendee: req.user.id, event: req.params.eventId });
  if (!item) throw new AppError('Wishlist event not found', 404);
  res.status(204).end();
});

export const wishlistStatus = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.eventId)) throw new AppError('Invalid event', 400);
  const saved = await Wishlist.exists({ attendee: req.user.id, event: req.params.eventId });
  res.json({ saved: Boolean(saved) });
});
