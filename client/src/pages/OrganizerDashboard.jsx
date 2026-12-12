import { BarChart3, CalendarPlus, IndianRupee, Ticket, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import api from '../api';
import ImageUpload from '../components/ImageUpload';

const emptyEvent = {
  title: '', description: '', category: 'Music', venue: '', address: '', city: '',
  startAt: '', endAt: '', coverImage: '',   status: 'draft',
  ticketTiers: [{ name: 'General', price: 0, capacity: 100 }],
};

export default function OrganizerDashboard() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(emptyEvent);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [bookingCode, setBookingCode] = useState('');
  const [checkInMessage, setCheckInMessage] = useState('');

  const load = () => api.get('/dashboard/organizer').then(({ data }) => setData(data)).catch((err) => setError(err.message));
  useEffect(() => {
    load();
    const refreshTimer = setInterval(load, 5000);
    return () => clearInterval(refreshTimer);
  }, []);

  const createEvent = async (event) => {
    event.preventDefault();
    setCreating(true);
    setError('');
    try {
      await api.post('/events', {
        ...form,
        ticketTiers: form.ticketTiers.map((tier) => ({ ...tier, price: Number(tier.price), capacity: Number(tier.capacity) })),
      });
      setForm(emptyEvent);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const updateTier = (field, value) => setForm({ ...form, ticketTiers: [{ ...form.ticketTiers[0], [field]: value }] });

  const checkIn = async (event) => {
    event.preventDefault();
    setCheckInMessage('');
    setError('');
    try {
      const response = await api.post('/dashboard/check-in/code', { bookingCode });
      setCheckInMessage(response.data.message);
      setBookingCode('');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className="section dashboard page-section">
      <div className="dashboard-heading"><div><span className="eyebrow dark">ORGANIZER WORKSPACE</span><h1>Event dashboard</h1></div><button className="button button-primary" onClick={() => document.getElementById('create-event')?.scrollIntoView({ behavior: 'smooth' })}><CalendarPlus /> Create event</button></div>
      {error && <p className="form-error">{error}</p>}
      {data && <div className="stat-grid">
        <div><span><CalendarPlus /></span><p>Events</p><strong>{data.summary.events}</strong></div>
        <div><span><Ticket /></span><p>Tickets sold</p><strong>{data.summary.ticketsSold}</strong></div>
        <div><span><IndianRupee /></span><p>Revenue</p><strong>₹{data.summary.revenue.toLocaleString('en-IN')}</strong></div>
        <div><span><Users /></span><p>Bookings</p><strong>{data.summary.bookings}</strong></div>
      </div>}
      <div className="dashboard-grid">
        <div className="panel check-in-panel">
          <h2><Ticket /> Check in a ticket</h2>
          <p>Enter the booking code shown on an attendee's QR ticket.</p>
          <form onSubmit={checkIn}>
            <label>Booking code<input required value={bookingCode} onChange={(e) => setBookingCode(e.target.value.toUpperCase())} placeholder="EVT-XXXXXXXXXX" /></label>
            <button className="button button-primary full">Check in</button>
          </form>
          {checkInMessage && <p className="success-message">{checkInMessage}</p>}
        </div>
        <div className="panel">
          <h2><BarChart3 /> Recent bookings</h2>
          {data?.bookings.length ? <div className="table-wrap"><table><thead><tr><th>Attendee</th><th>Event</th><th>Tickets</th><th>Status</th></tr></thead><tbody>{data.bookings.slice(0, 8).map((booking) => <tr key={booking._id}><td>{booking.attendee?.name}</td><td>{booking.event?.title}</td><td>{booking.quantity}</td><td><span className={`status ${booking.status}`}>{booking.status}</span></td></tr>)}</tbody></table></div> : <div className="empty-state">No bookings yet.</div>}
        </div>
        <form id="create-event" className="panel form-panel" onSubmit={createEvent}>
          <h2><CalendarPlus /> Publish an event</h2>
          <label>Event title<input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
          <label>Description<textarea required minLength={20} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <div className="form-row"><label>Category<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{['Music', 'Technology', 'Business', 'Arts', 'Sports', 'Food'].map((item) => <option key={item}>{item}</option>)}</select></label><label>City<input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></label></div>
          <label>Venue<input required value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} /></label>
          <label>Address<input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label>
          <div className="form-row"><label>Starts<input type="datetime-local" required value={form.startAt} onChange={(e) => setForm({ ...form, startAt: e.target.value })} /></label><label>Ends<input type="datetime-local" required value={form.endAt} onChange={(e) => setForm({ ...form, endAt: e.target.value })} /></label></div>
          <label>Cover image URL<input type="url" value={form.coverImage} onChange={(e) => setForm({ ...form, coverImage: e.target.value })} /></label>
          <ImageUpload kind="event" onUploaded={({ url, publicId }) => setForm({ ...form, coverImage: url, coverImagePublicId: publicId })} label="Upload event banner" />
          <div className="form-row"><label>Ticket name<input required value={form.ticketTiers[0].name} onChange={(e) => updateTier('name', e.target.value)} /></label><label>Price (₹)<input type="number" min="0" required value={form.ticketTiers[0].price} onChange={(e) => updateTier('price', e.target.value)} /></label><label>Capacity<input type="number" min="1" required value={form.ticketTiers[0].capacity} onChange={(e) => updateTier('capacity', e.target.value)} /></label></div>
          <button className="button button-primary full" disabled={creating}>{creating ? 'Submitting...' : 'Submit for approval'}</button>
        </form>
      </div>
    </section>
  );
}
