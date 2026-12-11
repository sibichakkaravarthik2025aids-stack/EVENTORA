import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import api from '../api';
import EventCard from '../components/EventCard';

export default function Events() {
  const [events, setEvents] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      api.get('/events', { params: { search, category } })
        .then(({ data }) => setEvents(data.events))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [search, category]);

  return (
    <section className="section page-section">
      <span className="eyebrow dark">EXPLORE EVENTORA</span>
      <h1>Find your next experience</h1>
      <div className="filters">
        <label><Search size={18} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search events, places or categories" /></label>
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {['Music', 'Technology', 'Business', 'Arts', 'Sports', 'Food'].map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>
      {loading ? <div className="page-loader">Loading events...</div> :
        events.length ? <div className="event-grid">{events.map((event) => <EventCard key={event._id} event={event} />)}</div> :
          <div className="empty-state">No events match your search.</div>}
    </section>
  );
}
