import { Download, FileText, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import api from '../api';

export default function OrganizerAttendees() {
  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api.get('/dashboard/organizer/attendees', { params: { search, status } })
      .then(({ data }) => setBookings(data.bookings))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, [search, status]);

  const download = async (path, filename) => {
    const response = await api.get(path, { responseType: 'blob' });
    const url = URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="section page-section">
      <div className="dashboard-heading"><div><span className="eyebrow dark">ATTENDEE MANAGEMENT</span><h1>Bookings and attendance</h1></div><button className="button button-primary" onClick={() => download('/dashboard/organizer/attendees.csv', 'eventora-attendees.csv')}><Download /> Export CSV</button></div>
      <div className="filters">
        <label><Search /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search attendee name or email" /></label>
        <select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{['pending', 'payment_pending', 'confirmed', 'cancelled', 'expired', 'refund_pending', 'refunded', 'failed'].map((item) => <option key={item}>{item}</option>)}</select>
      </div>
      {error && <p className="form-error">{error}</p>}
      {loading ? <div className="page-loader">Loading attendees...</div> : bookings.length ? <div className="table-wrap"><table><thead><tr><th>Reference</th><th>Attendee</th><th>Event</th><th>Ticket</th><th>Status</th><th>Check-in</th><th>Report</th></tr></thead><tbody>{bookings.map((booking) => <tr key={booking._id}><td>{booking.bookingCode}</td><td>{booking.attendee?.name}<br /><small>{booking.attendee?.email}</small></td><td>{booking.event?.title}</td><td>{booking.ticketTier.name} × {booking.quantity}</td><td><span className={`status ${booking.status}`}>{booking.status}</span></td><td>{booking.checkedInAt ? new Date(booking.checkedInAt).toLocaleString() : 'Not checked in'}</td><td><button className="table-action" onClick={() => download(`/dashboard/organizer/events/${booking.event._id}/report.pdf`, `${booking.event.title}-report.pdf`)}><FileText /> PDF</button></td></tr>)}</tbody></table></div> : <div className="empty-state">No attendee records match these filters.</div>}
    </section>
  );
}
