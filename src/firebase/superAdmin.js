import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './config.js';
import { resolveApiUrl } from '../utils/apiUrl.js';
import {
  DEFAULT_CAMPAIGNS_CONFIG,
  DEFAULT_FEATURE_CONFIG,
  DEFAULT_PRICING_CONFIG,
} from '../utils/featureGate.js';

const VAULT_SESSION_KEY = 'roomkhata_sovereign_vault_session';
const TELEMETRY_SESSION_KEY = 'roomkhata_telemetry_ping_v1';

export function getStoredVaultToken() {
  try {
    const raw =
      sessionStorage.getItem(VAULT_SESSION_KEY) ||
      localStorage.getItem(VAULT_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.token || Date.now() > Number(parsed.expiresAt || 0)) {
      sessionStorage.removeItem(VAULT_SESSION_KEY);
      localStorage.removeItem(VAULT_SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setStoredVaultToken(token, expiresInMs = 15 * 60 * 1000, persistent = true) {
  if (!token) return;
  try {
    const payload = JSON.stringify({ token, expiresAt: Date.now() + expiresInMs });
    sessionStorage.setItem(VAULT_SESSION_KEY, payload);
    if (persistent) {
      localStorage.setItem(VAULT_SESSION_KEY, payload);
    } else {
      localStorage.removeItem(VAULT_SESSION_KEY);
    }
  } catch {}
}

export function clearStoredVaultToken() {
  try {
    sessionStorage.removeItem(VAULT_SESSION_KEY);
    localStorage.removeItem(VAULT_SESSION_KEY);
  } catch {}
}

async function getCurrentIdToken() {
  if (!auth?.currentUser) return '';
  return auth.currentUser.getIdToken();
}

export async function callVaultApi(action, { method = 'POST', body = null, includeVaultToken = true } = {}) {
  const idToken = await getCurrentIdToken();
  const vault = includeVaultToken ? getStoredVaultToken() : null;
  const headers = { 'Content-Type': 'application/json' };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  if (vault?.token) headers['X-Vault-Token'] = vault.token;

  const url = resolveApiUrl(`/api/vault?action=${encodeURIComponent(action)}`);
  const resp = await fetch(url, {
    method: body || method === 'POST' ? 'POST' : 'GET',
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await resp.json().catch(() => ({ ok: false, error: 'Invalid server response.' }));
  if (!resp.ok || data.ok === false) {
    const err = new Error(data.error || `Request failed (${resp.status})`);
    err.status = resp.status;
    err.payload = data;
    throw err;
  }
  return data;
}

export async function callCheckoutApi(action, body = null) {
  const idToken = await getCurrentIdToken();
  const headers = { 'Content-Type': 'application/json' };
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  const resp = await fetch(resolveApiUrl(`/api/checkout?action=${encodeURIComponent(action)}`), {
    method: body ? 'POST' : 'GET',
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await resp.json().catch(() => ({ ok: false, error: 'Invalid server response.' }));
  if (!resp.ok || data.ok === false) {
    throw new Error(data.error || `Checkout error (${resp.status})`);
  }
  return data;
}

// -----------------------------------------------------------------------------
// Live System Config Subscriptions (Features, Pricing Plans, Promo Campaigns)
// -----------------------------------------------------------------------------
export function subscribeSystemFeatures(onUpdate) {
  if (!isFirebaseConfigured || !db) {
    onUpdate?.(DEFAULT_FEATURE_CONFIG);
    return () => {};
  }
  return onSnapshot(
    doc(db, 'system_config', 'features'),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        onUpdate?.({
          ...DEFAULT_FEATURE_CONFIG,
          ...data,
          tiers: {
            free: { ...DEFAULT_FEATURE_CONFIG.tiers.free, ...(data.tiers?.free || {}) },
            pro: { ...DEFAULT_FEATURE_CONFIG.tiers.pro, ...(data.tiers?.pro || {}) },
          },
        });
      } else {
        onUpdate?.(DEFAULT_FEATURE_CONFIG);
      }
    },
    () => onUpdate?.(DEFAULT_FEATURE_CONFIG)
  );
}

export function subscribeSystemPricing(onUpdate) {
  if (!isFirebaseConfigured || !db) {
    onUpdate?.(DEFAULT_PRICING_CONFIG);
    return () => {};
  }
  return onSnapshot(
    doc(db, 'system_config', 'pricing_plans'),
    (snap) => {
      if (snap.exists()) {
        onUpdate?.({ ...DEFAULT_PRICING_CONFIG, ...snap.data() });
      } else {
        onUpdate?.(DEFAULT_PRICING_CONFIG);
      }
    },
    () => onUpdate?.(DEFAULT_PRICING_CONFIG)
  );
}

export function subscribeSystemCampaigns(onUpdate) {
  if (!isFirebaseConfigured || !db) {
    onUpdate?.(DEFAULT_CAMPAIGNS_CONFIG);
    return () => {};
  }
  return onSnapshot(
    doc(db, 'system_config', 'campaigns'),
    (snap) => {
      if (snap.exists()) {
        onUpdate?.({ ...DEFAULT_CAMPAIGNS_CONFIG, ...snap.data() });
      } else {
        onUpdate?.(DEFAULT_CAMPAIGNS_CONFIG);
      }
    },
    () => onUpdate?.(DEFAULT_CAMPAIGNS_CONFIG)
  );
}

export async function saveSystemFeatures(nextConfig) {
  if (!db) return;
  await setDoc(
    doc(db, 'system_config', 'features'),
    { ...nextConfig, updatedAt: new Date().toISOString() },
    { merge: true }
  );
}

export async function saveSystemPricing(nextConfig) {
  if (!db) return;
  await setDoc(
    doc(db, 'system_config', 'pricing_plans'),
    { ...nextConfig, updatedAt: new Date().toISOString() },
    { merge: true }
  );
}

export async function saveSystemCampaigns(nextConfig) {
  if (!db) return;
  await setDoc(
    doc(db, 'system_config', 'campaigns'),
    { ...nextConfig, updatedAt: new Date().toISOString() },
    { merge: true }
  );
}

// -----------------------------------------------------------------------------
// Auth Telemetry & Session Heartbeat (Powers Super Admin Live Login Monitor)
// -----------------------------------------------------------------------------
export function detectDeviceSummary() {
  if (typeof navigator === 'undefined') return 'Web';
  const ua = navigator.userAgent || '';
  const isPwa = window.matchMedia?.('(display-mode: standalone)').matches;
  const os = /iPhone|iPad|iPod/i.test(ua)
    ? 'iOS'
    : /Android/i.test(ua)
    ? 'Android'
    : /Win/i.test(ua)
    ? 'Windows'
    : /Mac/i.test(ua)
    ? 'macOS'
    : 'Linux/Web';
  return `${os} ${isPwa ? 'PWA' : 'Browser'}`;
}

export async function recordUserLoginHeartbeat(firebaseUser, profile) {
  if (!db || !firebaseUser?.uid || firebaseUser.isAnonymous) return;
  try {
    const prevPing = Number(sessionStorage.getItem(TELEMETRY_SESSION_KEY) || 0);
    const now = Date.now();
    // Rate-limit telemetry writes to once per 5 mins per active tab session
    if (now - prevPing < 5 * 60 * 1000) return;
    sessionStorage.setItem(TELEMETRY_SESSION_KEY, String(now));

    const nowIso = new Date().toISOString();
    const deviceSummary = detectDeviceSummary();

    await setDoc(
      doc(db, 'users', firebaseUser.uid),
      {
        lastLoginAt: nowIso,
        lastActiveMs: now,
        deviceSummary,
        loginCount: Number(profile?.loginCount || 0) + (prevPing === 0 ? 1 : 0),
      },
      { merge: true }
    );

    if (prevPing === 0) {
      await addDoc(collection(db, 'telemetry_events'), {
        uid: firebaseUser.uid,
        email: firebaseUser.email || profile?.email || '',
        displayName: profile?.displayName || firebaseUser.displayName || 'User',
        roomId: profile?.roomId || null,
        role: profile?.role || 'member',
        planTier: profile?.planTier || 'free',
        deviceSummary,
        eventType: 'SESSION_LOGIN',
        createdAt: nowIso,
        createdAtMs: now,
      });
    }
  } catch {
    // Non-blocking telemetry
  }
}

// -----------------------------------------------------------------------------
// God Console Cross-Room Queries & Silent Mutations
// -----------------------------------------------------------------------------
export async function reportSecurityLoginEvent({ email, attempts = 1, locked = false, lockedUntilMs = 0, event = 'FAILED_ATTEMPT' }) {
  try {
    await fetch(resolveApiUrl('/api/security-event'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        attempts,
        locked,
        lockedUntilMs,
        event,
        deviceSummary: detectDeviceSummary(),
      }),
    });
  } catch {
    // Non-blocking alert
  }
}

export async function checkServerLoginLockStatus(email) {
  if (!email?.trim()) return null;
  try {
    const resp = await fetch(
      resolveApiUrl(`/api/security-event?email=${encodeURIComponent(email.trim())}`)
    );
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    return null;
  }
}

export async function fetchGodConsoleDirectory() {
  if (!db) return { users: [], rooms: [], orders: [], telemetry: [] };
  const [usersSnap, roomsSnap, ordersSnap, telemetrySnap] = await Promise.all([
    getDocs(collection(db, 'users')).catch(() => ({ docs: [] })),
    getDocs(collection(db, 'rooms')).catch(() => ({ docs: [] })),
    getDocs(collection(db, 'payment_orders')).catch(() => ({ docs: [] })),
    getDocs(collection(db, 'telemetry_events')).catch(() => ({ docs: [] })),
  ]);

  const users = usersSnap.docs
    .map((d) => ({ uid: d.id, ...d.data() }))
    .filter((u) => Boolean(u.email || u.roomId));
  const rooms = roomsSnap.docs.map((d) => ({ roomId: d.id, ...d.data() }));
  const orders = ordersSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const telemetry = telemetrySnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0))
    .slice(0, 120);

  return { users, rooms, orders, telemetry };
}

export async function fetchTargetRoomSnapshot(roomId) {
  if (!db || !roomId) return { roomMeta: null, cycles: [] };
  const [metaSnap, cyclesSnap] = await Promise.all([
    getDoc(doc(db, 'rooms', roomId)).catch(() => null),
    getDocs(collection(db, 'rooms', roomId, 'cycles')).catch(() => ({ docs: [] })),
  ]);
  return {
    roomMeta: metaSnap?.exists() ? { roomId, ...metaSnap.data() } : null,
    cycles: (cyclesSnap?.docs || [])
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => a.id.localeCompare(b.id)),
  };
}

export async function updateUserGodFields(targetUid, patch) {
  if (!db || !targetUid) return;
  await setDoc(doc(db, 'users', targetUid), patch, { merge: true });
}
