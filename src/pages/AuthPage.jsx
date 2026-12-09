import { useEffect, useState } from 'react';
import {
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  MoonIcon,
  ShieldIcon,
  SunIcon,
} from '../components/Icons.jsx';
import BrandLogo from '../components/BrandLogo.jsx';
import { CreatorFooter } from '../components/Navbar.jsx';
import {
  loginWithEmail,
  loginWithGoogleAccount,
  registerNewRoomAdmin,
  upgradeAnonymousToAdmin,
} from '../firebase/config.js';
import {
  checkServerLoginLockStatus,
  reportSecurityLoginEvent,
} from '../firebase/superAdmin.js';
import {
  clearFailedLoginAttempts,
  formatLockoutDuration,
  getLoginLockStatus,
  recordFailedLoginAttempt,
} from '../utils/loginGuard.js';

export default function AuthPage({
  firebaseUser,
  localCycles,
  upiSettings,
  theme,
  onToggleTheme,
  onAuthSuccess,
  onSecretTrigger,
}) {
  const isAnonWithData = Boolean(
    firebaseUser?.isAnonymous &&
      (localCycles || []).some(
        (c) => (c.members || []).length > 0 || (c.expenses || []).length > 0 || Number(c.totalRent) > 0
      )
  );

  const [mode, setMode] = useState(isAnonWithData ? 'upgrade' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState(upiSettings?.displayName || '');
  const [roomName, setRoomName] = useState('My RoomKhata');
  const [upiId, setUpiId] = useState(upiSettings?.upiId || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lockState, setLockState] = useState(() => getLoginLockStatus(email));

  // Refresh lock countdown every second when locked & reconcile cloud Admin unlock
  useEffect(() => {
    const status = getLoginLockStatus(email);
    setLockState(status);

    let cancelled = false;
    if (mode === 'login' && email.includes('@')) {
      checkServerLoginLockStatus(email).then((srv) => {
        if (cancelled || !srv) return;
        if (!srv.locked && status.isLocked && srv.unlockedByAdmin) {
          clearFailedLoginAttempts(email);
          setLockState(getLoginLockStatus(email));
        } else if (srv.locked && !status.isLocked && srv.remainingMs > 0) {
          setLockState({
            isLocked: true,
            remainingMs: srv.remainingMs,
            attempts: srv.attempts || 3,
            remainingAttempts: 0,
          });
        }
      });
    }

    if (!status.isLocked) return () => { cancelled = true; };

    const timer = setInterval(() => {
      setLockState(getLoginLockStatus(email));
    }, 1000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [email, mode]);

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await loginWithGoogleAccount();
      clearFailedLoginAttempts(res?.user?.email || '');
      reportSecurityLoginEvent({ email: res?.user?.email, event: 'LOGIN_SUCCEEDED' });
      onAuthSuccess?.(res);
    } catch (err) {
      setError(err?.message || 'Google Sign-In cancelled or popup blocked.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'login') {
      const currentLock = getLoginLockStatus(email);
      setLockState(currentLock);
      if (currentLock.isLocked) {
        setError(
          `Account locked for 24 hours due to 3 wrong password attempts. Try again in ${formatLockoutDuration(
            currentLock.remainingMs
          )}.`
        );
        return;
      }
    }

    setLoading(true);
    try {
      let res;
      if (mode === 'upgrade') {
        res = await upgradeAnonymousToAdmin({
          email,
          password,
          displayName,
          roomName,
          upiId,
          localCycles,
        });
      } else if (mode === 'register') {
        res = await registerNewRoomAdmin({
          email,
          password,
          displayName,
          roomName,
          upiId,
        });
      } else {
        res = await loginWithEmail(email, password);
        clearFailedLoginAttempts(email);
        reportSecurityLoginEvent({ email, event: 'LOGIN_SUCCEEDED' });
      }
      onAuthSuccess?.(res);
    } catch (err) {
      if (mode === 'login') {
        const updated = recordFailedLoginAttempt(email);
        setLockState(updated);
        reportSecurityLoginEvent({
          email,
          attempts: updated.attempts,
          locked: updated.isLocked,
          lockedUntilMs: updated.isLocked ? Date.now() + updated.remainingMs : 0,
          event: updated.isLocked ? 'ACCOUNT_LOCKED_24H' : 'FAILED_PASSWORD',
        });
        if (updated.isLocked) {
          setError(
            `3 wrong password attempts! Login for ${email.trim()} is locked for 24 hours (${formatLockoutDuration(
              updated.remainingMs
            )}).`
          );
        } else {
          setError(
            `Incorrect email or password. ${updated.remainingAttempts} attempt(s) left before 24-hour lockout.`
          );
        }
      } else {
        setError(err?.message || 'Authentication failed. Please check details.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-vh-100 d-flex flex-column">
      {/* Minimal Sticky Top Bar with Logo + Theme Switch */}
      <header
        className="px-3 px-md-4 py-3 d-flex justify-content-between align-items-center w-100 border-bottom"
        style={{
          borderColor: 'var(--rk-border)',
          backgroundColor: 'var(--rk-surface)',
        }}
      >
        <div className="rk-shell w-100 d-flex justify-content-between align-items-center">
          <BrandLogo size={38} showSub />
          <button
            type="button"
            className="rk-topbar-btn"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {theme === 'light' ? <MoonIcon size={18} /> : <SunIcon size={18} />}
          </button>
        </div>
      </header>

      {/* Split Public SaaS Hero (Desktop) + Centered Auth Card (Mobile) */}
      <main className="flex-grow-1 d-flex align-items-center justify-content-center px-3 px-md-4 py-4 py-lg-5">
        <div className="w-100" style={{ maxWidth: '1040px' }}>
          <div className="row g-4 g-lg-5 align-items-center justify-content-center">
            {/* Value Proposition Column (Desktop >= 992px) */}
            <div className="col-12 col-lg-6 d-none d-lg-block">
              <div className="rk-auth-hero-panel p-4 p-xl-5 rounded-4 shadow-lg">
                <div
                  className="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill fw-semibold mb-3"
                  style={{
                    fontSize: '0.72rem',
                    letterSpacing: '0.06em',
                    backgroundColor: 'rgba(255, 255, 255, 0.16)',
                    color: '#FFFFFF',
                    border: '1px solid rgba(255, 255, 255, 0.28)',
                  }}
                >
                  <ShieldIcon size={13} />
                  <span>SHARED LIVING FINANCE</span>
                </div>

                <h1 className="h2 fw-bold mb-3 text-white" style={{ letterSpacing: '-0.025em', lineHeight: 1.2 }}>
                  Fair room rent, shared groceries &amp; instant UPI splits.
                </h1>

                <p className="mb-4" style={{ fontSize: '0.95rem', lineHeight: 1.6, color: 'rgba(255, 255, 255, 0.88)' }}>
                  Track monthly flat expenses, credit teammates directly when someone pays out-of-pocket,
                  and generate clean PDF statements with one click.
                </p>

                <div className="d-flex flex-column gap-3 mb-4">
                  {[
                    {
                      title: 'Smart Paid-By Accounting',
                      desc: 'Automatic credit offset when a roommate covers gas, Wi-Fi, or groceries.',
                    },
                    {
                      title: 'Live Room & Personal Ledgers',
                      desc: 'Separate your flat split from your private daily kharcha.',
                    },
                    {
                      title: '1-Click UPI QR & PDF Invoices',
                      desc: 'Exact settlement balances ready to scan and share on WhatsApp.',
                    },
                  ].map((item) => (
                    <div key={item.title} className="d-flex align-items-start gap-3">
                      <span
                        className="d-inline-flex align-items-center justify-content-center rounded-circle flex-shrink-0 mt-1"
                        style={{
                          width: 24,
                          height: 24,
                          backgroundColor: 'rgba(16, 185, 129, 0.24)',
                          color: '#A7F3D0',
                        }}
                      >
                        <CheckIcon size={13} />
                      </span>
                      <div>
                        <div className="fw-semibold small text-white">{item.title}</div>
                        <div style={{ fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.82)' }}>
                          {item.desc}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div
                  className="pt-3 d-flex justify-content-between align-items-center small fw-medium"
                  style={{
                    borderTop: '1px solid rgba(255, 255, 255, 0.22)',
                    color: 'rgba(255, 255, 255, 0.85)',
                  }}
                >
                  <span>Real-time Cloud Sync</span>
                  <span>Zero-Math Errors</span>
                  <span>PWA Ready</span>
                </div>
              </div>
            </div>

            {/* Auth Form Card */}
            <div className="col-12 col-lg-6 d-flex justify-content-center">
              <div className="rk-card overflow-hidden border shadow-lg w-100" style={{ maxWidth: '440px' }}>
                <div className="rk-modal-header-clean flex-column align-items-start gap-1 p-3 p-sm-4">
                  <div className="d-flex align-items-center gap-2 mb-2">
                    <span
                      className="d-inline-flex align-items-center justify-content-center rounded-3"
                      style={{
                        width: 32,
                        height: 32,
                        backgroundColor: 'var(--rk-brand-soft)',
                        color: 'var(--rk-brand)',
                      }}
                    >
                      <ShieldIcon size={17} />
                    </span>
                    <span className="rk-hud-title small fw-semibold" style={{ color: 'var(--rk-brand)' }}>
                      ROOMKHATA WORKSPACE
                    </span>
                  </div>
                  <h3 className="h4 mb-1 fw-bold">
                    {mode === 'upgrade'
                      ? 'Upgrade to Email Admin'
                      : mode === 'register'
                      ? 'Create Your Room'
                      : 'Welcome Back'}
                  </h3>
                  <p className="mb-0 small rk-muted">
                    {mode === 'upgrade'
                      ? 'Link your Email & Password to unlock multi-user access & keep all existing data.'
                      : mode === 'register'
                      ? 'Start a new shared flat ledger and invite your roommates.'
                      : 'Sign in with your Email & Password to access your room khata.'}
                  </p>
                </div>

                <div className="p-3 p-sm-4">
            {/* Mode Switcher Pills */}
            <div className="rk-segmented-pills mb-3">
              <button
                type="button"
                className={`nav-link flex-fill justify-content-center ${mode === 'login' ? 'active' : ''}`}
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                className={`nav-link flex-fill justify-content-center ${mode === 'register' ? 'active' : ''}`}
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
              >
                New Room
              </button>
              {isAnonWithData && (
                <button
                  type="button"
                  className={`nav-link flex-fill justify-content-center ${mode === 'upgrade' ? 'active' : ''}`}
                  onClick={() => {
                    setMode('upgrade');
                    setError('');
                  }}
                >
                  Upgrade Data
                </button>
              )}
            </div>

            {mode === 'upgrade' && (
              <div
                className="p-2 px-3 rounded-3 mb-3 small fw-medium"
                style={{
                  backgroundColor: 'var(--rk-mint-soft)',
                  color: 'var(--rk-mint)',
                  border: '1px solid var(--rk-mint)',
                }}
              >
                Your existing months, roommates &amp; bills will be safely migrated!
              </div>
            )}

            {/* 24-Hour Lockout Warning Banner */}
            {mode === 'login' && lockState.isLocked && (
              <div
                className="p-3 rounded-3 mb-3 small fw-semibold"
                style={{
                  backgroundColor: 'var(--rk-danger-soft)',
                  color: 'var(--rk-danger)',
                  border: '1px solid var(--rk-danger)',
                }}
              >
                <div>Login locked for 24 hours (3 wrong password attempts).</div>
                <div className="tabular-nums mt-1">
                  Retry in: {formatLockoutDuration(lockState.remainingMs)}
                </div>
              </div>
            )}

            {error && !(mode === 'login' && lockState.isLocked) && (
              <div className="alert alert-danger py-2 small mb-3">{error}</div>
            )}

            <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
              {(mode === 'upgrade' || mode === 'register') && (
                <>
                  <div className="row g-2">
                    <div className="col-6">
                      <label className="form-label small fw-semibold rk-muted mb-1">Room Name</label>
                      <input
                        type="text"
                        required
                        className="form-control"
                        placeholder="e.g., Flat 302"
                        value={roomName}
                        onChange={(e) => setRoomName(e.target.value)}
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold rk-muted mb-1">Your Name</label>
                      <input
                        type="text"
                        required
                        className="form-control"
                        placeholder="e.g., Arpit"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="form-label small fw-semibold rk-muted mb-1">
                      Admin UPI ID (Optional)
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g., arpit@okicici"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                    />
                  </div>
                </>
              )}

              <div>
                <label className="form-label small fw-semibold rk-muted mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  className="form-control"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div>
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <label className="form-label small fw-semibold rk-muted mb-0">Password</label>
                  {mode === 'login' && lockState.attempts > 0 && !lockState.isLocked && (
                    <small className="text-warning fw-semibold" style={{ fontSize: '0.72rem' }}>
                      {lockState.remainingAttempts} attempt(s) left
                    </small>
                  )}
                </div>
                <div className="input-group">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    className="form-control"
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary d-flex align-items-center"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || (mode === 'login' && lockState.isLocked)}
                className="btn rk-btn-brand w-100 rk-btn-touch mt-1"
              >
                {loading
                  ? 'Authenticating...'
                  : mode === 'upgrade'
                  ? 'Upgrade & Unlock RoomKhata'
                  : mode === 'register'
                  ? 'Create Room & Enter'
                  : 'Sign In'}
              </button>

              {mode !== 'upgrade' && (
                <>
                  <div className="d-flex align-items-center gap-2 my-1">
                    <div className="flex-grow-1 border-top" style={{ borderColor: 'var(--rk-border)' }} />
                    <small className="rk-muted" style={{ fontSize: '0.7rem' }}>OR</small>
                    <div className="flex-grow-1 border-top" style={{ borderColor: 'var(--rk-border)' }} />
                  </div>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleGoogleSignIn}
                    className="btn rk-btn-hud-outline w-100 rk-btn-touch d-flex align-items-center justify-content-center gap-2"
                  >
                    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3.01h3.88c2.27-2.09 3.58-5.17 3.58-8.84z" />
                      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3.01c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.11A12 12 0 0 0 12 24z" />
                      <path fill="#FBBC05" d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.61H1.27A12 12 0 0 0 0 12c0 1.94.46 3.78 1.27 5.39l4.01-3.11z" />
                      <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.61l4.01 3.11c.95-2.84 3.6-4.95 6.72-4.95z" />
                    </svg>
                    <span>Continue with Google</span>
                  </button>
                </>
              )}
            </form>
          </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <CreatorFooter lastSyncAt={Date.now()} syncState="synced" onSecretTrigger={onSecretTrigger} />
    </div>
  );
}
