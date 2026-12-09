import { useEffect, useRef, useState } from 'react';
import BrandLogo from './BrandLogo.jsx';
import CustomSelect from './CustomSelect.jsx';
import {
  AuditIcon,
  BookOpenIcon,
  ChatIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CloseIcon,
  CloudIcon,
  CrownIcon,
  DashboardIcon,
  InstallIcon,
  LedgerIcon,
  MenuIcon,
  MoonIcon,
  MoreIcon,
  PanelLeftIcon,
  PdfIcon,
  PlusIcon,
  PoolIcon,
  SettingsIcon,
  ShieldIcon,
  ShopIcon,
  SunIcon,
  SyncSpinIcon,
  TrendIcon,
  WalletIcon,
} from './Icons.jsx';
import ProfileModal from './ProfileModal.jsx';
import SectionInfoButton from './SectionInfoButton.jsx';
import { useGuide } from '../context/GuideContext.jsx';
import { APP_ROUTES } from '../utils/routes.jsx';

function formatCompactMonth(label, id) {
  const src = String(label || id || '').trim();
  const match = src.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (match) {
    return `${match[1].slice(0, 3)} '${match[2].slice(2)}`;
  }
  return src.length > 9 ? `${src.slice(0, 8)}…` : src;
}

export function CloudSyncPill({ syncState }) {
  if (syncState === 'syncing') {
    return (
      <span
        className="rk-tag-chip tabular-nums"
        style={{
          backgroundColor: 'var(--rk-brand-soft)',
          color: 'var(--rk-crimson)',
          borderColor: 'var(--rk-crimson)',
          fontSize: '0.72rem',
        }}
      >
        <SyncSpinIcon size={13} className="rk-sync-spinner" />
        <span>Syncing</span>
      </span>
    );
  }

  if (syncState === 'offline') {
    return (
      <span
        className="rk-tag-chip tabular-nums"
        style={{
          backgroundColor: 'var(--rk-gold-soft)',
          color: 'var(--rk-gold-text)',
          borderColor: 'var(--rk-border-strong)',
          fontSize: '0.72rem',
        }}
      >
        <span
          className="rounded-circle d-inline-block"
          style={{ width: 7, height: 7, backgroundColor: 'var(--rk-gold)' }}
        />
        <span>Offline</span>
      </span>
    );
  }

  return (
    <span
      className="rk-tag-chip tabular-nums"
      style={{
        backgroundColor: 'var(--rk-cyan-soft)',
        color: 'var(--rk-cyan)',
        borderColor: 'var(--rk-border-cyan)',
        fontSize: '0.72rem',
      }}
    >
      <span className="rk-sync-dot-pulse" />
      <CloudIcon size={13} />
      <span className="d-none d-sm-inline">Synced</span>
    </span>
  );
}

