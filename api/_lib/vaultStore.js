import {
  firestoreGetDoc,
  firestoreSetDoc,
  isFirebaseAdminConfigured,
  isLocalDevBridgeAllowed,
  readDevVaultStore,
  verifyFirebaseIdToken,
  writeDevVaultStore,
} from './firebaseAdminRest.js';
import { randomToken, verifyElevatedToken } from './vaultSecurity.js';

export const LOCKOUT_MS = 24 * 60 * 60 * 1000;
export const MAX_VAULT_ATTEMPTS = 3;

export function parseRequestJson(req) {
  if (!req?.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

export function getBearerIdToken(req) {
  const auth = req.headers?.authorization || req.headers?.Authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return '';
}

export function getVaultToken(req) {
  return String(req.headers?.['x-vault-token'] || req.headers?.['X-Vault-Token'] || '').trim();
}

export function getRequestOrigin(req) {
  const proto = req.headers?.['x-forwarded-proto'] || 'http';
  const host = req.headers?.['x-forwarded-host'] || req.headers?.host || 'localhost:5173';
  return `${proto}://${host}`;
}

export async function getVaultMasterSecret() {
  if (process.env.VAULT_MASTER_SECRET && process.env.VAULT_MASTER_SECRET.length >= 16) {
    return process.env.VAULT_MASTER_SECRET;
  }
  if (isFirebaseAdminConfigured()) {
    const existing = await firestoreGetDoc('founder_private_vault/security_credentials').catch(() => null);
    if (existing?.serverHmacSecret) return existing.serverHmacSecret;
    const generated = randomToken(32);
    await firestoreSetDoc('founder_private_vault/security_credentials', { serverHmacSecret: generated }, true);
    return generated;
  }
  if (!isLocalDevBridgeAllowed()) {
    throw new Error('VAULT_MASTER_SECRET environment variable must be configured in production.');
  }
  const store = readDevVaultStore();
  if (!store.serverHmacSecret) {
    store.serverHmacSecret = randomToken(32);
    writeDevVaultStore(store);
  }
  return store.serverHmacSecret;
}

export async function loadCredentials() {
  if (isFirebaseAdminConfigured()) {
    return (await firestoreGetDoc('founder_private_vault/security_credentials')) || {};
  }
  if (!isLocalDevBridgeAllowed()) {
    throw new Error('Firebase Service Account not configured.');
  }
  const s = readDevVaultStore();
  return {
    founderUid: s.founderUid || null,
    founderEmail: s.founderEmail || null,
    passkeys: s.passkeys || [],
    totpSecret: s.totpSecret || null,
    totpEnabled: Boolean(s.totpEnabled),
    pinHash: s.pinHash || null,
    challenges: s.challenges || {},
    rateLimits: s.rateLimits || {},
  };
}

export async function saveCredentials(patch) {
  if (isFirebaseAdminConfigured()) {
    await firestoreSetDoc('founder_private_vault/security_credentials', patch, true);
    return;
  }
  if (!isLocalDevBridgeAllowed()) {
    throw new Error('Firebase Service Account not configured.');
  }
  const s = readDevVaultStore();
  writeDevVaultStore({ ...s, ...patch });
}

export async function loadPayoutConfig() {
  let docConfig = {};
  if (isFirebaseAdminConfigured()) {
    docConfig = (await firestoreGetDoc('founder_private_vault/payout_config')) || {};
  } else if (isLocalDevBridgeAllowed()) {
    docConfig = readDevVaultStore().payoutConfig || {};
  }
  return {
    merchantUpiId: docConfig.merchantUpiId || process.env.MERCHANT_UPI_ID || '',
    brandName: docConfig.brandName || process.env.MERCHANT_BRAND_NAME || 'RoomKhata',
    webhookSecret: docConfig.webhookSecret || process.env.BANK_WEBHOOK_SECRET || '',
    autoGraceMinutes: Number(docConfig.autoGraceMinutes || 0),
    supportContact: docConfig.supportContact || '',
  };
}

export async function savePayoutConfig(patch) {
  if (isFirebaseAdminConfigured()) {
    await firestoreSetDoc('founder_private_vault/payout_config', patch, true);
    return;
  }
  if (!isLocalDevBridgeAllowed()) {
    throw new Error('Firebase Service Account not configured.');
  }
  const s = readDevVaultStore();
  s.payoutConfig = { ...(s.payoutConfig || {}), ...patch };
  writeDevVaultStore(s);
}

export function checkFounderIdentity(authUser, creds) {
  if (!authUser?.uid) return { allowed: false, reason: 'Sign in required.' };

  const envUid = (process.env.FOUNDER_UID || '').trim();
  const envEmail = (process.env.FOUNDER_EMAIL || '').trim().toLowerCase();
  const boundUid = creds?.founderUid || '';
  const boundEmail = (creds?.founderEmail || '').toLowerCase();

  if (envUid && authUser.uid !== envUid) {
    return { allowed: false, reason: 'Identity does not match immutable Founder UID.' };
  }
  if (envEmail && authUser.email !== envEmail) {
    return { allowed: false, reason: 'Email does not match Founder allowlist.' };
  }
  if (boundUid && authUser.uid !== boundUid) {
    return { allowed: false, reason: 'Vault is permanently bound to another Founder UID.' };
  }
  if (boundEmail && authUser.email !== boundEmail && !authUser.customClaims?.superAdmin) {
    return { allowed: false, reason: 'Unauthorized Founder email.' };
  }

  return {
    allowed: true,
    isBound: Boolean(envUid || boundUid || authUser.customClaims?.superAdmin),
  };
}

export async function requireAuthenticatedUser(req) {
  const idToken = getBearerIdToken(req);
  if (!idToken) throw new Error('Missing Authorization Bearer token.');
  return verifyFirebaseIdToken(idToken);
}

export async function requireElevatedFounder(req) {
  const authUser = await requireAuthenticatedUser(req);
  const creds = await loadCredentials();
  const check = checkFounderIdentity(authUser, creds);
  if (!check.allowed) throw new Error(check.reason || 'Forbidden');

  const vaultToken = getVaultToken(req);
  const secret = await getVaultMasterSecret();
  const verified = verifyElevatedToken(vaultToken, secret);
  if (!verified || verified.uid !== authUser.uid) {
    throw new Error('Vault session locked or expired. Re-verify Passkey / PIN.');
  }
  return { authUser, creds, vaultSession: verified };
}

export async function getRateLimitStatus(key) {
  const creds = await loadCredentials();
  const entry = creds.rateLimits?.[key];
  if (!entry) return { locked: false, attempts: 0, remainingMs: 0 };
  if (entry.lockedUntil && Date.now() < entry.lockedUntil) {
    return {
      locked: true,
      attempts: entry.attempts || MAX_VAULT_ATTEMPTS,
      remainingMs: entry.lockedUntil - Date.now(),
    };
  }
  if (entry.lockedUntil && Date.now() >= entry.lockedUntil) {
    const nextLimits = { ...(creds.rateLimits || {}) };
    delete nextLimits[key];
    await saveCredentials({ rateLimits: nextLimits });
    return { locked: false, attempts: 0, remainingMs: 0 };
  }
  return { locked: false, attempts: Number(entry.attempts || 0), remainingMs: 0 };
}

export async function recordVaultFailure(key) {
  const creds = await loadCredentials();
  const current = await getRateLimitStatus(key);
  const attempts = current.attempts + 1;
  const lockedUntil = attempts >= MAX_VAULT_ATTEMPTS ? Date.now() + LOCKOUT_MS : null;
  const nextLimits = {
    ...(creds.rateLimits || {}),
    [key]: { attempts, lockedUntil, updatedAt: new Date().toISOString() },
  };
  await saveCredentials({ rateLimits: nextLimits });
  return { locked: Boolean(lockedUntil), attempts, remainingAttempts: Math.max(0, MAX_VAULT_ATTEMPTS - attempts) };
}

export async function clearVaultFailures(key) {
  const creds = await loadCredentials();
  if (creds.rateLimits?.[key]) {
    const nextLimits = { ...(creds.rateLimits || {}) };
    delete nextLimits[key];
    await saveCredentials({ rateLimits: nextLimits });
  }
}
