
import { CalendarDays, LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import NotificationMenu from './NotificationMenu';

export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);

  const close = () => setOpen(false);

  const userName = user?.name || 'User';

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/" className="brand" onClick={close}>
          <span className="brand-mark">
            <CalendarDays size={21} />
          </span>
          EVENTORA
        </Link>

        <button
          className="icon-button mobile-menu"
          onClick={() => setOpen(!open)}
          aria-label="Toggle navigation"
          aria-expanded={open}
        >
          {open ? <X /> : <Menu />}
        </button>

        <nav className={`nav-links ${open ? 'open' : ''}`}>
          <NavLink to="/events" onClick={close}>
            Explore
          </NavLink>

          <NavLink to="/bookings" onClick={close}>
            Bookings
          </NavLink>

          {user ? (
            <>
              <NavLink to="/wishlist" onClick={close}>
                Wishlist
              </NavLink>

              <NotificationMenu />

              {user.role === 'organizer' && (
                <>
                  <NavLink to="/organizer" onClick={close}>
                    Organizer
                  </NavLink>

                  <NavLink to="/organizer/profile" onClick={close}>
                    Profile
                  </NavLink>

                  <NavLink to="/organizer/attendees" onClick={close}>
                    Attendees
                  </NavLink>
                </>
              )}

              {(user.role === 'organizer' ||
                user.role === 'admin') && (
                <NavLink to="/analytics" onClick={close}>
                  Analytics
                </NavLink>
              )}

              {user.role === 'admin' && (
                <>
                  <NavLink to="/audit-logs" onClick={close}>
                    Audit logs
                  </NavLink>

                  <NavLink to="/admin" onClick={close}>
                    Admin
                  </NavLink>
                </>
              )}

              <button className="user-chip" onClick={logout}>
                <span>{userName[0]?.toUpperCase()}</span>
                {userName}
                <LogOut size={15} />
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" onClick={close}>
                Sign in
              </NavLink>

              <Link
                className="button button-small"
                to="/register"
                onClick={close}
              >
                Get started
              </Link>
            </>
          )}
        </nav>
      </header>

      <main>
        <Outlet />
      </main>

      <footer>
        <div className="brand">
          <span className="brand-mark">
            <CalendarDays size={19} />
          </span>
          EVENTORA
        </div>

        <p>Discover experiences. Create memories.</p>

        <span>© {new Date().getFullYear()} EVENTORA</span>
      </footer>
    </div>
  );
}
