import { CalendarDays, IndianRupee, ShieldCheck, Ticket, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import api from '../api';

export default function AdminDashboard() {
  const [summary, setSummary] = useState(null);
  const [users, setUsers] = useState([]);
  const [events, setEvents] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const [dashboard, userData, eventData, profileData, reviewData] = await Promise.all([
        api.get('/dashboard/admin'),
        api.get('/dashboard/admin/users'),
        api.get('/events/admin/all'),
        api.get('/organizers'),
        api.get('/reviews/moderation'),
      ]);
      setSummary(dashboard.data.summary);
      setUsers(userData.data.users);
      setEvents(eventData.data.events);
      setProfiles(profileData.data.profiles);
      setReviews(reviewData.data.reviews);
    } catch (err) {
      setError(err.message);
    }
  };
  useEffect(() => { load(); }, []);

  const toggleUser = async (user) => {
    await api.patch(`/dashboard/admin/users/${user._id}`, { isActive: !user.isActive });
    load();
  };

  const reviewEvent = async (event, status) => {
    const reason = status === 'rejected' ? window.prompt('Reason for rejection') : undefined;
    if (status === 'rejected' && !reason) return;
    await api.patch(`/events/${event._id}/review`, { status, reason });
    load();
  };

  const verifyOrganizer = async (profile, status) => {
    const reason = status === 'rejected' ? window.prompt('Reason for rejection') : undefined;
    if (status === 'rejected' && !reason) return;
    await api.patch(`/organizers/${profile._id}/verify`, { status, reason });
    load();
  };

  const moderateReview = async (review, status) => {
    await api.patch(`/reviews/${review._id}/moderate`, { status });
    load();
  };

  return (
    <section className="section dashboard page-section">
      <div className="dashboard-heading"><div><span className="eyebrow dark">PLATFORM CONTROL</span><h1>Admin dashboard</h1></div><ShieldCheck /></div>
      {error && <p className="form-error">{error}</p>}
      {summary && <div className="stat-grid">
        <div><span><Users /></span><p>Users</p><strong>{summary.users}</strong></div>
        <div><span><Users /></span><p>Organizers</p><strong>{summary.organizers}</strong></div>
        <div><span><CalendarDays /></span><p>Events</p><strong>{summary.events}</strong></div>
        <div><span><CalendarDays /></span><p>Pending approvals</p><strong>{summary.pendingEvents}</strong></div>
        <div><span><Ticket /></span><p>Bookings</p><strong>{summary.bookings}</strong></div>
        <div><span><IndianRupee /></span><p>Gross revenue</p><strong>₹{summary.revenue.toLocaleString('en-IN')}</strong></div>
        <div><span><Ticket /></span><p>Attendance</p><strong>{summary.attendance}</strong></div>
      </div>}
      <div className="panel">
        <h2>Review moderation</h2>
        <div className="table-wrap"><table><thead><tr><th>Event</th><th>Reviewer</th><th>Rating</th><th>Comment</th><th>Action</th></tr></thead><tbody>{reviews.map((review) => <tr key={review._id}><td>{review.event?.title}</td><td>{review.attendee?.name}</td><td>{review.rating}/5</td><td>{review.comment}</td><td><button className="table-action" onClick={() => moderateReview(review, 'approved')}>Approve</button>{' '}<button className="table-action" onClick={() => moderateReview(review, 'rejected')}>Reject</button></td></tr>)}</tbody></table></div>
        {!reviews.length && <p className="empty-state">No reviews awaiting moderation.</p>}
      </div>
      <div className="panel">
        <h2>Organizer verification</h2>
        <div className="table-wrap"><table><thead><tr><th>Organization</th><th>Contact</th><th>Status</th><th>Action</th></tr></thead><tbody>{profiles.map((profile) => <tr key={profile._id}><td>{profile.organizationName}</td><td>{profile.email}<br /><small>{profile.contactNumber}</small></td><td><span className={`status ${profile.verificationStatus === 'verified' ? 'confirmed' : 'pending'}`}>{profile.verificationStatus}</span></td><td>{profile.verificationStatus !== 'verified' && <><button className="table-action" onClick={() => verifyOrganizer(profile, 'verified')}>Verify</button>{' '}<button className="table-action" onClick={() => verifyOrganizer(profile, 'rejected')}>Reject</button></>}</td></tr>)}</tbody></table></div>
      </div>
      <div className="panel">
        <h2>Event approvals</h2>
        <div className="table-wrap"><table><thead><tr><th>Event</th><th>Organizer</th><th>Status</th><th>Action</th></tr></thead><tbody>{events.map((event) => <tr key={event._id}><td>{event.title}</td><td>{event.organizer?.name || 'Organizer'}</td><td><span className={`status ${event.status === 'published' ? 'confirmed' : 'pending'}`}>{event.status}</span></td><td>{event.status === 'pending_approval' && <><button className="table-action" onClick={() => reviewEvent(event, 'published')}>Approve</button>{' '}<button className="table-action" onClick={() => reviewEvent(event, 'rejected')}>Reject</button></>}</td></tr>)}</tbody></table></div>
      </div>
      <div className="panel">
        <h2>User management</h2>
        <div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead><tbody>{users.map((user) => <tr key={user._id}><td>{user.name}</td><td>{user.email}</td><td>{user.role}</td><td><span className={`status ${user.isActive ? 'confirmed' : 'cancelled'}`}>{user.isActive ? 'Active' : 'Disabled'}</span></td><td><button className="table-action" onClick={() => toggleUser(user)}>{user.isActive ? 'Disable' : 'Enable'}</button></td></tr>)}</tbody></table></div>
      </div>
    </section>
  );
}
