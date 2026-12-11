import { Router } from 'express';
import {
  getMyOrganizerProfile,
  listOrganizerProfiles,
  upsertMyOrganizerProfile,
  verifyOrganizerProfile,
} from '../controllers/organizerController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { organizerProfileSchema, organizerVerificationSchema, validate } from '../utils/validation.js';

const router = Router();
router.get('/me', requireAuth, requireRole('organizer', 'admin'), getMyOrganizerProfile);
router.put('/me', requireAuth, requireRole('organizer', 'admin'), validate(organizerProfileSchema), upsertMyOrganizerProfile);
router.get('/', requireAuth, requireRole('admin'), listOrganizerProfiles);
router.patch('/:id/verify', requireAuth, requireRole('admin'), validate(organizerVerificationSchema), verifyOrganizerProfile);

export default router;
