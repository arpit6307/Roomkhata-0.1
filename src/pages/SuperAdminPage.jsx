import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIcon,
  AlertIcon,
  CloseIcon,
  CreditCardIcon,
  CrownIcon,
  DatabaseIcon,
  EyeIcon,
  InstallIcon,
  LockIcon,
  LogOutIcon,
  MegaphoneIcon,
  MenuIcon,
  MoreIcon,
  RentIcon,
  ServerIcon,
  ShieldIcon,
  SlidersIcon,
  SyncSpinIcon,
  TrashIcon,
  UndoIcon,
  UnlockIcon,
  UsersIcon,
} from '../components/Icons.jsx';
import GodUsersAndGhostTab from '../components/superadmin/GodUsersAndGhostTab.jsx';
import GodPaymentsTab from '../components/superadmin/GodPaymentsTab.jsx';
import GodFeaturesAndPricingTab from '../components/superadmin/GodFeaturesAndPricingTab.jsx';
import {
  GodPostersTab,
  GodVaultAndPayoutTab,
} from '../components/superadmin/GodPostersAndVaultTab.jsx';
import GodRecoveryTab from '../components/superadmin/GodRecoveryTab.jsx';
import {
  callVaultApi,
  clearStoredVaultToken,
  fetchGodConsoleDirectory,
  getStoredVaultToken,
  saveSystemCampaigns,
  saveSystemFeatures,
  saveSystemPricing,
  updateUserGodFields,
} from '../firebase/superAdmin.js';
import {
  DEFAULT_FEATURE_CONFIG,
  DEFAULT_PRICING_CONFIG,
  getEffectivePlanTier,
} from '../utils/featureGate.js';
import { resolveApiUrl } from '../utils/apiUrl.js';
import { formatINR } from '../utils/calculateSplit.js';
import { formatLockoutDuration } from '../utils/loginGuard.js';

