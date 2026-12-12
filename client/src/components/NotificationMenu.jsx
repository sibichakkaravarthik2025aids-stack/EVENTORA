import { Bell, CheckCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';

export default function NotificationMenu() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);

  const load = () =>
    api.get('/notifications', { params: { limit: 8 } })
      .then(({ data }) => {
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount);
      })
      .catch(() => {});

  // Fixed: useEffect callback should not return a Promise.
  useEffect(() => {
    load();
    const refreshTimer = setInterval(load, 5000);
    return () => clearInterval(refreshTimer);
  }, []);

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
      <button
        className="icon-button notification-trigger"
        onClick={() => setOpen(!open)}
        aria-label="Notifications"
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="notification-badge">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="notification-dropdown">
          <div className="notification-header">
            <strong>Notifications</strong>

            {unreadCount > 0 && (
              <button onClick={markAll}>
                <CheckCheck size={16} />
                Mark all read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="empty-state">No notifications yet.</p>
          ) : (
            <div className="notification-list">
              {notifications.map((notification) => (
                <button
                  key={notification._id}
                  className={`notification-item ${
                    notification.readAt ? 'read' : 'unread'
                  }`}
                  onClick={() => markRead(notification)}
                >
                  <strong>{notification.title}</strong>
                  <span>{notification.message}</span>
                </button>
              ))}
            </div>
          )}

          <Link
            to="/notifications"
            className="notification-footer"
            onClick={() => setOpen(false)}
          >
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
