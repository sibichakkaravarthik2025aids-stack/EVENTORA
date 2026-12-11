import { Router } from 'express';
import {
  bookingByCode,
  cancelBooking,
  createBooking,
  downloadTicket,
  myBookings,
  verifyPayment,
} from '../controllers/bookingController.js';
import { requireAuth, requireRole, requireVerified } from '../middleware/auth.js';
import { bookingSchema, cancellationSchema, paymentSchema, validate } from '../utils/validation.js';
import { createRateLimit } from '../middleware/rateLimits.js';

const router = Router();
const paymentLimit = createRateLimit({ windowMs: 15 * 60 * 1000, limit: 30, message: 'Too many payment requests' });
router.use(requireAuth);
router.post('/', paymentLimit, requireVerified, validate(bookingSchema), createBooking);
router.post('/verify-payment', paymentLimit, validate(paymentSchema), verifyPayment);
router.get('/mine', myBookings);
router.get('/:id/ticket.pdf', downloadTicket);
router.post('/:id/cancel', validate(cancellationSchema), cancelBooking);
router.get('/ticket/:code', requireRole('organizer', 'admin'), bookingByCode);

export default router;
