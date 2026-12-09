import { useEffect, useMemo, useRef, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import AuthModal from './components/AuthModal.jsx';
import BootSequence from './components/BootSequence.jsx';
import BrandLogo from './components/BrandLogo.jsx';
import FeatureLockedCard from './components/FeatureLockedCard.jsx';
import Navbar, { CreatorFooter, MobileBottomBar } from './components/Navbar.jsx';
import PaywallModal from './components/PaywallModal.jsx';
import PromoBannerRenderer from './components/PromoBannerRenderer.jsx';
import RoomChatDrawer from './components/RoomChatDrawer.jsx';
import RouteErrorBoundary from './components/RouteErrorBoundary.jsx';
import SectionInfoModal from './components/SectionInfoModal.jsx';
import { GuideProvider } from './context/GuideContext.jsx';
import { APP_ROUTES } from './utils/routes.jsx';
import {
  appendAuditLogToFirestore,
  closeRoomPoll,
  createMemberAccount,
  db,
  deleteExpenseFromFirestore,
  deleteMemberProfileDoc,
  deleteRoomMessage,
  editRoomMessage,
  fetchRoomMemberProfiles,
  fetchUserProfile,
  isFirebaseConfigured,
  logoutUser,
  saveMemberVaultPassword,
  sendRoomMessage,
  setMemberDisabledStatus,
  subscribeAuthUser,
  subscribeToCycles,
  subscribeToRoomMessages,
  subscribeToRoomMeta,
  syncCycleToFirestore,
  syncExpenseToFirestore,
  syncRoomMeta,
  syncUserPersonalTracker,
  syncUserProfile,
  togglePinRoomMessage,
  toggleRoomMessageReaction,
  uploadDpToCloudinary,
  voteRoomPoll,
} from './firebase/config.js';
import {
  callVaultApi,
  clearStoredVaultToken,
  fetchTargetRoomSnapshot,
  getStoredVaultToken,
  recordUserLoginHeartbeat,
  subscribeSystemCampaigns,
  subscribeSystemFeatures,
  subscribeSystemPricing,
} from './firebase/superAdmin.js';
import {
  DEFAULT_CAMPAIGNS_CONFIG,
  DEFAULT_FEATURE_CONFIG,
  DEFAULT_PRICING_CONFIG,
  evaluateFeatureAccess,
  getEffectivePlanTier,
} from './utils/featureGate.js';
import AdminHubPage from './pages/AdminHubPage.jsx';
import AnalyticsPage from './pages/AnalyticsPage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import ExitPoolPage from './pages/ExitPoolPage.jsx';
import ExpensesPage from './pages/ExpensesPage.jsx';
import MyExpensesPage from './pages/MyExpensesPage.jsx';
import PdfStudioPage from './pages/PdfStudioPage.jsx';
import SettlementsPage from './pages/SettlementsPage.jsx';
import SuperAdminPage from './pages/SuperAdminPage.jsx';
import SuperAdminVaultGate from './pages/SuperAdminVaultGate.jsx';
import { calculateSplit, formatINR, round2 } from './utils/calculateSplit.js';
import {
  createEmptyCurrentCycle,
  getCurrentCalendarMonthId,
  getNextMonthIdAndLabel,
  pickDefaultCycleIdForToday,
} from './utils/cycleHelpers.js';

const LEGACY_SHARED_CYCLES_KEY = 'roomkhata_cycles_v2';
const LEGACY_SHARED_UPI_KEY = 'roomkhata_upi_v2';
const STORAGE_THEME_KEY = 'roomkhata_theme_v3';

function getInitialRoute() {
  const path = window.location.pathname;
  if (APP_ROUTES.some((r) => r.path === path)) return path;
  return '/dashboard';
}

export default function App() {
  const [activeRoute, setActiveRoute] = useState(getInitialRoute);
  const manualCycleSelectedRef = useRef(false);

  const [cycles, setCycles] = useState(() => [createEmptyCurrentCycle()]);
  const [activeCycleId, setActiveCycleId] = useState(() => getCurrentCalendarMonthId());
  const [upiSettings, setUpiSettings] = useState({ upiId: '', displayName: '' });

  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) || 'light';
    } catch {
      return 'light';
    }
  });
  const [railPinned, setRailPinned] = useState(() => {
    try {
      const saved = localStorage.getItem('roomkhata_sidebar_open');
      return saved === null ? true : saved !== 'false';
    } catch {
      return true;
    }
  });
  const [expenseInitialTab, setExpenseInitialTab] = useState(null);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState(() => Date.now());
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [userProfile, setUserProfile] = useState(null);
  const [roomMeta, setRoomMeta] = useState(null);
  const [roomMembers, setRoomMembers] = useState([]);
  const [impersonatedMember, setImpersonatedMember] = useState(null);
  const [roomMessages, setRoomMessages] = useState([]);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [installPromptEvent, setInstallPromptEvent] = useState(null);

  // Sovereign SaaS Configs, Stealth Vault & Invisible Ghost Mode State
  const [stealthView, setStealthView] = useState(() => {
    if (window.location.pathname === '/_vault/sovereign') {
      return getStoredVaultToken() ? 'console' : 'vault';
    }
    return null;
  });
  const [vaultUnlocked, setVaultUnlocked] = useState(() => Boolean(getStoredVaultToken()));
  const [ghostTarget, setGhostTarget] = useState(null);
  const [ghostViewMode, setGhostViewMode] = useState('god_edit'); // 'god_edit' | 'user_preview'
  const [featuresConfig, setFeaturesConfig] = useState(DEFAULT_FEATURE_CONFIG);
  const [pricingConfig, setPricingConfig] = useState(DEFAULT_PRICING_CONFIG);
  const [campaignsConfig, setCampaignsConfig] = useState(DEFAULT_CAMPAIGNS_CONFIG);
  const [paywallState, setPaywallState] = useState({
    isOpen: false,
    lockedReason: '',
    initialCoupon: '',
  });

  const openPaywall = (lockedReason = '', initialCoupon = '') => {
    setPaywallState({ isOpen: true, lockedReason, initialCoupon });
  };

  const openStealthVault = () => {
    const activeToken = getStoredVaultToken();
    setVaultUnlocked(Boolean(activeToken));
    setGhostTarget(null);
    setStealthView(activeToken ? 'console' : 'vault');
    if (window.location.pathname !== '/_vault/sovereign') {
      window.history.pushState({}, '', '/_vault/sovereign');
    }
  };

  const exitStealthToApp = () => {
    setGhostTarget(null);
    setStealthView(null);
    window.history.pushState({}, '', '/dashboard');
    setActiveRoute('/dashboard');
  };

  const activeWorkspaceProfile = ghostTarget || userProfile;
  const personalUid = ghostTarget?.uid || firebaseUser?.uid || 'local';
  const [myExpenses, setMyExpenses] = useState([]);
  const [myBudget, setMyBudget] = useState(0);

  const roomId = ghostTarget?.roomId || userProfile?.roomId || null;
  const isGhostUserPreview = Boolean(ghostTarget) && ghostViewMode === 'user_preview';
  const isGhostGodEdit = Boolean(ghostTarget) && ghostViewMode === 'god_edit';
  const realIsAdmin = isGhostGodEdit ? true : activeWorkspaceProfile?.role !== 'member';
  const isAdmin = realIsAdmin && !impersonatedMember;
  const effectiveTier = getEffectivePlanTier(activeWorkspaceProfile);

  const featureGates = useMemo(() => {
    const bypass = isGhostGodEdit;
    const ctx = { userProfile: activeWorkspaceProfile, featuresConfig, isSuperAdmin: bypass };
    return {
      adminHubAccess: evaluateFeatureAccess('adminHubAccess', ctx),
      roomHeadRemoteEdit: evaluateFeatureAccess('roomHeadRemoteEdit', ctx),
      roomHeadSilentEdit: evaluateFeatureAccess('roomHeadSilentEdit', ctx),
      advancedAnalytics: evaluateFeatureAccess('advancedAnalytics', ctx),
      pdfUpiExports: evaluateFeatureAccess('pdfUpiExports', ctx),
      personalWallet: evaluateFeatureAccess('personalWallet', ctx),
      exitPoolManager: evaluateFeatureAccess('exitPoolManager', ctx),
      whatsappDispatch: evaluateFeatureAccess('whatsappDispatch', ctx),
      maxRoommates: evaluateFeatureAccess('maxRoommates', ctx),
    };
  }, [activeWorkspaceProfile, featuresConfig, isGhostGodEdit]);

  const showAdminHub = Boolean(isGhostGodEdit || (realIsAdmin && featureGates.adminHubAccess.enabled));

  // Hydrate personal expense tracker when signed-in user or Ghost Target changes
  useEffect(() => {
    try {
      const cachedItems = localStorage.getItem(`roomkhata_my_expenses_${personalUid}`);
      const parsedItems = cachedItems ? JSON.parse(cachedItems) : [];
      const cachedBudget = Number(localStorage.getItem(`roomkhata_my_budget_${personalUid}`) || 0);
      const cloudItems = Array.isArray(activeWorkspaceProfile?.personalExpenses)
        ? activeWorkspaceProfile.personalExpenses
        : null;
      const cloudBudget =
        activeWorkspaceProfile?.personalBudget !== undefined
          ? Number(activeWorkspaceProfile.personalBudget || 0)
          : null;

      setMyExpenses(cloudItems !== null ? cloudItems : Array.isArray(parsedItems) ? parsedItems : []);
      setMyBudget(cloudBudget !== null ? cloudBudget : cachedBudget);
    } catch {
      setMyExpenses([]);
      setMyBudget(0);
    }
  }, [personalUid, activeWorkspaceProfile?.personalExpenses, activeWorkspaceProfile?.personalBudget]);

  const navigateTo = (path) => {
    if (path !== activeRoute) {
      window.history.pushState({}, '', path);
      setActiveRoute(path);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const savePersonalList = (updater) => {
    setMyExpenses((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(`roomkhata_my_expenses_${personalUid}`, JSON.stringify(next));
      } catch {}
      const targetPersonalUid = ghostTarget?.uid || firebaseUser?.uid;
      if (targetPersonalUid && !firebaseUser?.isAnonymous) {
        triggerCloudSync(syncUserPersonalTracker(targetPersonalUid, { personalExpenses: next }));
      }
      if (ghostTarget) {
        setGhostTarget((gt) => (gt ? { ...gt, personalExpenses: next } : gt));
      } else {
        setUserProfile((up) => (up ? { ...up, personalExpenses: next } : up));
      }
      return next;
    });
  };

  const handleAddMyExpense = (item) => {
    const newEntry = {
      id: `myexp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
      ...item,
    };
    savePersonalList((prev) => [newEntry, ...prev]);
  };

  const handleEditMyExpense = (updated) => {
    savePersonalList((prev) => prev.map((e) => (e.id === updated.id ? { ...e, ...updated } : e)));
  };

  const handleDeleteMyExpense = (id) => {
    savePersonalList((prev) => prev.filter((e) => e.id !== id));
  };

  const handleSaveMyBudget = (nextBudget) => {
    setMyBudget(nextBudget);
    try {
      localStorage.setItem(`roomkhata_my_budget_${personalUid}`, String(nextBudget));
    } catch {}
    const targetPersonalUid = ghostTarget?.uid || firebaseUser?.uid;
    if (ghostTarget) {
      setGhostTarget((gt) => (gt ? { ...gt, personalBudget: nextBudget } : gt));
    } else {
      setUserProfile((up) => (up ? { ...up, personalBudget: nextBudget } : up));
    }
    if (targetPersonalUid && !firebaseUser?.isAnonymous) {
      triggerCloudSync(syncUserPersonalTracker(targetPersonalUid, { personalBudget: nextBudget }));
    }
  };

  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname === '/_vault/sovereign') {
        const hasTok = Boolean(getStoredVaultToken());
        setVaultUnlocked(hasTok);
        setStealthView(hasTok ? 'console' : 'vault');
      } else {
        setStealthView(null);
        setActiveRoute(getInitialRoute());
      }
    };
    const onKeyDown = (e) => {
      if (e.ctrlKey && e.shiftKey && e.altKey && (e.key === 'K' || e.key === 'k')) {
        e.preventDefault();
        openStealthVault();
      }
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Subscribe live to global SaaS Feature Flags, Pricing Plans & Promo Posters
  useEffect(() => {
    const u1 = subscribeSystemFeatures(setFeaturesConfig);
    const u2 = subscribeSystemPricing(setPricingConfig);
    const u3 = subscribeSystemCampaigns(setCampaignsConfig);
    return () => {
      u1?.();
      u2?.();
      u3?.();
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {}
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0B0F17' : '#4F46E5');
    }
  }, [theme]);

  const resetWorkspaceIsolation = () => {
    manualCycleSelectedRef.current = false;
    const fresh = createEmptyCurrentCycle();
    setCycles([fresh]);
    setActiveCycleId(fresh.id);
    setUpiSettings({ upiId: '', displayName: '' });
    setRoomMeta(null);
    setRoomMembers([]);
    setRoomMessages([]);
    setMyExpenses([]);
    setMyBudget(0);
    try {
      localStorage.removeItem(LEGACY_SHARED_CYCLES_KEY);
      localStorage.removeItem(LEGACY_SHARED_UPI_KEY);
    } catch {}
  };

  useEffect(() => {
    // Purge legacy global shared cache so old user data never leaks to new signups
    try {
      localStorage.removeItem(LEGACY_SHARED_CYCLES_KEY);
      localStorage.removeItem(LEGACY_SHARED_UPI_KEY);
    } catch {}
  }, []);

  useEffect(() => {
    if (!roomId || !firebaseUser || firebaseUser.isAnonymous || ghostTarget) return;
    try {
      localStorage.setItem(
        `roomkhata_cycles_v3_${firebaseUser.uid}_${roomId}`,
        JSON.stringify(cycles)
      );
    } catch {}
  }, [cycles, roomId, firebaseUser?.uid, firebaseUser?.isAnonymous, ghostTarget]);

  useEffect(() => {
    if (!roomId || !firebaseUser || firebaseUser.isAnonymous || ghostTarget) return;
    try {
      localStorage.setItem(
        `roomkhata_upi_v3_${firebaseUser.uid}_${roomId}`,
        JSON.stringify(upiSettings)
      );
    } catch {}
  }, [upiSettings, roomId, firebaseUser?.uid, firebaseUser?.isAnonymous, ghostTarget]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPromptEvent(e);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    let unsubAuth = () => {};
    let unsubUserDoc = () => {};
    if (isFirebaseConfigured) {
      unsubAuth = subscribeAuthUser(async (u) => {
        unsubUserDoc();
        setFirebaseUser(u);
        if (u && !u.isAnonymous) {
          resetWorkspaceIsolation();
          const prof = await fetchUserProfile(u.uid);
          setUserProfile(prof);
          recordUserLoginHeartbeat(u, prof);
          if (db) {
            unsubUserDoc = onSnapshot(
              doc(db, 'users', u.uid),
              (snap) => {
                if (snap.exists()) {
                  setUserProfile(snap.data());
                }
              },
              () => {}
            );
          }
        } else {
          setUserProfile(null);
          resetWorkspaceIsolation();
        }
        setAuthReady(true);
      });
    }

    return () => {
      unsubAuth();
      unsubUserDoc();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !firebaseUser) return undefined;
    manualCycleSelectedRef.current = false;

    if (!roomId) {
      const fresh = createEmptyCurrentCycle();
      setCycles([fresh]);
      setActiveCycleId(fresh.id);
      return undefined;
    }

    // Hydrate user-scoped cache first ONLY if not in Ghost mode
    if (!ghostTarget && !firebaseUser.isAnonymous) {
      try {
        const cached = localStorage.getItem(`roomkhata_cycles_v3_${firebaseUser.uid}_${roomId}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setCycles(parsed);
            setActiveCycleId(pickDefaultCycleIdForToday(parsed));
          }
        }
        const cachedUpi = localStorage.getItem(`roomkhata_upi_v3_${firebaseUser.uid}_${roomId}`);
        if (cachedUpi) {
          setUpiSettings(JSON.parse(cachedUpi));
        }
      } catch {}
    }

    const applyRoomCycles = (nextList) => {
      if (!Array.isArray(nextList) || nextList.length === 0) {
        const fresh = createEmptyCurrentCycle();
        setCycles([fresh]);
        setActiveCycleId(fresh.id);
        return;
      }
      setCycles(nextList);
      setActiveCycleId((prev) => {
        if (manualCycleSelectedRef.current && nextList.some((c) => c.id === prev)) {
          return prev;
        }
        return pickDefaultCycleIdForToday(nextList);
      });
      setLastSyncAt(Date.now());
    };

    const unsubCycles = subscribeToCycles((cloudCycles) => {
      applyRoomCycles(cloudCycles);
    }, roomId);

    if (ghostTarget?.roomId) {
      fetchTargetRoomSnapshot(ghostTarget.roomId)
        .then((snap) => {
          setRoomMeta(snap.roomMeta || null);
          setUpiSettings({
            upiId: snap.roomMeta?.upiId || '',
            displayName: snap.roomMeta?.adminName || ghostTarget.displayName || '',
          });
          applyRoomCycles(snap.cycles || []);
        })
        .catch(() => applyRoomCycles([]));
    }

    const unsubMeta = roomId
      ? subscribeToRoomMeta(roomId, (meta) => {
          setRoomMeta(meta);
          if (meta?.upiId !== undefined) {
            setUpiSettings((prev) => ({
              upiId: meta.upiId || prev.upiId,
              displayName: meta.adminName || prev.displayName,
            }));
          }
        })
      : () => {};

    const unsubChat = roomId
      ? subscribeToRoomMessages(roomId, (msgs) => setRoomMessages(msgs))
      : () => {};

    if (roomId && realIsAdmin) {
      fetchRoomMemberProfiles(roomId)
        .then((list) => {
          const legacyVault = {
            'monu@roomkhata.app': 'Monu1432@569',
            'addy@roomkhata.app': 'Addy1432@569',
          };
          const updated = list.map((m) => {
            const emailKey = (m.email || '').toLowerCase();
            if (!m.savedPassword && legacyVault[emailKey]) {
              saveMemberVaultPassword(m.uid, legacyVault[emailKey]).catch(() => {});
              return { ...m, savedPassword: legacyVault[emailKey] };
            }
            return m;
          });
          setRoomMembers(updated);
        })
        .catch(() => {});
    }

    return () => {
      unsubCycles();
      unsubMeta();
      unsubChat();
    };
  }, [firebaseUser, roomId, realIsAdmin, ghostTarget?.uid]);

  const activeCycle = useMemo(
    () => cycles.find((c) => c.id === activeCycleId) || cycles[cycles.length - 1],
    [cycles, activeCycleId]
  );

  const summary = useMemo(() => calculateSplit(activeCycle), [activeCycle]);
  const syncState = !isOnline ? 'offline' : isSyncing ? 'syncing' : 'synced';

  const triggerCloudSync = (promise) => {
    if (!isFirebaseConfigured || !isOnline) return;
    setIsSyncing(true);
    Promise.resolve(promise)
      .then(() => setLastSyncAt(Date.now()))
      .catch(() => {})
      .finally(() => setTimeout(() => setIsSyncing(false), 350));
  };

  const updateActiveCycle = (updater, auditEntry = null) => {
    setCycles((prev) =>
      prev.map((c) => {
        if (c.id !== activeCycle.id) return c;
        const nextCycle = updater(c);
        // Zero user-visible logs in Super Admin Ghost Mode, or when Room Head Silent Flag is enabled
        const suppressRoomLog =
          Boolean(ghostTarget) ||
          (Boolean(impersonatedMember) && featureGates.roomHeadSilentEdit.enabled);
        if (auditEntry && !suppressRoomLog) {
          const fullLog = {
            id: `log-${Date.now()}`,
            timestamp: new Date().toISOString(),
            ...auditEntry,
          };
          nextCycle.auditLogs = [fullLog, ...(nextCycle.auditLogs || [])];
          appendAuditLogToFirestore(c.id, fullLog, roomId).catch(() => {});
        } else if (auditEntry && ghostTarget) {
          callVaultApi('append-private-audit', {
            body: {
              action: auditEntry.action || 'GHOST_EDIT',
              targetUid: ghostTarget.uid,
              note: `${auditEntry.field}: ${auditEntry.oldValue} -> ${auditEntry.newValue}`,
            },
          }).catch(() => {});
        }
        triggerCloudSync(syncCycleToFirestore(nextCycle, roomId));
        return nextCycle;
      })
    );
  };

  const handleSelectCycle = (nextId) => {
    manualCycleSelectedRef.current = true;
    setActiveCycleId(nextId);
  };

  const handleCloneNextMonth = () => {
    if (!isAdmin) return;
    const { nextId, monthLabel } = getNextMonthIdAndLabel(activeCycle.id);
    if (cycles.some((c) => c.id === nextId)) {
      manualCycleSelectedRef.current = true;
      setActiveCycleId(nextId);
      return;
    }
    const activeMembers = (activeCycle.members || [])
      .filter((m) => m.active !== false)
      .map((m) => ({ ...m, active: true }));

    const paymentStatus = {};
    activeMembers.forEach((m) => {
      paymentStatus[m.name] = 'pending';
    });

    const newCycle = {
      id: nextId,
      monthLabel,
      totalRent: activeCycle.totalRent,
      splitCount: activeMembers.length || activeCycle.splitCount,
      members: activeMembers,
      expenses: [],
      exitPool: { name: '', given: 0, loan: 0, allocations: {} },
      paymentStatus,
      partialPayments: {},
      auditLogs: [
        {
          id: `log-${Date.now()}`,
          action: 'Cycle Cloned',
          field: 'Source Cycle',
          oldValue: activeCycle.monthLabel,
          newValue: monthLabel,
          timestamp: new Date().toISOString(),
        },
      ],
    };

    setCycles((prev) => [...prev, newCycle]);
    manualCycleSelectedRef.current = true;
    setActiveCycleId(nextId);
    triggerCloudSync(syncCycleToFirestore(newCycle, roomId));
  };

  const handleCreateOrSwitchMonth = ({ year, month, copyFromCurrent = true }) => {
    if (!isAdmin) return;
    const targetId = `${year}-${String(month).padStart(2, '0')}`;
    if (cycles.some((c) => c.id === targetId)) {
      manualCycleSelectedRef.current = true;
      setActiveCycleId(targetId);
      return;
    }

    const dateObj = new Date(year, month - 1, 1);
    const monthLabel = dateObj.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const clonedMembers = copyFromCurrent
      ? (activeCycle.members || []).map((m) => ({ ...m }))
      : [];

    const paymentStatus = {};
    clonedMembers
      .filter((m) => m.active !== false)
      .forEach((m) => {
        paymentStatus[m.name] = 'pending';
      });

    const newCycle = {
      id: targetId,
      monthLabel,
      totalRent: copyFromCurrent ? activeCycle.totalRent : 0,
      splitCount: copyFromCurrent
        ? clonedMembers.filter((m) => m.active !== false).length || activeCycle.splitCount
        : 1,
      members: clonedMembers,
      expenses: [],
      exitPool: { name: '', given: 0, loan: 0, allocations: {} },
      paymentStatus,
      partialPayments: {},
      auditLogs: [
        {
          id: `log-${Date.now()}`,
          action: 'Cycle Created',
          field: 'Month',
          oldValue: '-',
          newValue: monthLabel,
          timestamp: new Date().toISOString(),
        },
      ],
    };

    setCycles((prev) => [...prev, newCycle].sort((a, b) => a.id.localeCompare(b.id)));
    manualCycleSelectedRef.current = true;
    setActiveCycleId(targetId);
    triggerCloudSync(syncCycleToFirestore(newCycle, roomId));
  };

  const handleUpdateRent = (newRent, newSplit) => {
    if (!isAdmin) return;
    updateActiveCycle(
      (c) => ({ ...c, totalRent: newRent, splitCount: newSplit }),
      {
        action: 'Rent Updated',
        field: 'Total Rent / Split',
        oldValue: `₹${formatINR(activeCycle.totalRent)} (÷${activeCycle.splitCount})`,
        newValue: `₹${formatINR(newRent)} (÷${newSplit})`,
      }
    );
  };

  const handleToggleMemberActive = (memberName) => {
    if (!isAdmin) return;
    const target = activeCycle.members.find((m) => m.name === memberName);
    const nextActive = target ? !(target.active !== false) : true;
    updateActiveCycle(
      (c) => ({
        ...c,
        members: c.members.map((m) =>
          m.name === memberName ? { ...m, active: nextActive } : m
        ),
      }),
      {
        action: 'Member Toggled',
        field: memberName,
        oldValue: nextActive ? 'Inactive' : 'Active',
        newValue: nextActive ? 'Active' : 'Inactive',
      }
    );
  };

  const handleAddMember = ({ name, whatsapp }) => {
    if (!isAdmin) return;
    const activeCount = (activeCycle.members || []).filter((m) => m.active !== false).length;
    if (activeCount >= Number(featureGates.maxRoommates.limit || 5)) {
      openPaywall(`More than ${featureGates.maxRoommates.limit} Roommates Limit`);
      return;
    }
    if (activeCycle.members.some((m) => m.name.toLowerCase() === name.toLowerCase())) return;
    updateActiveCycle(
      (c) => {
        const nextMembers = [
          ...c.members,
          { id: `${name.toLowerCase()}-${Date.now()}`, name, whatsapp, active: true },
        ];
        return {
          ...c,
          splitCount: c.splitCount <= 1 ? nextMembers.length : c.splitCount,
          members: nextMembers,
          paymentStatus: { ...c.paymentStatus, [name]: 'pending' },
        };
      },
      {
        action: 'Member Added',
        field: 'Roster',
        oldValue: `${activeCycle.members.length} members`,
        newValue: name,
      }
    );
  };

  const handleRemoveMember = (memberName) => {
    if (!isAdmin) return;
    updateActiveCycle(
      (c) => ({
        ...c,
        members: c.members.filter((m) => m.name !== memberName),
      }),
      {
        action: 'Member Removed',
        field: 'Roster',
        oldValue: memberName,
        newValue: 'Removed',
      }
    );
  };

  const handleAddExpense = (expense) => {
    const addedBy =
      userProfile?.displayName || upiSettings.displayName || (isAdmin ? 'Admin' : 'Member');
    const newExp = {
      id: `exp-${Date.now()}`,
      ...expense,
      addedBy,
      addedByUid: firebaseUser?.uid || null,
    };
    triggerCloudSync(syncExpenseToFirestore(activeCycle.id, newExp, roomId));
    updateActiveCycle(
      (c) => ({ ...c, expenses: [...(c.expenses || []), newExp] }),
      {
        action: expense.type === 'shared_shop' ? 'Shared Shop Added' : 'Personal Udhaar Added',
        field: expense.member ? `${expense.member} (${expense.note})` : expense.note,
        oldValue: '₹0.00',
        newValue: `₹${formatINR(expense.amount)}${
          expense.paidBy ? ` paid by ${expense.paidBy}` : ''
        } (logged by ${addedBy})`,
      }
    );
  };

  const handleEditExpense = (expenseId, patch) => {
    const existing = activeCycle.expenses.find((e) => e.id === expenseId);
    if (!existing) return;
    if (!isAdmin && existing.addedByUid !== firebaseUser?.uid) return;
    const updatedExp = { ...existing, ...patch };
    triggerCloudSync(syncExpenseToFirestore(activeCycle.id, updatedExp, roomId));
    updateActiveCycle(
      (c) => ({
        ...c,
        expenses: c.expenses.map((e) => (e.id === expenseId ? updatedExp : e)),
      }),
      {
        action: 'Receipt Edited',
        field: updatedExp.note,
        oldValue: `₹${formatINR(existing.amount)}`,
        newValue: `₹${formatINR(updatedExp.amount)}`,
      }
    );
  };

  const handleDeleteExpense = (expenseId) => {
    const exp = activeCycle.expenses.find((e) => e.id === expenseId);
    if (!exp) return;
    if (!isAdmin && exp.addedByUid !== firebaseUser?.uid) return;
    triggerCloudSync(deleteExpenseFromFirestore(activeCycle.id, expenseId, roomId));
    updateActiveCycle(
      (c) => ({ ...c, expenses: c.expenses.filter((e) => e.id !== expenseId) }),
      {
        action: 'Expense Deleted',
        field: exp.note,
        oldValue: `₹${formatINR(exp.amount)}`,
        newValue: 'Removed',
      }
    );
  };

  const handleUpdateExitPool = (newPool) => {
    if (!isAdmin) return;
    updateActiveCycle(
      (c) => ({ ...c, exitPool: newPool }),
      {
        action: 'Exit Pool Updated',
        field: `Net Pool (${newPool.name || 'Exit'})`,
        oldValue: `₹${formatINR((activeCycle.exitPool?.given || 0) - (activeCycle.exitPool?.loan || 0))}`,
        newValue: `₹${formatINR(newPool.given - newPool.loan)}`,
      }
    );
  };

  const handleTogglePaymentStatus = (memberName) => {
    if (!isAdmin) return;
    const current = activeCycle.paymentStatus?.[memberName] === 'paid' ? 'paid' : 'pending';
    const next = current === 'paid' ? 'pending' : 'paid';
    updateActiveCycle(
      (c) => ({
        ...c,
        paymentStatus: { ...c.paymentStatus, [memberName]: next },
      }),
      {
        action: 'Payment Status',
        field: memberName,
        oldValue: current.toUpperCase(),
        newValue: next.toUpperCase(),
      }
    );
  };

  const handleUpdatePartialPaid = (memberName, amount) => {
    if (!isAdmin) return;
    const cleanAmt = round2(Math.max(0, amount));
    updateActiveCycle((c) => ({
      ...c,
      partialPayments: { ...(c.partialPayments || {}), [memberName]: cleanAmt },
    }));
  };

  const handleSaveUpiSettings = (nextSettings) => {
    if (!isAdmin) return;
    setUpiSettings(nextSettings);
    if (firebaseUser?.uid) {
      triggerCloudSync(syncUserProfile(firebaseUser.uid, nextSettings));
    }
    if (roomId) {
      triggerCloudSync(
        syncRoomMeta(roomId, {
          upiId: nextSettings.upiId,
          adminName: nextSettings.displayName,
        })
      );
    }
  };

  const handleResetAllData = () => {
    if (!isAdmin) return;
    const fresh = createEmptyCurrentCycle();
    setCycles([fresh]);
    setActiveCycleId(fresh.id);
    if (roomId && firebaseUser?.uid) {
      localStorage.removeItem(`roomkhata_cycles_v3_${firebaseUser.uid}_${roomId}`);
    }
  };

  const handleCreateMemberLogin = async ({ memberName, email, password }) => {
    if (!realIsAdmin || !roomId) throw new Error('Upgrade to Admin account first.');
    const res = await createMemberAccount({ roomId, memberName, email, password });
    fetchRoomMemberProfiles(roomId).then(setRoomMembers).catch(() => {});
    return res;
  };

  const handleSendMessage = async (payloadOrText) => {
    if (!roomId || !firebaseUser) return;
    const activeSender = impersonatedMember || userProfile;
    const senderName = activeSender?.displayName || upiSettings.displayName || 'Member';
    const role = isAdmin ? 'admin' : 'member';
    const basePayload =
      typeof payloadOrText === 'string'
        ? { text: payloadOrText, messageType: 'text' }
        : { ...(payloadOrText || {}) };
    await sendRoomMessage(roomId, {
      ...basePayload,
      senderUid: firebaseUser.uid,
      senderName,
      role,
      pinnedBy: basePayload.pinned ? senderName : '',
    });
  };

  const handleToggleChatReaction = async (msg, emoji) => {
    if (!roomId || !firebaseUser?.uid || !msg?.id) return;
    await toggleRoomMessageReaction(roomId, msg.id, emoji, firebaseUser.uid, msg.reactions || {});
  };

  const handleVoteChatPoll = async (msg, optionId) => {
    if (!roomId || !firebaseUser?.uid || !msg?.id || !msg?.poll) return;
    await voteRoomPoll(roomId, msg.id, optionId, firebaseUser.uid, msg.poll);
  };

  const handleCloseChatPoll = async (msg, closed) => {
    if (!roomId || !msg?.id || !msg?.poll) return;
    await closeRoomPoll(roomId, msg.id, msg.poll, closed);
  };

  const handleToggleChatPin = async (msg, nextPinned) => {
    if (!roomId || !msg?.id || !isAdmin) return;
    const activeSender = impersonatedMember || userProfile;
    await togglePinRoomMessage(
      roomId,
      msg.id,
      nextPinned,
      activeSender?.displayName || upiSettings.displayName || 'Admin'
    );
  };

  const handleEditChatMessage = async (msgId, nextText) => {
    if (!roomId || !msgId) return;
    await editRoomMessage(roomId, msgId, nextText);
  };

  const handleDeleteChatMessage = async (msg) => {
    if (!roomId || !msg?.id) return;
    await deleteRoomMessage(roomId, msg.id);
  };

  const chatSeenKey = `roomkhata_chat_seen_${firebaseUser?.uid || 'anon'}_${roomId || 'local'}`;
  const [lastSeenChatMs, setLastSeenChatMs] = useState(0);

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(chatSeenKey) || 0);
      setLastSeenChatMs(saved);
    } catch {
      setLastSeenChatMs(0);
    }
  }, [chatSeenKey]);

  useEffect(() => {
    if (showChatDrawer) {
      const now = Date.now();
      setLastSeenChatMs(now);
      try {
        localStorage.setItem(chatSeenKey, String(now));
      } catch {}
    }
  }, [showChatDrawer, roomMessages.length, chatSeenKey]);

  const unreadChatCount = useMemo(
    () =>
      roomMessages.filter(
        (m) =>
          (m.createdAtMs || 0) > lastSeenChatMs &&
          m.senderUid !== firebaseUser?.uid
      ).length,
    [roomMessages, lastSeenChatMs, firebaseUser?.uid]
  );

  const handleSaveProfile = async ({
    targetUid,
    displayName,
    whatsapp,
    upiId,
    bioNote,
    bloodGroup,
    emergencyContact,
    whatsappReminders,
    photoDataUrl,
  }) => {
    const uidToSave = targetUid || firebaseUser?.uid;
    const baseProfile = targetUid ? impersonatedMember : userProfile;
    const nextProfile = {
      ...(baseProfile || {}),
      displayName,
      whatsapp,
      bioNote,
      bloodGroup: bloodGroup || '',
      emergencyContact: emergencyContact || '',
      whatsappReminders: whatsappReminders !== false,
      photoDataUrl: photoDataUrl || '',
      ...(upiId !== undefined ? { upiId } : {}),
    };

    if (targetUid) {
      setImpersonatedMember({ ...nextProfile, uid: targetUid });
      setRoomMembers((prev) =>
        prev.map((m) => (m.uid === targetUid ? { ...m, ...nextProfile } : m))
      );
    } else {
      setUserProfile(nextProfile);
    }

    if (uidToSave) {
      triggerCloudSync(syncUserProfile(uidToSave, nextProfile));
    }
    if (isAdmin && !targetUid && upiId !== undefined) {
      const nextUpi = { upiId, displayName };
      setUpiSettings(nextUpi);
      if (roomId) {
        triggerCloudSync(syncRoomMeta(roomId, { upiId, adminName: displayName }));
      }
    }
  };

  const handleToggleMemberDisabled = async (member) => {
    if (!realIsAdmin || !member?.uid) return;
    const nextDisabled = !member.disabled;
    await setMemberDisabledStatus(member.uid, nextDisabled);
    setRoomMembers((prev) =>
      prev.map((m) => (m.uid === member.uid ? { ...m, disabled: nextDisabled } : m))
    );
  };

  const handleDeleteMemberAccount = async (member) => {
    if (!realIsAdmin || !member?.uid) return;
    await deleteMemberProfileDoc(member.uid);
    setRoomMembers((prev) => prev.filter((m) => m.uid !== member.uid));
    if (impersonatedMember?.uid === member.uid) {
      setImpersonatedMember(null);
    }
    const targetName = member.displayName || member.memberName;
    if (targetName) {
      updateActiveCycle((c) => ({
        ...c,
        members: (c.members || []).filter(
          (m) => m.name.toLowerCase() !== targetName.toLowerCase()
        ),
      }));
    }
  };

  const handleInstallPwa = async () => {
    if (!installPromptEvent) return;
    installPromptEvent.prompt();
    await installPromptEvent.userChoice;
    setInstallPromptEvent(null);
  };

  // =========================================================================
  // STEALTH SOVEREIGN VAULT GATE & GOD CONSOLE ROUTE (ZERO PUBLIC LINKS)
  // =========================================================================
  if (stealthView === 'vault' || (stealthView === 'console' && !vaultUnlocked)) {
    return (
      <SuperAdminVaultGate
        firebaseUser={firebaseUser}
        onUnlocked={() => {
          setVaultUnlocked(true);
          setStealthView('console');
        }}
        onExitStealth={exitStealthToApp}
      />
    );
  }

  if (stealthView === 'console' && vaultUnlocked && !ghostTarget) {
    return (
      <SuperAdminPage
        featuresConfig={featuresConfig}
        pricingConfig={pricingConfig}
        campaigns={campaignsConfig?.items || []}
        onEnterGhostMode={(targetUser, mode = 'god_edit') => {
          setImpersonatedMember(null);
          setGhostViewMode(mode === 'user_preview' ? 'user_preview' : 'god_edit');
          setGhostTarget(targetUser);
          setActiveRoute('/dashboard');
        }}
        onExitConsole={exitStealthToApp}
        onLockVault={() => {
          clearStoredVaultToken();
          setVaultUnlocked(false);
          setGhostTarget(null);
          setStealthView('vault');
        }}
      />
    );
  }

  if (!authReady) {
    return (
      <div className="min-vh-100 d-flex flex-column align-items-center justify-content-center gap-3">
        <BrandLogo size={48} showSub />
        <div className="spinner-border" style={{ color: 'var(--rk-cyan)' }} role="status" />
        <small className="rk-muted rk-hud-title fw-semibold" style={{ letterSpacing: '0.08em' }}>
          INITIALIZING ROOMKHATA...
        </small>
      </div>
    );
  }

  if (isFirebaseConfigured && (!firebaseUser || firebaseUser.isAnonymous)) {
    return (
      <AuthPage
        firebaseUser={firebaseUser}
        localCycles={firebaseUser?.isAnonymous ? cycles : []}
        upiSettings={{ upiId: '', displayName: '' }}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onSecretTrigger={openStealthVault}
        onAuthSuccess={({ user, profile }) => {
          setFirebaseUser(user);
          setUserProfile(profile);
          if (profile?.upiId) {
            setUpiSettings({
              upiId: profile.upiId,
              displayName: profile.displayName || upiSettings.displayName,
            });
          }
        }}
      />
    );
  }

  if (!realIsAdmin && userProfile?.disabled) {
    return (
      <div className="min-vh-100 d-flex flex-column align-items-center justify-content-center px-3 text-center">
        <div className="rk-card p-4 shadow-lg" style={{ maxWidth: '420px' }}>
          <h4 className="fw-bold text-danger mb-2">Account Disabled</h4>
          <p className="small rk-muted mb-3">
            Your RoomKhata roommate account has been temporarily disabled by the Room Admin. Contact your Admin to re-enable access.
          </p>
          <button
            type="button"
            className="btn rk-btn-brand w-100"
            onClick={() => logoutUser()}
          >
            Logout
          </button>
        </div>
      </div>
    );
  }

  return (
    <GuideProvider showAdminHub={showAdminHub}>
    <div className={`min-vh-100 rk-desktop-stage ${railPinned ? 'rail-pinned' : ''}`}>
      <BootSequence />
      {ghostTarget && (
        <div
          className="px-3 py-2 text-white d-flex flex-wrap justify-content-between align-items-center gap-2 small fw-semibold"
          style={{
            background: 'linear-gradient(90deg, #6D28D9, #4F46E5)',
            position: 'sticky',
            top: 0,
            zIndex: 1090,
          }}
        >
          <span>
            GHOST MODE ({ghostViewMode === 'user_preview' ? 'EXACT USER VIEW' : 'SILENT GOD EDIT'}):{' '}
            <strong>{ghostTarget.displayName || ghostTarget.email}</strong>
          </span>
          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="btn btn-sm btn-outline-light py-0 px-2"
              onClick={() =>
                setGhostViewMode((m) => (m === 'god_edit' ? 'user_preview' : 'god_edit'))
              }
            >
              {ghostViewMode === 'god_edit' ? 'Switch to Exact User View' : 'Switch to God Edit'}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-light fw-bold py-0 px-3"
              onClick={() => {
                setGhostTarget(null);
                setStealthView('console');
              }}
            >
              Return to God Console
            </button>
          </div>
        </div>
      )}

      {featuresConfig?.maintenanceMode && !ghostTarget && !vaultUnlocked && (
        <div className="bg-warning text-dark text-center py-2 px-3 small fw-bold">
          {featuresConfig.maintenanceMessage || 'Scheduled Maintenance in Progress'}
        </div>
      )}

      {!ghostTarget && (
        <PromoBannerRenderer
          placementFilter="ribbon"
          campaigns={campaignsConfig?.items || []}
          userProfile={userProfile}
          effectiveTier={effectiveTier}
          onClaimOffer={(c) => openPaywall('', c.couponCode || '')}
        />
      )}

      <Navbar
        activeRoute={activeRoute}
        onNavigate={navigateTo}
        cycles={cycles}
        activeCycleId={activeCycle.id}
        onSelectCycle={handleSelectCycle}
        onCloneNextMonth={handleCloneNextMonth}
        onCreateOrSwitchMonth={handleCreateOrSwitchMonth}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        upiSettings={upiSettings}
        onSaveUpiSettings={handleSaveUpiSettings}
        syncState={syncState}
        installPromptEvent={installPromptEvent}
        onInstallPwa={handleInstallPwa}
        onResetAllData={handleResetAllData}
        isAdmin={isAdmin}
        realIsAdmin={realIsAdmin}
        showAdminHub={showAdminHub}
        impersonatedMember={impersonatedMember}
        canRoomHeadRemoteEdit={featureGates.roomHeadRemoteEdit.enabled}
        effectiveTier={effectiveTier}
        onRequestUpgrade={(reason) => openPaywall(reason)}
        onSwitchMember={(member) => {
          if (member && !featureGates.roomHeadRemoteEdit.enabled) {
            openPaywall('Room Head Remote Account Control');
            return;
          }
          setImpersonatedMember(member);
          if (member && activeRoute === '/expenses') {
            navigateTo('/dashboard');
          }
        }}
        roomMembers={roomMembers}
        summary={summary}
        railPinned={railPinned}
        onToggleRailPin={() =>
          setRailPinned((p) => {
            const next = !p;
            try {
              localStorage.setItem('roomkhata_sidebar_open', String(next));
            } catch {}
            return next;
          })
        }
        firebaseUser={firebaseUser}
        userProfile={userProfile}
        roomMeta={roomMeta}
        onSaveProfile={handleSaveProfile}
        onOpenAuth={() => setShowAuthModal(true)}
        onLogout={() => {
          setImpersonatedMember(null);
          setGhostTarget(null);
          resetWorkspaceIsolation();
          logoutUser();
        }}
        onOpenChat={() => setShowChatDrawer(true)}
        messageCount={unreadChatCount}
      />

      {impersonatedMember && (
        <div className="rk-shell w-100 px-3 px-lg-4 pt-3">
          <div
            className="p-2 px-3 rounded-3 d-flex flex-wrap justify-content-between align-items-center gap-2 small fw-semibold"
            style={{
              backgroundColor: 'var(--rk-brand-soft)',
              color: 'var(--rk-brand)',
              border: '1px solid var(--rk-brand)',
            }}
          >
            <span>
              Admin Preview: Viewing &amp; editing as{' '}
              <strong>{impersonatedMember.displayName || impersonatedMember.memberName}</strong>
            </span>
            <button
              type="button"
              className="btn btn-sm rk-btn-brand py-0 px-3"
              onClick={() => setImpersonatedMember(null)}
            >
              Exit to Admin
            </button>
          </div>
        </div>
      )}

      <main className="rk-shell w-100 px-3 px-lg-4 py-4 flex-grow-1 rk-main-content">
        <RouteErrorBoundary resetKey={activeRoute} onGoHome={() => navigateTo('/dashboard')}>
        {activeRoute === '/dashboard' && (
          <div className="d-flex flex-column gap-4">
            {!ghostTarget && (
              <PromoBannerRenderer
                placementFilter="hero_poster"
                campaigns={campaignsConfig?.items || []}
                userProfile={userProfile}
                effectiveTier={effectiveTier}
                onClaimOffer={(c) => openPaywall('', c.couponCode || '')}
              />
            )}
            <DashboardPage
              cycle={activeCycle}
              summary={summary}
              isAdmin={isAdmin}
              effectiveTier={effectiveTier}
              onRequestUpgrade={(reason) => openPaywall(reason)}
              onNavigate={navigateTo}
              onCloneNextMonth={handleCloneNextMonth}
              onTogglePaymentStatus={handleTogglePaymentStatus}
            />
          </div>
        )}

        {activeRoute === '/expenses' && (
          <ExpensesPage
            key={`${activeCycle.id}-${isAdmin}-${expenseInitialTab || 'default'}`}
            cycle={activeCycle}
            summary={summary}
            isAdmin={isAdmin}
            currentUid={firebaseUser?.uid || null}
            roomId={roomId}
            initialTab={expenseInitialTab}
            onCreateMemberLogin={handleCreateMemberLogin}
            onUpdateRent={handleUpdateRent}
            onToggleMemberActive={handleToggleMemberActive}
            onAddMember={handleAddMember}
            onRemoveMember={handleRemoveMember}
            onAddExpense={handleAddExpense}
            onEditExpense={handleEditExpense}
            onDeleteExpense={handleDeleteExpense}
          />
        )}

        {activeRoute === '/my-expenses' && (
          <MyExpensesPage
            expenses={myExpenses}
            budget={myBudget}
            userName={activeWorkspaceProfile?.displayName || upiSettings?.displayName || 'Me'}
            onAddExpense={handleAddMyExpense}
            onEditExpense={handleEditMyExpense}
            onDeleteExpense={handleDeleteMyExpense}
            onSaveBudget={handleSaveMyBudget}
            isFeatureUnlocked={featureGates.personalWallet.enabled}
            onRequestUpgrade={(reason) => openPaywall(reason)}
          />
        )}

        {activeRoute === '/exit-pool' && (
          <ExitPoolPage
            key={activeCycle.id}
            cycle={activeCycle}
            isAdmin={isAdmin}
            onUpdateExitPool={handleUpdateExitPool}
            isFeatureUnlocked={featureGates.exitPoolManager.enabled}
            onRequestUpgrade={(reason) => openPaywall(reason)}
          />
        )}

        {activeRoute === '/settlements' && (
          <SettlementsPage
            cycle={activeCycle}
            summary={summary}
            isAdmin={isAdmin}
            onTogglePaymentStatus={handleTogglePaymentStatus}
            onUpdatePartialPaid={handleUpdatePartialPaid}
          />
        )}

        {activeRoute === '/pdf-studio' && (
          <PdfStudioPage
            cycle={activeCycle}
            summary={summary}
            upiSettings={upiSettings}
            onSaveUpiSettings={handleSaveUpiSettings}
            isFeatureUnlocked={featureGates.pdfUpiExports.enabled}
            onRequestUpgrade={(reason) => openPaywall(reason)}
          />
        )}

        {activeRoute === '/analytics' && (
          <AnalyticsPage
            cycles={cycles}
            activeCycle={activeCycle}
            isFeatureUnlocked={featureGates.advancedAnalytics.enabled}
            onRequestUpgrade={(reason) => openPaywall(reason)}
          />
        )}

        {activeRoute === '/admin-hub' && showAdminHub && (
          <AdminHubPage
            cycles={cycles}
            activeCycle={activeCycle}
            summary={summary}
            roomMembers={roomMembers}
            upiSettings={upiSettings}
            canRoomHeadRemoteEdit={featureGates.roomHeadRemoteEdit.enabled}
            onRequestUpgrade={(reason) => openPaywall(reason)}
            onSwitchMember={(member) => {
              if (!featureGates.roomHeadRemoteEdit.enabled) {
                openPaywall('Room Head Remote Account Control');
                return;
              }
              setImpersonatedMember(member);
              navigateTo('/dashboard');
            }}
            onToggleMemberDisabled={handleToggleMemberDisabled}
            onDeleteMemberAccount={handleDeleteMemberAccount}
            onSaveMemberPassword={async (uid, pw) => {
              await saveMemberVaultPassword(uid, pw);
              setRoomMembers((prev) =>
                prev.map((m) => (m.uid === uid ? { ...m, savedPassword: pw } : m))
              );
            }}
            onBroadcastAnnouncement={handleSendMessage}
            onRefreshMembers={() => {
              if (roomId) fetchRoomMemberProfiles(roomId).then(setRoomMembers).catch(() => {});
            }}
          />
        )}

        {activeRoute === '/admin-hub' && !showAdminHub && (
          <FeatureLockedCard
            title="Admin Hub Access Restricted"
            description="Admin Hub & Password Vault access is controlled by Super Admin. Request activation from Founder if your room requires it."
            featureLabel="Admin Hub & Password Vault"
            onRequestUpgrade={(reason) => openPaywall(reason)}
          />
        )}
        </RouteErrorBoundary>
      </main>

      <CreatorFooter
        lastSyncAt={lastSyncAt}
        syncState={syncState}
        onSecretTrigger={openStealthVault}
      />
      <MobileBottomBar
        activeRoute={activeRoute}
        onNavigate={(r) => {
          setExpenseInitialTab(null);
          navigateTo(r);
        }}
        isAdmin={isAdmin}
        realIsAdmin={realIsAdmin}
        showAdminHub={showAdminHub}
        impersonatedMember={impersonatedMember}
        effectiveTier={effectiveTier}
        onRequestUpgrade={(reason) => openPaywall(reason)}
        onQuickAction={(route, tab) => {
          setExpenseInitialTab(tab || null);
          navigateTo(route);
        }}
        onCloneNextMonth={handleCloneNextMonth}
        installPromptEvent={installPromptEvent}
        onInstallPwa={handleInstallPwa}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        roomName={roomMeta?.roomName || 'RoomKhata'}
      />

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        firebaseUser={firebaseUser}
        localCycles={firebaseUser?.isAnonymous ? cycles : []}
        upiSettings={{ upiId: '', displayName: '' }}
        onAuthSuccess={({ user, profile }) => {
          setFirebaseUser(user);
          setUserProfile(profile);
          if (profile?.upiId) {
            setUpiSettings({
              upiId: profile.upiId,
              displayName: profile.displayName || upiSettings.displayName,
            });
          }
        }}
      />

      <RoomChatDrawer
        isOpen={showChatDrawer}
        onClose={() => setShowChatDrawer(false)}
        messages={roomMessages}
        currentUid={firebaseUser?.uid}
        currentUserName={
          (impersonatedMember || userProfile)?.displayName ||
          upiSettings?.displayName ||
          'Member'
        }
        roomName={roomMeta?.roomName || 'RoomKhata'}
        canChat={Boolean(roomId && firebaseUser && !firebaseUser.isAnonymous)}
        isAdmin={isAdmin}
        cycle={activeCycle}
        summary={summary}
        upiSettings={upiSettings}
        roomMembers={roomMembers}
        onSendMessage={handleSendMessage}
        onToggleReaction={handleToggleChatReaction}
        onVotePoll={handleVoteChatPoll}
        onClosePoll={handleCloseChatPoll}
        onTogglePin={handleToggleChatPin}
        onEditMessage={handleEditChatMessage}
        onDeleteMessage={handleDeleteChatMessage}
        onUploadImage={uploadDpToCloudinary}
        onQuickLogExpense={handleAddExpense}
        onNavigate={(r) => {
          setShowChatDrawer(false);
          navigateTo(r);
        }}
        onOpenAuth={() => setShowAuthModal(true)}
      />

      {!ghostTarget && (
        <PromoBannerRenderer
          placementFilter="popup"
          campaigns={campaignsConfig?.items || []}
          userProfile={userProfile}
          effectiveTier={effectiveTier}
          onClaimOffer={(c) => openPaywall('', c.couponCode || '')}
        />
      )}

      <PaywallModal
        isOpen={paywallState.isOpen}
        onClose={() => setPaywallState({ isOpen: false, lockedReason: '', initialCoupon: '' })}
        pricingConfig={pricingConfig}
        lockedReason={paywallState.lockedReason}
        initialCoupon={paywallState.initialCoupon}
        userProfile={userProfile}
      />
      <SectionInfoModal />
    </div>
    </GuideProvider>
  );
}
