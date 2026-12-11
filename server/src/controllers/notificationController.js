import Notification from '../models/Notification.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { paginationFromQuery } from '../utils/validation.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const { page, limit } = paginationFromQuery(req.query, { defaultLimit: 20, maxLimit: 50 });
  const filter = { recipient: req.user.id };
  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ ...filter, readAt: { $exists: false } }),
  ]);
  res.json({ notifications, unreadCount, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const unreadNotificationCount = asyncHandler(async (req, res) => {
  const count = await Notification.countDocuments({ recipient: req.user.id, readAt: { $exists: false } });
  res.json({ unreadCount: count });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user.id },
    { readAt: new Date() },
    { returnDocument: 'after' },
  );
  if (!notification) throw new AppError('Notification not found', 404);
  res.json({ notification });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { recipient: req.user.id, readAt: { $exists: false } },
    { readAt: new Date() },
  );
  res.json({ message: 'Notifications marked as read' });
});

export const deleteNotification = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndDelete({ _id: req.params.id, recipient: req.user.id });
  if (!notification) throw new AppError('Notification not found', 404);
  res.status(204).end();
});

export const deleteAllNotifications = asyncHandler(async (req, res) => {
  await Notification.deleteMany({ recipient: req.user.id });
  res.status(204).end();
});
