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

export const eventSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(20).max(5000),
  category: z.string().trim().min(2).max(60),
  venue: z.string().trim().min(2).max(120),
  address: z.string().trim().min(3).max(240),
  city: z.string().trim().min(2).max(80),
  startAt: z.coerce.date(),
  endAt: z.coerce.date(),
  coverImage: z.string().url().or(z.literal('')).optional(),
  mapsUrl: z.string().url().or(z.literal('')).optional(),
  bookingOpensAt: z.coerce.date().optional(),
  bookingClosesAt: z.coerce.date().optional(),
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
  bookingCode: z.string().trim().regex(/^EVT-[A-F0-9]{10}$/),
});

export const userStatusSchema = z.object({
  isActive: z.boolean(),
});

export const eventDecisionSchema = z.object({
  status: z.enum(['published', 'rejected', 'suspended']),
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
