import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useTheme from '../hooks/useTheme';
import { loginUser, saveStoredAuth } from '../services/auth';

export default function AdminSignIn() {
  useTheme('navy');

  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const auth = await loginUser({ email, password });
      if (auth.user.role !== 'admin') {
        setError('This account does not have administrator access.');
        return;
      }

      saveStoredAuth(auth, rememberMe);
      login({ ...auth.user, token: auth.access_token });
      navigate('/admin', { replace: true });
    } catch (loginError) {
      setError(loginError.message || 'Administrator sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="admin-signin-page">
      <section className="admin-signin-card" aria-labelledby="admin-signin-title">
        <Link className="admin-signin-home" to="/">← Back to the main site</Link>
        <div className="admin-signin-brand">
          <img src="/mockmate-ai-logo.jpg" alt="MockMate AI" />
        </div>
        <p className="dashboard-eyebrow">Restricted workspace</p>
        <h1 id="admin-signin-title">Administrator sign in</h1>
        <p className="admin-signin-description">
          Sign in with an existing administrator account. Public registration creates student accounts only.
        </p>

        <form className="admin-signin-form" onSubmit={handleSubmit}>
          <label htmlFor="admin-signin-email">Administrator email</label>
          <input
            id="admin-signin-email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />

          <label htmlFor="admin-signin-password">Password</label>
          <input
            id="admin-signin-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />

          <label className="admin-signin-remember">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
            />
            Keep me signed in on this device
          </label>

          {error && <div className="dashboard-error" role="alert">{error}</div>}

          <button type="submit" className="btn btn-primary full-width" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in to admin dashboard'}
          </button>
        </form>
      </section>
    </main>
  );
}
