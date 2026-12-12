import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import api from '../api';

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const location = useLocation();
  const token = params.get('token') || '';
  const [status, setStatus] = useState(token ? 'verifying' : 'missing');
  const [message, setMessage] = useState(location.state?.message || '');
  const [email, setEmail] = useState(location.state?.email || '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    api.post('/auth/verify-email', { token })
      .then(({ data }) => {
        setStatus('success');
        setMessage(data.message);
      })
      .catch((error) => {
        setStatus('error');
        setMessage(error.message);
      });
  }, [token]);

  const resend = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const { data } = await api.post('/auth/resend-verification', { email });
      setStatus('resent');
      setMessage(data.message);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-page">
      <div className="auth-panel">
        <span className="eyebrow dark">EMAIL VERIFICATION</span>
        <h1>{status === 'success' ? 'Email verified' : status === 'verifying' ? 'Verifying your email...' : status === 'resent' ? 'Check your inbox' : 'Verification unavailable'}</h1>
        <p>{message || 'The verification link is invalid or incomplete.'}</p>
        {status !== 'success' && status !== 'verifying' && <form onSubmit={resend}>
          <label>Email address<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <button className="button button-primary full" disabled={busy}>{busy ? 'Sending...' : 'Resend verification email'}</button>
        </form>}
        <p className="auth-switch"><Link to="/login">Continue to sign in</Link></p>
      </div>
    </section>
  );
}
