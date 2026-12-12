import { CalendarDays, MapPin, QrCode } from 'lucide-react';
import { useEffect, useState } from 'react';
import api from '../api';

export default function Tickets() {
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState('');
  useEffect(() => {
    const load = () => api.get('/bookings/mine').then(({ data }) => setBookings(data.bookings)).catch((err) => setError(err.message));
    load();
    const refreshTimer = setInterval(load, 5000);
    return () => clearInterval(refreshTimer);
  }, []);

  const cancel = async (booking) => {
    const reason = window.prompt('Why are you cancelling this booking?');
    if (!reason) return;
    setCancelling(booking._id);
    setError('');
    try {
      const { data } = await api.post(`/bookings/${booking._id}/cancel`, { reason });
      setBookings((current) => current.map((item) => item._id === booking._id ? data.booking : item));
    } catch (err) {
      setError(err.message);
    } finally {
      setCancelling('');
    }
  };

  const downloadPdf = async (booking) => {
    const response = await api.get(`/bookings/${booking._id}/ticket.pdf`, { responseType: 'blob' });
    const url = URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${booking.bookingCode}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="section page-section">
      <span className="eyebrow dark">YOUR EXPERIENCES</span>
      <h1>My bookings</h1>
      {error && <p className="form-error">{error}</p>}
      {bookings.length ? <div className="ticket-list">{bookings.map((booking) => (
        <article className="ticket-card" key={booking._id}>
          <div className="ticket-info">
            <span className={`status ${booking.status}`}>{booking.status}</span>
            <h2>{booking.event?.title || 'Event'}</h2>
            <p><CalendarDays />{booking.event?.startAt ? new Date(booking.event.startAt).toLocaleString() : 'Date unavailable'}</p>
            <p><MapPin />{booking.event?.venue}, {booking.event?.city}</p>
            <div className="ticket-meta"><span>{booking.ticketTier.name} × {booking.quantity}</span><span>{booking.bookingCode}</span></div>
            {booking.status === 'confirmed' && <button className="button button-ghost" disabled={cancelling === booking._id} onClick={() => cancel(booking)}>{cancelling === booking._id ? 'Cancelling...' : 'Cancel booking'}</button>}
            {booking.status === 'confirmed' && <button className="button button-small" onClick={() => downloadPdf(booking)}>Download PDF</button>}
          </div>
          <div className="qr-area">
            {booking.qrCode ? <img src={booking.qrCode} alt={`QR ticket ${booking.bookingCode}`} /> : <div><QrCode /><span>QR available after payment</span></div>}
          </div>
        </article>
      ))}</div> : <div className="empty-state">You haven't booked any events yet.</div>}
    </section>
  );
}
