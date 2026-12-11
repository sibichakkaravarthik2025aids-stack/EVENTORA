import { Router } from 'express';
import { adminAnalytics, organizerAnalytics } from '../controllers/analyticsController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);
router.get('/admin', requireRole('admin'), adminAnalytics);
router.get('/organizer', requireRole('organizer', 'admin'), organizerAnalytics);

export default router;
