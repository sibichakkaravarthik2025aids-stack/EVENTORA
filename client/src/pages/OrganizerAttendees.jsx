import { Download, FileText, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import api from '../api';

export default function OrganizerAttendees() {
  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [messageBooking, setMessageBooking] = useState(null);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [messageStatus, setMessageStatus] = useState('');

  const load = ({ showLoading = false } = {}) => {
    if (showLoading) setLoading(true);
    api.get('/dashboard/organizer/attendees', { params: { search, status, sort, page, limit: 25 } })
      .then(({ data }) => {
        setBookings(data.bookings);
        setPages(data.pagination.pages);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load({ showLoading: true });
    const refreshTimer = setInterval(() => load(), 5000);
    return () => clearInterval(refreshTimer);
  }, [search, status, sort, page]);

  const sendMessage = async (event) => {
    event.preventDefault();
    setSending(true);
    setMessageStatus('');
    try {
      await api.post('/dashboard/organizer/messages', { bookingId: messageBooking._id, message });
      setMessage('');
      setMessageBooking(null);
      setMessageStatus('Message sent to the attendee.');
    } catch (err) {
      setMessageStatus(err.message);
    } finally {
      setSending(false);
    }
  };

  const download = async (path, filename) => {
    const response = await api.get(path, {
      responseType: 'blob',
      params: { search, status },
    });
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
        <select value={sort} onChange={(event) => setSort(event.target.value)}><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="name">Attendee name</option><option value="event">Event name</option></select>
      </div>
      {error && <p className="form-error">{error}</p>}
      {messageStatus && <p className={messageStatus.includes('sent') ? 'success-message' : 'form-error'}>{messageStatus}</p>}
      {messageBooking && <form className="panel form-panel" onSubmit={sendMessage}>
        <h2>Message {messageBooking.attendee?.name || 'attendee'}</h2>
        <p>{messageBooking.event?.title}</p>
        <label>Message<textarea required maxLength={1000} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Write an update for this attendee" /></label>
        <button className="button button-primary" disabled={sending}>{sending ? 'Sending...' : 'Send message'}</button>{' '}
        <button type="button" className="button button-ghost" onClick={() => setMessageBooking(null)}>Cancel</button>
      </form>}
      {loading ? <div className="page-loader">Loading attendees...</div> : bookings.length ? <div className="table-wrap"><table><thead><tr><th>Reference</th><th>Attendee</th><th>Event</th><th>Ticket</th><th>Status</th><th>Check-in</th><th>Actions</th></tr></thead><tbody>{bookings.map((booking) => <tr key={booking._id}><td>{booking.bookingCode}</td><td>{booking.attendee?.name}<br /><small>{booking.attendee?.email}</small></td><td>{booking.event?.title}</td><td>{booking.ticketTier.name} × {booking.quantity}</td><td><span className={`status ${booking.status}`}>{booking.status}</span></td><td>{booking.checkedInAt ? new Date(booking.checkedInAt).toLocaleString() : 'Not checked in'}</td><td><button className="table-action" onClick={() => setMessageBooking(booking)}>Message</button>{' '}<button className="table-action" onClick={() => download(`/dashboard/organizer/events/${booking.event._id}/report.pdf`, `${booking.event.title}-report.pdf`)}><FileText /> PDF</button></td></tr>)}</tbody></table></div> : <div className="empty-state">No attendee records match these filters.</div>}
      {pages > 1 && <div className="pagination"><button disabled={page === 1} onClick={() => setPage((current) => current - 1)}>Previous</button><span>Page {page} of {pages}</span><button disabled={page === pages} onClick={() => setPage((current) => current + 1)}>Next</button></div>}
    </section>
  );
}
