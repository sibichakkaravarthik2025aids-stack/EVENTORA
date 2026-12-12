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
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [editing, setEditing] = useState(null);
  const [sort, setSort] = useState('newest');

  const load = () => api.get(`/reviews/event/${eventId}`, { params: { page, limit: 10, sort } })
    .then(({ data }) => {
      setReviews(data.reviews);
      setPages(data.pagination.pages);
    })
    .catch((err) => setError(err.message));

  useEffect(() => {
    load();
  }, [eventId, page, sort]);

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

  const saveEdit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.patch(`/reviews/${editing._id}`, { rating: editing.rating, comment: editing.comment });
      setEditing(null);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="review-section">
      <h2>Reviews</h2>
      <label>Sort reviews<select value={sort} onChange={(event) => setSort(event.target.value)}><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="highest">Highest rating</option><option value="lowest">Lowest rating</option></select></label>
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
            {editing?._id === review._id ? (
              <form onSubmit={saveEdit} className="review-form">
                <label>Rating<select value={editing.rating} onChange={(event) => setEditing({ ...editing, rating: Number(event.target.value) })}>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} stars</option>)}</select></label>
                <label>Your review<textarea required minLength={3} maxLength={1000} value={editing.comment} onChange={(event) => setEditing({ ...editing, comment: event.target.value })} /></label>
                <button className="button button-primary" disabled={busy}>Save</button>
                <button type="button" className="button button-ghost" onClick={() => setEditing(null)}>Cancel</button>
              </form>
            ) : (
              <>
                <p>{review.comment}</p>
                {user && review.attendee?._id === user.id && <div><button className="table-action" onClick={() => setEditing(review)}>Edit</button><button className="table-action" onClick={() => remove(review)}>Delete</button></div>}
              </>
            )}
          </article>
        )) : <div className="empty-state">No approved reviews yet.</div>}
      </div>
      {pages > 1 && <div className="pagination"><button disabled={page === 1} onClick={() => setPage((current) => current - 1)}>Previous</button><span>Page {page} of {pages}</span><button disabled={page === pages} onClick={() => setPage((current) => current + 1)}>Next</button></div>}
    </section>
  );
}
