import { CalendarDays, Heart, MapPin } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../context/AuthContext';

export default function EventCard({ event, onWishlistRemoved }) {
  const { user } = useAuth();
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const price = Math.min(...event.ticketTiers.map((tier) => tier.price));
  const date = new Date(event.startAt);

  useEffect(() => {
    if (!user) return;
    api.get(`/wishlist/${event._id}/status`).then(({ data }) => setSaved(data.saved)).catch(() => {});
  }, [event._id, user]);

  const toggleWishlist = async (clickEvent) => {
    clickEvent.preventDefault();
    if (!user) return;
    const previous = saved;
    setSaved(!previous);
    setSaving(true);
    try {
      if (previous) await api.delete(`/wishlist/${event._id}`);
      else await api.post(`/wishlist/${event._id}`);
      if (previous && onWishlistRemoved) onWishlistRemoved(event._id);
    } catch (error) {
      setSaved(previous);
      window.alert(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <article className="event-card">
      <div className="event-cover">
        <Link to={`/events/${event._id}`}>
          {event.coverImage ? <img src={event.coverImage} alt="" /> : <div className="cover-placeholder">{event.category[0]}</div>}
        </Link>
        <span className="category-pill">{event.category}</span>
        {user && <button className={`wishlist-button ${saved ? 'saved' : ''}`} disabled={saving} onClick={toggleWishlist} aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}><Heart fill={saved ? 'currentColor' : 'none'} /></button>}
      </div>
      <div className="event-card-body">
        <h3><Link to={`/events/${event._id}`}>{event.title}</Link></h3>
        <p><CalendarDays size={16} />{date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</p>
        <p><MapPin size={16} />{event.city} · {event.venue}</p>
        <div className="event-card-footer">
          <span>From <strong>{price === 0 ? 'Free' : `₹${price.toLocaleString('en-IN')}`}</strong></span>
          <span className="arrow">→</span>
        </div>
      </div>
    </article>
  );
}
