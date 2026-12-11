import Booking from '../models/Booking.js';
import Event from '../models/Event.js';
import Payment from '../models/Payment.js';
import Refund from '../models/Refund.js';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function dateMatch(req) {
  const match = {};
  if (req.query.from || req.query.to) {
    match.createdAt = {};
    if (req.query.from) match.createdAt.$gte = new Date(req.query.from);
    if (req.query.to) match.createdAt.$lte = new Date(req.query.to);
  }
  return match;
}

export const adminAnalytics = asyncHandler(async (req, res) => {
  const dateMatchValue = dateMatch(req);
  const [
    totals,
    monthlyRevenue,
    monthlyBookings,
    registrationTrends,
    categoryPopularity,
    topEvents,
    attendance,
    paymentStatuses,
    refundStats,
  ] = await Promise.all([
    Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'organizer' }),
      Event.countDocuments(),
      Event.countDocuments({ status: 'published' }),
      Event.countDocuments({ status: 'pending_approval' }),
      Booking.countDocuments(),
      Booking.countDocuments({ status: 'confirmed' }),
      Booking.countDocuments({ status: 'cancelled' }),
      Booking.aggregate([{ $match: { status: 'confirmed' } }, { $group: { _id: null, revenue: { $sum: '$amount' } } }]),
      Booking.aggregate([{ $match: { checkedInAt: { $exists: true } } }, { $group: { _id: null, attendance: { $sum: '$quantity' } } }]),
    ]),
    Booking.aggregate([
      { $match: { ...dateMatchValue, status: 'confirmed' } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, value: { $sum: '$amount' } } },
      { $sort: { _id: 1 } },
    ]),
    Booking.aggregate([
      { $match: dateMatchValue },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, value: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    User.aggregate([
      { $match: dateMatchValue },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, value: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Event.aggregate([
      { $match: { status: 'published' } },
      { $group: { _id: '$category', value: { $sum: 1 } } },
      { $sort: { value: -1 } },
    ]),
    Booking.aggregate([
      { $match: { status: 'confirmed' } },
      { $group: { _id: '$event', value: { $sum: '$quantity' } } },
      { $sort: { value: -1 } },
      { $limit: 10 },
      { $lookup: { from: 'events', localField: '_id', foreignField: '_id', as: 'event' } },
      { $unwind: '$event' },
      { $project: { _id: 0, name: '$event.title', value: 1 } },
    ]),
    Booking.aggregate([
      { $match: { checkedInAt: { $exists: true } } },
      { $group: { _id: '$event', value: { $sum: '$quantity' } } },
      { $sort: { value: -1 } },
      { $limit: 10 },
      { $lookup: { from: 'events', localField: '_id', foreignField: '_id', as: 'event' } },
      { $unwind: '$event' },
      { $project: { _id: 0, name: '$event.title', value: 1 } },
    ]),
    Payment.aggregate([{ $group: { _id: '$status', value: { $sum: 1 } } }]),
    Refund.aggregate([{ $group: { _id: '$status', value: { $sum: 1 }, amount: { $sum: '$amount' } } }]),
  ]);
  const [users, organizers, events, publishedEvents, pendingApprovals, bookings, confirmedBookings, cancelledBookings, revenue, attendanceTotal] = totals;
  res.json({
    totals: {
      users, organizers, events, publishedEvents, pendingApprovals, bookings,
      confirmedBookings, cancelledBookings,
      revenue: revenue[0]?.revenue || 0,
      attendance: attendanceTotal[0]?.attendance || 0,
    },
    charts: { monthlyRevenue, monthlyBookings, registrationTrends, categoryPopularity, topEvents, attendance, paymentStatuses, refundStats },
  });
});

export const organizerAnalytics = asyncHandler(async (req, res) => {
  const eventIds = await Event.find({ organizer: req.user.id }).distinct('_id');
  if (req.query.eventId && !eventIds.some((id) => id.toString() === req.query.eventId)) {
    throw new AppError('Event not found', 404);
  }
  const eventFilter = req.query.eventId ? [req.query.eventId] : eventIds;
  const dateFilter = dateMatch(req);
  const [events, summary, eventRevenue, ticketCategories, dailyBookings] = await Promise.all([
    Event.find({ _id: { $in: eventFilter } }).select('title ticketTiers status'),
    Booking.aggregate([
      { $match: { event: { $in: eventFilter }, ...dateFilter } },
      { $group: {
        _id: null,
        ticketsSold: { $sum: '$quantity' },
        confirmedBookings: { $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0] } },
        attendance: { $sum: { $cond: [{ $ne: ['$checkedInAt', null] }, '$quantity', 0] } },
        revenue: { $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, '$amount', 0] } },
      } },
    ]),
    Booking.aggregate([
      { $match: { event: { $in: eventFilter }, status: 'confirmed' } },
      { $group: { _id: '$event', revenue: { $sum: '$amount' }, tickets: { $sum: '$quantity' } } },
      { $lookup: { from: 'events', localField: '_id', foreignField: '_id', as: 'event' } },
      { $unwind: '$event' },
      { $project: { _id: 0, name: '$event.title', revenue: 1, tickets: 1 } },
    ]),
    Booking.aggregate([
      { $match: { event: { $in: eventFilter }, status: 'confirmed' } },
      { $group: { _id: '$ticketTier.name', tickets: { $sum: '$quantity' }, revenue: { $sum: '$amount' } } },
      { $sort: { tickets: -1 } },
    ]),
    Booking.aggregate([
      { $match: { event: { $in: eventFilter }, ...dateFilter } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, value: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
  ]);
  const totals = summary[0] || { ticketsSold: 0, confirmedBookings: 0, attendance: 0, revenue: 0 };
  const capacity = events.reduce((sum, event) => sum + event.ticketTiers.reduce((tierSum, tier) => tierSum + tier.capacity, 0), 0);
  res.json({
    totals: { events: events.length, capacity, remainingTickets: Math.max(capacity - totals.ticketsSold, 0), ...totals },
    charts: { eventRevenue, ticketCategories, dailyBookings },
  });
});
