import { useMemo, useState } from 'react';
import {
  BanIcon,
  CheckIcon,
  CloseIcon,
  CrownIcon,
  EyeIcon,
  KeyIcon,
  LogOutIcon,
  SearchIcon,
  ShieldIcon,
  SlidersIcon,
  TrashIcon,
  UsersIcon,
} from '../Icons.jsx';
import { adminSendPasswordReset } from '../../firebase/config.js';
import { FEATURE_CATALOG, getEffectivePlanTier } from '../../utils/featureGate.js';
import { getAvatarClass } from '../../utils/uiHelpers.js';

function UserInspectorPanel({
  user,
  room,
  busyUid,
  onEnterGhostMode,
  onChangePlan,
  onToggleOverride,
  onToggleSuspend,
  onRevokeSessions,
  onDeleteUser,
}) {
  const [actionMsg, setActionMsg] = useState('');

  if (!user) {
    return (
      <div className="rk-god-card p-4 text-center small rk-god-muted">
        Select any user on the left to open their account, assign Pro plans, or manage permissions.
      </div>
    );
  }

  const effectiveTier = getEffectivePlanTier(user);
  const name = user.displayName || user.memberName || user.email || 'User';
  const busy = busyUid === user.uid;
  const isOnline = Date.now() - Number(user.lastActiveMs || 0) <= 15 * 60 * 1000;

  return (
    <div className="d-flex flex-column gap-3">
      {/* Clean Identity Header */}
      <div className="d-flex align-items-center justify-content-between gap-2">
        <div className="d-flex align-items-center gap-2 min-w-0 flex-grow-1 overflow-hidden">
          <div className={`rk-av-pill ${getAvatarClass(name)} flex-shrink-0`} style={{ width: 42, height: 42 }}>
            {name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-grow-1 overflow-hidden">
            <div className="fw-bold text-truncate d-flex align-items-center gap-1">
              <span className="text-truncate">{name}</span>
              {isOnline && (
                <span
                  className="rounded-circle flex-shrink-0"
                  style={{ width: 8, height: 8, backgroundColor: '#22C55E' }}
                  title="Online recently"
                />
              )}
            </div>
            <small className="rk-god-muted d-block text-truncate">{user.email}</small>
          </div>
        </div>
        <span className={`badge flex-shrink-0 ${effectiveTier === 'pro' ? 'bg-primary' : 'bg-secondary'}`}>
          {user.superAdmin ? 'FOUNDER' : effectiveTier.toUpperCase()}
        </span>
      </div>

      {/* Meta Grid */}
      <div className="row g-2 small">
        <div className="col-6">
          <div className="rk-god-sub p-2 rounded-3">
            <div className="rk-god-muted" style={{ fontSize: '0.68rem' }}>Room / Flat</div>
            <div className="fw-semibold text-truncate">{room?.roomName || 'Unassigned'}</div>
          </div>
        </div>
        <div className="col-6">
          <div className="rk-god-sub p-2 rounded-3">
            <div className="rk-god-muted" style={{ fontSize: '0.68rem' }}>Role / Device</div>
            <div className="fw-semibold text-truncate">
              {user.role === 'member' ? 'Roommate' : 'Room Head'} • {user.deviceSummary || 'Web'}
            </div>
          </div>
        </div>
        <div className="col-12">
          <div className="rk-god-sub p-2 rounded-3 d-flex justify-content-between align-items-center gap-2">
            <span className="rk-god-muted" style={{ fontSize: '0.72rem' }}>Last Login</span>
            <span className="tabular-nums fw-semibold" style={{ fontSize: '0.75rem' }}>
              {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString('en-IN') : 'Not recorded yet'}
            </span>
          </div>
        </div>
      </div>

      {/* Two Clear Account Preview & Edit Buttons */}
      <div className="d-flex flex-column gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => onEnterGhostMode?.(user, 'god_edit')}
          className="btn w-100 rk-btn-touch fw-bold d-flex align-items-center justify-content-center gap-2 text-white"
          style={{ background: 'linear-gradient(135deg, #7C3AED, #6366F1)' }}
        >
          <EyeIcon size={17} />
          <span>Open &amp; Edit Account (Zero Logs)</span>
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => onEnterGhostMode?.(user, 'user_preview')}
          className="btn btn-sm btn-outline-info w-100 rk-btn-touch d-flex align-items-center justify-content-center gap-2"
        >
          <EyeIcon size={15} />
          <span>Preview Exact Screen as User Sees It</span>
        </button>
      </div>

      {/* Instant Plan Control */}
      <div className="rk-god-sub p-3 rounded-3">
        <div className="fw-bold small mb-2 d-flex align-items-center gap-1">
          <CrownIcon size={15} className="text-warning" />
          <span>Subscription Plan Override</span>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => onChangePlan?.(user, 'free', 0)}
            className={`btn btn-sm flex-fill ${effectiveTier === 'free' ? 'btn-light text-dark fw-bold' : 'btn-outline-secondary text-light'}`}
          >
            Set Free
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onChangePlan?.(user, 'pro', 30)}
            className="btn btn-sm btn-primary flex-fill"
          >
            +30d Pro
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onChangePlan?.(user, 'pro', 365)}
            className="btn btn-sm btn-success flex-fill"
          >
            +1yr Pro
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onChangePlan?.(user, 'pro', 36500)}
            className="btn btn-sm btn-warning text-dark fw-bold flex-fill"
          >
            Lifetime VIP
          </button>
        </div>
      </div>

      {/* Per-User Feature Overrides */}
      <div className="rk-god-sub p-3 rounded-3">
        <div className="fw-bold small mb-2 d-flex align-items-center gap-1">
          <SlidersIcon size={15} style={{ color: '#38BDF8' }} />
          <span>Per-User Feature Overrides</span>
        </div>
        <div className="d-flex flex-column gap-2">
          {FEATURE_CATALOG.filter((f) => f.type === 'boolean').map((feat) => {
            const cur = user.featureOverrides?.[feat.key];
            const state = cur === 'allow' || cur === true ? 'allow' : cur === 'deny' || cur === false ? 'deny' : 'default';
            return (
              <div
                key={feat.key}
                className="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-2 border-bottom border-secondary border-opacity-25"
              >
                <div className="min-w-0 flex-grow-1">
                  <div className="fw-semibold" style={{ fontSize: '0.77rem' }}>{feat.label}</div>
                </div>
                <div className="btn-group btn-group-sm flex-shrink-0" role="group">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onToggleOverride?.(user, feat.key, 'allow')}
                    className={`btn ${state === 'allow' ? 'btn-success' : 'btn-outline-secondary text-light'}`}
                    style={{ fontSize: '0.67rem' }}
                  >
                    ON
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onToggleOverride?.(user, feat.key, null)}
                    className={`btn ${state === 'default' ? 'btn-primary' : 'btn-outline-secondary text-light'}`}
                    style={{ fontSize: '0.67rem' }}
                  >
                    Plan
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onToggleOverride?.(user, feat.key, 'deny')}
                    className={`btn ${state === 'deny' ? 'btn-danger' : 'btn-outline-secondary text-light'}`}
                    style={{ fontSize: '0.67rem' }}
                  >
                    OFF
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {actionMsg && (
        <div className="small text-info fw-semibold px-1">{actionMsg}</div>
      )}

      {/* Elite Admin Quick Tools */}
      <div className="row g-2">
        <div className="col-6">
          <button
            type="button"
            disabled={busy || !user.email}
            onClick={async () => {
              try {
                await adminSendPasswordReset(user.email);
                setActionMsg(`Password reset email sent to ${user.email}`);
              } catch (e) {
                setActionMsg(e?.message || 'Reset failed.');
              }
            }}
            className="btn btn-sm btn-outline-light w-100 d-inline-flex align-items-center justify-content-center gap-1"
          >
            <KeyIcon size={13} /> Reset PW
          </button>
        </div>
        <div className="col-6">
          <button
            type="button"
            disabled={busy || user.superAdmin}
            onClick={async () => {
              await onRevokeSessions?.(user);
              setActionMsg('Active sessions revoked.');
            }}
            className="btn btn-sm btn-outline-warning w-100 d-inline-flex align-items-center justify-content-center gap-1"
          >
            <LogOutIcon size={13} /> Force Logout
          </button>
        </div>
        <div className="col-6">
          <button
            type="button"
            disabled={busy || user.superAdmin}
            onClick={() => onToggleSuspend?.(user)}
            className={`btn btn-sm w-100 d-inline-flex align-items-center justify-content-center gap-1 ${
              user.disabled ? 'btn-outline-success' : 'btn-outline-warning'
            }`}
          >
            {user.disabled ? <CheckIcon size={13} /> : <BanIcon size={13} />}
            <span>{user.disabled ? 'Restore' : 'Suspend'}</span>
          </button>
        </div>
        <div className="col-6">
          <button
            type="button"
            disabled={busy || user.superAdmin}
            onClick={() => {
              if (
                window.confirm(
                  `Move ${name} (${user.email}) to Super Admin Recycle Bin?\n\nYou can restore this account, room & login anytime from Recovery & Trash.`
                )
              ) {
                onDeleteUser?.(user);
              }
            }}
            className="btn btn-sm btn-outline-danger w-100 d-inline-flex align-items-center justify-content-center gap-1"
          >
            <TrashIcon size={13} /> Move to Trash
          </button>
        </div>
      </div>
    </div>
  );
}

