import { Router } from 'express';
import {
  deleteReview,
  listReviews,
  listReviewsForModeration,
  moderateReview,
  submitReview,
  updateReview,
} from '../controllers/reviewController.js';
import { requireAuth, requireRole, requireVerified } from '../middleware/auth.js';
import { reviewSchema, reviewStatusSchema, validate } from '../utils/validation.js';
import { createRateLimit } from '../middleware/rateLimits.js';

const router = Router();
const reviewLimit = createRateLimit({ windowMs: 15 * 60 * 1000, limit: 10, message: 'Too many review submissions' });
router.get('/event/:eventId', listReviews);
router.get('/moderation', requireAuth, requireRole('admin'), listReviewsForModeration);
router.post('/event/:eventId', reviewLimit, requireAuth, requireVerified, validate(reviewSchema), submitReview);
router.patch('/:id', requireAuth, validate(reviewSchema), updateReview);
router.delete('/:id', requireAuth, deleteReview);
router.patch('/:id/moderate', requireAuth, requireRole('admin'), validate(reviewStatusSchema), moderateReview);

export default router;
