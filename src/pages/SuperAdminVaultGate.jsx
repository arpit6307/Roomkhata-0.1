import { useEffect, useState } from 'react';
import {
  AlertIcon,
  CheckIcon,
  CopyIcon,
  FingerprintIcon,
  KeyIcon,
  LockIcon,
  ShieldIcon,
  UnlockIcon,
} from '../components/Icons.jsx';
import { loginWithEmail, loginWithGoogleAccount } from '../firebase/config.js';
import {
  callVaultApi,
  clearStoredVaultToken,
  setStoredVaultToken,
} from '../firebase/superAdmin.js';
import { isPasskeySupported, verifyFounderPasskey } from '../utils/webauthnClient.js';

export default function SuperAdminVaultGate({
  firebaseUser,
  onUnlocked,
  onExitStealth,
}) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [vaultStatus, setVaultStatus] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [trustDevice, setTrustDevice] = useState(true);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Rotating Google Authenticator TOTP state
  const [totpCode, setTotpCode] = useState('');
  const [setupQr, setSetupQr] = useState(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [pin, setPin] = useState('');
  const [mode, setMode] = useState('totp'); // 'totp_setup' | 'totp' | 'passkey' | 'pin'

  const passkeyAvailableOnBrowser = isPasskeySupported();

  const refreshVaultStatus = async () => {
    if (!firebaseUser || firebaseUser.isAnonymous) {
      setVaultStatus(null);
      setStatusLoading(false);
      return;
    }
    setStatusLoading(true);
    setError('');
    try {
      const res = await callVaultApi('status', { method: 'GET', includeVaultToken: false });
      setVaultStatus(res);
      if (res.hasTotp) {
        setMode(res.hasPasskey && passkeyAvailableOnBrowser ? 'passkey' : 'totp');
      } else {
        setMode('totp_setup');
        const qrRes = await callVaultApi('gate-totp-setup', {
          method: 'POST',
          body: {},
          includeVaultToken: false,
        }).catch(() => null);
        if (qrRes?.qrDataUrl) setSetupQr(qrRes);
      }
    } catch (err) {
      setVaultStatus(null);
      setError(err?.message || 'Access denied.');
    } finally {
      setStatusLoading(false);
    }
  };

  useEffect(() => {
    refreshVaultStatus();
  }, [firebaseUser?.uid]);

  const finalizeUnlock = async (res) => {
    setStoredVaultToken(res.vaultToken, res.expiresInMs, Boolean(res.persistent ?? trustDevice));
    await firebaseUser?.getIdToken?.(true).catch(() => {});
    onUnlocked?.(res);
  };

  const handleGoogleFounderSignIn = async () => {
    setError('');
    setBusy(true);
    try {
      await loginWithGoogleAccount();
      await refreshVaultStatus();
    } catch (err) {
      setError(err?.message || 'Google Sign-In failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleFounderSignIn = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await loginWithEmail(email, password);
      await refreshVaultStatus();
    } catch (err) {
      setError(err?.message || 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmSetupTotp = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await callVaultApi('gate-totp-confirm', {
        method: 'POST',
        body: { code: totpCode, secret: setupQr?.secret, trustDevice },
        includeVaultToken: false,
      });
      await finalizeUnlock(res);
    } catch (err) {
      setError(err?.message || '6-digit code mismatch. Check Google Authenticator time & retry.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockWithTotpOrPin = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await callVaultApi('unlock-credentials', {
        method: 'POST',
        body: { totpCode, pin, trustDevice },
        includeVaultToken: false,
      });
      await finalizeUnlock(res);
    } catch (err) {
      setError(err?.message || 'Incorrect 6-digit Authenticator OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleOneTapPasskeyUnlock = async () => {
    setError('');
    setBusy(true);
    try {
      const chalRes = await callVaultApi('passkey-challenge', {
        method: 'POST',
        body: {},
        includeVaultToken: false,
      });
      const assertion = await verifyFounderPasskey({
        challenge: chalRes.challenge,
        allowCredentialIds: chalRes.allowCredentialIds || [],
      });
      const verifyRes = await callVaultApi('passkey-verify', {
        method: 'POST',
        body: { ...assertion, trustDevice },
        includeVaultToken: false,
      });
      await finalizeUnlock(verifyRes);
    } catch (err) {
      setError(err?.message || 'Biometric unlock failed. Enter 6-digit Authenticator OTP instead.');
      setMode('totp');
    } finally {
      setBusy(false);
    }
  };

  const layer1Ok = Boolean(firebaseUser && !firebaseUser.isAnonymous && vaultStatus);
  const layer2Ok = Boolean(vaultStatus?.hasTotp);
  const layer3Ok = Boolean(vaultStatus?.hasPasskey);

  return (
    <div
      className="min-vh-100 d-flex flex-column align-items-center justify-content-center px-3 py-4"
      style={{
        background: 'radial-gradient(circle at 20% 10%, rgba(99, 102, 241, 0.2), transparent 45%), #0B0F17',
        color: '#F8FAFC',
      }}
    >
      <div
        className="w-100 rounded-4 p-3 p-sm-4 p-md-5 shadow-lg"
        style={{
          maxWidth: 480,
          backgroundColor: 'rgba(18, 24, 38, 0.94)',
          border: '1px solid rgba(148, 163, 184, 0.2)',
          backdropFilter: 'blur(18px)',
        }}
      >
        <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
          <div className="d-flex align-items-start gap-2 min-w-0 flex-grow-1">
            <div
              className="rounded-3 d-grid flex-shrink-0"
              style={{
                width: 40,
                height: 40,
                placeItems: 'center',
                background: 'linear-gradient(135deg, #4F46E5, #22C55E)',
              }}
            >
              <ShieldIcon size={20} className="text-white" />
            </div>
            <div className="min-w-0">
              <div className="fw-bold text-white lh-sm" style={{ fontSize: '0.96rem', letterSpacing: '0.01em' }}>
                Founder Auth Vault
              </div>
              <small style={{ color: '#94A3B8', fontSize: '0.72rem' }} className="d-block">
                Identity + 30s Rotating Google OTP
              </small>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary flex-shrink-0"
            style={{ color: '#CBD5E1', borderColor: 'rgba(148,163,184,0.3)' }}
            onClick={() => {
              clearStoredVaultToken();
              onExitStealth?.();
            }}
          >
            Back
          </button>
        </div>

        {/* Security Pipeline Chips */}
        <div className="row g-2 mb-3 text-center" style={{ fontSize: '0.68rem' }}>
          {[
            { num: 'L1', label: 'Founder', ok: layer1Ok },
            { num: 'L2', label: '2FA OTP', ok: layer2Ok },
            { num: 'L3', label: 'Passkey', ok: layer3Ok },
          ].map((step) => (
            <div key={step.num} className="col-4">
              <div
                className="p-2 rounded-3 border"
                style={{
                  backgroundColor: step.ok ? 'rgba(34, 197, 94, 0.14)' : 'rgba(30, 41, 59, 0.5)',
                  borderColor: step.ok ? 'rgba(34, 197, 94, 0.45)' : 'rgba(148, 163, 184, 0.18)',
                  color: step.ok ? '#86EFAC' : '#94A3B8',
                }}
              >
                <div className="fw-bold d-flex align-items-center justify-content-center gap-1">
                  {step.ok && <CheckIcon size={11} />}
                  <span>{step.num}</span>
                </div>
                <div className="text-truncate">{step.label}</div>
              </div>
            </div>
          ))}
        </div>

        {error && (
          <div className="alert alert-danger py-2 small d-flex align-items-start gap-2 mb-3">
            <AlertIcon size={16} className="flex-shrink-0 mt-1" />
            <span>{error}</span>
          </div>
        )}

        {statusLoading ? (
          <div className="text-center py-4">
            <div className="spinner-border text-primary mb-2" role="status" />
            <div className="small" style={{ color: '#94A3B8' }}>
              Checking Google Authenticator vault...
            </div>
          </div>
        ) : !firebaseUser || firebaseUser.isAnonymous ? (
          <div className="d-flex flex-column gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleFounderSignIn}
              className="btn btn-light fw-bold w-100 rk-btn-touch d-flex align-items-center justify-content-center gap-2"
            >
              <span>{busy ? 'Opening Google...' : '1-Tap Google Founder Login'}</span>
            </button>
            <div className="d-flex align-items-center gap-2">
              <div className="flex-grow-1 border-top border-secondary border-opacity-50" />
              <small style={{ color: '#94A3B8', fontSize: '0.7rem' }}>OR EMAIL SIGN IN</small>
              <div className="flex-grow-1 border-top border-secondary border-opacity-50" />
            </div>
            <form onSubmit={handleFounderSignIn} className="d-flex flex-column gap-2">
              <input
                type="email"
                required
                className="form-control bg-dark text-white border-secondary"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Founder email"
              />
              <input
                type="password"
                required
                className="form-control bg-dark text-white border-secondary"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
              />
              <button type="submit" disabled={busy} className="btn btn-primary w-100 rk-btn-touch fw-bold mt-1">
                {busy ? 'Authenticating...' : 'Verify Account'}
              </button>
            </form>
          </div>
        ) : !vaultStatus ? (
          <div className="text-center py-3 d-flex flex-column gap-3">
            <LockIcon size={36} className="mx-auto text-danger" />
            <div className="small" style={{ color: '#CBD5E1' }}>
              Signed in as <strong>{firebaseUser.email}</strong>, which is not the authorized Founder account.
            </div>
            <button type="button" className="btn btn-outline-light" onClick={onExitStealth}>
              Return to RoomKhata
            </button>
          </div>
        ) : mode === 'totp_setup' ? (
          <form onSubmit={handleConfirmSetupTotp} className="d-flex flex-column gap-3">
            <div
              className="p-3 rounded-3 small"
              style={{ backgroundColor: 'rgba(34, 197, 94, 0.12)', border: '1px solid rgba(34, 197, 94, 0.35)', color: '#86EFAC' }}
            >
              <strong>Connect Google Authenticator (Every 30s Rotating OTP):</strong> Scan this QR code in your phone&apos;s Google Authenticator app once, then enter the 6-digit code below.
            </div>

            {setupQr && (
              <div className="rk-god-sub p-3 rounded-3 d-flex flex-column flex-sm-row align-items-center gap-3">
                <img
                  src={setupQr.qrDataUrl}
                  alt="Scan in Google Authenticator"
                  className="rounded-3 bg-white p-2 flex-shrink-0"
                  style={{ width: 150, height: 150 }}
                />
                <div className="min-w-0 text-center text-sm-start">
                  <div className="small fw-bold text-white mb-1">Can&apos;t scan QR?</div>
                  <div className="small rk-god-muted mb-2" style={{ fontSize: '0.73rem' }}>
                    Copy secret key into Google Authenticator (&ldquo;Enter setup key&rdquo;):
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(setupQr.secret);
                      setCopiedSecret(true);
                      setTimeout(() => setCopiedSecret(false), 1800);
                    }}
                    className="btn btn-sm btn-outline-info d-inline-flex align-items-center gap-1"
                  >
                    {copiedSecret ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                    <span className="tabular-nums">{copiedSecret ? 'Copied!' : setupQr.secret}</span>
                  </button>
                </div>
              </div>
            )}

            <div>
              <label className="form-label small fw-semibold mb-1" style={{ color: '#CBD5E1' }}>
                Enter 6-Digit Rotating OTP from Google Authenticator
              </label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                maxLength={6}
                pattern="\d{6}"
                className="form-control form-control-lg text-center bg-dark text-white border-secondary tabular-nums fw-bold"
                style={{ letterSpacing: '0.35em' }}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="••••••"
                autoFocus
              />
            </div>

            <div className="form-check small">
              <input
                id="rk-trust-dev-totp-setup"
                type="checkbox"
                className="form-check-input"
                checked={trustDevice}
                onChange={(e) => setTrustDevice(e.target.checked)}
              />
              <label className="form-check-label" htmlFor="rk-trust-dev-totp-setup" style={{ color: '#CBD5E1' }}>
                Keep unlocked on this Trusted Device (24h)
              </label>
            </div>

            <button
              type="submit"
              disabled={busy || totpCode.length !== 6}
              className="btn rk-btn-touch w-100 fw-bold text-dark d-flex align-items-center justify-content-center gap-2"
              style={{ backgroundColor: '#22C55E' }}
            >
              <UnlockIcon size={18} />
              <span>{busy ? 'Activating Google Auth...' : 'Activate OTP & Enter God Console'}</span>
            </button>
          </form>
        ) : (
          <div className="d-flex flex-column gap-3">
            <div className="rk-god-sub p-2 px-3 rounded-3 d-flex flex-column flex-sm-row justify-content-sm-between align-items-sm-center gap-1 small overflow-hidden">
              <span className="flex-shrink-0" style={{ color: '#94A3B8', fontSize: '0.72rem' }}>
                Verified Founder
              </span>
              <strong className="text-white text-truncate" style={{ minWidth: 0 }}>
                {vaultStatus.founderEmail}
              </strong>
            </div>

            {vaultStatus.hasPasskey && (
              <div className="d-flex gap-2">
                <button
                  type="button"
                  onClick={() => setMode('totp')}
                  className={`btn btn-sm flex-fill ${mode === 'totp' ? 'btn-primary' : 'btn-outline-secondary text-light'}`}
                >
                  Google Auth OTP
                </button>
                <button
                  type="button"
                  onClick={() => setMode('passkey')}
                  className={`btn btn-sm flex-fill ${mode === 'passkey' ? 'btn-primary' : 'btn-outline-secondary text-light'}`}
                >
                  1-Tap Passkey
                </button>
              </div>
            )}

            {mode === 'passkey' && vaultStatus.hasPasskey ? (
              <div className="text-center py-2 d-flex flex-column gap-3">
                <button
                  type="button"
                  disabled={busy || !passkeyAvailableOnBrowser}
                  onClick={handleOneTapPasskeyUnlock}
                  className="btn rk-btn-touch w-100 fw-bold d-flex align-items-center justify-content-center gap-2 text-dark shadow"
                  style={{ background: 'linear-gradient(135deg, #22C55E, #10B981)', fontSize: '1rem' }}
                >
                  <FingerprintIcon size={22} />
                  <span>{busy ? 'Verifying Biometrics...' : '1-Tap Biometric Unlock'}</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleUnlockWithTotpOrPin} className="d-flex flex-column gap-3">
                {vaultStatus.hasTotp ? (
                  <div>
                    <label className="form-label small fw-semibold mb-1 d-flex align-items-center gap-1" style={{ color: '#CBD5E1' }}>
                      <KeyIcon size={14} className="text-success" /> Google Authenticator Rotating OTP (6 Digits)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      maxLength={6}
                      pattern="\d{6}"
                      className="form-control form-control-lg text-center bg-dark text-white border-secondary tabular-nums fw-bold"
                      style={{ letterSpacing: '0.35em' }}
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="••••••"
                      autoFocus
                    />
                  </div>
                ) : (
                  <div>
                    <label className="form-label small fw-semibold mb-1" style={{ color: '#CBD5E1' }}>
                      Vault PIN
                    </label>
                    <input
                      type="password"
                      required
                      className="form-control bg-dark text-white border-secondary"
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                    />
                  </div>
                )}

                <div className="form-check small">
                  <input
                    id="rk-trust-dev-pin"
                    type="checkbox"
                    className="form-check-input"
                    checked={trustDevice}
                    onChange={(e) => setTrustDevice(e.target.checked)}
                  />
                  <label className="form-check-label" htmlFor="rk-trust-dev-pin" style={{ color: '#CBD5E1' }}>
                    Keep unlocked on this Trusted Device (24h)
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="btn rk-btn-touch w-100 fw-bold d-flex align-items-center justify-content-center gap-2 text-dark"
                  style={{ backgroundColor: '#22C55E' }}
                >
                  <UnlockIcon size={18} />
                  <span>{busy ? 'Verifying OTP...' : 'Verify OTP & Unlock'}</span>
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
