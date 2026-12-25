import React, { useState } from 'react';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { Compass, HeartHandshake, Lock, Moon, Sun } from 'lucide-react';
import { auth, isFirebaseConfigured } from '../firebase';
import { EMOTIONS } from '../data/emotions';
import Glyph from './Glyph';

function friendlyAuthError(code) {
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please check and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try logging in instead.';
    case 'auth/weak-password':
      return 'Please choose a password with at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your connection and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not enabled in Firebase Authentication yet.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Authentication yet. Add it under Authentication → Settings → Authorized domains.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing. Please try again.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
    default:
      return 'Something went wrong while signing in. Please try again.';
  }
}

export default function AuthPage({
  theme,
  onToggleTheme,
  accessNotice,
  onProfileUpdated,
}) {
  const [mode, setMode] = useState('login');
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const switchMode = (next) => {
    setMode(next);
    setError('');
    setNotice('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!isFirebaseConfigured || !auth) {
      setError('Firebase is not configured yet. Add your project keys to the .env file.');
      return;
    }

    const trimmedEmail = email.trim();
    const trimmedName = firstName.trim();

    if (mode === 'signup' && !trimmedName) {
      setError('Please enter your first name.');
      return;
    }

    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'signup' && password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        if (trimmedName) {
          await updateProfile(cred.user, { displayName: trimmedName });
          await cred.user.reload();
          if (onProfileUpdated) {
            onProfileUpdated(auth.currentUser);
          }
        }
      }
    } catch (err) {
      setError(friendlyAuthError(err?.code));
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setError('');
    setNotice('');
    if (!isFirebaseConfigured || !auth) {
      setError('Firebase is not configured yet.');
      return;
    }
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Enter your email above first, then click Forgot password.');
      return;
    }
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, trimmedEmail);
      setNotice('If an account exists for that email, a password reset link has been sent.');
    } catch (err) {
      setError(friendlyAuthError(err?.code));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setNotice('');
    if (!isFirebaseConfigured || !auth) {
      setError('Firebase is not configured yet. Add your project keys to the .env file.');
      return;
    }
    setBusy(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      setError(friendlyAuthError(err?.code));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-container fade">
        {/* Left Calm Story Panel */}
        <section className="auth-story">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: '0.85rem' }}>
            <div className="auth-glyphs" style={{ marginBottom: 0 }} aria-hidden="true">
              {EMOTIONS.map((e) => (
                <span key={e.id} className={e.tone}>
                  <Glyph id={e.id} />
                </span>
              ))}
            </div>
            {onToggleTheme && (
              <button
                type="button"
                className="icon-btn"
                onClick={onToggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
                title="Toggle color theme"
              >
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            )}
          </div>

          <h1>Emotional Awareness Learning App</h1>
          <p className="muted" style={{ fontSize: '1.02rem' }}>
            A calm, structured space to notice what you feel, understand emotional signals, and
            practise mindful responses.
          </p>

          <ul className="auth-features">
            <li>
              <span className="auth-feature-icon" aria-hidden="true">
                <HeartHandshake size={16} />
              </span>
              <span>Guided emotional check-ins &amp; 1-minute grounding exercises</span>
            </li>
            <li>
              <span className="auth-feature-icon" aria-hidden="true">
                <Compass size={16} />
              </span>
              <span>Interactive feelings wheel &amp; awareness lessons with quizzes</span>
            </li>
            <li>
              <span className="auth-feature-icon" aria-hidden="true">
                <Lock size={16} />
              </span>
              <span>Private personal journal protected by your Firebase account</span>
            </li>
          </ul>
        </section>

        {/* Right Auth Card */}
        <div>
          <div className="card">
            <nav className="auth-tabs" role="tablist" aria-label="Account access">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
              >
                Log in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => switchMode('signup')}
              >
                Create account
              </button>
            </nav>

            {accessNotice && (
              <div className="auth-notice" role="status" style={{ marginBottom: '1rem' }}>
                {accessNotice}
              </div>
            )}

            {!isFirebaseConfigured && (
              <div className="auth-notice" style={{ marginBottom: '1rem' }}>
                <strong>Setup needed:</strong> Copy <code>.env.example</code> to <code>.env</code>{' '}
                and add your Firebase project keys to enable login and private cloud journals.
              </div>
            )}

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              {mode === 'signup' && (
                <div className="rise">
                  <label htmlFor="auth-first-name">First name</label>
                  <input
                    id="auth-first-name"
                    type="text"
                    className="field-input"
                    autoComplete="given-name"
                    placeholder="e.g., Rathina"
                    maxLength={40}
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    required
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email">Email</label>
                <input
                  id="auth-email"
                  type="email"
                  className="field-input"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div>
                <label htmlFor="auth-password">Password</label>
                <div className="password-row">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    className="field-input"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    placeholder={mode === 'login' ? 'Enter your password' : 'At least 6 characters'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              {mode === 'signup' && (
                <div className="rise">
                  <label htmlFor="auth-confirm">Confirm password</label>
                  <input
                    id="auth-confirm"
                    type={showPassword ? 'text' : 'password'}
                    className="field-input"
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    required
                  />
                </div>
              )}

              {error && (
                <div className="auth-alert" role="alert">
                  {error}
                </div>
              )}

              {notice && (
                <div className="auth-notice" role="status">
                  {notice}
                </div>
              )}

              <button type="submit" className="btn auth-submit" disabled={busy}>
                {busy
                  ? mode === 'login'
                    ? 'Logging in...'
                    : 'Creating account...'
                  : mode === 'login'
                    ? 'Log in to your journal'
                    : 'Create private account'}
              </button>
            </form>

            <div className="auth-divider" aria-hidden="true">
              <span>or</span>
            </div>

            <button
              type="button"
              className="btn ghost auth-google-btn"
              disabled={busy}
              onClick={handleGoogleSignIn}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.02c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.76-2.11-6.71-4.96H1.29v3.11A12 12 0 0 0 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.29 14.27A7.2 7.2 0 0 1 4.92 12c0-.79.14-1.56.37-2.27V6.62H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l4-3.11z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l4 3.11c.95-2.85 3.59-4.96 6.71-4.96z"
                />
              </svg>
              Continue with Google
            </button>

            <p className="auth-switch muted">
              {mode === 'login' ? (
                <>
                  <button type="button" className="link" onClick={handleReset} disabled={busy}>
                    Forgot password?
                  </button>
                  {' · '}
                  New here?{' '}
                  <button
                    type="button"
                    className="link"
                    onClick={() => switchMode('signup')}
                  >
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    className="link"
                    onClick={() => switchMode('login')}
                  >
                    Log in
                  </button>
                </>
              )}
            </p>
          </div>

          <p
            className="muted"
            style={{ textAlign: 'center', fontSize: '0.8rem', marginTop: '0.85rem' }}
          >
            For learning and self-reflection. Not therapy or a medical diagnosis.
          </p>
        </div>
      </div>
    </div>
  );
}
