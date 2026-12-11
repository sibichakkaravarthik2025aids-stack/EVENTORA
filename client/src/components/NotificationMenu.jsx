import { Bell, CheckCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';

export default function NotificationMenu() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);

  const load = () => api.get('/notifications', { params: { limit: 8 } })
    .then(({ data }) => {
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    })
    .catch(() => {});

  useEffect(load, []);

  const markRead = async (notification) => {
    if (notification.readAt) return;
    await api.patch(`/notifications/${notification._id}/read`);
    load();
  };

  const markAll = async () => {
    await api.patch('/notifications/read-all');
    load();
  };

  return (
    <div className="notification-menu">
      <button className="icon-button notification-button" onClick={() => setOpen(!open)} aria-label="Notifications">
        <Bell />
        {unreadCount > 0 && <span>{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
      {open && <div className="notification-dropdown">
        <div className="notification-heading"><strong>Notifications</strong><button onClick={markAll}><CheckCheck /> Mark all read</button></div>
        {notifications.length ? notifications.map((notification) => (
          <Link key={notification._id} to={notification.link || '/notifications'} onClick={() => { markRead(notification); setOpen(false); }} className={notification.readAt ? '' : 'unread'}>
            <strong>{notification.title}</strong>
            <p>{notification.message}</p>
            <small>{new Date(notification.createdAt).toLocaleString()}</small>
          </Link>
        )) : <p className="empty-state">No notifications yet.</p>}
        <Link className="notification-all" to="/notifications" onClick={() => setOpen(false)}>View notification center</Link>
      </div>}
    </div>
  );
}
