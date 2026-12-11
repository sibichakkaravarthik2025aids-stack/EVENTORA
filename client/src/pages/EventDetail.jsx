import { CalendarDays, Heart, MapPin, Minus, Plus, Ticket } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import ReviewSection from '../components/ReviewSection';

export default function EventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [event, setEvent] = useState(null);
  const [tierId, setTierId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState('');
  const [booking, setBooking] = useState(false);
  const [saved, setSaved] = useState(false);
  const [savingWishlist, setSavingWishlist] = useState(false);

  useEffect(() => {
    api.get(`/events/${id}`).then(({ data }) => {
      setEvent(data.event);
      setTierId(data.event.ticketTiers[0]?._id || '');
    }).catch((err) => setError(err.message));
    if (user) {
      api.get(`/wishlist/${id}/status`)
        .then(({ data }) => setSaved(data.saved))
        .catch(() => {});
    }
  }, [id, user]);

  const toggleWishlist = async () => {
    if (!user) return navigate('/login', { state: { from: { pathname: `/events/${id}` } } });
    const previous = saved;
    setSaved(!previous);
    setSavingWishlist(true);
    try {
      if (previous) await api.delete(`/wishlist/${id}`);
      else await api.post(`/wishlist/${id}`);
    } catch (err) {
      setSaved(previous);
      setError(err.message);
    } finally {
      setSavingWishlist(false);
    }
  };

  const reserve = async () => {
    if (!user) return navigate('/login', { state: { from: { pathname: `/events/${id}` } } });
    setBooking(true);
    setError('');
    try {
      const { data } = await api.post(
        '/bookings',
        { eventId: id, tierId, quantity },
        { headers: { 'Idempotency-Key': crypto.randomUUID() } },
      );
      if (!data.paymentRequired) return navigate('/booking-success', { state: { booking: data.booking } });
      const options = {
        ...data.razorpay,
        handler: async (response) => {
          try {
            const verified = await api.post('/bookings/verify-payment', {
              bookingId: data.booking._id,
              ...response,
            });
            navigate('/booking-success', { state: { booking: verified.data.booking } });
          } catch (err) {
            setError(err.message);
          }
        },
        theme: { color: '#7c3aed' },
      };
      new window.Razorpay(options).open();
    } catch (err) {
      setError(err.message);
    } finally {
      setBooking(false);
    }
  };

  if (error && !event) return <div className="empty-state">{error}</div>;
  if (!event) return <div className="page-loader">Loading event...</div>;
  const selected = event.ticketTiers.find((tier) => tier._id === tierId);
  const total = (selected?.price || 0) * quantity;

  return (
    <section className="detail-page">
      <div className="detail-cover">
        {event.coverImage ? <img src={event.coverImage} alt={event.title} /> : <span>{event.category}</span>}
        {user && <button className={`wishlist-button ${saved ? 'saved' : ''}`} disabled={savingWishlist} onClick={toggleWishlist} aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}><Heart fill={saved ? 'currentColor' : 'none'} /></button>}
      </div>
      <div className="detail-layout">
        <article>
          <span className="category-pill">{event.category}</span>
          <h1>{event.title}</h1>
          <div className="detail-meta">
            <p><CalendarDays />{new Date(event.startAt).toLocaleString()}</p>
            <p><MapPin />{event.venue}, {event.address}, {event.city}</p>
          </div>
          <h2>About this event</h2>
          <p className="description">{event.description}</p>
          <p className="organizer">Hosted by <strong>{event.organizer?.name || 'EVENTORA organizer'}</strong></p>
          <ReviewSection eventId={event._id} />
        </article>
        <aside className="booking-card">
          <h2><Ticket /> Reserve your place</h2>
          <label>Ticket type
            <select value={tierId} onChange={(e) => setTierId(e.target.value)}>
              {event.ticketTiers.map((tier) => <option key={tier._id} value={tier._id}>{tier.name} · ₹{tier.price} ({tier.capacity - tier.sold} left)</option>)}
            </select>
          </label>
          <div className="quantity-row"><span>Quantity</span><div><button onClick={() => setQuantity(Math.max(1, quantity - 1))}><Minus /></button><strong>{quantity}</strong><button onClick={() => setQuantity(Math.min(10, quantity + 1))}><Plus /></button></div></div>
          <div className="total-row"><span>Total</span><strong>{total === 0 ? 'Free' : `₹${total.toLocaleString('en-IN')}`}</strong></div>
          {error && <p className="form-error">{error}</p>}
          <button className="button button-primary full" disabled={booking || !selected || selected.capacity <= selected.sold} onClick={reserve}>
            {booking ? 'Processing...' : 'Book now'}
          </button>
          <small>Secure checkout · Instant QR ticket</small>
        </aside>
      </div>
    </section>
  );
}
