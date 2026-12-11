import { Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';

export default function ReviewSection({ eventId }) {
  const { user } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => api.get(`/reviews/event/${eventId}`).then(({ data }) => setReviews(data.reviews)).catch((err) => setError(err.message));

  useEffect(load, [eventId]);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post(`/reviews/event/${eventId}`, { rating, comment });
      setComment('');
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (review) => {
    if (!window.confirm('Delete your review?')) return;
    try {
      await api.delete(`/reviews/${review._id}`);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className="review-section">
      <h2>Reviews</h2>
      {error && <p className="form-error">{error}</p>}
      {user && <form onSubmit={submit} className="review-form">
        <label>Rating<select value={rating} onChange={(event) => setRating(Number(event.target.value))}>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} stars</option>)}</select></label>
        <label>Your review<textarea required minLength={3} maxLength={1000} value={comment} onChange={(event) => setComment(event.target.value)} /></label>
        <button className="button button-primary" disabled={busy}>{busy ? 'Submitting...' : 'Submit review'}</button>
      </form>}
      <div className="review-list">
        {reviews.length ? reviews.map((review) => (
          <article key={review._id} className="review-item">
            <div><strong>{review.attendee?.name || 'Attendee'}</strong><span>{Array.from({ length: 5 }, (_, index) => <Star key={index} fill={index < review.rating ? 'currentColor' : 'none'} />)}</span></div>
            <p>{review.comment}</p>
            {user && review.attendee?._id === user.id && <button className="table-action" onClick={() => remove(review)}>Delete</button>}
          </article>
        )) : <div className="empty-state">No approved reviews yet.</div>}
      </div>
    </section>
  );
}
