import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Event from '../models/Event.js';
import User from '../models/User.js';
import Refund from '../models/Refund.js';
import PDFDocument from 'pdfkit';
import { writeAuditLog } from '../services/audit.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyTicketPayload } from '../services/tickets.js';
import { createNotification } from '../services/notifications.js';
import { paginationFromQuery } from '../utils/validation.js';

export const organizerDashboard = asyncHandler(async (req, res) => {
  const events = await Event.find({ organizer: req.user.id });
  const eventIds = events.map((event) => event._id);
  const [bookings, revenueResult] = await Promise.all([
    Booking.find({ event: { $in: eventIds } })
      .populate('event', 'title')
      .populate('attendee', 'name email')
      .sort({ createdAt: -1 }),
    Booking.aggregate([
      { $match: { event: { $in: eventIds }, status: 'confirmed' } },
      { $group: { _id: null, revenue: { $sum: '$amount' }, tickets: { $sum: '$quantity' } } },
    ]),
  ]);

  res.json({
    summary: {
      events: events.length,
      publishedEvents: events.filter((event) => event.status === 'published').length,
      bookings: bookings.length,
      revenue: revenueResult[0]?.revenue || 0,
      ticketsSold: revenueResult[0]?.tickets || 0,
    },
    events,
    bookings,
  });
});

export const checkInTicket = asyncHandler(async (req, res) => {
  const payload = req.body;
  if (!verifyTicketPayload(payload)) throw new AppError('Invalid ticket signature', 400);

  const booking = await Booking.findOne({ bookingCode: payload.bookingCode })
    .populate('event', 'title organizer');
  if (!booking) throw new AppError('Ticket not found', 404);
  if (booking.event.organizer.toString() !== req.user.id && req.user.role !== 'admin') {
    throw new AppError('You cannot check in this ticket', 403);
  }
  if (booking.status !== 'confirmed') throw new AppError('Ticket is not confirmed', 409);
  const checkedIn = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'confirmed', checkedInAt: { $exists: false } },
    { checkedInAt: new Date() },
    { returnDocument: 'after' },
  ).populate('event', 'title organizer');
  if (!checkedIn) throw new AppError('Ticket has already been checked in', 409);
  await writeAuditLog({
    actor: req.user.id,
    actorRole: req.user.role,
    action: 'ticket.checked_in',
    targetResource: 'booking',
    resourceId: checkedIn.id,
    request: req,
  });
  res.json({ message: 'Ticket checked in', booking: checkedIn });
});

export const checkInTicketByCode = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ bookingCode: req.body.bookingCode })
    .populate('event', 'title organizer');
  if (!booking) throw new AppError('Ticket not found', 404);
  if (booking.event.organizer.toString() !== req.user.id && req.user.role !== 'admin') {
    throw new AppError('You cannot check in this ticket', 403);
  }
  if (booking.status !== 'confirmed') throw new AppError('Ticket is not confirmed', 409);
  const checkedIn = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'confirmed', checkedInAt: { $exists: false } },
    { checkedInAt: new Date() },
    { returnDocument: 'after' },
  ).populate('event', 'title organizer');
  if (!checkedIn) throw new AppError('Ticket has already been checked in', 409);
  await writeAuditLog({
    actor: req.user.id,
    actorRole: req.user.role,
    action: 'ticket.checked_in',
    targetResource: 'booking',
    resourceId: checkedIn.id,
    request: req,
  });
  res.json({ message: 'Ticket checked in', booking: checkedIn });
});

export const adminDashboard = asyncHandler(async (req, res) => {
  const [users, organizers, events, pendingEvents, bookings, revenue, refunds, attendance] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'organizer' }),
    Event.countDocuments(),
    Event.countDocuments({ status: 'pending_approval' }),
    Booking.countDocuments(),
    Booking.aggregate([
      { $match: { status: 'confirmed' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Refund.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 }, amount: { $sum: '$amount' } } },
    ]),
    Booking.aggregate([
      { $match: { checkedInAt: { $exists: true } } },
      { $group: { _id: null, count: { $sum: '$quantity' } } },
    ]),
  ]);
  res.json({
    summary: {
      users,
      organizers,
      events,
      pendingEvents,
      bookings,
      revenue: revenue[0]?.total || 0,
      refunds,
      attendance: attendance[0]?.count || 0,
    },
  });
});

export const adminUsers = asyncHandler(async (_req, res) => {
  const users = await User.find().select('-password').sort({ createdAt: -1 });
  res.json({ users });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404);
  if (user.role === 'admin' && req.body.isActive === false) {
    throw new AppError('An admin account cannot be deactivated', 400);
  }
  user.isActive = req.body.isActive;
  await user.save();
  await writeAuditLog({
    actor: req.user.id,
    actorRole: req.user.role,
    action: 'user.status_changed',
    targetResource: 'user',
    resourceId: user.id,
    metadata: { isActive: user.isActive },
    request: req,
  });
  res.json({ user });
});

async function authorizedEventIds(req) {
  if (req.user.role === 'admin') return Event.find().distinct('_id');
  return Event.find({ organizer: req.user.id }).distinct('_id');
}

