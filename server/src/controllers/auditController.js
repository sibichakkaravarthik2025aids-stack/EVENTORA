import AuditLog from '../models/AuditLog.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { optionalDateFromQuery, paginationFromQuery } from '../utils/validation.js';

export const listAuditLogs = asyncHandler(async (req, res) => {
  const { page, limit } = paginationFromQuery(req.query, { defaultLimit: 25, maxLimit: 100 });
  const filter = {};
  if (req.query.action) filter.action = req.query.action;
  if (req.query.role) filter.actorRole = req.query.role;
  if (req.query.resource) filter.targetResource = req.query.resource;
  if (req.query.search) {
    const escaped = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { action: { $regex: escaped, $options: 'i' } },
      { targetResource: { $regex: escaped, $options: 'i' } },
      { correlationId: { $regex: escaped, $options: 'i' } },
    ];
  }
  if (req.query.from || req.query.to) {
    filter.createdAt = {};
    if (req.query.from) {
      const from = optionalDateFromQuery(req.query.from, 'from date');
      filter.createdAt.$gte = from;
    }
    if (req.query.to) {
      const to = optionalDateFromQuery(req.query.to, 'to date');
      filter.createdAt.$lte = to;
    }
    if (filter.createdAt.$gte && filter.createdAt.$lte && filter.createdAt.$gte > filter.createdAt.$lte) {
      throw new AppError('The from date cannot be after the to date', 400);
    }
  }
  const [logs, total] = await Promise.all([
    AuditLog.find(filter).populate('actor', 'name email role').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    AuditLog.countDocuments(filter),
  ]);
  res.json({ logs, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});
