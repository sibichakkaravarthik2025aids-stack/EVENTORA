import { Router } from 'express';
import {
  addWishlistEvent,
  getWishlist,
  removeWishlistEvent,
  wishlistStatus,
} from '../controllers/wishlistController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);
router.get('/', getWishlist);
router.get('/:eventId/status', wishlistStatus);
router.post('/:eventId', addWishlistEvent);
router.delete('/:eventId', removeWishlistEvent);

export default router;
