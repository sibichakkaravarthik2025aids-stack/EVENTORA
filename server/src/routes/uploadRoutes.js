import { Router } from 'express';
import { uploadMedia } from '../controllers/uploadController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { imageUpload } from '../middleware/upload.js';

const router = Router();
router.use(requireAuth);
router.post('/:kind', requireRole('attendee', 'organizer', 'admin'), imageUpload, uploadMedia);

export default router;
