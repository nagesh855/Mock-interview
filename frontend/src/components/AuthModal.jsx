import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../context/useLanguage';
import { CONTACT_INFO } from '../data/interviewData';
import { loginUser, registerUser, saveStoredAuth } from '../services/auth';

export default function AuthModal({ initialMode = 'login', onClose, onAuthenticated }) {
  const { t } = useLanguage();
  const authT = t.authModal;

  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [authSuccessMsg, setAuthSuccessMsg] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const closeTimeoutRef = useRef(null);

  useEffect(() => () => clearTimeout(closeTimeoutRef.current), []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setAuthSuccessMsg('');

    if (!email || !password || (mode === 'register' && !name)) {
      setFormError(authT.errorRequired);
      return;
    }

    if (!email.includes('@') || !email.includes('.')) {
      setFormError(authT.errorEmail);
      return;
    }

    const minPasswordLength = mode === 'register' ? 8 : 6;
    if (password.length < minPasswordLength) {
      setFormError(mode === 'register' ? authT.errorRegisterPassLength : authT.errorPassLength);
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'register') {
        await registerUser({ email, password, fullName: name });
      }
      const auth = await loginUser({ email, password });
      saveStoredAuth(auth, rememberMe);
      onAuthenticated?.(auth);
      const actionLabel = mode === 'login' ? authT.welcomeBack : authT.accountCreated;
      setAuthSuccessMsg(`${actionLabel} ${auth.user.full_name}.`);
      closeTimeoutRef.current = setTimeout(onClose, 1600);
    } catch (error) {
      setFormError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFillDemo = () => {
    const sampleToken = globalThis.crypto?.randomUUID
      ? globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 8)
      : Date.now().toString(36);
    setMode('register');
    setEmail(`candidate-${sampleToken}@example.com`);
    setPassword(`Practice-${sampleToken}!`);
    setName('Demo Candidate');
    setFormError('');
    setAuthSuccessMsg('');
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card auth-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="auth-tabs">
            <button
              type="button"
              className={`auth-tab-btn ${mode === 'login' ? 'active' : ''}`}
              onClick={() => {
                setMode('login');
                setFormError('');
                setAuthSuccessMsg('');
              }}
            >
              {authT.signInTab}
            </button>
            <button
              type="button"
              className={`auth-tab-btn ${mode === 'register' ? 'active' : ''}`}
              onClick={() => {
                setMode('register');
                setFormError('');
                setAuthSuccessMsg('');
              }}
            >
              {authT.registerTab}
            </button>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close dialog" disabled={isSubmitting}>
            ✕
          </button>
        </div>

        <div className="modal-body">
          {authSuccessMsg ? (
            <div className="auth-success-state">
              <span className="success-icon">🎉</span>
              <h4>{mode === 'login' ? authT.welcomeBack : authT.accountCreated}</h4>
              <p>{authSuccessMsg}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="auth-form">
              {mode === 'register' && (
                <div className="form-group">
                  <label htmlFor="auth-name">{authT.nameLabel}</label>
                  <input
                    id="auth-name"
                    type="text"
                    className="form-input"
                    placeholder={authT.namePlaceholder}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
              )}

              <div className="form-group">
                <label htmlFor="auth-email">{authT.emailLabel}</label>
                <input
                  id="auth-email"
                  type="email"
                  className="form-input"
                  placeholder={authT.emailPlaceholder}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <div className="label-row">
                  <label htmlFor="auth-password">{authT.passLabel}</label>
                  <button
                    type="button"
                    className="btn-text-small"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? authT.hide : authT.show}
                  </button>
                </div>
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={mode === 'register' ? 8 : 6}
                  maxLength={72}
                  required
                />
              </div>

              <div className="form-options-row">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span>{authT.rememberMe}</span>
                </label>

                {mode === 'login' && (
                  <button
                    type="button"
                    className="btn-link"
                    onClick={() => {
                      setFormError(authT.forgotAlert);
                      window.location.href = `mailto:${CONTACT_INFO.email}?subject=${encodeURIComponent('Password reset assistance')}`;
                    }}
                  >
                    {authT.forgotPass}
                  </button>
                )}
              </div>

              {formError && (
                <div className="form-error-banner" role="alert">
                  ⚠️ {formError}
                </div>
              )}

              <button type="submit" className="btn btn-primary full-width" disabled={isSubmitting}>
                {isSubmitting
                  ? 'Please wait...'
                  : mode === 'login'
                    ? authT.btnSignIn
                    : authT.btnRegister}
              </button>

              <div className="demo-fill-wrap">
                <button
                  type="button"
                  className="btn btn-ghost-demo"
                  onClick={handleFillDemo}
                >
                  {authT.btnAutofill}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
