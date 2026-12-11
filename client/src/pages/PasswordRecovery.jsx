import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../api';

export default function PasswordRecovery() {
  const [params] = useSearchParams();
  const reset = params.has('token');
  const [form, setForm] = useState({ email: '', token: params.get('token') || '', password: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const endpoint = reset ? '/auth/reset-password' : '/auth/forgot-password';
      const payload = reset ? { token: form.token, password: form.password } : { email: form.email };
      const { data } = await api.post(endpoint, payload);
      setMessage(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-page">
      <div className="auth-panel">
        <span className="eyebrow dark">ACCOUNT RECOVERY</span>
        <h1>{reset ? 'Choose a new password' : 'Reset your password'}</h1>
        <p>{reset ? 'Enter the reset token from your email and a strong new password.' : 'We will send reset instructions if an account matches your email.'}</p>
        <form onSubmit={submit}>
          {!reset && <label>Email address<input type="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>}
          {reset && <>
            <label>Reset token<input required value={form.token} onChange={(event) => setForm({ ...form, token: event.target.value })} /></label>
            <label>New password<input type="password" required minLength={8} pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}" title="Use 8+ characters with uppercase, lowercase, and a number" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /></label>
          </>}
          {error && <p className="form-error">{error}</p>}
          {message && <p className="success-message">{message}</p>}
          <button className="button button-primary full" disabled={busy}>{busy ? 'Please wait...' : reset ? 'Update password' : 'Send reset instructions'}</button>
        </form>
        <p className="auth-switch"><Link to="/login">Back to sign in</Link></p>
      </div>
    </section>
  );
}