export function MobileBottomBar({
  activeRoute,
  onNavigate,
  isAdmin = true,
  realIsAdmin = true,
  onQuickAction,
  onCloneNextMonth,
  installPromptEvent,
  onInstallPwa,
  theme,
  onToggleTheme,
  roomName,
  impersonatedMember = null,
  showAdminHub = false,
  effectiveTier = 'free',
  onRequestUpgrade,
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const { openAllGuides } = useGuide();

  useEffect(() => {
    setMoreOpen(false);
  }, [activeRoute]);

  const handleGo = (route, tab = null) => {
    setMoreOpen(false);
    if (tab && onQuickAction) {
      onQuickAction(route, tab);
    } else {
      onNavigate(route);
    }
  };

  const isMoreRoute = ['/exit-pool', '/pdf-studio', '/analytics', '/admin-hub'].includes(activeRoute);

  return (
    <>
      {moreOpen && (
        <>
          <div className="rk-drawer-backdrop d-lg-none" onClick={() => setMoreOpen(false)} aria-hidden="true" />
          <div className="rk-bottom-sheet d-lg-none" role="dialog" aria-label="More navigation & tools">
            <div className="rk-sheet-handle" />
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div>
                <div className="fw-bold">{roomName || 'RoomKhata'} Tools</div>
                <small className="rk-muted">Statements, exit pool &amp; workspace controls</small>
              </div>
              <button
                type="button"
                className="rk-topbar-btn justify-content-center px-2"
                style={{ width: 38, height: 38 }}
                onClick={() => setMoreOpen(false)}
                aria-label="Close more menu"
              >
                <CloseIcon size={17} />
              </button>
            </div>

            <div className="row g-2 mb-3">
              <div className="col-6">
                <button
                  type="button"
                  className={`rk-sheet-tile w-100 ${activeRoute === '/pdf-studio' ? 'active' : ''}`}
                  onClick={() => handleGo('/pdf-studio')}
                >
                  <PdfIcon size={20} style={{ color: 'var(--rk-brand)' }} />
                  <div>
                    <div className="fw-bold small">PDF &amp; UPI QR</div>
                    <small className="rk-muted" style={{ fontSize: '0.7rem' }}>Slips &amp; WhatsApp</small>
                  </div>
                </button>
              </div>
              <div className="col-6">
                <button
                  type="button"
                  className={`rk-sheet-tile w-100 ${activeRoute === '/exit-pool' ? 'active' : ''}`}
                  onClick={() => handleGo('/exit-pool')}
                >
                  <PoolIcon size={20} style={{ color: 'var(--rk-mint)' }} />
                  <div>
                    <div className="fw-bold small">Exit Pool</div>
                    <small className="rk-muted" style={{ fontSize: '0.7rem' }}>Deposit &amp; split</small>
                  </div>
                </button>
              </div>
              <div className="col-6">
                <button
                  type="button"
                  className={`rk-sheet-tile w-100 ${activeRoute === '/analytics' ? 'active' : ''}`}
                  onClick={() => handleGo('/analytics')}
                >
                  <TrendIcon size={20} style={{ color: 'var(--rk-gold-text)' }} />
                  <div>
                    <div className="fw-bold small">Trends &amp; Logs</div>
                    <small className="rk-muted" style={{ fontSize: '0.7rem' }}>Charts &amp; audit</small>
                  </div>
                </button>
              </div>
              {showAdminHub && (
                <div className="col-6">
                  <button
                    type="button"
                    className={`rk-sheet-tile w-100 ${activeRoute === '/admin-hub' ? 'active' : ''}`}
                    onClick={() => handleGo('/admin-hub')}
                  >
                    <ShieldIcon size={20} style={{ color: 'var(--rk-brand)' }} />
                    <div>
                      <div className="fw-bold small">Admin Hub</div>
                      <small className="rk-muted" style={{ fontSize: '0.7rem' }}>Access &amp; vault</small>
                    </div>
                  </button>
                </div>
              )}
            </div>

            <div className="d-flex flex-column gap-2">
              {effectiveTier === 'free' && !impersonatedMember && onRequestUpgrade && (
                <button
                  type="button"
                  className="btn btn-sm rk-btn-brand w-100 rk-btn-touch d-flex align-items-center justify-content-center gap-2"
                  onClick={() => {
                    setMoreOpen(false);
                    onRequestUpgrade('');
                  }}
                >
                  <CrownIcon size={16} />
                  <span>Upgrade to Pro</span>
                </button>
              )}
              {isAdmin && onCloneNextMonth && (
                <button
                  type="button"
                  className="btn btn-sm rk-btn-emerald w-100 rk-btn-touch d-flex align-items-center justify-content-center gap-2"
                  onClick={() => {
                    setMoreOpen(false);
                    onCloneNextMonth();
                  }}
                >
                  <PlusIcon size={16} />
                  <span>Clone to Next Month</span>
                </button>
              )}

              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-sm rk-btn-hud-outline flex-fill rk-btn-touch d-flex align-items-center justify-content-center gap-2"
                  onClick={() => {
                    setMoreOpen(false);
                    openAllGuides();
                  }}
                >
                  <BookOpenIcon size={16} />
                  <span>App Guide</span>
                </button>
                {onToggleTheme && (
                  <button
                    type="button"
                    className="btn btn-sm rk-btn-hud-outline flex-fill rk-btn-touch d-flex align-items-center justify-content-center gap-2"
                    onClick={onToggleTheme}
                  >
                    {theme === 'light' ? <MoonIcon size={16} /> : <SunIcon size={16} />}
                    <span>{theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
                  </button>
                )}
                {installPromptEvent && onInstallPwa && (
                  <button
                    type="button"
                    className="btn btn-sm rk-btn-cyan flex-fill rk-btn-touch d-flex align-items-center justify-content-center gap-2"
                    onClick={() => {
                      setMoreOpen(false);
                      onInstallPwa();
                    }}
                  >
                    <InstallIcon size={16} />
                    <span>Install PWA</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      <nav className="rk-mobile-dock d-lg-none" aria-label="Mobile Navigation">
        <button
          type="button"
          className={`rk-dock-btn ${activeRoute === '/dashboard' ? 'active' : ''}`}
          onClick={() => handleGo('/dashboard')}
        >
          <span className="rk-dock-icon-pill">
            <DashboardIcon size={19} />
          </span>
          <span>Home</span>
        </button>

        <button
          type="button"
          className={`rk-dock-btn ${activeRoute === '/expenses' ? 'active' : ''}`}
          onClick={() => handleGo('/expenses', isAdmin ? 'shop' : 'shop')}
        >
          <span className="rk-dock-icon-pill">
            <ShopIcon size={19} />
          </span>
          <span>Expenses</span>
        </button>

        <button
          type="button"
          className={`rk-dock-btn ${activeRoute === '/settlements' ? 'active' : ''}`}
          onClick={() => handleGo('/settlements')}
        >
          <span className="rk-dock-icon-pill">
            <LedgerIcon size={19} />
          </span>
          <span>Ledger</span>
        </button>

        <button
          type="button"
          className={`rk-dock-btn ${activeRoute === '/my-expenses' ? 'active' : ''}`}
          onClick={() => handleGo('/my-expenses')}
        >
          <span className="rk-dock-icon-pill">
            <WalletIcon size={19} />
          </span>
          <span>Wallet</span>
        </button>

        <button
          type="button"
          className={`rk-dock-btn ${moreOpen || isMoreRoute ? 'active' : ''}`}
          onClick={() => setMoreOpen((p) => !p)}
          aria-expanded={moreOpen}
        >
          <span className="rk-dock-icon-pill">
            <MoreIcon size={19} />
          </span>
          <span>More</span>
        </button>
      </nav>
    </>
  );
}

export function CreatorFooter({ lastSyncAt, syncState, onSecretTrigger }) {
  const tapTimesRef = useRef([]);

  const handleSignatureTap = () => {
    if (!onSecretTrigger) return;
    const now = Date.now();
    const recent = tapTimesRef.current.filter((t) => now - t < 3000);
    recent.push(now);
    tapTimesRef.current = recent;
    if (recent.length >= 7) {
      tapTimesRef.current = [];
      onSecretTrigger();
    }
  };

  return (
    <footer className="rk-creator-footer mt-auto">
      <div className="d-flex flex-wrap align-items-center justify-content-center justify-content-lg-between gap-2 small rk-muted px-2">
        <div className="d-none d-lg-flex align-items-center gap-2">
          <span className="rk-hud-title fw-bold" style={{ color: 'var(--rk-brand)' }}>
            ROOMKHATA
          </span>
          <span>•</span>
          <span className="tabular-nums">
            {syncState === 'offline'
              ? 'Local Cache'
              : `Synced: ${new Date(lastSyncAt).toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`}
          </span>
        </div>

        <div
          onClick={handleSignatureTap}
          className="rk-signature-badge fw-semibold mx-auto mx-lg-0 d-inline-flex align-items-center gap-1"
          style={{ userSelect: 'none' }}
        >
          <span>Developed with</span>
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="currentColor"
            className="rk-heart"
            aria-hidden="true"
          >
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
          <span>by</span>
          <span style={{ color: 'var(--rk-brand)' }}>Arpit Singh Yadav</span>
        </div>
      </div>
    </footer>
  );
}

export default function Navbar({
  activeRoute,
  onNavigate,
  cycles,
  activeCycleId,
  onSelectCycle,
  onCloneNextMonth,
  onCreateOrSwitchMonth,
  theme,
  onToggleTheme,
  upiSettings,
  syncState,
  installPromptEvent,
  onInstallPwa,
  onResetAllData,
  isAdmin = true,
  realIsAdmin = true,
  impersonatedMember = null,
  onSwitchMember,
  roomMembers = [],
  summary = null,
  firebaseUser = null,
  userProfile = null,
  roomMeta = null,
  onSaveProfile,
  onOpenAuth,
  onLogout,
  onOpenChat,
  messageCount = 0,
  railPinned = false,
  onToggleRailPin,
  showAdminHub = false,
  canRoomHeadRemoteEdit = true,
  effectiveTier = 'free',
  onRequestUpgrade,
}) {
  const [showSettings, setShowSettings] = useState(false);
  const [showDrawer, setShowDrawer] = useState(false);
  const { openAllGuides } = useGuide();
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [pickMonth, setPickMonth] = useState(() => new Date().getMonth() + 1);
  const [pickYear, setPickYear] = useState(new Date().getFullYear());
  const [copyFromCurrent, setCopyFromCurrent] = useState(true);

  // Page Scroll Progress + Floating Back-to-Top state
  const [pageScrollPct, setPageScrollPct] = useState(0);
  const [showScrollTop, setShowScrollTop] = useState(false);

  // Custom Sidebar Scroller state
  const railScrollRef = useRef(null);
  const [railScrollState, setRailScrollState] = useState({ scrollable: false, thumbPct: 0, thumbHeightPct: 40 });

  useEffect(() => {
    const updatePageScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - document.documentElement.clientHeight
      );
      const hasOverflow = document.documentElement.scrollHeight > document.documentElement.clientHeight + 40;
      setPageScrollPct(hasOverflow ? Math.min(100, Math.round((scrollTop / maxScroll) * 100)) : 0);
      setShowScrollTop(scrollTop > 180);
    };

    updatePageScroll();
    window.addEventListener('scroll', updatePageScroll, { passive: true });
    window.addEventListener('resize', updatePageScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updatePageScroll);
      window.removeEventListener('resize', updatePageScroll);
    };
  }, [activeRoute]);

  const handleRailScroll = () => {
    const el = railScrollRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const scrollable = scrollHeight > clientHeight + 2;
    if (!scrollable) {
      setRailScrollState({ scrollable: false, thumbPct: 0, thumbHeightPct: 100 });
      return;
    }
    const thumbHeightPct = Math.max(22, Math.round((clientHeight / scrollHeight) * 100));
    const maxTop = scrollHeight - clientHeight;
    const thumbPct = maxTop > 0 ? (scrollTop / maxTop) * (100 - thumbHeightPct) : 0;
    setRailScrollState({ scrollable: true, thumbPct, thumbHeightPct });
  };

  useEffect(() => {
    handleRailScroll();
    window.addEventListener('resize', handleRailScroll, { passive: true });
    return () => window.removeEventListener('resize', handleRailScroll);
  }, [realIsAdmin, railPinned, showAdminHub]);

  const visibleRoutes = APP_ROUTES.filter((r) => !r.adminOnly || showAdminHub);
  const mainRoutes = visibleRoutes.filter((r) => r.section === 'main');
  const toolRoutes = visibleRoutes.filter((r) => r.section === 'tools');
  const activeRouteMeta = visibleRoutes.find((r) => r.path === activeRoute) || visibleRoutes[0];

  const handleOpenSettings = () => {
    setShowSettings(true);
    setShowDrawer(false);
  };

  const displayTarget = impersonatedMember || userProfile;
  const activeUserName =
    displayTarget?.displayName || (!impersonatedMember ? upiSettings.displayName : '') || 'U';
  const avatarInitial = activeUserName.charAt(0).toUpperCase();
  const userPhoto = displayTarget?.photoDataUrl || '';

  const renderLinks = (list, closeAfter = false) =>
    list.map((route) => {
      const isActive = activeRoute === route.path;
      return (
        <button
          key={route.path}
          type="button"
          className={`rk-nav-link ${isActive ? 'active' : ''}`}
          onClick={() => {
            onNavigate(route.path);
            if (closeAfter) setShowDrawer(false);
          }}
          title={route.label}
        >
          <span className="rk-nav-icon">{route.icon}</span>
          <span className={closeAfter ? 'fw-semibold text-truncate' : 'rk-slider-label fw-semibold text-truncate'}>
            {route.label}
          </span>
        </button>
      );
    });

  // Back-to-top ring circumference
  const ringR = 19;
  const ringC = 2 * Math.PI * ringR;
  const ringOffset = ringC * (1 - pageScrollPct / 100);

  return (
    <>
      {/* =========================================================
          DESKTOP MODERN WORKSPACE SIDEBAR (>=992px)
          ========================================================= */}
      <aside
        className={`rk-slider-rail d-none d-lg-block ${railPinned ? 'expanded' : ''}`}
        aria-label="Sidebar Navigation"
      >
        <div className="rk-slider-rail-inner">
          {/* Top Brand + Integrated Toggle Row */}
          <div className="rk-rail-brand">
            <button
              type="button"
              onClick={() => onNavigate('/dashboard')}
              className="btn btn-link p-0 text-decoration-none d-flex align-items-center min-w-0"
            >
              <BrandLogo
                size={railPinned ? 30 : 28}
                showText={railPinned}
                labelClassName="rk-slider-label"
              />
            </button>
            {onToggleRailPin && (
              <button
                type="button"
                className="rk-sidebar-toggle"
                onClick={onToggleRailPin}
                title={railPinned ? 'Collapse Sidebar' : 'Expand Sidebar'}
                aria-label={railPinned ? 'Collapse Sidebar' : 'Expand Sidebar'}
              >
                <PanelLeftIcon size={17} />
              </button>
            )}
          </div>

          {/* Room Context Card + Top Primary CTA */}
          <div className="rk-workspace-card">
            <div className="min-w-0 lh-sm">
              <div className="fw-bold small text-truncate">{roomMeta?.roomName || 'My RoomKhata'}</div>
              <small className="rk-muted tabular-nums" style={{ fontSize: '0.7rem' }}>
                {summary?.activeCount || 0} active member{(summary?.activeCount || 0) === 1 ? '' : 's'}
              </small>
            </div>
            <span className="rk-badge-indigo flex-shrink-0" style={{ fontSize: '0.62rem' }}>
              {isAdmin ? 'ADMIN' : 'MEMBER'}
            </span>
          </div>

          <button
            type="button"
            className="rk-rail-cta"
            onClick={() => onNavigate('/expenses')}
            title="New Expense Entry"
          >
            <PlusIcon size={17} />
            <span className="rk-slider-label">New Expense</span>
          </button>

          {/* Scrollable Navigation + Custom Sleek Track Scroller */}
          <div className="rk-rail-scroll-wrap flex-grow-1 position-relative overflow-hidden d-flex">
            <div
              ref={railScrollRef}
              onScroll={handleRailScroll}
              className="rk-rail-scroll rk-nav-scroller flex-grow-1"
            >
              <div className="rk-rail-group-title rk-slider-label">Menu</div>
              {renderLinks(mainRoutes)}

              <div className="rk-rail-divider my-2" />

              <div className="rk-rail-group-title rk-slider-label">
                {showAdminHub ? 'Reports & Admin' : 'Reports & Tools'}
              </div>
              {renderLinks(toolRoutes)}
            </div>

            {/* Custom Sidebar Scroller Track (appears smoothly when overflowing) */}
            {railScrollState.scrollable && (
              <div className="rk-custom-rail-track" aria-hidden="true">
                <div
                  className="rk-custom-rail-thumb"
                  style={{
                    top: `${railScrollState.thumbPct}%`,
                    height: `${railScrollState.thumbHeightPct}%`,
                  }}
                />
              </div>
            )}
          </div>

          {/* Bottom Actions + User Profile Dock */}
          <div className="rk-rail-bottom">
            {effectiveTier === 'free' && !impersonatedMember && onRequestUpgrade && (
              <button
                type="button"
                className="btn btn-sm rk-btn-brand w-100 d-flex align-items-center justify-content-center gap-2 mb-1"
                onClick={() => onRequestUpgrade('')}
              >
                <CrownIcon size={15} />
                <span className="rk-slider-label">Upgrade to Pro</span>
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                className="rk-nav-link"
                onClick={onCloneNextMonth}
                title="Clone to Next Month"
              >
                <span className="rk-nav-icon rk-text-gold">
                  <PlusIcon size={18} />
                </span>
                <span className="rk-slider-label fw-semibold">Clone Month</span>
              </button>
            )}

            <button
              type="button"
              className="rk-nav-link"
              onClick={openAllGuides}
              title="RoomKhata User Guide"
            >
              <span className="rk-nav-icon">
                <BookOpenIcon size={18} />
              </span>
              <span className="rk-slider-label fw-semibold">App Guide</span>
            </button>

            <button
              type="button"
              className="rk-rail-user-btn"
              onClick={handleOpenSettings}
              title={`${activeUserName} — Profile & Settings`}
            >
              <div className="rk-avatar-ring flex-shrink-0" style={{ width: 32, height: 32, fontSize: '0.8rem' }}>
                {userPhoto ? (
                  <img src={userPhoto} alt={activeUserName} className="w-100 h-100 object-fit-cover" />
                ) : (
                  avatarInitial
                )}
              </div>
              <div className="rk-slider-label text-start flex-grow-1 min-w-0 lh-sm">
                <div className="fw-bold small text-truncate">{activeUserName}</div>
                <small className="rk-muted" style={{ fontSize: '0.68rem' }}>
                  {impersonatedMember ? 'Admin Preview' : isAdmin ? 'Room Admin' : 'Roommate'}
                </small>
              </div>
              <SettingsIcon size={15} className="rk-slider-label rk-muted flex-shrink-0" />
            </button>
          </div>
        </div>
      </aside>

      {/* =========================================================
          CLEAN DOCKED TOP BAR (DESKTOP & MOBILE) + CUSTOM SCROLL PROGRESS LINE
          ========================================================= */}
      <header className="rk-hud-topbar">
        <div className="d-flex align-items-center gap-1 gap-sm-2 min-w-0">
          <button
            type="button"
            className="rk-topbar-btn d-flex d-lg-none justify-content-center px-2 flex-shrink-0"
            style={{ width: 34, height: 34, color: 'var(--rk-cyan)' }}
            onClick={() => setShowDrawer(true)}
            aria-label="Open Navigation Drawer"
          >
            <MenuIcon size={17} />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className="btn btn-link p-0 text-decoration-none d-flex d-lg-none align-items-center flex-shrink-0"
          >
            <BrandLogo size={28} compact labelClassName="d-none d-sm-flex" />
          </button>

          <div className="d-none d-lg-flex align-items-center gap-2 min-w-0">
            <span className="small rk-muted fw-medium text-truncate">
              {roomMeta?.roomName || 'RoomKhata'}
            </span>
            <ChevronRightIcon size={14} className="rk-muted flex-shrink-0" />
            <span className="fw-bold rk-heading text-truncate" style={{ fontSize: '0.98rem' }}>
              {activeRouteMeta?.label}
            </span>
          </div>
        </div>

        <div className="d-flex align-items-center gap-1 gap-sm-2 flex-shrink-0">
          {effectiveTier === 'free' && !impersonatedMember && onRequestUpgrade && (
            <button
              type="button"
              className="btn btn-sm rk-btn-brand d-inline-flex align-items-center justify-content-center gap-1 px-2 px-sm-3 flex-shrink-0"
              style={{ height: 34 }}
              onClick={() => onRequestUpgrade('')}
              title="Upgrade to RoomKhata Pro"
              aria-label="Upgrade to RoomKhata Pro"
            >
              <CrownIcon size={15} />
              <span className="d-none d-md-inline">Go Pro</span>
            </button>
          )}

          {activeRoute !== '/expenses' && (
            <button
              type="button"
              className="btn btn-sm rk-btn-brand d-none d-xl-inline-flex align-items-center gap-1 px-3"
              onClick={() => onNavigate('/expenses')}
            >
              <PlusIcon size={14} />
              <span>Add Bill</span>
            </button>
          )}
          <div className="d-none d-sm-inline-flex">
            <CloudSyncPill syncState={syncState} />
          </div>

          <div className="d-md-none" style={{ width: 'clamp(88px, 26vw, 98px)' }}>
            <CustomSelect
              compact
              className="rk-select-right"
              value={activeCycleId}
              onChange={onSelectCycle}
              options={cycles.map((c) => ({
                value: c.id,
                label: formatCompactMonth(c.monthLabel, c.id),
              }))}
              footerAction={
                isAdmin
                  ? {
                      label: 'Add / Pick Any Month',
                      onClick: () => setShowMonthPicker(true),
                    }
                  : null
              }
            />
          </div>

          <div className="d-none d-md-block" style={{ minWidth: '158px' }}>
            <CustomSelect
              compact
              value={activeCycleId}
              onChange={onSelectCycle}
              options={cycles.map((c) => ({
                value: c.id,
                label: c.monthLabel || c.id,
              }))}
              footerAction={
                isAdmin
                  ? {
                      label: 'Add / Pick Any Month',
                      onClick: () => setShowMonthPicker(true),
                    }
                  : null
              }
            />
          </div>

          <button
            type="button"
            className="rk-topbar-btn position-relative justify-content-center px-2"
            style={{ width: 34, height: 34, color: 'var(--rk-cyan)' }}
            onClick={onOpenChat}
            title="Room Group Chat"
            aria-label="Open Room Chat"
          >
            <ChatIcon size={17} />
            {messageCount > 0 && (
              <span
                className="position-absolute badge rounded-pill"
                style={{
                  top: -4,
                  right: -4,
                  backgroundColor: 'var(--rk-crimson)',
                  fontSize: '0.58rem',
                  padding: '0.18em 0.42em',
                }}
              >
                {messageCount > 99 ? '99+' : messageCount}
              </span>
            )}
          </button>

          <button
            type="button"
            className="rk-topbar-btn justify-content-center px-2"
            style={{ width: 34, height: 34, color: 'var(--rk-gold-text)' }}
            onClick={onToggleTheme}
            title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
            aria-label="Toggle theme"
          >
            {theme === 'light' ? <MoonIcon size={17} /> : <SunIcon size={17} />}
          </button>

          {(!firebaseUser || firebaseUser.isAnonymous) && (
            <button
              type="button"
              className="btn btn-sm rk-btn-brand d-none d-md-inline-flex align-items-center gap-1 px-3"
              onClick={onOpenAuth}
            >
              <ShieldIcon size={14} />
              <span>Login</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleOpenSettings}
            className="rk-avatar-ring p-0 border-0 cursor-pointer flex-shrink-0"
            style={{ width: 34, height: 34 }}
            title={`${activeUserName} — Profile`}
          >
            {userPhoto ? (
              <img src={userPhoto} alt={activeUserName} className="w-100 h-100 object-fit-cover" />
            ) : (
              avatarInitial
            )}
          </button>
        </div>

        {/* Custom Sleek Top Scroll Progress Bar */}
        <div className="rk-top-scroll-track" aria-hidden="true">
          <div className="rk-top-scroll-fill" style={{ width: `${pageScrollPct}%` }} />
        </div>
      </header>

      {/* =========================================================
          DESKTOP SCROLL-PROGRESS BACK-TO-TOP BUTTON (>= 992px ONLY)
          ========================================================= */}
      {showScrollTop && (
        <button
          type="button"
          className="rk-scroll-top-btn d-none d-lg-grid"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          title={`Scroll to top (${pageScrollPct}%)`}
          aria-label="Scroll back to top"
        >
          <svg viewBox="0 0 46 46" width="46" height="46" className="position-absolute inset-0" aria-hidden="true">
            <circle
              cx="23"
              cy="23"
              r={ringR}
              fill="none"
              stroke="var(--rk-border)"
              strokeWidth="2.5"
            />
            <circle
              cx="23"
              cy="23"
              r={ringR}
              fill="none"
              stroke="var(--rk-cyan)"
              strokeWidth="2.5"
              strokeDasharray={ringC}
              strokeDashoffset={ringOffset}
              strokeLinecap="round"
              transform="rotate(-90 23 23)"
            />
          </svg>
          <ChevronUpIcon size={18} />
        </button>
      )}

      {/* =========================================================
          MOBILE CLEAN SLIDE-OUT SIDE DRAWER (<992px)
          ========================================================= */}
      {showDrawer && (
        <>
          <div className="rk-drawer-backdrop" onClick={() => setShowDrawer(false)} />
          <aside className="rk-drawer rk-drawer-left" aria-label="Mobile Side Navigation">
            <div
              className="d-flex justify-content-between align-items-center pb-3 border-bottom"
              style={{ borderColor: 'var(--rk-border)' }}
            >
              <div className="d-flex align-items-center gap-2">
                <BrandLogo size={30} compact />
                <CloudSyncPill syncState={syncState} />
              </div>
              <button
                type="button"
                className="rk-topbar-btn justify-content-center px-2"
                style={{ width: 36, height: 36 }}
                onClick={() => setShowDrawer(false)}
                aria-label="Close Side Menu"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <div>
              <div className="d-flex align-items-center justify-content-between mb-1">
                <label className="form-label small rk-muted mb-0">Billing Month</label>
                <SectionInfoButton guideKey="navbar_month_picker" size={12} />
              </div>
              <div className="mb-2">
                <CustomSelect
                  value={activeCycleId}
                  onChange={(val) => {
                    onSelectCycle(val);
                    setShowDrawer(false);
                  }}
                  options={cycles.map((c) => ({
                    value: c.id,
                    label: c.monthLabel || c.id,
                  }))}
                  footerAction={
                    isAdmin
                      ? {
                          label: 'Add / Pick Any Month',
                          onClick: () => {
                            setShowDrawer(false);
                            setShowMonthPicker(true);
                          },
                        }
                      : null
                  }
                />
              </div>
              {isAdmin && (
                <button
                  type="button"
                  className="btn btn-sm rk-btn-emerald w-100 rk-btn-touch"
                  onClick={() => {
                    onCloneNextMonth();
                    setShowDrawer(false);
                  }}
                >
                  <PlusIcon size={15} /> Clone to Next Month
                </button>
              )}
            </div>

            <div className="d-flex flex-column gap-1 flex-grow-1 overflow-y-auto rk-nav-scroller pe-1">
              <div className="rk-rail-group-title">Menu</div>
              {renderLinks(mainRoutes, true)}

              <div className="rk-rail-divider my-2" />

              <div className="rk-rail-group-title">
                {showAdminHub ? 'Reports & Admin' : 'Reports & Tools'}
              </div>
              {renderLinks(toolRoutes, true)}
            </div>

            <div className="pt-2 border-top d-flex flex-column gap-2" style={{ borderColor: 'var(--rk-border)' }}>
              <button
                type="button"
                className="btn btn-sm rk-btn-hud-outline w-100 rk-btn-touch d-flex align-items-center justify-content-center gap-2"
                onClick={() => {
                  setShowDrawer(false);
                  openAllGuides();
                }}
              >
                <BookOpenIcon size={16} />
                <span>App Handbook &amp; Guide</span>
              </button>
              {installPromptEvent && (
                <button
                  type="button"
                  className="btn btn-sm rk-btn-cyan w-100 rk-btn-touch"
                  onClick={onInstallPwa}
                >
                  <InstallIcon size={16} /> Install App
                </button>
              )}
              <button
                type="button"
                className="rk-rail-user-btn"
                onClick={handleOpenSettings}
              >
                <div className="rk-avatar-ring flex-shrink-0" style={{ width: 34, height: 34 }}>
                  {userPhoto ? (
                    <img src={userPhoto} alt={activeUserName} className="w-100 h-100 object-fit-cover" />
                  ) : (
                    avatarInitial
                  )}
                </div>
                <div className="text-start flex-grow-1 min-w-0 lh-sm">
                  <div className="fw-bold small text-truncate">{activeUserName}</div>
                  <small className="rk-muted" style={{ fontSize: '0.7rem' }}>
                    {impersonatedMember ? 'Admin Preview' : isAdmin ? 'Room Admin' : 'Roommate'}
                  </small>
                </div>
                <SettingsIcon size={16} className="rk-muted flex-shrink-0" />
              </button>
            </div>
          </aside>
        </>
      )}

      <ProfileModal
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        isAdmin={isAdmin}
        realIsAdmin={realIsAdmin}
        showAdminHub={showAdminHub}
        impersonatedMember={impersonatedMember}
        onSwitchMember={onSwitchMember}
        canRoomHeadRemoteEdit={canRoomHeadRemoteEdit}
        onRequestUpgrade={onRequestUpgrade}
        roomMembers={roomMembers}
        summary={summary}
        firebaseUser={firebaseUser}
        userProfile={userProfile}
        roomMeta={roomMeta}
        upiSettings={upiSettings}
        onSaveProfile={onSaveProfile}
        onResetAllData={onResetAllData}
        onLogout={onLogout}
      />

      {/* Pick / Create Any Billing Month Modal */}
      {showMonthPicker && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ backgroundColor: 'rgba(7, 9, 15, 0.78)', backdropFilter: 'blur(8px)', zIndex: 1085 }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header d-flex align-items-center justify-content-between">
                <div className="d-flex align-items-center gap-2">
                  <h5 className="modal-title fw-bold mb-0">Pick or Create Billing Month</h5>
                  <SectionInfoButton guideKey="navbar_month_picker" />
                </div>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowMonthPicker(false)}
                  aria-label="Close"
                />
              </div>
              <div className="modal-body">
                <p className="small rk-muted mb-3">
                  Select any past or upcoming month to switch to it or create a new cycle.
                </p>
                <div className="row g-2 mb-3">
                  <div className="col-7">
                    <label className="form-label small fw-semibold rk-muted">Month</label>
                    <CustomSelect
                      value={pickMonth}
                      onChange={setPickMonth}
                      options={[
                        { value: 1, label: 'January' },
                        { value: 2, label: 'February' },
                        { value: 3, label: 'March' },
                        { value: 4, label: 'April' },
                        { value: 5, label: 'May' },
                        { value: 6, label: 'June' },
                        { value: 7, label: 'July' },
                        { value: 8, label: 'August' },
                        { value: 9, label: 'September' },
                        { value: 10, label: 'October' },
                        { value: 11, label: 'November' },
                        { value: 12, label: 'December' },
                      ]}
                    />
                  </div>
                  <div className="col-5">
                    <label className="form-label small fw-semibold rk-muted">Year</label>
                    <CustomSelect
                      value={pickYear}
                      onChange={setPickYear}
                      options={[2024, 2025, 2026, 2027, 2028].map((y) => ({
                        value: y,
                        label: String(y),
                      }))}
                    />
                  </div>
                </div>

                <div className="form-check">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="copy-members-check"
                    checked={copyFromCurrent}
                    onChange={(e) => setCopyFromCurrent(e.target.checked)}
                  />
                  <label className="form-check-label small" htmlFor="copy-members-check">
                    Copy roommates &amp; base rent from current month
                  </label>
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => setShowMonthPicker(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn rk-btn-emerald btn-sm"
                  onClick={() => {
                    onCreateOrSwitchMonth?.({
                      year: pickYear,
                      month: pickMonth,
                      copyFromCurrent,
                    });
                    setShowMonthPicker(false);
                  }}
                >
                  Open Month Cycle
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
