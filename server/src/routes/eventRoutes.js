import { Router } from 'express';
import {
  createEvent,
  allEvents,
  deleteEvent,
  getEvent,
  listEvents,
  organizerEvents,
  reviewEvent,
  updateEvent,
} from '../controllers/eventController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { eventDecisionSchema, eventSchema, eventUpdateSchema, validate } from '../utils/validation.js';

const router = Router();
router.get('/', listEvents);
router.get('/organizer/mine', requireAuth, requireRole('organizer', 'admin'), organizerEvents);
router.get('/admin/all', requireAuth, requireRole('admin'), allEvents);
router.get('/:id', getEvent);
router.post('/', requireAuth, requireRole('organizer', 'admin'), validate(eventSchema), createEvent);
router.patch('/:id', requireAuth, requireRole('organizer', 'admin'), validate(eventUpdateSchema), updateEvent);
router.patch('/:id/review', requireAuth, requireRole('admin'), validate(eventDecisionSchema), reviewEvent);
router.delete('/:id', requireAuth, requireRole('organizer', 'admin'), deleteEvent);

export default router;
