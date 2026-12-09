import { useEffect, useState } from 'react';
import {
  CheckIcon,
  CopyIcon,
  FingerprintIcon,
  KeyIcon,
  LockIcon,
  MegaphoneIcon,
  PlusIcon,
  QrIcon,
  ShieldIcon,
  TrashIcon,
  UploadIcon,
} from '../Icons.jsx';
import PromoBannerRenderer from '../PromoBannerRenderer.jsx';
import { uploadDpToCloudinary } from '../../firebase/config.js';
import { callVaultApi } from '../../firebase/superAdmin.js';
import { enrollFounderPasskey, isPasskeySupported } from '../../utils/webauthnClient.js';

export function GodPostersTab({ campaigns = [], onSaveCampaigns, onArchivePoster }) {
  const [drafts, setDrafts] = useState(campaigns);
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    setDrafts(campaigns);
  }, [campaigns]);

  const handleAddPoster = () => {
    const newItem = {
      id: `camp_${Date.now()}`,
      title: 'Diwali Launch Offer — Pro @ 50% OFF',
      subtitle: 'Unlock Room Head control, unlimited roommates & analytics.',
      badge: 'LIMITED OFFER',
      placement: 'hero_poster',
      audience: 'free',
      theme: 'indigo',
      couponCode: 'LAUNCH50',
      ctaLabel: 'Claim Deal Now',
      ctaUrl: '',
      imageUrl: '',
      active: true,
    };
    setDrafts((prev) => [newItem, ...prev]);
  };

  const updateItem = (id, field, val) => {
    setDrafts((prev) => prev.map((c) => (c.id === id ? { ...c, [field]: val } : c)));
  };

  const handleUploadPosterImage = async (id, file) => {
    if (!file) return;
    setUploadingId(id);
    try {
      const url = await uploadDpToCloudinary(file);
      updateItem(id, 'imageUrl', url);
    } finally {
      setUploadingId('');
    }
  };

  const handlePublish = async () => {
    setSaving(true);
    try {
      await onSaveCampaigns?.({ items: drafts });
      setSavedMsg('Posters & Banners published live to all RoomKhata users!');
      setTimeout(() => setSavedMsg(''), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      {savedMsg && <div className="alert alert-success py-2 small mb-0">{savedMsg}</div>}

      <div className="rk-god-card p-3 p-md-4 d-flex flex-column gap-3">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
          <div className="rk-god-card-head">
            <span className="rk-god-icon-badge amber">
              <MegaphoneIcon size={18} />
            </span>
            <div className="min-w-0">
              <h5 className="mb-0 fw-bold text-white">Global Promo Posters &amp; Banners</h5>
              <small className="rk-god-muted d-block mt-1">
                Launch festive banners, coupon ribbons, and pop-ups shown live on target accounts.
              </small>
            </div>
          </div>
          <div className="d-flex gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={handleAddPoster}
              className="btn btn-sm btn-outline-light d-inline-flex align-items-center justify-content-center gap-1 flex-fill flex-md-grow-0"
            >
              <PlusIcon size={14} /> New Poster
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handlePublish}
              className="btn btn-sm btn-success fw-bold px-3 d-inline-flex align-items-center justify-content-center gap-1 flex-fill flex-md-grow-0"
            >
              <CheckIcon size={15} />
              <span>{saving ? 'Publishing...' : 'Publish All Live'}</span>
            </button>
          </div>
        </div>

        {drafts.length === 0 ? (
          <div className="rk-god-sub p-4 text-center small rk-god-muted">
            No active banners yet. Click <strong>New Poster</strong> to launch a special discount banner across RoomKhata!
          </div>
        ) : (
          <div className="d-flex flex-column gap-4">
            {drafts.map((c) => (
              <div key={c.id} className="rk-god-sub p-3 rounded-4 d-flex flex-column gap-3">
                <div className="row g-2">
                  <div className="col-12 col-md-6">
                    <label className="small rk-god-muted" style={{ fontSize: '0.7rem' }}>Banner Title</label>
                    <input
                      type="text"
                      className="form-control form-control-sm bg-dark text-white border-secondary fw-bold"
                      value={c.title}
                      onChange={(e) => updateItem(c.id, 'title', e.target.value)}
                    />
                  </div>
                  <div className="col-12 col-sm-6 col-md-3">
                    <label className="small rk-god-muted" style={{ fontSize: '0.7rem' }}>Placement</label>
                    <select
                      className="form-select form-select-sm bg-dark text-white border-secondary"
                      value={c.placement || 'hero_poster'}
                      onChange={(e) => updateItem(c.id, 'placement', e.target.value)}
                    >
                      <option value="hero_poster">Dashboard Poster Card</option>
                      <option value="ribbon">Top Announcement Ribbon</option>
                      <option value="popup">Pop-Up Festive Modal</option>
                    </select>
                  </div>
                  <div className="col-12 col-sm-6 col-md-3">
                    <label className="small rk-god-muted" style={{ fontSize: '0.7rem' }}>Target Audience</label>
                    <select
                      className="form-select form-select-sm bg-dark text-white border-secondary"
                      value={c.audience || 'all'}
                      onChange={(e) => updateItem(c.id, 'audience', e.target.value)}
                    >
                      <option value="all">All Users</option>
                      <option value="free">Free Users Only</option>
                      <option value="admins">Room Heads Only</option>
                      <option value="pro">Pro Users Only</option>
                    </select>
                  </div>

                  <div className="col-12 col-md-6">
                    <label className="small rk-god-muted" style={{ fontSize: '0.7rem' }}>Subtitle / Offer Copy</label>
                    <input
                      type="text"
                      className="form-control form-control-sm bg-dark text-white border-secondary"
                      value={c.subtitle || ''}
                      onChange={(e) => updateItem(c.id, 'subtitle', e.target.value)}
                    />
                  </div>
                  <div className="col-12 col-sm-4 col-md-2">
                    <label className="small rk-god-muted" style={{ fontSize: '0.7rem' }}>Theme</label>
                    <select
                      className="form-select form-select-sm bg-dark text-white border-secondary"
                      value={c.theme || 'indigo'}
                      onChange={(e) => updateItem(c.id, 'theme', e.target.value)}
                    >
                      <option value="indigo">Indigo</option>
                      <option value="emerald">Emerald</option>
                      <option value="gold">Gold VIP</option>
                      <option value="obsidian">Obsidian</option>
                      <option value="crimson">Crimson</option>
                    </select>
                  </div>
                  <div className="col-6 col-sm-4 col-md-2">
                    <label className="small rk-god-muted" style={{ fontSize: '0.7rem' }}>Badge</label>
                    <input
                      type="text"
                      className="form-control form-control-sm bg-dark text-white border-secondary"
                      value={c.badge || ''}
                      onChange={(e) => updateItem(c.id, 'badge', e.target.value)}
                    />
                  </div>
                  <div className="col-6 col-sm-4 col-md-2">
                    <label className="small rk-god-muted" style={{ fontSize: '0.7rem' }}>Coupon</label>
                    <input
                      type="text"
                      className="form-control form-control-sm bg-dark text-white border-secondary text-uppercase"
                      value={c.couponCode || ''}
                      onChange={(e) => updateItem(c.id, 'couponCode', e.target.value.toUpperCase())}
                    />
                  </div>

                  <div className="col-12 col-md-4">
                    <label className="small rk-god-muted" style={{ fontSize: '0.7rem' }}>CTA Button Label</label>
                    <input
                      type="text"
                      className="form-control form-control-sm bg-dark text-white border-secondary"
                      value={c.ctaLabel || ''}
                      onChange={(e) => updateItem(c.id, 'ctaLabel', e.target.value)}
                    />
                  </div>
                  <div className="col-12 col-md-8 d-flex align-items-end gap-2">
                    <div className="flex-grow-1">
                      <label className="small rk-god-muted" style={{ fontSize: '0.7rem' }}>Optional Poster Image URL</label>
                      <input
                        type="url"
                        className="form-control form-control-sm bg-dark text-white border-secondary"
                        placeholder="Paste image URL or upload"
                        value={c.imageUrl || ''}
                        onChange={(e) => updateItem(c.id, 'imageUrl', e.target.value)}
                      />
                    </div>
                    <label className="btn btn-sm btn-outline-info d-inline-flex align-items-center gap-1 mb-0 cursor-pointer flex-shrink-0">
                      <UploadIcon size={14} />
                      <span>{uploadingId === c.id ? 'Uploading...' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="d-none"
                        onChange={(e) => handleUploadPosterImage(c.id, e.target.files?.[0])}
                      />
                    </label>
                  </div>
                </div>

                {/* Live Preview */}
                {c.placement !== 'popup' && (
                  <div className="p-2 rounded-3 border border-secondary border-opacity-25">
                    <small className="rk-god-muted d-block mb-2" style={{ fontSize: '0.68rem' }}>
                      LIVE PREVIEW ({c.placement?.toUpperCase()})
                    </small>
                    <PromoBannerRenderer
                      campaigns={[{ ...c, active: true, audience: 'all' }]}
                      onClaimOffer={() => {}}
                    />
                  </div>
                )}

                <div className="d-flex justify-content-between align-items-center">
                  <button
                    type="button"
                    onClick={() => updateItem(c.id, 'active', !(c.active !== false))}
                    className={`btn btn-sm ${c.active !== false ? 'btn-success' : 'btn-outline-secondary text-light'}`}
                  >
                    {c.active !== false ? 'Live Active' : 'Paused Draft'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onArchivePoster?.(c);
                      setDrafts((prev) => prev.filter((item) => item.id !== c.id));
                    }}
                    className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1"
                  >
                    <TrashIcon size={13} /> Move to Trash
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function GodVaultAndPayoutTab({
  payoutConfig = {},
  vaultStatus = {},
  privateAudit = [],
  onSavePayoutConfig,
  onRefreshStatus,
}) {
  const [form, setForm] = useState({
    merchantUpiId: payoutConfig.merchantUpiId || '',
    brandName: payoutConfig.brandName || 'RoomKhata',
    webhookSecret: payoutConfig.webhookSecret || '',
    autoGraceMinutes: Number(payoutConfig.autoGraceMinutes || 0),
    supportContact: payoutConfig.supportContact || '',
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Security states
  const [totpSetup, setTotpSetup] = useState(null);
  const [totpConfirmCode, setTotpConfirmCode] = useState('');
  const [newPin, setNewPin] = useState('');
  const [copiedSecret, setCopiedSecret] = useState(false);

  useEffect(() => {
    setForm({
      merchantUpiId: payoutConfig.merchantUpiId || '',
      brandName: payoutConfig.brandName || 'RoomKhata',
      webhookSecret: payoutConfig.webhookSecret || '',
      autoGraceMinutes: Number(payoutConfig.autoGraceMinutes || 0),
      supportContact: payoutConfig.supportContact || '',
    });
  }, [payoutConfig]);

  const handleSavePayout = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      await onSavePayoutConfig?.(form);
      setMsg('Branded Payout Config saved inside private Vault (hidden from client JS).');
    } catch (e2) {
      setErr(e2?.message || 'Failed to save payout config.');
    } finally {
      setBusy(false);
    }
  };

  const handleEnrollPasskey = async () => {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const chal = await callVaultApi('passkey-challenge');
      const cred = await enrollFounderPasskey({
        challenge: chal.challenge,
        userId: chal.userId,
        userName: chal.userName,
        deviceLabel: `${navigator.platform || 'Device'} Passkey`,
      });
      await callVaultApi('passkey-register', { body: cred });
      setMsg('Biometric Hardware Passkey enrolled! Next login takes 1 tap.');
      onRefreshStatus?.();
    } catch (e2) {
      setErr(e2?.message || 'Passkey enrollment cancelled or unsupported on current origin.');
    } finally {
      setBusy(false);
    }
  };

  const handleStartTotp = async () => {
    setBusy(true);
    setErr('');
    try {
      const res = await callVaultApi('totp-setup');
      setTotpSetup(res);
    } catch (e2) {
      setErr(e2?.message || 'Unable to generate 2FA QR.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmTotp = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await callVaultApi('totp-confirm', {
        body: { code: totpConfirmCode, secret: totpSetup?.secret },
      });
      setTotpSetup(null);
      setTotpConfirmCode('');
      setMsg('Google Authenticator 2FA activated across Vault!');
      onRefreshStatus?.();
    } catch (e2) {
      setErr(e2?.message || 'Invalid 6-digit code.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdatePin = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await callVaultApi('pin-update', { body: { newPin } });
      setNewPin('');
      setMsg('Master Vault PIN rotated cleanly.');
    } catch (e2) {
      setErr(e2?.message || 'PIN update failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="d-flex flex-column gap-4">
      {msg && <div className="alert alert-success py-2 small mb-0">{msg}</div>}
      {err && <div className="alert alert-danger py-2 small mb-0">{err}</div>}

      {/* 1. Direct Bank Payout Config (Privacy Masked VPA + Auto Webhook) */}
      <form onSubmit={handleSavePayout} className="rk-god-card p-3 p-md-4 d-flex flex-column gap-3">
        <div className="rk-god-card-head">
          <span className="rk-god-icon-badge emerald">
            <QrIcon size={18} />
          </span>
          <div className="min-w-0">
            <h5 className="mb-0 fw-bold text-white">Direct Bank Branded Payout Config</h5>
            <small className="rk-god-muted d-block mt-1">
              Use a Business VPA registered as <strong>RoomKhata</strong> so payers see the brand name &amp; funds settle straight to bank at 0% MDR.
            </small>
          </div>
        </div>

        <div className="row g-3">
          <div className="col-12 col-md-5">
            <label className="form-label small rk-god-muted mb-1">Merchant / Brand VPA (Server-Only)</label>
            <input
              type="text"
              className="form-control bg-dark text-white border-secondary fw-semibold"
              placeholder="e.g. roomkhata@paytm or merchant@ybl"
              value={form.merchantUpiId}
              onChange={(e) => setForm((f) => ({ ...f, merchantUpiId: e.target.value }))}
            />
          </div>
          <div className="col-12 col-md-4">
            <label className="form-label small rk-god-muted mb-1">Payee Brand Name Shown</label>
            <input
              type="text"
              className="form-control bg-dark text-white border-secondary"
              placeholder="RoomKhata"
              value={form.brandName}
              onChange={(e) => setForm((f) => ({ ...f, brandName: e.target.value }))}
            />
          </div>
          <div className="col-12 col-md-3">
            <label className="form-label small rk-god-muted mb-1">Provisional Grace (Mins)</label>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              max="120"
              className="form-control bg-dark text-white border-secondary tabular-nums"
              value={form.autoGraceMinutes}
              onChange={(e) => setForm((f) => ({ ...f, autoGraceMinutes: Number(e.target.value || 0) }))}
            />
          </div>
        </div>

        <div className="rk-god-sub p-3 rounded-3 d-flex flex-column gap-2">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div>
              <div className="fw-bold small">Bank Auto-Verify Webhook HMAC Secret</div>
              <small className="rk-god-muted" style={{ fontSize: '0.73rem' }}>
                Endpoint: <code>POST /api/webhook-bank</code> with header <code>x-roomkhata-signature</code> (HMAC-SHA256 hex)
              </small>
            </div>
            {form.webhookSecret && (
              <button
                type="button"
                className="btn btn-sm btn-outline-info d-inline-flex align-items-center gap-1"
                onClick={async () => {
                  await navigator.clipboard.writeText(form.webhookSecret);
                  setCopiedSecret(true);
                  setTimeout(() => setCopiedSecret(false), 1800);
                }}
              >
                <CopyIcon size={13} />
                <span>{copiedSecret ? 'Copied!' : 'Copy Secret'}</span>
              </button>
            )}
          </div>
          <input
            type="text"
            className="form-control form-control-sm bg-dark text-info border-secondary tabular-nums"
            placeholder="Leave blank to auto-generate strong 48-char webhook key on Save"
            value={form.webhookSecret}
            onChange={(e) => setForm((f) => ({ ...f, webhookSecret: e.target.value }))}
          />
        </div>

        <button type="submit" disabled={busy} className="btn btn-success fw-bold rk-btn-touch align-self-start px-4">
          {busy ? 'Saving...' : 'Save Private Payout Config'}
        </button>
      </form>

      {/* 2. Multi-Layer Security Hardening Controls */}
      <div className="row g-3">
        <div className="col-12 col-lg-6">
          <div className="rk-god-card p-3 p-md-4 h-100 d-flex flex-column gap-3">
            <div className="rk-god-card-head">
              <span className="rk-god-icon-badge emerald">
                <FingerprintIcon size={18} />
              </span>
              <div className="min-w-0">
                <h6 className="mb-0 fw-bold text-white">1-Tap Biometric Passkey</h6>
                <small className="rk-god-muted d-block mt-1">
                  Enrolled devices: <strong className="text-white">{vaultStatus?.passkeyCount || 0}</strong> • TouchID / FaceID / Windows Hello
                </small>
              </div>
            </div>
            <button
              type="button"
              disabled={busy || !isPasskeySupported()}
              onClick={handleEnrollPasskey}
              className="btn btn-primary rk-btn-touch d-inline-flex align-items-center justify-content-center gap-2"
            >
              <FingerprintIcon size={18} />
              <span>
                {isPasskeySupported()
                  ? 'Enroll Passkey on This Device'
                  : 'Open over HTTPS or localhost to Enroll Passkey'}
              </span>
            </button>

            <form onSubmit={handleUpdatePin} className="d-flex gap-2 mt-auto pt-2 border-top border-secondary border-opacity-25">
              <input
                type="password"
                minLength={4}
                required
                className="form-control form-control-sm bg-dark text-white border-secondary"
                placeholder="Rotate Master Vault PIN..."
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
              />
              <button type="submit" disabled={busy} className="btn btn-sm btn-outline-light flex-shrink-0">
                <KeyIcon size={13} /> Update PIN
              </button>
            </form>
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="rk-god-card p-3 p-md-4 h-100 d-flex flex-column gap-3">
            <div className="rk-god-card-head">
              <span className="rk-god-icon-badge">
                <ShieldIcon size={18} />
              </span>
              <div className="min-w-0">
                <h6 className="mb-0 fw-bold text-white">Google Authenticator 2FA (TOTP)</h6>
                <small className="rk-god-muted d-block mt-1">
                  Status:{' '}
                  <strong className={vaultStatus?.hasTotp ? 'text-success' : 'text-warning'}>
                    {vaultStatus?.hasTotp ? 'ACTIVE & ENFORCED' : 'Not Configured Yet'}
                  </strong>
                </small>
              </div>
            </div>

            {totpSetup ? (
              <form onSubmit={handleConfirmTotp} className="d-flex flex-column gap-2">
                <div className="d-flex align-items-center gap-3">
                  <img
                    src={totpSetup.qrDataUrl}
                    alt="Scan in Authenticator App"
                    className="rounded-3 bg-white p-1"
                    style={{ width: 120, height: 120 }}
                  />
                  <div className="small min-w-0">
                    <div className="rk-god-muted">Scan QR or enter key:</div>
                    <code className="text-info d-block text-break">{totpSetup.secret}</code>
                  </div>
                </div>
                <div className="d-flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    className="form-control form-control-sm bg-dark text-white border-secondary tabular-nums fw-bold"
                    placeholder="Enter 6-digit code"
                    value={totpConfirmCode}
                    onChange={(e) => setTotpConfirmCode(e.target.value)}
                  />
                  <button type="submit" disabled={busy} className="btn btn-sm btn-success flex-shrink-0">
                    Verify &amp; Enable
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleStartTotp}
                className="btn btn-outline-info rk-btn-touch mt-auto"
              >
                {vaultStatus?.hasTotp ? 'Rotate Authenticator QR' : 'Setup Google Authenticator 2FA'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3. Private Ghost Mode Audit Trail (Invisible to Regular Users) */}
      <div className="rk-god-card p-3 p-md-4">
        <div className="rk-god-card-head mb-3">
          <span className="rk-god-icon-badge">
            <LockIcon size={16} />
          </span>
          <div className="min-w-0">
            <h6 className="mb-0 fw-bold text-white">Founder Private Ghost Audit Trail</h6>
            <small className="rk-god-muted d-block mt-1">
              Hidden from all room &amp; user logs (locked in <code>founder_private_audit</code>).
            </small>
          </div>
        </div>
        {privateAudit.length === 0 ? (
          <div className="rk-god-sub p-3 text-center small rk-god-muted">No private vault actions logged yet.</div>
        ) : (
          <div className="d-flex flex-column gap-2" style={{ maxHeight: 280, overflowY: 'auto' }}>
            {privateAudit.map((entry) => (
              <div
                key={entry.id}
                className="rk-god-sub p-2 px-3 rounded-3 d-flex flex-wrap justify-content-between align-items-center gap-2 small"
              >
                <div>
                  <span className="badge bg-primary me-2">{entry.action}</span>
                  <span className="text-white">{entry.note || entry.targetUid || entry.orderId || ''}</span>
                </div>
                <span className="rk-god-muted tabular-nums" style={{ fontSize: '0.7rem' }}>
                  {entry.createdAt ? new Date(entry.createdAt).toLocaleString('en-IN') : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
