import { Heart } from 'lucide-react';
import { useEffect, useState } from 'react';
import api from '../api';
import EventCard from '../components/EventCard';

export default function Wishlist() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api.get('/wishlist')
      .then(({ data }) => setItems(data.items))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  return (
    <section className="section page-section">
      <span className="eyebrow dark">SAVED FOR LATER</span>
      <h1>My wishlist</h1>
      {error && <p className="form-error">{error}</p>}
      {loading ? <div className="page-loader">Loading wishlist...</div> :
        items.length ? <div className="event-grid">{items.map((item) => <EventCard key={item.event._id} event={item.event} onWishlistRemoved={(id) => setItems((current) => current.filter((entry) => entry.event._id !== id))} />)}</div> :
          <div className="empty-state"><Heart /> <p>Your wishlist is empty.</p></div>}
    </section>
  );
}