async function computeHmacSha256Hex(secret, message) {
  const enc = new TextEncoder();
  const key = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await window.crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export default function SuperAdminPage({
  featuresConfig = DEFAULT_FEATURE_CONFIG,
  pricingConfig = DEFAULT_PRICING_CONFIG,
  campaigns = [],
  onEnterGhostMode,
  onExitConsole,
  onLockVault,
}) {
  const [activeTab, setActiveTab] = useState('pulse'); // 'pulse' | 'users' | 'lockouts' | 'payments' | 'features' | 'posters' | 'recovery' | 'vault'
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [users, setUsers] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [orders, setOrders] = useState([]);
  const [telemetry, setTelemetry] = useState([]);
  const [lockouts, setLockouts] = useState([]);
  const [privateAudit, setPrivateAudit] = useState([]);
  const [payoutConfig, setPayoutConfig] = useState({});
  const [vaultStatus, setVaultStatus] = useState({});
  const [anonymousCount, setAnonymousCount] = useState(0);
  const [recycleBin, setRecycleBin] = useState([]);
  const [snapshots, setSnapshots] = useState([]);
  const [scanReport, setScanReport] = useState(null);
  const [recoveryBusy, setRecoveryBusy] = useState(false);

  const [loading, setLoading] = useState(true);
  const [busyUid, setBusyUid] = useState('');
  const [remainingSec, setRemainingSec] = useState(900);
  const [statusBanner, setStatusBanner] = useState('');

  const flashBanner = (msg) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(''), 3000);
  };

  const refreshAll = async () => {
    setLoading(true);
    try {
      const [dir, statusRes, payoutRes, ordersRes, auditRes, apiUsersRes, locksRes, trashRes, snapsRes, scanRes] = await Promise.all([
        fetchGodConsoleDirectory().catch(() => ({ users: [], rooms: [], orders: [], telemetry: [] })),
        callVaultApi('status', { method: 'GET' }).catch(() => ({})),
        callVaultApi('get-payout-config', { method: 'GET' }).catch(() => ({ payoutConfig: {} })),
        callVaultApi('list-orders', { method: 'GET' }).catch(() => ({ orders: [] })),
        callVaultApi('list-private-audit', { method: 'GET' }).catch(() => ({ logs: [] })),
        callVaultApi('list-users', { method: 'GET' }).catch(() => ({})),
        callVaultApi('list-lockouts', { method: 'GET' }).catch(() => ({ lockouts: [] })),
        callVaultApi('list-recycle-bin', { method: 'GET' }).catch(() => ({ items: [] })),
        callVaultApi('list-snapshots', { method: 'GET' }).catch(() => ({ snapshots: [] })),
        callVaultApi('scan-repair-firebase', { body: { dryRun: true } }).catch(() => null),
      ]);

      const userMap = new Map();
      (apiUsersRes?.authUsers || []).forEach((au) => {
        if (au.isAnonymous || !au.email) return;
        userMap.set(au.uid, {
          uid: au.uid,
          email: au.email,
          displayName: au.displayName || au.email.split('@')[0] || 'User',
          disabled: au.disabled,
          lastLoginAt: au.lastLoginAtMs ? new Date(au.lastLoginAtMs).toISOString() : null,
          lastActiveMs: au.lastLoginAtMs || 0,
          superAdmin: au.superAdmin,
          planTier: 'free',
        });
      });

      const mergedProfiles = apiUsersRes?.profiles?.length ? apiUsersRes.profiles : dir.users || [];
      mergedProfiles.forEach((p) => {
        const uid = p.uid || p.id;
        if (!uid || (!p.email && !userMap.has(uid))) return;
        userMap.set(uid, { ...(userMap.get(uid) || {}), ...p, uid });
      });

      const mergedOrders = new Map();
      [...(dir.orders || []), ...(ordersRes?.orders || [])].forEach((o) => {
        if (o?.id) mergedOrders.set(o.id, o);
      });

      setUsers(Array.from(userMap.values()));
      setRooms(apiUsersRes?.rooms?.length ? apiUsersRes.rooms : dir.rooms || []);
      setOrders(
        Array.from(mergedOrders.values()).sort((a, b) =>
          String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
        )
      );
      setTelemetry(dir.telemetry || []);
      setLockouts(locksRes?.lockouts || []);
      setVaultStatus(statusRes || {});
      setPayoutConfig(payoutRes?.payoutConfig || {});
      setPrivateAudit(auditRes?.logs || []);
      setAnonymousCount(Number(apiUsersRes?.anonymousCount || 0));
      setRecycleBin(trashRes?.items || []);
      setSnapshots(snapsRes?.snapshots || []);
      if (scanRes?.ok) setScanReport(scanRes);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshAll();
  }, []);

  useEffect(() => {
    const tick = () => {
      const session = getStoredVaultToken();
      if (!session) {
        onLockVault?.();
        return;
      }
      const left = Math.max(0, Math.floor((session.expiresAt - Date.now()) / 1000));
      setRemainingSec(left);
      if (left <= 0) {
        clearStoredVaultToken();
        onLockVault?.();
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [onLockVault]);

  const metrics = useMemo(() => {
    const now = Date.now();
    const oneDayAgo = now - 24 * 60 * 60 * 1000;
    const realUsers = users.filter((u) => Boolean(u.email) && !u.disabled);
    const loginsToday = realUsers.filter((u) => Number(u.lastActiveMs || 0) >= oneDayAgo).length;
    const activeRecent = realUsers.filter((u) => now - Number(u.lastActiveMs || 0) <= 15 * 60 * 1000).length;
    const proUsers = realUsers.filter((u) => getEffectivePlanTier(u) === 'pro').length;
    const activeLocks = lockouts.filter((l) => l.locked && Number(l.lockedUntilMs || 0) > now);
    const pendingOrders = orders.filter((o) =>
      ['pending_verification', 'created'].includes(o.status)
    );
    const totalRevenue = orders
      .filter((o) => o.status === 'approved')
      .reduce((s, o) => s + Number(o.amount || 0), 0);

    return {
      realUserCount: realUsers.length,
      loginsToday,
      activeRecent,
      proUsers,
      activeLocksCount: activeLocks.length,
      pendingCount: pendingOrders.length,
      totalRevenue,
    };
  }, [users, orders, lockouts]);

  const handlePurgeAnonymous = async () => {
    setLoading(true);
    try {
      const res = await callVaultApi('purge-anonymous-users', { body: {} });
      flashBanner(`Cleaned ${res.deletedCount || 0} anonymous/orphan accounts permanently!`);
      await refreshAll();
    } catch (e) {
      flashBanner(e?.message || 'Cleanup failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleUnlockLockout = async (lock) => {
    await callVaultApi('unlock-lockout', {
      body: { lockId: lock.id, email: lock.email },
    });
    setLockouts((prev) => prev.filter((l) => l.id !== lock.id));
    flashBanner(`Unlocked ${lock.email} immediately!`);
  };

  const handleChangePlan = async (targetUser, tier, days) => {
    setBusyUid(targetUser.uid);
    try {
      const nowIso = new Date().toISOString();
      const expiresAt =
        tier === 'free'
          ? null
          : days >= 30000
          ? null
          : new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

      const patch = {
        planTier: tier,
        subscription:
          tier === 'free'
            ? { status: 'free', planId: 'free', updatedAt: nowIso }
            : {
                status: 'active',
                planId: days >= 30000 ? 'pro_lifetime' : days >= 365 ? 'pro_yearly' : 'pro_monthly',
                planName: days >= 30000 ? 'Lifetime VIP Comp' : `Founder ${days}d Pro`,
                startedAt: nowIso,
                expiresAt,
              },
      };
      await updateUserGodFields(targetUser.uid, patch);
      setUsers((prev) => prev.map((u) => (u.uid === targetUser.uid ? { ...u, ...patch } : u)));
      flashBanner(`Updated ${targetUser.displayName || targetUser.email} -> ${tier.toUpperCase()}`);
    } finally {
      setBusyUid('');
    }
  };

  const handleToggleOverride = async (targetUser, featureKey, valueOrNull) => {
    setBusyUid(targetUser.uid);
    try {
      const nextOverrides = { ...(targetUser.featureOverrides || {}) };
      if (valueOrNull === null) {
        delete nextOverrides[featureKey];
      } else {
        nextOverrides[featureKey] = valueOrNull;
      }
      await updateUserGodFields(targetUser.uid, { featureOverrides: nextOverrides });
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === targetUser.uid ? { ...u, featureOverrides: nextOverrides } : u
        )
      );
    } finally {
      setBusyUid('');
    }
  };

  const handleToggleSuspend = async (targetUser) => {
    setBusyUid(targetUser.uid);
    try {
      const nextDisabled = !targetUser.disabled;
      await updateUserGodFields(targetUser.uid, { disabled: nextDisabled });
      setUsers((prev) =>
        prev.map((u) => (u.uid === targetUser.uid ? { ...u, disabled: nextDisabled } : u))
      );
      flashBanner(`${targetUser.email} ${nextDisabled ? 'suspended' : 'restored'}.`);
    } finally {
      setBusyUid('');
    }
  };

  const handleDeleteUser = async (targetUser) => {
    setBusyUid(targetUser.uid);
    try {
      const res = await callVaultApi('delete-user', { body: { uid: targetUser.uid } });
      setUsers((prev) => prev.filter((u) => u.uid !== targetUser.uid));
      if (res?.trashEntry) {
        setRecycleBin((prev) => [res.trashEntry, ...prev]);
      }
      flashBanner(`Moved ${targetUser.email} to Recycle Bin (restore anytime in Recovery & Trash).`);
    } finally {
      setBusyUid('');
    }
  };

  const handleScanFirebase = async () => {
    setRecoveryBusy(true);
    try {
      const res = await callVaultApi('scan-repair-firebase', { body: { dryRun: true } });
      setScanReport(res);
      return res;
    } finally {
      setRecoveryBusy(false);
    }
  };

  const handleRepairFirebase = async () => {
    setRecoveryBusy(true);
    try {
      const res = await callVaultApi('scan-repair-firebase', { body: { dryRun: false } });
      await refreshAll();
      return res;
    } finally {
      setRecoveryBusy(false);
    }
  };

  const handleRestoreTrashItem = async (item) => {
    setRecoveryBusy(true);
    try {
      await callVaultApi('restore-trash-item', { body: { trashId: item.id } });
      await refreshAll();
      flashBanner(`Restored "${item.title}" back into Firebase!`);
    } finally {
      setRecoveryBusy(false);
    }
  };

  const handlePurgeTrashItem = async (item) => {
    setRecoveryBusy(true);
    try {
      await callVaultApi('purge-trash-item', { body: { trashId: item.id } });
      setRecycleBin((prev) => prev.filter((x) => x.id !== item.id));
    } finally {
      setRecoveryBusy(false);
    }
  };

  const handleCreateSnapshot = async (label) => {
    setRecoveryBusy(true);
    try {
      await callVaultApi('create-cloud-snapshot', { body: { label, scope: 'full' } });
      await refreshAll();
    } finally {
      setRecoveryBusy(false);
    }
  };

  const handleRestoreSnapshot = async (snapId, mode = 'merge_missing') => {
    setRecoveryBusy(true);
    try {
      const res = await callVaultApi('restore-cloud-snapshot', { body: { snapId, mode } });
      await refreshAll();
      return res;
    } finally {
      setRecoveryBusy(false);
    }
  };

  const handleImportJsonBackup = async (snapshotData, mode = 'merge_missing') => {
    setRecoveryBusy(true);
    try {
      const res = await callVaultApi('restore-cloud-snapshot', { body: { snapshotData, mode } });
      await refreshAll();
      return res;
    } finally {
      setRecoveryBusy(false);
    }
  };

  const saveConfigWithAutoSnapshot = async (label, saveFn) => {
    await callVaultApi('create-cloud-snapshot', {
      body: { scope: 'auto_config', label },
    }).catch(() => {});
    await saveFn();
    await callVaultApi('list-snapshots', { method: 'GET' })
      .then((res) => setSnapshots(res?.snapshots || []))
      .catch(() => {});
  };

  const handleRevokeSessions = async (targetUser) => {
    setBusyUid(targetUser.uid);
    try {
      await callVaultApi('revoke-user-sessions', { body: { uid: targetUser.uid } });
      flashBanner(`Revoked active sessions for ${targetUser.email}.`);
    } finally {
      setBusyUid('');
    }
  };

  const handleApproveOrder = async (ord) => {
    const res = await callVaultApi('approve-order', {
      body: { orderId: ord.id, utr: ord.utr },
    });
    setOrders((prev) => prev.map((o) => (o.id === ord.id ? res.order : o)));
    await refreshAll();
  };

  const handleRejectOrder = async (ord) => {
    await callVaultApi('reject-order', {
      body: { orderId: ord.id, reason: 'Credit not matched in bank statement.' },
    });
    await refreshAll();
  };

  const handleSimulateBankWebhook = async (rawText) => {
    if (!payoutConfig?.webhookSecret) {
      throw new Error('Save a Webhook Secret in Vault & Payout Setup tab first.');
    }
    const payload = JSON.stringify({ rawText });
    const sig = await computeHmacSha256Hex(payoutConfig.webhookSecret, payload);
    const resp = await fetch(resolveApiUrl('/api/webhook-bank'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-roomkhata-signature': sig,
      },
      body: payload,
    });
    const data = await resp.json();
    if (!resp.ok || data.ok === false) {
      throw new Error(data.error || 'Webhook simulation failed.');
    }
    await refreshAll();
    return data;
  };

  const handleDownloadSaasBackup = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            label: `Exported Backup ${new Date().toLocaleDateString('en-IN')}`,
            systemConfig: {
              features: featuresConfig,
              pricing_plans: pricingConfig,
              campaigns: { items: campaigns },
            },
            users,
            rooms,
            orders,
            lockouts,
          },
          null,
          2
        ),
      ],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `RoomKhata_SaaS_Snapshot_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const ttlHrs = Math.floor(remainingSec / 3600);
  const ttlMins = String(Math.floor((remainingSec % 3600) / 60)).padStart(2, '0');
  const ttlSecs = String(remainingSec % 60).padStart(2, '0');
  const ttlFormatted = ttlHrs > 0 ? `${ttlHrs}h ${ttlMins}m` : `${ttlMins}:${ttlSecs}`;

  const navGroups = [
    {
      section: 'Monitoring',
      items: [
        { id: 'pulse', shortLabel: 'Pulse', label: 'Pulse & Overview', icon: <ActivityIcon size={17} /> },
        { id: 'users', shortLabel: 'Users', label: `Accounts (${metrics.realUserCount})`, icon: <UsersIcon size={17} /> },
        {
          id: 'lockouts',
          shortLabel: 'Locks',
          label: `Lockouts${metrics.activeLocksCount > 0 ? ` (${metrics.activeLocksCount})` : ''}`,
          icon: <AlertIcon size={17} />,
        },
      ],
    },
    {
      section: 'Revenue & Control',
      items: [
        {
          id: 'payments',
          shortLabel: 'Pay',
          label: `Payments${metrics.pendingCount > 0 ? ` (${metrics.pendingCount})` : ''}`,
          icon: <CreditCardIcon size={17} />,
        },
        { id: 'features', shortLabel: 'Flags', label: 'Flags & Pricing', icon: <SlidersIcon size={17} /> },
        { id: 'posters', shortLabel: 'Posters', label: 'Promo Posters', icon: <MegaphoneIcon size={17} /> },
      ],
    },
    {
      section: 'Recovery & Vault',
      items: [
        {
          id: 'recovery',
          shortLabel: 'Recovery',
          label: `Recovery${recycleBin.length + (scanReport?.issueCount || 0) > 0 ? ` (${recycleBin.length + (scanReport?.issueCount || 0)})` : ''}`,
          icon: <UndoIcon size={17} />,
        },
        { id: 'vault', shortLabel: 'Vault', label: '4-Auth & Payout', icon: <LockIcon size={17} /> },
      ],
    },
  ];

  const navItems = navGroups.flatMap((g) => g.items);

  const renderSidebarNav = (closeMobile = false) => (
    <div className="d-flex flex-column gap-1">
      {navGroups.map((group) => (
        <div key={group.section} className="d-flex flex-column gap-1">
          <div className="rk-god-sidebar-section">{group.section}</div>
          {group.items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                if (closeMobile) setMobileDrawerOpen(false);
              }}
              className={`rk-god-nav-btn ${activeTab === item.id ? 'active' : ''}`}
            >
              {item.icon}
              <span className="text-truncate">{item.label}</span>
            </button>
          ))}
        </div>
      ))}
    </div>
  );

  return (
    <div className="rk-god-shell min-vh-100 d-flex">
      {/* FIXED DESKTOP SIDEBAR (>= 992px) */}
      <aside className="rk-god-sidebar d-none d-lg-flex flex-column justify-content-between p-3">
        <div className="d-flex flex-column gap-3">
          <div className="d-flex align-items-center gap-2 px-2 py-1">
            <div
              className="rounded-3 d-grid flex-shrink-0"
              style={{
                width: 38,
                height: 38,
                placeItems: 'center',
                background: 'linear-gradient(135deg, #4F46E5, #22C55E)',
              }}
            >
              <ShieldIcon size={20} className="text-white" />
            </div>
            <div className="min-w-0">
              <div className="fw-bold text-white lh-sm">ROOMKHATA GOD</div>
              <small className="rk-god-muted" style={{ fontSize: '0.68rem' }}>
                Founder Command
              </small>
            </div>
          </div>

          {renderSidebarNav(false)}
        </div>

        <div className="d-flex flex-column gap-2 pt-3 border-top border-secondary border-opacity-25">
          <div className="rk-god-sub p-2 px-3 rounded-3 d-flex justify-content-between align-items-center small">
            <span className="rk-god-muted" style={{ fontSize: '0.72rem' }}>Vault Session</span>
            <span className="tabular-nums fw-bold text-success">{ttlFormatted}</span>
          </div>
          <button
            type="button"
            onClick={handleDownloadSaasBackup}
            className="btn btn-sm btn-outline-info d-flex align-items-center justify-content-center gap-2"
          >
            <InstallIcon size={14} />
            <span>Export JSON Backup</span>
          </button>
          <button
            type="button"
            onClick={onExitConsole}
            className="btn btn-sm btn-outline-light d-flex align-items-center justify-content-center gap-2"
          >
            <LogOutIcon size={15} />
            <span>Return to App</span>
          </button>
          <button
            type="button"
            onClick={() => {
              clearStoredVaultToken();
              onLockVault?.();
            }}
            className="btn btn-sm btn-outline-danger d-flex align-items-center justify-content-center gap-2"
          >
            <LockIcon size={15} />
            <span>Lock Vault</span>
          </button>
        </div>
      </aside>

      {/* MOBILE SLIDE-OUT DRAWER (< 992px) */}
      {mobileDrawerOpen && (
        <div className="d-lg-none">
          <div className="rk-drawer-backdrop" onClick={() => setMobileDrawerOpen(false)} />
          <aside
            className="rk-drawer rk-drawer-left d-flex flex-column justify-content-between p-3"
            style={{ backgroundColor: '#0F172A', color: '#F8FAFC', borderRight: '1px solid rgba(148,163,184,0.2)' }}
          >
            <div>
              <div className="d-flex justify-content-between align-items-center pb-3 mb-3 border-bottom border-secondary border-opacity-25">
                <div className="d-flex align-items-center gap-2">
                  <ShieldIcon size={20} className="text-success" />
                  <span className="fw-bold">ROOMKHATA GOD</span>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary text-light"
                  onClick={() => setMobileDrawerOpen(false)}
                >
                  <CloseIcon size={16} />
                </button>
              </div>
              {renderSidebarNav(true)}
            </div>

            <div className="d-flex flex-column gap-2 pt-3 border-top border-secondary border-opacity-25">
              <button
                type="button"
                onClick={handleDownloadSaasBackup}
                className="btn btn-sm btn-outline-info w-100"
              >
                Export JSON Backup
              </button>
              <button
                type="button"
                onClick={onExitConsole}
                className="btn btn-sm btn-outline-light w-100"
              >
                Return to App
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* MAIN CONTENT STAGE */}
      <div className="flex-grow-1 min-w-0 d-flex flex-column rk-god-stage">
        <header className="rk-god-topbar px-2 px-sm-3 px-lg-4 py-2 d-flex justify-content-between align-items-center gap-2">
          <div className="d-flex align-items-center gap-2 min-w-0 flex-grow-1 overflow-hidden">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary text-light d-lg-none px-2 flex-shrink-0"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open God Console menu"
            >
              <MenuIcon size={17} />
            </button>
            <div className="min-w-0 flex-grow-1 overflow-hidden">
              <div className="fw-bold text-white text-truncate" style={{ fontSize: '0.92rem' }}>
                {navItems.find((n) => n.id === activeTab)?.label || 'Pulse'}
              </div>
              <small className="rk-god-muted d-none d-sm-block text-truncate" style={{ fontSize: '0.71rem' }}>
                Live: {metrics.activeRecent} online • {metrics.realUserCount} active users • {ttlFormatted} left
              </small>
            </div>
          </div>

          <div className="d-flex align-items-center gap-1 gap-sm-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('recovery')}
              className={`btn btn-sm d-inline-flex align-items-center gap-1 px-2 ${
                (scanReport?.issueCount || 0) > 0 || recycleBin.length > 0
                  ? 'btn-outline-warning text-warning fw-semibold'
                  : 'btn-outline-info'
              }`}
              title="Open Firebase Recovery, Auto-Repair & Recycle Bin"
              aria-label="Recovery and Trash"
            >
              <DatabaseIcon size={14} />
              <span className="d-none d-md-inline">
                Recovery{(scanReport?.issueCount || 0) > 0 ? ` (${scanReport.issueCount})` : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={refreshAll}
              disabled={loading}
              className="btn btn-sm btn-outline-secondary text-light d-inline-flex align-items-center gap-1 px-2"
              aria-label="Refresh console"
            >
              <SyncSpinIcon size={14} className={loading ? 'rk-sync-spinner' : ''} />
              <span className="d-none d-md-inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                clearStoredVaultToken();
                onLockVault?.();
              }}
              className="btn btn-sm btn-outline-danger d-lg-none d-inline-flex align-items-center gap-1 px-2"
              aria-label="Lock Vault"
            >
              <LockIcon size={14} />
              <span className="d-none d-sm-inline">Lock</span>
            </button>
          </div>
        </header>

        {/* Mobile Quick Swipeable Tab Bar (1-Tap access to all 8 modules on phone) */}
        <nav className="rk-god-hscroll-tabs d-lg-none" aria-label="Super Admin Sections">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`rk-god-tab-chip ${activeTab === item.id ? 'active' : ''}`}
            >
              {item.icon}
              <span>{item.shortLabel}</span>
            </button>
          ))}
        </nav>

        <main className="p-3 p-lg-4 flex-grow-1 min-w-0 w-100 overflow-hidden">
          {statusBanner && (
            <div className="alert alert-success py-2 small mb-3">{statusBanner}</div>
          )}

          {activeTab === 'pulse' && (
            <div className="d-flex flex-column gap-3 gap-lg-4">
              {/* Executive Founder Showcase Hero Masthead */}
              <div className="rk-god-masthead p-3 p-md-4 d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3">
                <div className="min-w-0">
                  <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
                    <span
                      className="badge rounded-pill d-inline-flex align-items-center gap-1 fw-bold"
                      style={{
                        backgroundColor: 'rgba(34, 197, 94, 0.16)',
                        color: '#4ADE80',
                        border: '1px solid rgba(34, 197, 94, 0.35)',
                        fontSize: '0.66rem',
                      }}
                    >
                      <span className="rounded-circle bg-success d-inline-block" style={{ width: 6, height: 6 }} />
                      FOUNDER COMMAND LIVE
                    </span>
                    <span className="rk-god-muted tabular-nums" style={{ fontSize: '0.72rem' }}>
                      Vault TTL {ttlFormatted} • {metrics.activeRecent} Online
                    </span>
                  </div>
                  <h5 className="fw-bold text-white mb-1">RoomKhata SaaS Operations</h5>
                  <small className="rk-god-muted d-block">
                    Zero-fee UPI billing, silent multi-room support, lockout monitoring, and instant disaster recovery.
                  </small>
                </div>

                <div className="d-flex flex-wrap gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab('recovery')}
                    className="btn btn-sm btn-outline-info fw-semibold d-inline-flex align-items-center gap-1"
                  >
                    <DatabaseIcon size={14} />
                    <span>
                      Health{(scanReport?.issueCount || 0) > 0 ? ` (${scanReport.issueCount})` : ' Check'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('payments')}
                    className="btn btn-sm btn-outline-success fw-semibold d-inline-flex align-items-center gap-1"
                  >
                    <CreditCardIcon size={14} />
                    <span>Orders ({metrics.pendingCount})</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadSaasBackup}
                    className="btn btn-sm btn-primary fw-semibold d-inline-flex align-items-center gap-1"
                  >
                    <InstallIcon size={14} />
                    <span>Backup JSON</span>
                  </button>
                </div>
              </div>

              {/* Anonymous / Orphan Cleanup Alert */}
              {anonymousCount > 0 && (
                <div className="rk-god-card p-3 border-warning d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2">
                  <div className="small min-w-0">
                    <strong className="text-warning">{anonymousCount} Anonymous / Blank Account(s) Found:</strong>{' '}
                    <span className="rk-god-muted">Hidden from user list. Purge cleanly anytime.</span>
                  </div>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handlePurgeAnonymous}
                    className="btn btn-sm btn-warning text-dark fw-bold d-inline-flex align-items-center justify-content-center gap-1 flex-shrink-0"
                  >
                    <TrashIcon size={14} /> Purge Blank Accounts
                  </button>
                </div>
              )}

              {/* Symmetric 4-KPI Bento Grid */}
              <div className="rk-god-kpi-grid">
                <div className="rk-god-kpi-card">
                  <div className="d-flex align-items-center gap-2 min-w-0">
                    <span className="rk-god-icon-badge" style={{ width: 28, height: 28, borderRadius: 8 }}>
                      <UsersIcon size={14} />
                    </span>
                    <small className="rk-god-muted text-uppercase fw-semibold text-truncate" style={{ fontSize: '0.67rem' }}>
                      Active Users
                    </small>
                  </div>
                  <div className="fs-2 fw-bold tabular-nums text-white lh-1">{metrics.realUserCount}</div>
                  <small className="text-info text-truncate" style={{ fontSize: '0.73rem' }}>
                    {metrics.proUsers} Pro • {rooms.length} Rooms
                  </small>
                </div>

                <div className="rk-god-kpi-card">
                  <div className="d-flex align-items-center gap-2 min-w-0">
                    <span className="rk-god-icon-badge sky" style={{ width: 28, height: 28, borderRadius: 8 }}>
                      <ActivityIcon size={14} />
                    </span>
                    <small className="rk-god-muted text-uppercase fw-semibold text-truncate" style={{ fontSize: '0.67rem' }}>
                      Logins Today
                    </small>
                  </div>
                  <div className="fs-2 fw-bold tabular-nums lh-1" style={{ color: '#38BDF8' }}>
                    {metrics.loginsToday}
                  </div>
                  <small className="text-success text-truncate" style={{ fontSize: '0.73rem' }}>
                    {metrics.activeRecent} online right now
                  </small>
                </div>

                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setActiveTab('lockouts')}
                  onKeyDown={(e) => e.key === 'Enter' && setActiveTab('lockouts')}
                  className="rk-god-kpi-card clickable"
                >
                  <div className="d-flex align-items-center gap-2 min-w-0">
                    <span className="rk-god-icon-badge rose" style={{ width: 28, height: 28, borderRadius: 8 }}>
                      <AlertIcon size={14} />
                    </span>
                    <small className="rk-god-muted text-uppercase fw-semibold text-truncate" style={{ fontSize: '0.67rem' }}>
                      3x-Fail Locks
                    </small>
                  </div>
                  <div
                    className="fs-2 fw-bold tabular-nums lh-1"
                    style={{ color: metrics.activeLocksCount > 0 ? '#FB7185' : '#94A3B8' }}
                  >
                    {metrics.activeLocksCount}
                  </div>
                  <small
                    className={`text-truncate ${metrics.activeLocksCount > 0 ? 'text-danger' : 'rk-god-muted'}`}
                    style={{ fontSize: '0.73rem' }}
                  >
                    {metrics.activeLocksCount > 0 ? 'Tap to inspect & unlock' : 'All accounts clear'}
                  </small>
                </div>

                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setActiveTab('payments')}
                  onKeyDown={(e) => e.key === 'Enter' && setActiveTab('payments')}
                  className="rk-god-kpi-card clickable"
                >
                  <div className="d-flex align-items-center gap-2 min-w-0">
                    <span className="rk-god-icon-badge emerald" style={{ width: 28, height: 28, borderRadius: 8 }}>
                      <CreditCardIcon size={14} />
                    </span>
                    <small className="rk-god-muted text-uppercase fw-semibold text-truncate" style={{ fontSize: '0.67rem' }}>
                      Direct Revenue
                    </small>
                  </div>
                  <div className="fs-2 fw-bold tabular-nums lh-1" style={{ color: '#22C55E' }}>
                    ₹{formatINR(metrics.totalRevenue)}
                  </div>
                  <small className="text-success text-truncate" style={{ fontSize: '0.73rem' }}>
                    {metrics.pendingCount > 0 ? `${metrics.pendingCount} pending wait` : '0% aggregator fee'}
                  </small>
                </div>
              </div>

              {/* Rooms Explorer + Live Login Stream */}
              <div className="row g-3">
                <div className="col-12 col-lg-6">
                  <div className="rk-god-card p-3 p-md-4 h-100">
                    <div className="rk-god-card-head mb-3">
                      <span className="rk-god-icon-badge emerald">
                        <RentIcon size={17} />
                      </span>
                      <div className="min-w-0 flex-grow-1">
                        <h6 className="fw-bold mb-0 text-white">All Rooms &amp; Flats ({rooms.length})</h6>
                        <small className="rk-god-muted" style={{ fontSize: '0.72rem' }}>
                          Open any flat in silent Founder Edit mode
                        </small>
                      </div>
                    </div>
                    <div className="d-flex flex-column gap-2" style={{ maxHeight: 320, overflowY: 'auto' }}>
                      {rooms.map((rm) => {
                        const rId = rm.roomId || rm.id;
                        const roomHeadUser = users.find((u) => u.uid === rm.adminUid) || {
                          uid: rm.adminUid,
                          displayName: rm.adminName || 'Room Head',
                          email: '',
                          roomId: rId,
                          role: 'admin',
                        };
                        return (
                          <div
                            key={rId}
                            className="rk-god-sub p-2 px-3 rounded-3 d-flex justify-content-between align-items-center gap-2"
                          >
                            <div className="min-w-0 flex-grow-1 overflow-hidden">
                              <div className="fw-bold text-white text-truncate">{rm.roomName || 'Room'}</div>
                              <small className="rk-god-muted d-block text-truncate" style={{ fontSize: '0.72rem' }}>
                                Head: {rm.adminName || 'Admin'} {rm.upiId ? '• UPI Set' : ''}
                              </small>
                            </div>
                            <button
                              type="button"
                              onClick={() => onEnterGhostMode?.(roomHeadUser, 'god_edit')}
                              className="btn btn-sm py-1 px-2 text-white fw-semibold d-inline-flex align-items-center gap-1 flex-shrink-0"
                              style={{ backgroundColor: '#6366F1', fontSize: '0.74rem' }}
                            >
                              <EyeIcon size={13} /> Open
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="col-12 col-lg-6">
                  <div className="rk-god-card p-3 p-md-4 h-100">
                    <div className="rk-god-card-head mb-3">
                      <span className="rk-god-icon-badge sky">
                        <ActivityIcon size={17} />
                      </span>
                      <div className="min-w-0 flex-grow-1">
                        <h6 className="fw-bold mb-0 text-white">Live Login &amp; Device Telemetry</h6>
                        <small className="rk-god-muted" style={{ fontSize: '0.72rem' }}>
                          Real-time device sessions across PWA &amp; Web
                        </small>
                      </div>
                    </div>
                    {telemetry.length === 0 ? (
                      <div className="rk-god-sub p-4 rounded-3 text-center small rk-god-muted">
                        Login events appear here as users open RoomKhata.
                      </div>
                    ) : (
                      <div className="d-flex flex-column gap-2" style={{ maxHeight: 320, overflowY: 'auto' }}>
                        {telemetry.map((ev) => (
                          <div
                            key={ev.id}
                            className="rk-god-sub p-2 px-3 rounded-3 d-flex justify-content-between align-items-center gap-2 small"
                          >
                            <div className="min-w-0 flex-grow-1 overflow-hidden">
                              <div className="fw-semibold text-white text-truncate">
                                {ev.displayName || ev.email}
                              </div>
                              <small className="rk-god-muted text-truncate d-block" style={{ fontSize: '0.7rem' }}>
                                {ev.deviceSummary || 'Web'} • {ev.role === 'member' ? 'Member' : 'Room Head'}
                              </small>
                            </div>
                            <span className="rk-god-muted tabular-nums flex-shrink-0" style={{ fontSize: '0.7rem' }}>
                              {ev.createdAt
                                ? new Date(ev.createdAt).toLocaleTimeString('en-IN', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'users' && (
            <GodUsersAndGhostTab
              users={users}
              rooms={rooms}
              busyUid={busyUid}
              onEnterGhostMode={async (targetUser, ghostModeType) => {
                await callVaultApi('append-private-audit', {
                  body: {
                    action: 'GHOST_MODE_OPENED',
                    targetUid: targetUser.uid,
                    note: `${ghostModeType}: ${targetUser.displayName || targetUser.email}`,
                  },
                }).catch(() => {});
                onEnterGhostMode?.(targetUser, ghostModeType);
              }}
              onChangePlan={handleChangePlan}
              onToggleOverride={handleToggleOverride}
              onToggleSuspend={handleToggleSuspend}
              onRevokeSessions={handleRevokeSessions}
              onDeleteUser={handleDeleteUser}
            />
          )}

          {activeTab === 'lockouts' && (
            <div className="rk-god-card p-3 p-md-4 d-flex flex-column gap-3">
              <div className="rk-god-card-head">
                <span className="rk-god-icon-badge rose">
                  <AlertIcon size={18} />
                </span>
                <div className="min-w-0 flex-grow-1">
                  <h5 className="mb-0 fw-bold text-white">3 Wrong Password Lockout Monitor</h5>
                  <small className="rk-god-muted d-block mt-1">
                    Users failing login 3 times are automatically locked for 24 hours. Tap Unlock to restore access instantly.
                  </small>
                </div>
              </div>

              {lockouts.length === 0 ? (
                <div className="rk-god-sub p-4 text-center small rk-god-muted">
                  All accounts clean — zero users are currently locked out due to wrong passwords.
                </div>
              ) : (
                <div className="row g-3">
                  {lockouts.map((lk) => {
                    const remainingMs = Math.max(0, Number(lk.lockedUntilMs || 0) - Date.now());
                    return (
                      <div key={lk.id} className="col-12 col-lg-6">
                        <div className="rk-god-sub p-3 rounded-3 d-flex flex-column gap-2 border border-danger border-opacity-50">
                          <div className="d-flex justify-content-between align-items-start gap-2">
                            <div className="min-w-0 flex-grow-1 overflow-hidden">
                              <div className="fw-bold text-white text-truncate">
                                {lk.displayName || lk.email}
                              </div>
                              <small className="rk-god-muted d-block text-truncate">{lk.email}</small>
                            </div>
                            <span className="badge bg-danger flex-shrink-0">
                              {lk.attempts} FAILURES
                            </span>
                          </div>
                          <div className="d-flex flex-wrap justify-content-between small rk-god-muted tabular-nums">
                            <span>Device: {lk.deviceSummary || 'Web'}</span>
                            <span className="text-warning fw-semibold">
                              {remainingMs > 0 ? `Unlocks in ${formatLockoutDuration(remainingMs)}` : 'Expired'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleUnlockLockout(lk)}
                            className="btn btn-sm btn-success fw-bold d-inline-flex align-items-center justify-content-center gap-1 mt-1"
                          >
                            <UnlockIcon size={14} /> Unlock Account Immediately
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'payments' && (
            <GodPaymentsTab
              orders={orders}
              payoutConfig={payoutConfig}
              onApproveOrder={handleApproveOrder}
              onRejectOrder={handleRejectOrder}
              onSimulateBankWebhook={handleSimulateBankWebhook}
            />
          )}

          {activeTab === 'features' && (
            <GodFeaturesAndPricingTab
              featuresConfig={featuresConfig}
              pricingConfig={pricingConfig}
              onSaveFeatures={(next) =>
                saveConfigWithAutoSnapshot('Auto Backup: Feature Flags', () => saveSystemFeatures(next))
              }
              onSavePricing={(next) =>
                saveConfigWithAutoSnapshot('Auto Backup: Pricing & Coupons', () => saveSystemPricing(next))
              }
              onArchivePricingItem={(itemType, payload) =>
                callVaultApi('archive-to-trash', {
                  body: {
                    itemType,
                    itemId: payload?.id || payload?.code,
                    title: payload?.name || payload?.code || 'Pricing Item',
                    subtitle: itemType === 'pricing_plan' ? `₹${payload?.price || 0}` : `Coupon ${payload?.code}`,
                    payload,
                  },
                })
                  .then((res) => {
                    if (res?.entry) setRecycleBin((prev) => [res.entry, ...prev]);
                  })
                  .catch(() => {})
              }
            />
          )}

          {activeTab === 'posters' && (
            <GodPostersTab
              campaigns={campaigns}
              onSaveCampaigns={(next) =>
                saveConfigWithAutoSnapshot('Auto Backup: Promo Posters', () => saveSystemCampaigns(next))
              }
              onArchivePoster={(poster) =>
                callVaultApi('archive-to-trash', {
                  body: {
                    itemType: 'poster',
                    itemId: poster.id,
                    title: poster.title || 'Promo Poster',
                    subtitle: `${poster.placement || 'hero'} • Coupon ${poster.couponCode || 'NONE'}`,
                    payload: poster,
                  },
                })
                  .then((res) => {
                    if (res?.entry) setRecycleBin((prev) => [res.entry, ...prev]);
                  })
                  .catch(() => {})
              }
            />
          )}

          {activeTab === 'recovery' && (
            <GodRecoveryTab
              recycleBin={recycleBin}
              snapshots={snapshots}
              scanReport={scanReport}
              busy={recoveryBusy}
              onScanFirebase={handleScanFirebase}
              onRepairFirebase={handleRepairFirebase}
              onRestoreTrashItem={handleRestoreTrashItem}
              onPurgeTrashItem={handlePurgeTrashItem}
              onCreateSnapshot={handleCreateSnapshot}
              onRestoreSnapshot={handleRestoreSnapshot}
              onImportJsonBackup={handleImportJsonBackup}
              onDownloadFullBackup={handleDownloadSaasBackup}
            />
          )}

          {activeTab === 'vault' && (
            <GodVaultAndPayoutTab
              payoutConfig={payoutConfig}
              vaultStatus={vaultStatus}
              privateAudit={privateAudit}
              onSavePayoutConfig={async (nextCfg) => {
                const res = await callVaultApi('save-payout-config', { body: nextCfg });
                setPayoutConfig(res.payoutConfig);
              }}
              onRefreshStatus={refreshAll}
            />
          )}
        </main>
      </div>

      {/* MOBILE BOTTOM SHEET & 5-TAB BAR (< 992px) */}
      {moreSheetOpen && (
        <div className="d-lg-none">
          <div className="rk-drawer-backdrop" onClick={() => setMoreSheetOpen(false)} />
          <div
            className="rk-bottom-sheet"
            style={{
              backgroundColor: '#121826',
              color: '#F8FAFC',
              borderTop: '1px solid rgba(148,163,184,0.22)',
            }}
          >
            <div className="rk-sheet-handle" />
            <div className="d-flex justify-content-between align-items-center mb-3">
              <span className="fw-bold">Sovereign Controls</span>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary text-light"
                onClick={() => setMoreSheetOpen(false)}
              >
                <CloseIcon size={16} />
              </button>
            </div>
            <div className="row g-2 mb-3">
              {[
                { id: 'features', label: 'Flags & Price', icon: <SlidersIcon size={18} className="text-info" /> },
                { id: 'posters', label: 'Promo Posters', icon: <MegaphoneIcon size={18} className="text-warning" /> },
                { id: 'recovery', label: 'Recovery & Trash', icon: <UndoIcon size={18} className="text-success" /> },
                { id: 'vault', label: '4-Auth & Payout', icon: <CrownIcon size={18} className="text-success" /> },
                { id: 'pulse', label: 'Rooms & Pulse', icon: <ServerIcon size={18} className="text-primary" /> },
              ].map((tile) => (
                <div key={tile.id} className="col-6">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreSheetOpen(false);
                      setActiveTab(tile.id);
                    }}
                    className="rk-god-sub p-3 rounded-3 w-100 text-start d-flex align-items-center gap-2 text-white"
                  >
                    {tile.icon}
                    <span className="fw-bold small">{tile.label}</span>
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={onExitConsole}
              className="btn btn-outline-light w-100 rk-btn-touch d-flex align-items-center justify-content-center gap-2"
            >
              <LogOutIcon size={16} />
              <span>Return to My RoomKhata App</span>
            </button>
          </div>
        </div>
      )}

      <nav className="rk-god-mobile-dock d-lg-none" aria-label="Super Admin Mobile Navigation">
        {[
          { id: 'pulse', label: 'Pulse', icon: <ActivityIcon size={18} /> },
          { id: 'users', label: 'Users', icon: <UsersIcon size={18} /> },
          {
            id: 'lockouts',
            label: metrics.activeLocksCount > 0 ? `Locks (${metrics.activeLocksCount})` : 'Locks',
            icon: <AlertIcon size={18} />,
          },
          {
            id: 'payments',
            label: metrics.pendingCount > 0 ? `Pay (${metrics.pendingCount})` : 'Pay',
            icon: <CreditCardIcon size={18} />,
          },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rk-dock-btn ${activeTab === tab.id ? 'active' : ''}`}
          >
            <span className="rk-dock-icon-pill">{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        ))}

        <button
          type="button"
          onClick={() => setMoreSheetOpen((p) => !p)}
          className={`rk-dock-btn ${['features', 'posters', 'recovery', 'vault'].includes(activeTab) ? 'active' : ''}`}
        >
          <span className="rk-dock-icon-pill">
            <MoreIcon size={18} />
          </span>
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