async function attendeeFilter(req) {
  const eventIds = await authorizedEventIds(req);
  const filter = { event: { $in: eventIds } };
  if (req.query.eventId) {
    if (!mongoose.isValidObjectId(req.query.eventId) || !eventIds.some((eventId) => eventId.toString() === req.query.eventId)) {
      throw new AppError('Event not found', 404);
    }
    filter.event = req.query.eventId;
  }
  if (req.query.status) {
    const allowedStatuses = ['pending', 'payment_pending', 'confirmed', 'cancelled', 'expired', 'refund_pending', 'refunded', 'failed'];
    if (!allowedStatuses.includes(req.query.status)) throw new AppError('Invalid booking status', 400);
    filter.status = req.query.status;
  }
  if (req.query.ticketType) filter['ticketTier.name'] = req.query.ticketType;
  if (req.query.search) {
    const users = await User.find({
      $or: [
        { name: { $regex: escapeRegex(req.query.search), $options: 'i' } },
        { email: { $regex: escapeRegex(req.query.search), $options: 'i' } },
      ],
    }).distinct('_id');
    filter.attendee = { $in: users };
  }
  return filter;
}

export function csvCell(value) {
  let text = String(value ?? '');
  if (/^[\t\r\n ]*[=+\-@]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replaceAll('"', '""')}"`;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const organizerAttendees = asyncHandler(async (req, res) => {
  const { page, limit } = paginationFromQuery(req.query, { defaultLimit: 25, maxLimit: 100 });
  const filter = await attendeeFilter(req);
  const sort = {
    oldest: { createdAt: 1 },
    name: { 'attendee.name': 1 },
    event: { 'event.title': 1 },
  }[req.query.sort] || { createdAt: -1 };
  const aggregateSort = req.query.sort === 'name' || req.query.sort === 'event';
  const [bookings, total] = await Promise.all([
    aggregateSort
      ? Booking.aggregate([
        { $match: filter },
        { $lookup: { from: 'users', localField: 'attendee', foreignField: '_id', as: 'attendee' } },
        { $unwind: '$attendee' },
        { $lookup: { from: 'events', localField: 'event', foreignField: '_id', as: 'event' } },
        { $unwind: '$event' },
        { $sort: sort },
        { $skip: (page - 1) * limit },
        { $limit: limit },
        { $project: { 'attendee.password': 0 } },
      ])
      : Booking.find(filter)
        .populate('attendee', 'name email')
        .populate('event', 'title startAt venue')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit),
    Booking.countDocuments(filter),
  ]);
  res.json({ bookings, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const sendOrganizerMessage = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.body.bookingId)
    .populate('event', 'title organizer')
    .populate('attendee', 'name email');
  if (!booking) throw new AppError('Booking not found', 404);
  if (req.user.role !== 'admin' && booking.event.organizer.toString() !== req.user.id) {
    throw new AppError('You cannot message this attendee', 403);
  }
  const notification = await createNotification({
    recipient: booking.attendee._id,
    type: 'organizer_message',
    title: `Message from ${req.user.name}`,
    message: req.body.message,
    link: '/bookings',
  });
  res.status(201).json({ notification });
});

export const exportAttendeesCsv = asyncHandler(async (req, res) => {
  const filter = await attendeeFilter(req);
  const bookings = await Booking.find(filter)
    .populate('attendee', 'name email')
    .populate('event', 'title')
    .sort({ createdAt: -1 });
  const rows = [
    ['Booking reference', 'Attendee', 'Email', 'Event', 'Ticket type', 'Quantity', 'Status', 'Checked in', 'Booked at'],
    ...bookings.map((booking) => [
      booking.bookingCode,
      booking.attendee?.name,
      booking.attendee?.email,
      booking.event?.title,
      booking.ticketTier.name,
      booking.quantity,
      booking.status,
      booking.checkedInAt ? 'Yes' : 'No',
      booking.createdAt.toISOString(),
    ]),
  ];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="eventora-attendees.csv"');
  res.send(rows.map((row) => row.map(csvCell).join(',')).join('\r\n'));
});

export const exportEventReport = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.eventId)) throw new AppError('Invalid event', 400);
  const event = await Event.findById(req.params.eventId);
  if (!event || (req.user.role !== 'admin' && event.organizer.toString() !== req.user.id)) {
    throw new AppError('Event report not found', 404);
  }
  const bookings = await Booking.find({ event: event._id });
  const confirmed = bookings.filter((booking) => booking.status === 'confirmed');
  const refunded = bookings.filter((booking) => booking.status === 'refunded');
  const revenue = confirmed.reduce((total, booking) => total + booking.amount, 0);
  const attendance = bookings.reduce((total, booking) => total + (booking.checkedInAt ? booking.quantity : 0), 0);
  const categories = event.ticketTiers.map((tier) => ({
    name: tier.name,
    sold: tier.sold,
    remaining: tier.capacity - tier.sold,
  }));

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${event.title.replace(/[^a-z0-9]+/gi, '-')}-report.pdf"`);
  const document = new PDFDocument({ margin: 48 });
  document.pipe(res);
  document.fontSize(24).fillColor('#35136e').text('EVENTORA Event Report');
  document.moveDown().fontSize(18).fillColor('#171427').text(event.title);
  document.moveDown().fontSize(12).fillColor('#514d5d')
    .text(`Date: ${event.startAt.toLocaleString()}`)
    .text(`Venue: ${event.venue}, ${event.city}`)
    .text(`Bookings: ${bookings.length}`)
    .text(`Confirmed tickets: ${confirmed.reduce((sum, booking) => sum + booking.quantity, 0)}`)
    .text(`Refunded tickets: ${refunded.reduce((sum, booking) => sum + booking.quantity, 0)}`)
    .text(`Attendance: ${attendance}`)
    .text(`Revenue: INR ${revenue.toLocaleString('en-IN')}`);
  document.moveDown().fontSize(14).text('Ticket categories');
  categories.forEach((category) => document.fontSize(11).text(`${category.name}: ${category.sold} sold, ${category.remaining} remaining`));
  document.end();
});
