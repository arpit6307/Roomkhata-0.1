import crypto from 'node:crypto';
import {
  firestoreDeleteDoc,
  firestoreGetDoc,
  firestoreSetDoc,
  isFirebaseAdminConfigured,
  isLocalDevBridgeAllowed,
  lookupAuthUserByEmail,
  readDevVaultStore,
  writeDevVaultStore,
} from './_lib/firebaseAdminRest.js';
import { parseRequestJson } from './_lib/vaultStore.js';

function emailToLockId(email) {
  const normalized = String(email || '').trim().toLowerCase();
  return crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 28);
}

/**
 * Public Cloud Account-Lockout & Security Alert Endpoint
 * Records 3-failed-password account lockouts to Firestore so Super Admin
 * immediately sees who got locked out and can 1-Tap unlock them remotely.
 */
export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const email = String(req.query?.email || '').trim().toLowerCase();
      if (!email) return res.status(200).json({ ok: true, locked: false, unlockedByAdmin: false });
      const docId = emailToLockId(email);
      let entry = null;
      if (isFirebaseAdminConfigured()) {
        entry = await firestoreGetDoc(`security_lockouts/${docId}`).catch(() => null);
      } else if (isLocalDevBridgeAllowed()) {
        entry = readDevVaultStore().lockouts?.[docId] || null;
      }
      if (!entry) {
        return res.status(200).json({ ok: true, locked: false, unlockedByAdmin: true });
      }
      const now = Date.now();
      const isStillLocked = Boolean(entry.locked && Number(entry.lockedUntilMs || 0) > now);
      return res.status(200).json({
        ok: true,
        locked: isStillLocked,
        attempts: Number(entry.attempts || 0),
        lockedUntilMs: Number(entry.lockedUntilMs || 0),
        remainingMs: isStillLocked ? Math.max(0, Number(entry.lockedUntilMs) - now) : 0,
        unlockedByAdmin: Boolean(entry.unlockedByAdmin),
      });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ ok: false, error: 'Method not allowed' });
    }

    const body = parseRequestJson(req);
    const email = String(body.email || '').trim().toLowerCase();
    if (!email) return res.status(400).json({ ok: false, error: 'Missing email' });

    const docId = emailToLockId(email);

    if (body.event === 'LOGIN_SUCCEEDED') {
      if (isFirebaseAdminConfigured()) {
        await firestoreDeleteDoc(`security_lockouts/${docId}`).catch(() => {});
      } else if (isLocalDevBridgeAllowed()) {
        const s = readDevVaultStore();
        if (s.lockouts?.[docId]) {
          delete s.lockouts[docId];
          writeDevVaultStore(s);
        }
      }
      return res.status(200).json({ ok: true });
    }

    const attempts = Math.min(20, Math.max(1, Number(body.attempts || 1)));
    const locked = Boolean(body.locked || attempts >= 3);
    const now = Date.now();
    const lockedUntilMs = locked ? Number(body.lockedUntilMs || now + 24 * 60 * 60 * 1000) : 0;

    let authMatch = null;
    let profileMatch = null;
    if (isFirebaseAdminConfigured()) {
      authMatch = await lookupAuthUserByEmail(email).catch(() => null);
      if (authMatch?.uid) {
        profileMatch = await firestoreGetDoc(`users/${authMatch.uid}`).catch(() => null);
      }
    }

    const lockDoc = {
      id: docId,
      email,
      uid: authMatch?.uid || null,
      displayName: profileMatch?.displayName || authMatch?.displayName || email.split('@')[0],
      roomId: profileMatch?.roomId || null,
      attempts,
      locked,
      lockedAt: new Date(now).toISOString(),
      lockedAtMs: now,
      lockedUntilMs,
      deviceSummary: String(body.deviceSummary || 'Web').slice(0, 64),
      unlockedByAdmin: false,
    };

    if (isFirebaseAdminConfigured()) {
      await firestoreSetDoc(`security_lockouts/${docId}`, lockDoc, false);
    } else if (isLocalDevBridgeAllowed()) {
      const s = readDevVaultStore();
      s.lockouts = s.lockouts || {};
      s.lockouts[docId] = lockDoc;
      writeDevVaultStore(s);
    }

    return res.status(200).json({ ok: true, lock: lockDoc });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Security event failed.' });
  }
}
