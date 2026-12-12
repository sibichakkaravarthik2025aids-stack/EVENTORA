import { z } from 'zod';
import { AppError } from './AppError.js';

export function validate(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(
        new AppError('Validation failed', 400, result.error.flatten().fieldErrors),
      );
    }

    req.body = result.data;
    next();
  };
}

export function paginationFromQuery(query, { defaultLimit = 20, maxLimit = 50 } = {}) {
  const parseInteger = (value, fallback, name) => {
    if (value === undefined || value === '') return fallback;
    if (!/^\d+$/.test(String(value))) throw new AppError(`Invalid ${name}`, 400);
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1) throw new AppError(`Invalid ${name}`, 400);
    return parsed;
  };
  return {
    page: parseInteger(query.page, 1, 'page'),
    limit: Math.min(parseInteger(query.limit, defaultLimit, 'limit'), maxLimit),
  };
}

export function optionalDateFromQuery(value, name) {
  if (value === undefined || value === '') return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) throw new AppError(`Invalid ${name}`, 400);
  return parsed;
}

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(72).regex(/[A-Z]/).regex(/[a-z]/).regex(/\d/),
  role: z.enum(['attendee', 'organizer']).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const emailSchema = z.object({ email: z.string().trim().email() });

export const tokenSchema = z.object({ token: z.string().min(32).max(128) });

export const resetPasswordSchema = z.object({
  token: z.string().min(32).max(128),
  password: z.string().min(8).max(72).regex(/[A-Z]/).regex(/[a-z]/).regex(/\d/),
});

const dateSchema = z.string()
  .refine((value) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?$/.test(value), 'Invalid date')
  .transform((value) => new Date(value))
  .refine((value) => !Number.isNaN(value.getTime()), 'Invalid date');

const eventFields = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(20).max(5000),
  category: z.string().trim().min(2).max(60),
  venue: z.string().trim().min(2).max(120),
  address: z.string().trim().min(3).max(240),
  city: z.string().trim().min(2).max(80),
  startAt: dateSchema,
  endAt: dateSchema,
  coverImage: z.string().url().or(z.literal('')).optional(),
  mapsUrl: z.string().url().or(z.literal('')).optional(),
  bookingOpensAt: dateSchema.optional(),
  bookingClosesAt: dateSchema.optional(),
  refundPolicy: z.string().trim().max(3000).optional(),
  terms: z.string().trim().max(3000).optional(),
  ticketTiers: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(60),
        price: z.number().nonnegative(),
        capacity: z.number().int().positive(),
      }),
    )
    .min(1)
    .max(10),
  status: z.enum(['draft', 'pending_approval', 'published', 'rejected', 'suspended', 'cancelled']).optional(),
  featured: z.boolean().optional(),
});

function validateEventDates(event, context) {
  if (event.endAt <= event.startAt) {
    context.addIssue({ code: 'custom', path: ['endAt'], message: 'End date must be after start date' });
  }
  if (event.bookingOpensAt && event.bookingClosesAt && event.bookingClosesAt <= event.bookingOpensAt) {
    context.addIssue({ code: 'custom', path: ['bookingClosesAt'], message: 'Booking close date must be after opening date' });
  }
}

export const eventSchema = eventFields.superRefine(validateEventDates);
export const eventUpdateSchema = eventFields.partial().superRefine((event, context) => {
  if (event.startAt && event.endAt && event.endAt <= event.startAt) {
    context.addIssue({ code: 'custom', path: ['endAt'], message: 'End date must be after start date' });
  }
  if (event.bookingOpensAt && event.bookingClosesAt && event.bookingClosesAt <= event.bookingOpensAt) {
    context.addIssue({ code: 'custom', path: ['bookingClosesAt'], message: 'Booking close date must be after opening date' });
  }
});

export const bookingSchema = z.object({
  eventId: z.string().min(1),
  tierId: z.string().min(1),
  quantity: z.number().int().min(1).max(10),
});

export const paymentSchema = z.object({
  bookingId: z.string().min(1),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

export const checkInSchema = z.object({
  bookingCode: z.string().trim().regex(/^EVT-[A-Z0-9]{10}$/),
});

export const organizerMessageSchema = z.object({
  bookingId: z.string().min(1),
  message: z.string().trim().min(1).max(1000),
});

export const userStatusSchema = z.object({
  isActive: z.boolean(),
});

export const eventDecisionSchema = z.object({
  status: z.enum(['published', 'rejected', 'suspended', 'cancelled']),
  reason: z.string().trim().max(500).optional(),
});

export const cancellationSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(3).max(1000),
});

export const reviewStatusSchema = z.object({
  status: z.enum(['approved', 'rejected']),
});

export const organizerProfileSchema = z.object({
  organizerName: z.string().trim().min(2).max(120),
  organizationName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  contactNumber: z.string().trim().min(7).max(30),
  description: z.string().trim().min(20).max(3000),
  website: z.string().url().or(z.literal('')).optional(),
  logoUrl: z.string().url().or(z.literal('')).optional(),
  address: z.string().trim().min(3).max(300),
  city: z.string().trim().min(2).max(100),
  socialLinks: z.object({
    facebook: z.string().url().or(z.literal('')).optional(),
    instagram: z.string().url().or(z.literal('')).optional(),
    linkedin: z.string().url().or(z.literal('')).optional(),
    twitter: z.string().url().or(z.literal('')).optional(),
  }).optional(),
});

export const organizerVerificationSchema = z.object({
  status: z.enum(['verified', 'rejected']),
  reason: z.string().trim().max(500).optional(),
});
