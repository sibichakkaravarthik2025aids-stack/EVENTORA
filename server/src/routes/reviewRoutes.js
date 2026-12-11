import { Router } from 'express';
import {
  deleteReview,
  listReviews,
  moderateReview,
  submitReview,
  updateReview,
} from '../controllers/reviewController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { reviewSchema, reviewStatusSchema, validate } from '../utils/validation.js';

const router = Router();
router.get('/event/:eventId', listReviews);
router.post('/event/:eventId', requireAuth, validate(reviewSchema), submitReview);
router.patch('/:id', requireAuth, validate(reviewSchema), updateReview);
router.delete('/:id', requireAuth, deleteReview);
router.patch('/:id/moderate', requireAuth, requireRole('admin'), validate(reviewStatusSchema), moderateReview);

export default router;
