import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../context/AuthContext';

export function AuthPage({ mode }) {
  const register = mode === 'register';
  const { authenticate } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'attendee' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload = register ? form : { email: form.email, password: form.password };
      const { data } = await api.post(`/auth/${register ? 'register' : 'login'}`, payload);
      authenticate(data);
      navigate(location.state?.from?.pathname || (data.user.role === 'organizer' ? '/organizer' : data.user.role === 'admin' ? '/admin' : '/bookings'), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-page">
      <div className="auth-panel">
        <span className="eyebrow dark">{register ? 'JOIN THE COMMUNITY' : 'WELCOME BACK'}</span>
        <h1>{register ? 'Create your account' : 'Sign in to EVENTORA'}</h1>
        <p>{register ? 'Start discovering unforgettable experiences.' : 'Your next great experience is waiting.'}</p>
        <form onSubmit={submit}>
          {register && <label>Full name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>}
          <label>Email address<input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          <label>Password<input type="password" required minLength={8} pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}" title="Use 8+ characters with uppercase, lowercase, and a number" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
          {register && <label>I am joining as<select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option value="attendee">Attendee</option><option value="organizer">Organizer</option></select></label>}
          {error && <p className="form-error">{error}</p>}
          <button className="button button-primary full" disabled={busy}>{busy ? 'Please wait...' : register ? 'Create account' : 'Sign in'}</button>
        </form>
        <p className="auth-switch">{register ? 'Already have an account?' : 'New to EVENTORA?'} <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create account'}</Link></p>
        {!register && <p className="auth-switch"><Link to="/forgot-password">Forgot your password?</Link></p>}
      </div>
    </section>
  );
}
