import { Router } from 'express';
import { deleteMedia, uploadMedia } from '../controllers/uploadController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { imageUpload, validateImageContent } from '../middleware/upload.js';
import { createRateLimit } from '../middleware/rateLimits.js';

const router = Router();
const uploadLimit = createRateLimit({ windowMs: 15 * 60 * 1000, limit: 20, message: 'Too many upload requests' });
router.use(requireAuth);
router.post('/:kind', uploadLimit, requireRole('attendee', 'organizer', 'admin'), imageUpload, validateImageContent, uploadMedia);
router.delete('/:kind', uploadLimit, requireRole('attendee', 'organizer', 'admin'), deleteMedia);

export default router;
