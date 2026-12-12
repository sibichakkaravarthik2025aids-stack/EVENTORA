import { Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  const load = ({ showLoading = false } = {}) => {
    if (showLoading) setLoading(true);
    api.get('/notifications', { params: { page, limit: 20 } })
      .then(({ data }) => {
        setNotifications(data.notifications);
        setPages(data.pagination.pages);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load({ showLoading: true });
    const refreshTimer = setInterval(() => load(), 5000);
    return () => clearInterval(refreshTimer);
  }, [page]);

  const markRead = async (notification) => {
    await api.patch(`/notifications/${notification._id}/read`);
    load();
  };

  const remove = async (notification) => {
    await api.delete(`/notifications/${notification._id}`);
    setNotifications((current) => current.filter((item) => item._id !== notification._id));
  };

  const removeAll = async () => {
    if (!window.confirm('Delete all notifications?')) return;
    await api.delete('/notifications');
    setNotifications([]);
  };

  return (
    <section className="section page-section">
      <div className="dashboard-heading"><div><span className="eyebrow dark">UPDATES</span><h1>Notifications</h1></div><div><button className="button button-primary" onClick={() => api.patch('/notifications/read-all').then(load)}>Mark all read</button><button className="button button-ghost" onClick={removeAll}>Delete all</button></div></div>
      {error && <p className="form-error">{error}</p>}
      {loading ? <div className="page-loader">Loading notifications...</div> : notifications.length ? <div className="notification-list">{notifications.map((notification) => (
        <article key={notification._id} className={notification.readAt ? '' : 'unread'}>
          <div><Link to={notification.link || '/notifications'} onClick={() => markRead(notification)}><strong>{notification.title}</strong></Link><small>{new Date(notification.createdAt).toLocaleString()}</small></div>
          <p>{notification.message}</p>
          <button className="icon-button" onClick={() => remove(notification)} aria-label="Delete notification"><Trash2 /></button>
        </article>
      ))}</div> : <div className="empty-state">No notifications yet.</div>}
      {pages > 1 && <div className="pagination"><button disabled={page === 1} onClick={() => setPage((current) => current - 1)}>Previous</button><span>Page {page} of {pages}</span><button disabled={page === pages} onClick={() => setPage((current) => current + 1)}>Next</button></div>}
    </section>
  );
}
