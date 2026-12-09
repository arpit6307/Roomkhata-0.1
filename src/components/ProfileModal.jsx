import { useEffect, useRef, useState } from 'react';
import { adminSendPasswordReset, uploadDpToCloudinary } from '../firebase/config.js';
import { formatINR } from '../utils/calculateSplit.js';
import CustomSelect from './CustomSelect.jsx';
import SectionInfoButton from './SectionInfoButton.jsx';
import {
  CheckIcon,
  CopyIcon,
  CrownIcon,
  KeyIcon,
  LogOutIcon,
  ShieldIcon,
  TrashIcon,
  UserIcon,
} from './Icons.jsx';

export default function ProfileModal({
  isOpen,
  onClose,
  isAdmin,
  realIsAdmin,
  impersonatedMember,
  onSwitchMember,
  roomMembers = [],
  summary,
  firebaseUser,
  userProfile,
  roomMeta,
  upiSettings,
  onSaveProfile,
  onResetAllData,
  onLogout,
  showAdminHub = false,
  canRoomHeadRemoteEdit = true,
  onRequestUpgrade,
}) {
  const activeProfile = impersonatedMember || userProfile;

  const [displayName, setDisplayName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [upiId, setUpiId] = useState('');
  const [bioNote, setBioNote] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [whatsappReminders, setWhatsappReminders] = useState(true);
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [uploadingDp, setUploadingDp] = useState(false);
  const [dpError, setDpError] = useState('');

  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [copiedRoom, setCopiedRoom] = useState(false);
  const [copiedPayUpi, setCopiedPayUpi] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [selfResetStatus, setSelfResetStatus] = useState('');

  // Privileged Room Admin Switcher (strictly gated by showAdminHub)
  const memberAccounts = roomMembers.filter((m) => m.role === 'member');
  const [selectedSwitchUid, setSelectedSwitchUid] = useState('');
  const [resetStatus, setResetStatus] = useState('');
  const hasAdminControlAccess = Boolean(showAdminHub && isAdmin && !impersonatedMember);

  const fileRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setDisplayName(activeProfile?.displayName || (!impersonatedMember ? upiSettings?.displayName : '') || '');
      setWhatsapp(activeProfile?.whatsapp || '');
      setUpiId(upiSettings?.upiId || roomMeta?.upiId || '');
      setBioNote(activeProfile?.bioNote || '');
      setBloodGroup(activeProfile?.bloodGroup || '');
      setEmergencyContact(activeProfile?.emergencyContact || '');
      setWhatsappReminders(activeProfile?.whatsappReminders !== false);
      setPhotoDataUrl(activeProfile?.photoDataUrl || '');
      setSavedToast(false);
      setDpError('');
      setResetStatus('');
      setSelfResetStatus('');
      setCopiedInvite(false);
      setSelectedSwitchUid(impersonatedMember?.uid || memberAccounts[0]?.uid || '');
    }
  }, [isOpen, activeProfile, impersonatedMember, upiSettings, roomMeta]);

  if (!isOpen) return null;

  const initial = (displayName || activeProfile?.email || 'U').charAt(0).toUpperCase();
  const memberSummaryRow = summary?.rows?.find(
    (r) => r.name.toLowerCase() === (displayName || '').toLowerCase()
  );

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDpError('');
    setUploadingDp(true);
    try {
      const secureUrl = await uploadDpToCloudinary(file);
      setPhotoDataUrl(secureUrl);
    } catch (err) {
      setDpError(err?.message || 'Failed to upload DP to Cloudinary.');
    } finally {
      setUploadingDp(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfile({
        targetUid: impersonatedMember?.uid || null,
        displayName: displayName.trim() || 'Member',
        whatsapp: whatsapp.trim(),
        upiId: isAdmin && !impersonatedMember ? upiId.trim() : undefined,
        bioNote: bioNote.trim(),
        bloodGroup: bloodGroup.trim(),
        emergencyContact: emergencyContact.trim(),
        whatsappReminders,
        photoDataUrl,
      });
      setSavedToast(true);
      setTimeout(() => {
        setSavedToast(false);
        onClose();
      }, 750);
    } finally {
      setSaving(false);
    }
  };

  const selectedSwitchMember = memberAccounts.find((m) => m.uid === selectedSwitchUid);

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      onClick={onClose}
      style={{
        backgroundColor: 'rgba(9, 13, 22, 0.76)',
        backdropFilter: 'blur(8px)',
        zIndex: 1085,
      }}
    >
      <div
        className="modal-dialog modal-dialog-centered modal-dialog-scrollable"
        style={{ maxWidth: '500px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-content overflow-hidden border shadow-lg">
          {/* Clean SaaS Profile Header */}
          <div className="rk-modal-header-clean p-4 d-flex justify-content-between align-items-start">
            <div className="d-flex align-items-center gap-3">
              <div>
                {photoDataUrl ? (
                  <div className="rk-avatar-ring-lg">
                    <img
                      src={photoDataUrl}
                      alt={displayName}
                      className="w-100 h-100 object-fit-cover"
                    />
                  </div>
                ) : (
                  <div className="rk-avatar-ring-lg">
                    {initial}
                  </div>
                )}
              </div>

              <div>
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <h5 className="mb-0 fw-bold">{displayName || 'User'}</h5>
                  <SectionInfoButton guideKey="profile_settings" />
                  <span
                    className="badge rounded-pill"
                    style={{
                      backgroundColor: 'var(--rk-brand-soft)',
                      color: 'var(--rk-brand)',
                      fontSize: '0.68rem',
                    }}
                  >
                    {impersonatedMember
                      ? 'ADMIN PREVIEW'
                      : isAdmin
                      ? 'ROOM ADMIN'
                      : 'ROOMMATE'}
                  </span>
                </div>
                <div className="small rk-muted">
                  {activeProfile?.email || firebaseUser?.email}
                </div>
                <div className="d-flex flex-wrap align-items-center gap-2 mt-1">
                  <span className="small rk-muted" style={{ fontSize: '0.72rem' }}>
                    {roomMeta?.roomName || 'My RoomKhata'}
                  </span>
                  {activeProfile?.roomId && (
                    <button
                      type="button"
                      className="btn btn-sm p-0 px-2 rounded-pill border"
                      style={{
                        fontSize: '0.66rem',
                        backgroundColor: 'var(--rk-surface)',
                        color: 'var(--rk-text)',
                        borderColor: 'var(--rk-border)',
                      }}
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(activeProfile.roomId);
                          setCopiedRoom(true);
                          setTimeout(() => setCopiedRoom(false), 1800);
                        } catch {}
                      }}
                    >
                      {copiedRoom ? (
                        <>
                          <CheckIcon size={11} /> Copied
                        </>
                      ) : (
                        <>
                          <CopyIcon size={11} /> {activeProfile.roomId}
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn-close"
              onClick={onClose}
              aria-label="Close"
            />
          </div>

          <form onSubmit={handleSubmit} className="d-flex flex-column overflow-hidden">
            <div className="modal-body p-4 d-flex flex-column gap-3" style={{ maxHeight: '66vh', overflowY: 'auto' }}>
              {/* Plan & Subscription Card */}
              {!impersonatedMember && (
                <div
                  className="p-3 rounded-3 d-flex flex-wrap justify-content-between align-items-center gap-2"
                  style={{
                    backgroundColor: activeProfile?.planTier === 'pro' || activeProfile?.planTier === 'founder'
                      ? 'var(--rk-mint-soft)'
                      : 'var(--rk-brand-soft)',
                    border: '1px solid var(--rk-border-strong)',
                  }}
                >
                  <div className="min-w-0">
                    <div className="fw-bold small d-flex align-items-center gap-1" style={{ color: 'var(--rk-brand)' }}>
                      <CrownIcon size={15} />
                      <span>
                        {activeProfile?.superAdmin
                          ? 'Founder Sovereign Plan'
                          : activeProfile?.planTier === 'pro'
                          ? 'RoomKhata Pro Active'
                          : 'Free Basic Plan'}
                      </span>
                    </div>
                    <small className="rk-muted d-block" style={{ fontSize: '0.72rem' }}>
                      {activeProfile?.subscription?.expiresAt
                        ? `Valid till ${new Date(activeProfile.subscription.expiresAt).toLocaleDateString('en-IN')}`
                        : activeProfile?.planTier === 'pro' || activeProfile?.superAdmin
                        ? 'Unlimited Rooms & Pro Tools Unlocked'
                        : 'Unlock Room Head Control, Analytics & More'}
                    </small>
                  </div>
                  {onRequestUpgrade && !activeProfile?.superAdmin && (
                    <button
                      type="button"
                      className="btn btn-sm rk-btn-brand flex-shrink-0"
                      onClick={() => {
                        onClose();
                        onRequestUpgrade('');
                      }}
                    >
                      {activeProfile?.planTier === 'pro' ? 'Extend / View Plans' : 'Upgrade to Pro'}
                    </button>
                  )}
                </div>
              )}

              {/* Cloudinary DP Upload */}
              <div className="rk-card-subtle p-2 px-3 d-flex justify-content-between align-items-center">
                <div className="d-flex align-items-center gap-2 small fw-semibold">
                  <UserIcon size={16} style={{ color: 'var(--rk-brand)' }} />
                  <span>{uploadingDp ? 'Uploading DP to Cloudinary...' : 'Profile Photo (DP)'}</span>
                </div>
                <div className="d-flex gap-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="d-none"
                    onChange={handleFileChange}
                  />
                  <button
                    type="button"
                    disabled={uploadingDp}
                    className="btn btn-sm rk-btn-brand"
                    onClick={() => fileRef.current?.click()}
                  >
                    {uploadingDp ? 'Uploading...' : photoDataUrl ? 'Change DP' : 'Upload DP'}
                  </button>
                  {photoDataUrl && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => setPhotoDataUrl('')}
                      title="Remove DP"
                    >
                      <TrashIcon size={14} />
                    </button>
                  )}
                </div>
              </div>

              {dpError && <div className="alert alert-danger py-2 small mb-0">{dpError}</div>}

              {/* Basic Details */}
              <div className="row g-2">
                <div className="col-6">
                  <label className="form-label small fw-semibold rk-muted mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    className="form-control"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                  />
                </div>
                <div className="col-6">
                  <label className="form-label small fw-semibold rk-muted mb-1">
                    WhatsApp / Phone No.
                  </label>
                  <input
                    type="tel"
                    className="form-control tabular-nums"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="e.g., 919876543210"
                  />
                </div>
              </div>

              {/* ADMIN UPI FIELD vs ROOMMATE 3 USEFUL FEATURES */}
              {isAdmin && !impersonatedMember ? (
                <div>
                  <label className="form-label small fw-semibold rk-muted mb-1">
                    Room Admin UPI ID (for QR Billing)
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="e.g., arpit@okicici"
                  />
                </div>
              ) : (
                <>
                  {/* Feature 1: My Monthly Payable & 1-Tap Copy Room UPI */}
                  <div
                    className="p-3 rounded-3 d-flex justify-content-between align-items-center gap-2"
                    style={{ backgroundColor: 'var(--rk-mint-soft)', border: '1px solid var(--rk-mint)' }}
                  >
                    <div>
                      <small className="rk-muted d-block" style={{ fontSize: '0.72rem' }}>
                        My Current Month Payable
                      </small>
                      <div className="fs-5 fw-bold tabular-nums" style={{ color: 'var(--rk-mint)' }}>
                        ₹{formatINR(memberSummaryRow?.totalPayable || 0)}
                        {memberSummaryRow && (
                          <span className="ms-2 badge rounded-pill rk-badge-pending" style={{ fontSize: '0.65rem' }}>
                            {memberSummaryRow.status.toUpperCase()}
                          </span>
                        )}
                      </div>
                    </div>
                    {roomMeta?.upiId && (
                      <button
                        type="button"
                        className="btn btn-sm rk-btn-emerald"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(roomMeta.upiId);
                            setCopiedPayUpi(true);
                            setTimeout(() => setCopiedPayUpi(false), 1800);
                          } catch {}
                        }}
                      >
                        {copiedPayUpi ? '✓ Copied UPI' : `Copy UPI`}
                      </button>
                    )}
                  </div>

                  {/* Feature 2: Blood Group & Emergency Contact */}
                  <div className="row g-2">
                    <div className="col-4">
                      <label className="form-label small fw-semibold rk-muted mb-1">Blood Group</label>
                      <input
                        type="text"
                        className="form-control"
                        value={bloodGroup}
                        onChange={(e) => setBloodGroup(e.target.value)}
                        placeholder="e.g., O+"
                      />
                    </div>
                    <div className="col-8">
                      <label className="form-label small fw-semibold rk-muted mb-1">
                        Emergency Home Contact
                      </label>
                      <input
                        type="tel"
                        className="form-control tabular-nums"
                        value={emergencyContact}
                        onChange={(e) => setEmergencyContact(e.target.value)}
                        placeholder="Parent / Home mobile no."
                      />
                    </div>
                  </div>

                  {/* Feature 3: WhatsApp Bill Reminder Toggle */}
                  <div className="rk-card-subtle p-2 px-3 d-flex justify-content-between align-items-center">
                    <span className="small fw-medium">WhatsApp Rent &amp; Bill Reminders</span>
                    <div className="form-check form-switch mb-0">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id="wa-rem-switch"
                        checked={whatsappReminders}
                        onChange={(e) => setWhatsappReminders(e.target.checked)}
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="form-label small fw-semibold rk-muted mb-1">
                  Room / Bed / College Note (Optional)
                </label>
                <input
                  type="text"
                  className="form-control"
                  value={bioNote}
                  onChange={(e) => setBioNote(e.target.value)}
                  placeholder="e.g., Window Bed • B.Tech"
                />
              </div>

              {/* ADMIN HUB PRIVILEGED CONTROLS vs PROFESSIONAL ACCOUNT & SAFETY HUB */}
              {impersonatedMember && showAdminHub ? (
                <div
                  className="p-3 rounded-3 d-flex flex-column gap-2"
                  style={{ backgroundColor: 'var(--rk-brand-soft)', border: '1px solid var(--rk-brand)' }}
                >
                  <div className="d-flex align-items-center gap-2 fw-bold small" style={{ color: 'var(--rk-brand)' }}>
                    <ShieldIcon size={16} />
                    <span>Previewing Roommate Account</span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm rk-btn-brand w-100"
                    onClick={() => {
                      onSwitchMember?.(null);
                      onClose();
                    }}
                  >
                    Exit Preview (Back to Admin)
                  </button>
                </div>
              ) : hasAdminControlAccess ? (
                <div
                  className="p-3 rounded-3 d-flex flex-column gap-2"
                  style={{ backgroundColor: 'var(--rk-brand-soft)', border: '1px solid var(--rk-brand)' }}
                >
                  <div className="d-flex align-items-center gap-2 fw-bold small" style={{ color: 'var(--rk-brand)' }}>
                    <ShieldIcon size={16} />
                    <span>Admin Controls: Switch View &amp; Reset Password</span>
                  </div>

                  {memberAccounts.length === 0 ? (
                    <small className="rk-muted">
                      No roommate login accounts created yet. Create logins in Add Expense &rarr; Rent &amp; Roster.
                    </small>
                  ) : (
                    <>
                      <CustomSelect
                        value={selectedSwitchUid}
                        onChange={setSelectedSwitchUid}
                        placeholder="Select roommate account"
                        options={memberAccounts.map((m) => ({
                          value: m.uid,
                          label: `${m.displayName || m.memberName} (${m.email})`,
                        }))}
                      />
                      <div className="d-flex gap-2">
                        <button
                          type="button"
                          disabled={!selectedSwitchMember}
                          className="btn btn-sm rk-btn-brand flex-fill"
                          onClick={() => {
                            if (!selectedSwitchMember) return;
                            if (!canRoomHeadRemoteEdit) {
                              onClose();
                              onRequestUpgrade?.('Room Head Remote Account Control');
                              return;
                            }
                            onSwitchMember?.(selectedSwitchMember);
                            onClose();
                          }}
                        >
                          {canRoomHeadRemoteEdit ? 'Switch & View Account' : 'Unlock Account Switcher (Pro)'}
                        </button>
                        <button
                          type="button"
                          disabled={!selectedSwitchMember?.email}
                          className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1"
                          onClick={async () => {
                            if (!selectedSwitchMember?.email) return;
                            try {
                              await adminSendPasswordReset(selectedSwitchMember.email);
                              setResetStatus(
                                `Password reset link sent to ${selectedSwitchMember.email}!`
                              );
                            } catch (err) {
                              setResetStatus(err?.message || 'Failed to send reset link.');
                            }
                          }}
                        >
                          <KeyIcon size={14} /> Reset PW
                        </button>
                      </div>
                      {resetStatus && (
                        <small className="fw-semibold" style={{ color: 'var(--rk-mint)' }}>
                          {resetStatus}
                        </small>
                      )}
                    </>
                  )}
                </div>
              ) : null}

              {!hasAdminControlAccess && (
                <div className="rk-card-subtle p-3 rounded-3 d-flex flex-column gap-3">
                  <div className="d-flex justify-content-between align-items-center">
                    <div className="d-flex align-items-center gap-2 fw-bold small rk-heading">
                      <ShieldIcon size={16} style={{ color: 'var(--rk-mint)' }} />
                      <span>Account Security, Alerts &amp; Safety</span>
                    </div>
                    <span className="rk-badge-paid" style={{ fontSize: '0.62rem' }}>
                      CLOUD SYNCED
                    </span>
                  </div>

                  {isAdmin && !impersonatedMember && (
                    <>
                      <div className="row g-2">
                        <div className="col-4">
                          <label className="form-label small fw-semibold rk-muted mb-1">Blood Group</label>
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            value={bloodGroup}
                            onChange={(e) => setBloodGroup(e.target.value)}
                            placeholder="e.g., O+"
                          />
                        </div>
                        <div className="col-8">
                          <label className="form-label small fw-semibold rk-muted mb-1">
                            Emergency Contact
                          </label>
                          <input
                            type="tel"
                            className="form-control form-control-sm tabular-nums"
                            value={emergencyContact}
                            onChange={(e) => setEmergencyContact(e.target.value)}
                            placeholder="Home / Family mobile"
                          />
                        </div>
                      </div>

                      <div
                        className="p-2 px-3 rounded-3 d-flex justify-content-between align-items-center"
                        style={{ backgroundColor: 'var(--rk-card)', border: '1px solid var(--rk-border)' }}
                      >
                        <span className="small fw-medium">WhatsApp Rent &amp; Bill Alerts</span>
                        <div className="form-check form-switch mb-0">
                          <input
                            className="form-check-input"
                            type="checkbox"
                            id="wa-rem-admin-switch"
                            checked={whatsappReminders}
                            onChange={(e) => setWhatsappReminders(e.target.checked)}
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <div className="d-flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={!(activeProfile?.email || firebaseUser?.email)}
                      className="btn btn-sm rk-btn-hud-outline flex-fill d-inline-flex align-items-center justify-content-center gap-1"
                      onClick={async () => {
                        const targetEmail = activeProfile?.email || firebaseUser?.email;
                        if (!targetEmail) return;
                        try {
                          await adminSendPasswordReset(targetEmail);
                          setSelfResetStatus(`Password reset link sent to ${targetEmail}`);
                        } catch (err) {
                          setSelfResetStatus(err?.message || 'Unable to send reset link.');
                        }
                      }}
                    >
                      <KeyIcon size={14} />
                      <span>Change Password Link</span>
                    </button>

                    {activeProfile?.roomId && (
                      <button
                        type="button"
                        className="btn btn-sm rk-btn-emerald flex-fill d-inline-flex align-items-center justify-content-center gap-1"
                        onClick={async () => {
                          const shareText = `RoomKhata Flat Ledger\nRoom: ${
                            roomMeta?.roomName || 'My Room'
                          }\nRoom Code: ${activeProfile.roomId}\nOpen: ${window.location.origin}`;
                          try {
                            await navigator.clipboard.writeText(shareText);
                            setCopiedInvite(true);
                            setTimeout(() => setCopiedInvite(false), 1800);
                          } catch {}
                        }}
                      >
                        <CopyIcon size={14} />
                        <span>{copiedInvite ? 'Room Invite Copied!' : 'Copy Room Invite'}</span>
                      </button>
                    )}
                  </div>

                  {selfResetStatus && (
                    <small className="fw-semibold" style={{ color: 'var(--rk-mint)' }}>
                      {selfResetStatus}
                    </small>
                  )}
                </div>
              )}

              {savedToast && (
                <div
                  className="p-2 px-3 rounded-3 small fw-semibold text-center"
                  style={{ backgroundColor: 'var(--rk-mint-soft)', color: 'var(--rk-mint)' }}
                >
                  ✓ Profile saved!
                </div>
              )}
            </div>

            <div className="modal-footer justify-content-between">
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm d-inline-flex align-items-center gap-1"
                  onClick={() => {
                    onClose();
                    onLogout?.();
                  }}
                >
                  <LogOutIcon size={14} /> Logout
                </button>
                {realIsAdmin && !impersonatedMember && onResetAllData && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() => {
                      if (window.confirm('Clear all local cycles and start fresh?')) {
                        onResetAllData();
                        onClose();
                      }
                    }}
                  >
                    Reset Data
                  </button>
                )}
              </div>

              <button type="submit" disabled={saving || uploadingDp} className="btn rk-btn-emerald btn-sm px-3">
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
