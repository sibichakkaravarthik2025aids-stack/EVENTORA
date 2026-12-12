import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import AdminDashboard from './pages/AdminDashboard';
import { AuthPage } from './pages/Auth';
import BookingSuccess from './pages/BookingSuccess';
import EventDetail from './pages/EventDetail';
import Events from './pages/Events';
import OrganizerDashboard from './pages/OrganizerDashboard';
import PasswordRecovery from './pages/PasswordRecovery';
import Notifications from './pages/Notifications';
import OrganizerProfile from './pages/OrganizerProfile';
import OrganizerAttendees from './pages/OrganizerAttendees';
import AnalyticsDashboard from './pages/AnalyticsDashboard';
import AuditLogs from './pages/AuditLogs';
import Tickets from './pages/Tickets';
import Wishlist from './pages/Wishlist';
import VerifyEmail from './pages/VerifyEmail';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/login" replace />} />
        <Route path="events" element={<Events />} />
        <Route path="events/:id" element={<EventDetail />} />
        <Route path="login" element={<AuthPage mode="login" />} />
        <Route path="register" element={<AuthPage mode="register" />} />
        <Route path="forgot-password" element={<PasswordRecovery />} />
        <Route path="verify-email" element={<VerifyEmail />} />
        <Route path="tickets" element={<ProtectedRoute><Tickets /></ProtectedRoute>} />
        <Route path="bookings" element={<ProtectedRoute><Tickets /></ProtectedRoute>} />
        <Route path="wishlist" element={<ProtectedRoute><Wishlist /></ProtectedRoute>} />
        <Route path="notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
        <Route path="booking-success" element={<ProtectedRoute><BookingSuccess /></ProtectedRoute>} />
        <Route path="organizer" element={<ProtectedRoute roles={['organizer', 'admin']}><OrganizerDashboard /></ProtectedRoute>} />
        <Route path="organizer/profile" element={<ProtectedRoute roles={['organizer', 'admin']}><OrganizerProfile /></ProtectedRoute>} />
        <Route path="organizer/attendees" element={<ProtectedRoute roles={['organizer', 'admin']}><OrganizerAttendees /></ProtectedRoute>} />
        <Route path="analytics" element={<ProtectedRoute roles={['organizer', 'admin']}><AnalyticsDashboard /></ProtectedRoute>} />
        <Route path="audit-logs" element={<ProtectedRoute roles={['admin']}><AuditLogs /></ProtectedRoute>} />
        <Route path="admin" element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>} />
        <Route path="*" element={<div className="empty-state">Page not found.</div>} />
      </Route>
    </Routes>
  );
}