export default function GodUsersAndGhostTab({
  users = [],
  rooms = [],
  busyUid = '',
  onEnterGhostMode,
  onChangePlan,
  onToggleOverride,
  onToggleSuspend,
  onRevokeSessions,
  onDeleteUser,
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('active'); // 'active' | 'online' | 'pro' | 'admins' | 'suspended'
  const [selectedUid, setSelectedUid] = useState(users[0]?.uid || '');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const roomMap = useMemo(() => {
    const map = new Map();
    rooms.forEach((r) => map.set(r.roomId || r.id, r));
    return map;
  }, [rooms]);

  // Never show anonymous/email-less users in directory
  const realUsers = useMemo(
    () => users.filter((u) => Boolean(u.email) && !u.isAnonymous),
    [users]
  );

  const activeCount = useMemo(
    () => realUsers.filter((u) => !u.disabled).length,
    [realUsers]
  );
  const onlineCount = useMemo(
    () =>
      realUsers.filter(
        (u) => !u.disabled && Date.now() - Number(u.lastActiveMs || 0) <= 15 * 60 * 1000
      ).length,
    [realUsers]
  );
  const suspendedCount = useMemo(
    () => realUsers.filter((u) => Boolean(u.disabled)).length,
    [realUsers]
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return realUsers
      .filter((u) => {
        const tier = getEffectivePlanTier(u);
        if (filter === 'active' && u.disabled) return false;
        if (filter === 'online' && (u.disabled || Date.now() - Number(u.lastActiveMs || 0) > 15 * 60 * 1000)) return false;
        if (filter === 'pro' && (u.disabled || tier !== 'pro')) return false;
        if (filter === 'admins' && (u.disabled || u.role === 'member')) return false;
        if (filter === 'suspended' && !u.disabled) return false;
        if (!q) return true;
        const room = roomMap.get(u.roomId);
        const hay = `${u.displayName || ''} ${u.memberName || ''} ${u.email || ''} ${room?.roomName || ''}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => Number(b.lastActiveMs || 0) - Number(a.lastActiveMs || 0));
  }, [realUsers, search, filter, roomMap]);

  const selectedUser =
    realUsers.find((u) => u.uid === selectedUid) || filteredUsers[0] || null;

  return (
    <div className="row g-3">
      {/* Left Directory List */}
      <div className="col-12 col-lg-7">
        <div className="rk-god-card p-3 p-md-4 d-flex flex-column gap-3">
          <div className="d-flex justify-content-between align-items-start gap-2">
            <div className="rk-god-card-head flex-grow-1">
              <span className="rk-god-icon-badge emerald">
                <UsersIcon size={17} />
              </span>
              <div className="min-w-0">
                <h6 className="mb-0 fw-bold text-white">Verified Accounts ({filteredUsers.length})</h6>
                <small className="rk-god-muted d-block" style={{ fontSize: '0.73rem' }}>
                  Tap any row for controls or &ldquo;View&rdquo; for Silent Ghost Mode
                </small>
              </div>
            </div>
            <span className="badge bg-dark border border-secondary text-light flex-shrink-0">
              {rooms.length} Rooms
            </span>
          </div>

          <div className="input-group input-group-sm">
            <span className="input-group-text bg-dark border-secondary text-secondary">
              <SearchIcon size={14} />
            </span>
            <input
              type="text"
              className="form-control bg-dark text-white border-secondary"
              placeholder="Search name, email, or room..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="rk-hscroll-pills">
            {[
              { id: 'active', label: `Active (${activeCount})` },
              { id: 'online', label: `Online (${onlineCount})` },
              { id: 'pro', label: 'Pro' },
              { id: 'admins', label: 'Room Heads' },
              { id: 'suspended', label: `Disabled (${suspendedCount})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilter(pill.id)}
                className={`btn btn-sm rounded-pill px-3 text-nowrap ${
                  filter === pill.id ? 'btn-primary fw-semibold' : 'btn-outline-secondary text-light'
                }`}
                style={{ fontSize: '0.72rem' }}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="d-flex flex-column gap-2" style={{ maxHeight: 560, overflowY: 'auto' }}>
            {filteredUsers.length === 0 ? (
              <div className="p-4 text-center small rk-god-muted">
                No accounts in this category.
              </div>
            ) : (
              filteredUsers.map((u) => {
                const name = u.displayName || u.memberName || u.email || 'User';
                const tier = getEffectivePlanTier(u);
                const room = roomMap.get(u.roomId);
                const isSelected = selectedUser?.uid === u.uid;
                const isOnline = Date.now() - Number(u.lastActiveMs || 0) <= 15 * 60 * 1000;

                return (
                  <div
                    key={u.uid}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setSelectedUid(u.uid);
                      setMobileSheetOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedUid(u.uid);
                        setMobileSheetOpen(true);
                      }
                    }}
                    className="rk-god-sub p-2 p-sm-3 rounded-3 text-start w-100 d-flex justify-content-between align-items-center gap-2 transition-all cursor-pointer overflow-hidden"
                    style={{
                      border: isSelected
                        ? '1px solid #6366F1'
                        : '1px solid rgba(148,163,184,0.14)',
                      opacity: u.disabled ? 0.65 : 1,
                      minWidth: 0,
                      maxWidth: '100%',
                    }}
                  >
                    <div className="d-flex align-items-center gap-2 min-w-0 flex-grow-1 overflow-hidden">
                      <div
                        className={`rk-av-pill ${getAvatarClass(name)} flex-shrink-0`}
                        style={{ width: 38, height: 38, fontSize: '0.9rem' }}
                      >
                        {name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-grow-1 overflow-hidden">
                        <div className="d-flex align-items-center gap-1">
                          <span className="fw-bold text-white text-truncate" style={{ fontSize: '0.88rem' }}>
                            {name}
                          </span>
                          {isOnline && (
                            <span
                              className="rounded-circle flex-shrink-0"
                              style={{ width: 7, height: 7, backgroundColor: '#22C55E' }}
                            />
                          )}
                          {u.superAdmin && (
                            <ShieldIcon size={13} className="text-success flex-shrink-0" />
                          )}
                        </div>
                        <small className="rk-god-muted d-block text-truncate" style={{ fontSize: '0.73rem' }}>
                          {u.email} • {room?.roomName || 'Personal'}
                        </small>
                      </div>
                    </div>

                    <div className="d-flex align-items-center gap-1 gap-sm-2 flex-shrink-0">
                      <span
                        className={`badge rounded-pill ${
                          tier === 'pro' ? 'bg-primary' : 'bg-secondary bg-opacity-50'
                        }`}
                        style={{ fontSize: '0.62rem' }}
                      >
                        {u.superAdmin ? 'FOUNDER' : tier.toUpperCase()}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEnterGhostMode?.(u, 'god_edit');
                        }}
                        className="btn btn-sm py-1 px-2 text-white fw-semibold d-inline-flex align-items-center gap-1"
                        style={{ backgroundColor: '#6366F1', fontSize: '0.72rem' }}
                        title="Open this account in Silent Ghost Mode"
                      >
                        <EyeIcon size={13} />
                        <span>View</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Desktop Right Inspector */}
      <div className="col-lg-5 d-none d-lg-block">
        <div className="rk-god-card p-3 p-md-4 sticky-top" style={{ top: 76 }}>
          <UserInspectorPanel
            user={selectedUser}
            room={selectedUser ? roomMap.get(selectedUser.roomId) : null}
            busyUid={busyUid}
            onEnterGhostMode={onEnterGhostMode}
            onChangePlan={onChangePlan}
            onToggleOverride={onToggleOverride}
            onToggleSuspend={onToggleSuspend}
            onRevokeSessions={onRevokeSessions}
            onDeleteUser={onDeleteUser}
          />
        </div>
      </div>

      {/* Mobile Slide-Up Bottom Sheet Inspector */}
      {mobileSheetOpen && selectedUser && (
        <div className="d-lg-none">
          <div className="rk-drawer-backdrop" onClick={() => setMobileSheetOpen(false)} />
          <div
            className="rk-bottom-sheet"
            style={{
              backgroundColor: '#121826',
              color: '#F8FAFC',
              borderTop: '1px solid rgba(148,163,184,0.25)',
              maxHeight: '88dvh',
              overflowY: 'auto',
            }}
          >
            <div className="rk-sheet-handle" />
            <div className="d-flex justify-content-between align-items-center mb-3">
              <span className="fw-bold small text-uppercase" style={{ color: '#A5B4FC' }}>
                Founder Account Controls
              </span>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary text-light"
                onClick={() => setMobileSheetOpen(false)}
              >
                <CloseIcon size={16} />
              </button>
            </div>
            <UserInspectorPanel
              user={selectedUser}
              room={roomMap.get(selectedUser.roomId)}
              busyUid={busyUid}
              onEnterGhostMode={(u, mode) => {
                setMobileSheetOpen(false);
                onEnterGhostMode?.(u, mode);
              }}
              onChangePlan={onChangePlan}
              onToggleOverride={onToggleOverride}
              onToggleSuspend={onToggleSuspend}
              onRevokeSessions={onRevokeSessions}
              onDeleteUser={(u) => {
                setMobileSheetOpen(false);
                onDeleteUser?.(u);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
