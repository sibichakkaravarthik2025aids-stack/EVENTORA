import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Event from '../models/Event.js';
import Review from '../models/Review.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { writeAuditLog } from '../services/audit.js';
import { paginationFromQuery } from '../utils/validation.js';

function sanitizeComment(value) {
  return value.replace(/<[^>]*>/g, '').replace(/[^\S\r\n]+/g, ' ').trim();
}

async function recalculateEventRating(eventId) {
  const [summary] = await Review.aggregate([
    { $match: { event: new mongoose.Types.ObjectId(eventId), status: 'approved' } },
    { $group: { _id: null, averageRating: { $avg: '$rating' }, reviewCount: { $sum: 1 } } },
  ]);
  await Event.findByIdAndUpdate(eventId, {
    averageRating: summary ? Math.round(summary.averageRating * 10) / 10 : 0,
    reviewCount: summary?.reviewCount || 0,
  });
}

export const listReviews = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.eventId)) throw new AppError('Invalid event', 400);
  const { page, limit } = paginationFromQuery(req.query, { defaultLimit: 10, maxLimit: 50 });
  const sort = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    highest: { rating: -1, createdAt: -1 },
    lowest: { rating: 1, createdAt: -1 },
  }[req.query.sort] || { createdAt: -1 };
  const filter = { event: req.params.eventId, status: 'approved' };
  const [reviews, total] = await Promise.all([
    Review.find(filter)
      .populate('attendee', 'name')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit),
    Review.countDocuments(filter),
  ]);
  res.json({ reviews, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const listReviewsForModeration = asyncHandler(async (_req, res) => {
  const reviews = await Review.find({ status: 'pending' })
    .populate('attendee', 'name email')
    .populate('event', 'title')
    .sort({ createdAt: -1 });
  res.json({ reviews });
});

export const submitReview = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.eventId)) throw new AppError('Invalid event', 400);
  const event = await Event.findById(req.params.eventId);
  if (!event) throw new AppError('Event not found', 404);
  if (event.endAt > new Date()) throw new AppError('Reviews can be submitted after the event ends', 409);
  const booking = await Booking.findOne({
    attendee: req.user.id,
    event: event._id,
    status: 'confirmed',
  });
  if (!booking) throw new AppError('Only attendees with a confirmed booking can review this event', 403);

  const comment = sanitizeComment(req.body.comment);
  if (comment.length < 3) throw new AppError('Review comment is too short', 400);
  try {
    const review = await Review.create({
      event: event._id,
      attendee: req.user.id,
      rating: req.body.rating,
      comment,
      status: 'pending',
    });
    await recalculateEventRating(event._id);
    res.status(201).json({ review });
  } catch (error) {
    if (error.code === 11000) throw new AppError('You have already reviewed this event', 409);
    throw error;
  }
});

export const updateReview = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('Invalid review', 400);
  const review = await Review.findOne({ _id: req.params.id, attendee: req.user.id });
  if (!review) throw new AppError('Review not found', 404);
  review.rating = req.body.rating;
  review.comment = sanitizeComment(req.body.comment);
  if (review.comment.length < 3) throw new AppError('Review comment is too short', 400);
  await review.save();
  await recalculateEventRating(review.event);
  res.json({ review });
});

export const deleteReview = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('Invalid review', 400);
  const review = await Review.findOneAndDelete({ _id: req.params.id, attendee: req.user.id });
  if (!review) throw new AppError('Review not found', 404);
  await recalculateEventRating(review.event);
  res.status(204).end();
});

export const moderateReview = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('Invalid review', 400);
  const review = await Review.findById(req.params.id);
  if (!review) throw new AppError('Review not found', 404);
  review.status = req.body.status;
  await review.save();
  await recalculateEventRating(review.event);
  await writeAuditLog({
    actor: req.user.id,
    actorRole: req.user.role,
    action: `review.${req.body.status}`,
    targetResource: 'review',
    resourceId: review.id,
    metadata: { eventId: review.event },
    request: req,
  });
  res.json({ review });
});
