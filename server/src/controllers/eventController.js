import Event from '../models/Event.js';
import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createNotification } from '../services/notifications.js';
import { writeAuditLog } from '../services/audit.js';
import Booking from '../models/Booking.js';
import User from '../models/User.js';
import { sendEmail } from '../services/email.js';
import { optionalDateFromQuery, paginationFromQuery } from '../utils/validation.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const listEvents = asyncHandler(async (req, res) => {
  const { page, limit } = paginationFromQuery(req.query, { defaultLimit: 12, maxLimit: 50 });
  const filter = { status: 'published', startAt: { $gte: new Date() } };

  if (req.query.search) filter.$text = { $search: req.query.search };
  if (req.query.category) filter.category = req.query.category;
  if (req.query.city) filter.city = new RegExp(`^${escapeRegex(req.query.city)}$`, 'i');
  if (req.query.date) {
    const day = optionalDateFromQuery(req.query.date, 'date');
    const nextDay = new Date(day);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    filter.startAt = { $gte: day, $lt: nextDay };
  }
  if (req.query.maxPrice) {
    const maxPrice = Number(req.query.maxPrice);
    if (!/^\d+(?:\.\d{1,2})?$/.test(req.query.maxPrice) || !Number.isFinite(maxPrice) || maxPrice < 0) {
      throw new AppError('Invalid maxPrice', 400);
    }
    filter['ticketTiers.price'] = { $lte: maxPrice };
  }

  const [events, total] = await Promise.all([
    Event.find(filter)
      .populate('organizer', 'name')
      .sort(req.query.sort === 'popular' ? { 'ticketTiers.sold': -1 } : { featured: -1, startAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Event.countDocuments(filter),
  ]);

  res.json({ events, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const getEvent = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('Invalid event', 400);
  const event = await Event.findOne({ _id: req.params.id, status: 'published' })
    .populate('organizer', 'name');
  if (!event) throw new AppError('Event not found', 404);
  res.json({ event });
});

export const createEvent = asyncHandler(async (req, res) => {
  const event = await Event.create({
    ...req.body,
    organizer: req.user.id,
    status: req.user.role === 'admin' ? req.body.status || 'draft' : 'pending_approval',
  });
  await writeAuditLog({
    actor: req.user.id,
    actorRole: req.user.role,
    action: 'event.created',
    targetResource: 'event',
    resourceId: event.id,
    metadata: { title: event.title, status: event.status },
    request: req,
  });
  const attendeeIds = await Booking.find({ event: event.id }).distinct('attendee');
  const attendees = await User.find({ _id: { $in: attendeeIds } }).select('email');
  await Promise.all(attendees.map((attendee) => sendEmail({
    to: attendee.email,
    template: 'event_update',
    data: { eventTitle: event.title },
    dedupeKey: `event-update:${event.id}:${event.updatedAt.toISOString()}`,
  })));
  res.status(201).json({ event });
});

export const updateEvent = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('Invalid event', 400);
  const event = await Event.findOne({ _id: req.params.id, organizer: req.user.id });
  if (!event) throw new AppError('Event not found', 404);

  if (event.status === 'published') {
    throw new AppError('Published events must be suspended before editing', 409);
  }
  Object.assign(event, req.body, { status: req.user.role === 'admin' ? req.body.status || event.status : 'pending_approval' });
  await event.save();
  await writeAuditLog({
    actor: req.user.id,
    actorRole: req.user.role,
    action: 'event.updated',
    targetResource: 'event',
    resourceId: event.id,
    metadata: { status: event.status },
    request: req,
  });
  const attendeeIds = await Booking.find({ event: event.id }).distinct('attendee');
  await Promise.all(attendeeIds.map((attendeeId) => createNotification({
    recipient: attendeeId,
    type: 'event_updated',
    title: 'Event details updated',
    message: `${event.title} has new details. Review your ticket information.`,
    link: `/events/${event.id}`,
    dedupeKey: `event-update-notification:${event.id}:${event.updatedAt.toISOString()}`,
  })));
  const attendees = await User.find({ _id: { $in: attendeeIds } }).select('email');
  await Promise.all(attendees.map((attendee) => sendEmail({
    to: attendee.email,
    template: 'event_update',
    data: { eventTitle: event.title },
    dedupeKey: `event-update-email:${event.id}:${event.updatedAt.toISOString()}`,
  })));
  res.json({ event });
});

export const deleteEvent = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('Invalid event', 400);
  const event = await Event.findOne({ _id: req.params.id, organizer: req.user.id });
  if (!event) throw new AppError('Event not found', 404);
  if (event.status === 'published') throw new AppError('Published events must be suspended before deletion', 409);
  await event.deleteOne();
  await writeAuditLog({
    actor: req.user.id,
    actorRole: req.user.role,
    action: 'event.deleted',
    targetResource: 'event',
    resourceId: event.id,
    request: req,
  });
  res.status(204).end();
});

export const organizerEvents = asyncHandler(async (req, res) => {
  const events = await Event.find({ organizer: req.user.id }).sort({ createdAt: -1 });
  res.json({ events });
});

export const allEvents = asyncHandler(async (_req, res) => {
  const events = await Event.find().populate('organizer', 'name email').sort({ createdAt: -1 });
  res.json({ events });
});

export const reviewEvent = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('Invalid event', 400);
  const event = await Event.findById(req.params.id);
  if (!event) throw new AppError('Event not found', 404);
  if (['rejected', 'cancelled'].includes(req.body.status) && !req.body.reason) {
    throw new AppError('A reason is required', 400);
  }
  event.status = req.body.status;
  event.rejectionReason = req.body.status === 'rejected' ? req.body.reason : undefined;
  await event.save();
  await writeAuditLog({
    actor: req.user.id,
    actorRole: req.user.role,
    action: `event.${req.body.status}`,
    targetResource: 'event',
    resourceId: event.id,
    metadata: { status: req.body.status },
    request: req,
  });
  await createNotification({
    recipient: event.organizer,
    type: `event_${req.body.status}`,
    title: req.body.status === 'published' ? 'Event approved' : `Event ${req.body.status}`,
    message: req.body.status === 'published'
      ? `${event.title} is now published.`
      : `${event.title} was ${req.body.status}. ${req.body.reason || ''}`.trim(),
    link: '/organizer',
    dedupeKey: `event-review:${event.id}:${req.body.status}`,
  });
  const organizer = await User.findById(event.organizer).select('email');
  if (organizer) {
    await sendEmail({
      to: organizer.email,
      template: req.body.status === 'published' ? 'event_approval' : 'event_rejection',
      data: {
        eventTitle: event.title,
        reason: req.body.reason || '',
      },
      dedupeKey: `event-review-email:${event.id}:${req.body.status}`,
    });
  }
  if (req.body.status === 'cancelled') {
    const attendeeIds = await Booking.find({ event: event.id }).distinct('attendee');
    await Promise.all(attendeeIds.map((attendeeId) => createNotification({
      recipient: attendeeId,
      type: 'event_cancelled',
      title: 'Event cancelled',
      message: `${event.title} has been cancelled. ${req.body.reason || ''}`.trim(),
      link: '/tickets',
      dedupeKey: `event-cancelled:${event.id}`,
    })));
    const attendees = await User.find({ _id: { $in: attendeeIds } }).select('email');
    await Promise.all(attendees.map((attendee) => sendEmail({
      to: attendee.email,
      template: 'event_cancellation',
      data: { eventTitle: event.title, reason: req.body.reason || '' },
      dedupeKey: `event-cancellation-email:${event.id}`,
    })));
  }
  res.json({ event });
});
