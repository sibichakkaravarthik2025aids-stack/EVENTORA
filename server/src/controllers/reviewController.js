import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Event from '../models/Event.js';
import Review from '../models/Review.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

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
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
  const filter = { event: req.params.eventId, status: 'approved' };
  const [reviews, total] = await Promise.all([
    Review.find(filter)
      .populate('attendee', 'name')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Review.countDocuments(filter),
  ]);
  res.json({ reviews, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const submitReview = asyncHandler(async (req, res) => {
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
      status: 'approved',
    });
    await recalculateEventRating(event._id);
    res.status(201).json({ review });
  } catch (error) {
    if (error.code === 11000) throw new AppError('You have already reviewed this event', 409);
    throw error;
  }
});

export const updateReview = asyncHandler(async (req, res) => {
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
  const review = await Review.findOneAndDelete({ _id: req.params.id, attendee: req.user.id });
  if (!review) throw new AppError('Review not found', 404);
  await recalculateEventRating(review.event);
  res.status(204).end();
});

export const moderateReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw new AppError('Review not found', 404);
  review.status = req.body.status;
  await review.save();
  await recalculateEventRating(review.event);
  res.json({ review });
});
