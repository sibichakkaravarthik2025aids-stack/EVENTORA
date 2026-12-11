import { Router } from 'express';
import {
  bookingByCode,
  cancelBooking,
  createBooking,
  downloadTicket,
  myBookings,
  verifyPayment,
} from '../controllers/bookingController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { bookingSchema, cancellationSchema, paymentSchema, validate } from '../utils/validation.js';

const router = Router();
router.use(requireAuth);
router.post('/', validate(bookingSchema), createBooking);
router.post('/verify-payment', validate(paymentSchema), verifyPayment);
router.get('/mine', myBookings);
router.get('/:id/ticket.pdf', downloadTicket);
router.post('/:id/cancel', validate(cancellationSchema), cancelBooking);
router.get('/ticket/:code', requireRole('organizer', 'admin'), bookingByCode);

export default router;
