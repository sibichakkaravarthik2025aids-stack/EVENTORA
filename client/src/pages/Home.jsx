import { ArrowRight, CalendarCheck, ShieldCheck, Ticket } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import EventCard from '../components/EventCard';

export default function Home() {
  const [events, setEvents] = useState([]);
  useEffect(() => {
    api.get('/events', { params: { limit: 6 } }).then(({ data }) => setEvents(data.events)).catch(() => {});
  }, []);

  return (
    <>
      <section className="hero">
        <div className="hero-glow" />
        <div className="eyebrow">WHERE MOMENTS BECOME MEMORIES</div>
        <h1>Experience more.<br /><em>Live every moment.</em></h1>
        <p>Discover extraordinary events, meet incredible people, and make stories worth telling.</p>
        <div className="hero-actions">
          <Link className="button button-primary" to="/events">Explore events <ArrowRight size={18} /></Link>
          <Link className="button button-ghost" to="/register">Host an event</Link>
        </div>
        <div className="hero-stats">
          <div><strong>10K+</strong><span>Events hosted</span></div>
          <div><strong>250K+</strong><span>Happy attendees</span></div>
          <div><strong>50+</strong><span>Cities connected</span></div>
        </div>
      </section>
      <section className="section">
        <div className="section-heading">
          <div><span className="eyebrow dark">DISCOVER YOUR NEXT EXPERIENCE</span><h2>Events you can't miss</h2></div>
          <Link to="/events">View all events <ArrowRight size={16} /></Link>
        </div>
        {events.length ? <div className="event-grid">{events.map((event) => <EventCard key={event._id} event={event} />)}</div> :
          <div className="empty-state">Events will appear here as organizers publish them.</div>}
      </section>
      <section className="feature-band">
        <div><Ticket /><h3>Simple booking</h3><p>Secure checkout and instant digital tickets.</p></div>
        <div><CalendarCheck /><h3>Curated experiences</h3><p>Events selected for unforgettable moments.</p></div>
        <div><ShieldCheck /><h3>Trusted & secure</h3><p>Protected payments and verified organizers.</p></div>
      </section>
    </>
  );
}
