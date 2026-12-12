import { Router } from 'express';
import {
  adminDashboard,
  adminUsers,
  exportAttendeesCsv,
  exportEventReport,
  checkInTicket,
  checkInTicketByCode,
  organizerDashboard,
  organizerAttendees,
  sendOrganizerMessage,
  updateUserStatus,
} from '../controllers/dashboardController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { checkInSchema, organizerMessageSchema, userStatusSchema, validate } from '../utils/validation.js';

const router = Router();
router.use(requireAuth);
router.get('/organizer', requireRole('organizer', 'admin'), organizerDashboard);
router.get('/organizer/attendees', requireRole('organizer', 'admin'), organizerAttendees);
router.post('/organizer/messages', requireRole('organizer', 'admin'), validate(organizerMessageSchema), sendOrganizerMessage);
router.get('/organizer/attendees.csv', requireRole('organizer', 'admin'), exportAttendeesCsv);
router.get('/organizer/events/:eventId/report.pdf', requireRole('organizer', 'admin'), exportEventReport);
router.post('/check-in', requireRole('organizer', 'admin'), checkInTicket);
router.post('/check-in/code', requireRole('organizer', 'admin'), validate(checkInSchema), checkInTicketByCode);
router.get('/admin', requireRole('admin'), adminDashboard);
router.get('/admin/users', requireRole('admin'), adminUsers);
router.patch('/admin/users/:id', requireRole('admin'), validate(userStatusSchema), updateUserStatus);

export default router;
