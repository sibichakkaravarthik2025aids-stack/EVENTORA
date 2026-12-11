import { Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api.get('/notifications')
      .then(({ data }) => setNotifications(data.notifications))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const markRead = async (notification) => {
    await api.patch(`/notifications/${notification._id}/read`);
    load();
  };

  const remove = async (notification) => {
    await api.delete(`/notifications/${notification._id}`);
    setNotifications((current) => current.filter((item) => item._id !== notification._id));
  };

  return (
    <section className="section page-section">
      <div className="dashboard-heading"><div><span className="eyebrow dark">UPDATES</span><h1>Notifications</h1></div><button className="button button-primary" onClick={() => api.patch('/notifications/read-all').then(load)}>Mark all read</button></div>
      {error && <p className="form-error">{error}</p>}
      {loading ? <div className="page-loader">Loading notifications...</div> : notifications.length ? <div className="notification-list">{notifications.map((notification) => (
        <article key={notification._id} className={notification.readAt ? '' : 'unread'}>
          <div><Link to={notification.link || '/notifications'} onClick={() => markRead(notification)}><strong>{notification.title}</strong></Link><small>{new Date(notification.createdAt).toLocaleString()}</small></div>
          <p>{notification.message}</p>
          <button className="icon-button" onClick={() => remove(notification)} aria-label="Delete notification"><Trash2 /></button>
        </article>
      ))}</div> : <div className="empty-state">No notifications yet.</div>}
    </section>
  );
}
