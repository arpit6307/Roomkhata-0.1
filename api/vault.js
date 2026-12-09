import QRCode from 'qrcode';
import {
  firestoreDeleteDoc,
  firestoreGetDoc,
  firestoreListCollection,
  firestoreSetDoc,
  isFirebaseAdminConfigured,
  isLocalDevBridgeAllowed,
  listAllAuthUsers,
  readDevVaultStore,
  revokeFirebaseRefreshTokens,
  setSuperAdminCustomClaim,
  writeDevVaultStore,
} from './_lib/firebaseAdminRest.js';
import { handleRecoveryAction } from './_lib/recoveryActions.js';
import {
  createTotpSecret,
  hashVaultPin,
  randomToken,
  signElevatedToken,
  verifyTotpToken,
  verifyVaultPin,
  verifyWebAuthnAssertion,
} from './_lib/vaultSecurity.js';
import {
  checkFounderIdentity,
  clearVaultFailures,
  getRateLimitStatus,
  getRequestOrigin,
  getVaultMasterSecret,
  loadCredentials,
  loadPayoutConfig,
  parseRequestJson,
  recordVaultFailure,
  requireAuthenticatedUser,
  requireElevatedFounder,
  saveCredentials,
  savePayoutConfig,
} from './_lib/vaultStore.js';

function sanitizeOrderPaymentResponse(order) {
  return order;
}

async function storeChallenge(uid, challenge) {
  const creds = await loadCredentials();
  const challenges = {
    ...(creds.challenges || {}),
    [uid]: { challenge, expiresAt: Date.now() + 5 * 60 * 1000 },
  };
  await saveCredentials({ challenges });
}

async function consumeChallenge(uid) {
  const creds = await loadCredentials();
  const entry = creds.challenges?.[uid];
  if (!entry || Date.now() > entry.expiresAt) return null;
  const next = { ...(creds.challenges || {}) };
  delete next[uid];
  await saveCredentials({ challenges: next });
  return entry.challenge;
}

function getAllowedOrigins(req) {
  const reqOrigin = getRequestOrigin(req);
  const envOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return Array.from(
    new Set([reqOrigin, 'http://localhost:5173', 'http://localhost:4173', 'https://localhost:5173', ...envOrigins])
  );
}

async function writePrivateAudit(entry) {
  const id = `priv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const full = { id, createdAt: new Date().toISOString(), ...entry };
  if (isFirebaseAdminConfigured()) {
    await firestoreSetDoc(`founder_private_audit/${id}`, full, false);
    return full;
  }
  if (isLocalDevBridgeAllowed()) {
    const store = readDevVaultStore();
    store.privateAudit = [full, ...(store.privateAudit || [])].slice(0, 200);
    writeDevVaultStore(store);
  }
  return full;
}

async function approveOrderInBackend({ orderId, adminUid, verifiedBy = 'founder_manual', bankUtr = '' }) {
  let order = null;
  if (isFirebaseAdminConfigured()) {
    order = await firestoreGetDoc(`payment_orders/${orderId}`);
  } else if (isLocalDevBridgeAllowed()) {
    order = readDevVaultStore().orders?.[orderId] || null;
  }
  if (!order) throw new Error('Payment order not found.');

  const finalUtr = String(bankUtr || order.utr || '').trim();
  const nowIso = new Date().toISOString();
  const days = Number(order.durationDays || 30);
  const expiresAt =
    order.billingCycle === 'lifetime'
      ? null
      : new Date(Date.now() + Math.max(1, days) * 24 * 60 * 60 * 1000).toISOString();

  const updatedOrder = {
    ...order,
    status: 'approved',
    utr: finalUtr || order.utr || '',
    verifiedBy,
    approvedBy: adminUid || 'auto_bank_webhook',
    approvedAt: nowIso,
  };

  if (isFirebaseAdminConfigured()) {
    if (finalUtr) {
      await firestoreSetDoc(
        `utr_registry/${finalUtr}`,
        {
          utr: finalUtr,
          orderId,
          uid: order.uid,
          amount: Number(order.amount || 0),
          status: 'verified',
          verifiedAt: nowIso,
        },
        true
      );
    }
    await firestoreSetDoc(`payment_orders/${orderId}`, updatedOrder, true);
    await firestoreSetDoc(
      `users/${order.uid}`,
      {
        planTier: order.planTier || 'pro',
        subscription: {
          status: 'active',
          planId: order.planId,
          planName: order.planName || 'RoomKhata Pro',
          billingCycle: order.billingCycle || 'monthly',
          amountPaid: Number(order.amount || 0),
          orderId,
          utr: finalUtr,
          startedAt: nowIso,
          expiresAt,
        },
      },
      true
    );
  } else if (isLocalDevBridgeAllowed()) {
    const store = readDevVaultStore();
    store.orders[orderId] = updatedOrder;
    if (finalUtr) {
      store.utrRegistry[finalUtr] = {
        utr: finalUtr,
        orderId,
        uid: order.uid,
        amount: Number(order.amount || 0),
        status: 'verified',
        verifiedAt: nowIso,
      };
    }
    writeDevVaultStore(store);
  }

  return updatedOrder;
}

export { approveOrderInBackend, writePrivateAudit };

export default async function handler(req, res) {
  const action = String(req.query?.action || parseRequestJson(req)?.action || '').trim();

  try {
    if (action === 'health') {
      const payout = await loadPayoutConfig();
      const creds = await loadCredentials().catch(() => ({}));
      return res.status(200).json({
        ok: true,
        runtime: process.env.VERCEL === '1' ? 'vercel-serverless' : 'local-dev-bridge',
        hasAdminSdk: isFirebaseAdminConfigured(),
        hasPayoutVpa: Boolean(payout.merchantUpiId),
        founderBound: Boolean(creds.founderUid || process.env.FOUNDER_UID),
        hasPasskey: Array.isArray(creds.passkeys) && creds.passkeys.length > 0,
        hasTotp: Boolean(creds.totpEnabled),
        hasPin: Boolean(creds.pinHash),
      });
    }

    const authUser = await requireAuthenticatedUser(req);
    const creds = await loadCredentials();
    const founderCheck = checkFounderIdentity(authUser, creds);

    if (!founderCheck.allowed) {
      await recordVaultFailure(`uid:${authUser.uid}`).catch(() => {});
      return res.status(403).json({ ok: false, error: founderCheck.reason });
    }

    const lockKey = `uid:${authUser.uid}`;
    const rate = await getRateLimitStatus(lockKey);
    if (rate.locked) {
      return res.status(429).json({
        ok: false,
        locked: true,
        remainingMs: rate.remainingMs,
        error: 'Vault temporarily locked for 24 hours after 3 failed verifications.',
      });
    }

    // -------------------------------------------------------------------------
    // Status check (Requires Founder Identity, returns enrolled security layers)
    // -------------------------------------------------------------------------
    if (action === 'status') {
      return res.status(200).json({
        ok: true,
        founderUid: creds.founderUid || authUser.uid,
        founderEmail: creds.founderEmail || authUser.email,
        isBound: founderCheck.isBound,
        hasClaim: Boolean(authUser.customClaims?.superAdmin),
        hasPasskey: Array.isArray(creds.passkeys) && creds.passkeys.length > 0,
        passkeyCount: (creds.passkeys || []).length,
        hasTotp: Boolean(creds.totpEnabled),
        hasPin: Boolean(creds.pinHash),
        requirePin: Boolean(creds.pinHash && !creds.totpEnabled),
        hasAdminSdk: isFirebaseAdminConfigured(),
      });
    }

    // -------------------------------------------------------------------------
    // Pre-Unlock Google Authenticator Setup (ONLY allowed when TOTP is not yet enabled!)
    // Permanently locks out once totpEnabled === true so hackers cannot re-bind QR
    // -------------------------------------------------------------------------
    if (action === 'gate-totp-setup') {
      if (creds.totpEnabled) {
        return res.status(403).json({
          ok: false,
          error: 'Google Authenticator is already bound. Unlock first to rotate QR.',
        });
      }
      const { secret, otpauthUri } = createTotpSecret(
        authUser.email || 'Founder',
        'RoomKhata God Vault'
      );
      const qrDataUrl = await QRCode.toDataURL(otpauthUri, { width: 220, margin: 1 });
      await saveCredentials({
        founderUid: creds.founderUid || authUser.uid,
        founderEmail: creds.founderEmail || authUser.email,
        pendingTotpSecret: secret,
      });
      return res.status(200).json({ ok: true, secret, otpauthUri, qrDataUrl });
    }

    if (action === 'gate-totp-confirm') {
      if (creds.totpEnabled) {
        return res.status(403).json({
          ok: false,
          error: 'Google Authenticator is already enabled.',
        });
      }
      const { code, secret: suppliedSecret, trustDevice = true } = parseRequestJson(req);
      const pending = suppliedSecret || creds.pendingTotpSecret;
      if (!pending || !verifyTotpToken(pending, code, 1)) {
        const fail = await recordVaultFailure(lockKey);
        return res.status(400).json({
          ok: false,
          error: `6-digit Authenticator code did not match. (${fail.remainingAttempts} attempts left)`,
        });
      }

      await saveCredentials({
        founderUid: creds.founderUid || authUser.uid,
        founderEmail: creds.founderEmail || authUser.email,
        totpSecret: pending,
        totpEnabled: true,
        pendingTotpSecret: null,
        pinHash: null,
      });

      if (isFirebaseAdminConfigured() && !authUser.customClaims?.superAdmin) {
        await setSuperAdminCustomClaim(authUser.uid, { superAdmin: true }).catch(() => {});
      }
      await clearVaultFailures(lockKey);
      const ttlMs = trustDevice ? 24 * 60 * 60 * 1000 : 15 * 60 * 1000;
      const masterSecret = await getVaultMasterSecret();
      const vaultToken = signElevatedToken(
        { uid: authUser.uid, email: authUser.email, method: 'google-totp', level: 'sovereign' },
        masterSecret,
        ttlMs
      );
      return res.status(200).json({
        ok: true,
        totpEnabled: true,
        vaultToken,
        expiresInMs: ttlMs,
        persistent: Boolean(trustDevice),
      });
    }

    // -------------------------------------------------------------------------
    // First-time Founder Vault Bootstrap (Requires explicit PIN setup; binds UID & Claim)
    // -------------------------------------------------------------------------
    if (action === 'bootstrap') {
      const { pin, trustDevice = true } = parseRequestJson(req);
      if (creds.founderUid && creds.founderUid !== authUser.uid) {
        return res.status(403).json({ ok: false, error: 'Vault already bound to Founder UID.' });
      }
      const nextPatch = {
        founderUid: creds.founderUid || authUser.uid,
        founderEmail: creds.founderEmail || authUser.email,
      };
      if (pin) {
        nextPatch.pinHash = hashVaultPin(pin);
      } else if (!creds.pinHash) {
        return res.status(400).json({ ok: false, error: 'Choose a Master Vault PIN (4+ chars) to bind this vault.' });
      }

      await saveCredentials(nextPatch);
      let claimMinted = false;
      if (isFirebaseAdminConfigured()) {
        await setSuperAdminCustomClaim(authUser.uid, { superAdmin: true });
        await firestoreSetDoc(
          `users/${authUser.uid}`,
          { role: 'admin', planTier: 'founder', superAdmin: true },
          true
        );
        claimMinted = true;
      }

      const ttlMs = trustDevice ? 24 * 60 * 60 * 1000 : 15 * 60 * 1000;
      const secret = await getVaultMasterSecret();
      const vaultToken = signElevatedToken(
        { uid: authUser.uid, email: authUser.email, level: 'sovereign' },
        secret,
        ttlMs
      );
      await clearVaultFailures(lockKey);
      return res.status(200).json({
        ok: true,
        vaultToken,
        expiresInMs: ttlMs,
        persistent: Boolean(trustDevice),
        claimMinted,
      });
    }

    // -------------------------------------------------------------------------
    // WebAuthn Challenge Generation (1-Tap Passkey)
    // -------------------------------------------------------------------------
    if (action === 'passkey-challenge') {
      const challenge = randomToken(32);
      await storeChallenge(authUser.uid, challenge);
      return res.status(200).json({
        ok: true,
        challenge,
        allowCredentialIds: (creds.passkeys || []).map((p) => p.credentialId),
        userId: authUser.uid,
        userName: authUser.email || 'Founder',
      });
    }

    // -------------------------------------------------------------------------
    // WebAuthn Passkey Verification (1-Tap Hardware Unlock)
    // -------------------------------------------------------------------------
    if (action === 'passkey-verify') {
      const { credentialId, clientDataJSON, authenticatorData, signature, trustDevice = true } = parseRequestJson(req);
      const expectedChallenge = await consumeChallenge(authUser.uid);
      if (!expectedChallenge) {
        return res.status(400).json({ ok: false, error: 'Challenge expired. Tap unlock again.' });
      }
      const passkey = (creds.passkeys || []).find((p) => p.credentialId === credentialId);
      if (!passkey) {
        const fail = await recordVaultFailure(lockKey);
        return res.status(403).json({
          ok: false,
          error: `Unrecognized passkey. ${fail.remainingAttempts} attempts left.`,
        });
      }

      const result = verifyWebAuthnAssertion({
        expectedChallenge,
        allowedOrigins: getAllowedOrigins(req),
        storedPublicKeyBase64: passkey.publicKeyBase64,
        storedAlgorithm: passkey.algorithm || -7,
        clientDataJSONB64Url: clientDataJSON,
        authenticatorDataB64Url: authenticatorData,
        signatureB64Url: signature,
      });

      if (!result.ok) {
        const fail = await recordVaultFailure(lockKey);
        return res.status(403).json({
          ok: false,
          error: `${result.reason} (${fail.remainingAttempts} attempt(s) left)`,
        });
      }

      if (isFirebaseAdminConfigured() && !authUser.customClaims?.superAdmin) {
        await setSuperAdminCustomClaim(authUser.uid, { superAdmin: true }).catch(() => {});
      }
      await clearVaultFailures(lockKey);
      const ttlMs = trustDevice ? 24 * 60 * 60 * 1000 : 15 * 60 * 1000;
      const secret = await getVaultMasterSecret();
      const vaultToken = signElevatedToken(
        { uid: authUser.uid, email: authUser.email, method: 'passkey', level: 'sovereign' },
        secret,
        ttlMs
      );
      return res.status(200).json({ ok: true, vaultToken, expiresInMs: ttlMs, persistent: Boolean(trustDevice) });
    }

    // -------------------------------------------------------------------------
    // Unlock with Google Authenticator Rotating OTP (and/or optional PIN)
    // -------------------------------------------------------------------------
    if (action === 'unlock-credentials') {
      const { pin, totpCode, trustDevice = true } = parseRequestJson(req);
      if (!creds.totpEnabled && !creds.pinHash) {
        return res.status(400).json({
          ok: false,
          error: 'Setup Google Authenticator first before unlocking.',
        });
      }

      if (creds.totpEnabled && creds.totpSecret) {
        const totpOk = verifyTotpToken(creds.totpSecret, totpCode, 1);
        if (!totpOk) {
          const fail = await recordVaultFailure(lockKey);
          return res.status(403).json({
            ok: false,
            error: `Incorrect 6-digit Google Authenticator OTP. ${fail.remainingAttempts} attempt(s) left before 24h lock.`,
          });
        }
      } else if (creds.pinHash) {
        const pinOk = verifyVaultPin(pin, creds.pinHash);
        if (!pinOk) {
          const fail = await recordVaultFailure(lockKey);
          return res.status(403).json({
            ok: false,
            error: `Incorrect Vault PIN. ${fail.remainingAttempts} attempt(s) left before 24h lock.`,
          });
        }
      }

      if (isFirebaseAdminConfigured() && !authUser.customClaims?.superAdmin) {
        await setSuperAdminCustomClaim(authUser.uid, { superAdmin: true }).catch(() => {});
      }
      await clearVaultFailures(lockKey);
      const ttlMs = trustDevice ? 24 * 60 * 60 * 1000 : 15 * 60 * 1000;
      const secret = await getVaultMasterSecret();
      const vaultToken = signElevatedToken(
        {
          uid: authUser.uid,
          email: authUser.email,
          method: creds.totpEnabled ? 'google-totp' : 'pin',
          level: 'sovereign',
        },
        secret,
        ttlMs
      );
      return res.status(200).json({ ok: true, vaultToken, expiresInMs: ttlMs, persistent: Boolean(trustDevice) });
    }

    // =========================================================================
    // ALL ACTIONS BELOW REQUIRE ACTIVE ELEVATED VAULT TOKEN (X-Vault-Token)
    // =========================================================================
    const elevated = await requireElevatedFounder(req);

    if (action === 'passkey-register') {
      const { credentialId, publicKeyBase64, algorithm, deviceLabel, challenge } = parseRequestJson(req);
      const expected = await consumeChallenge(elevated.authUser.uid);
      if (!expected || expected !== challenge) {
        return res.status(400).json({ ok: false, error: 'Registration challenge invalid or expired.' });
      }
      if (!credentialId || !publicKeyBase64) {
        return res.status(400).json({ ok: false, error: 'Browser did not return SPKI public key.' });
      }
      const existing = (elevated.creds.passkeys || []).filter((p) => p.credentialId !== credentialId);
      const nextPasskeys = [
        ...existing,
        {
          credentialId,
          publicKeyBase64,
          algorithm: Number(algorithm || -7),
          deviceLabel: String(deviceLabel || 'Biometric Device').slice(0, 60),
          createdAt: new Date().toISOString(),
        },
      ];
      await saveCredentials({
        founderUid: elevated.creds.founderUid || elevated.authUser.uid,
        founderEmail: elevated.creds.founderEmail || elevated.authUser.email,
        passkeys: nextPasskeys,
      });
      return res.status(200).json({ ok: true, passkeyCount: nextPasskeys.length });
    }

    if (action === 'totp-setup') {
      const { secret, otpauthUri } = createTotpSecret(
        elevated.authUser.email || 'Founder',
        'RoomKhata God Vault'
      );
      const qrDataUrl = await QRCode.toDataURL(otpauthUri, { width: 220, margin: 1 });
      await saveCredentials({ pendingTotpSecret: secret });
      if (isLocalDevBridgeAllowed() && !isFirebaseAdminConfigured()) {
        const s = readDevVaultStore();
        s.pendingTotpSecret = secret;
        writeDevVaultStore(s);
      }
      return res.status(200).json({ ok: true, secret, otpauthUri, qrDataUrl });
    }

    if (action === 'totp-confirm') {
      const { code, secret: suppliedSecret } = parseRequestJson(req);
      let pending = suppliedSecret;
      if (!pending && isFirebaseAdminConfigured()) {
        const fresh = await firestoreGetDoc('founder_private_vault/security_credentials');
        pending = fresh?.pendingTotpSecret;
      } else if (!pending && isLocalDevBridgeAllowed()) {
        pending = readDevVaultStore().pendingTotpSecret;
      }
      if (!pending || !verifyTotpToken(pending, code, 1)) {
        return res.status(400).json({ ok: false, error: '6-digit verification code did not match.' });
      }
      await saveCredentials({ totpSecret: pending, totpEnabled: true, pendingTotpSecret: null });
      return res.status(200).json({ ok: true, totpEnabled: true });
    }

    if (action === 'pin-update') {
      const { newPin } = parseRequestJson(req);
      await saveCredentials({ pinHash: hashVaultPin(newPin) });
      return res.status(200).json({ ok: true });
    }

    if (action === 'get-payout-config') {
      const cfg = await loadPayoutConfig();
      return res.status(200).json({ ok: true, payoutConfig: cfg });
    }

    if (action === 'save-payout-config') {
      const body = parseRequestJson(req);
      const patch = {
        merchantUpiId: String(body.merchantUpiId || '').trim(),
        brandName: String(body.brandName || 'RoomKhata').trim() || 'RoomKhata',
        webhookSecret: String(body.webhookSecret || '').trim() || randomToken(24),
        autoGraceMinutes: Math.max(0, Math.min(120, Number(body.autoGraceMinutes || 0))),
        supportContact: String(body.supportContact || '').trim(),
        updatedAt: new Date().toISOString(),
      };
      await savePayoutConfig(patch);
      return res.status(200).json({ ok: true, payoutConfig: patch });
    }

    if (action === 'list-users') {
      if (!isFirebaseAdminConfigured()) {
        return res.status(200).json({ ok: true, authUsers: [], profiles: [], rooms: [], anonymousCount: 0, mode: 'client-firestore-sync' });
      }
      const [allAuthUsers, allProfileDocs, roomDocs, trashDocs] = await Promise.all([
        listAllAuthUsers(300).catch(() => []),
        firestoreListCollection('users', 400).catch(() => []),
        firestoreListCollection('rooms', 200).catch(() => []),
        firestoreListCollection('admin_recycle_bin', 150).catch(() => []),
      ]);
      const trashedUids = new Set(
        trashDocs
          .filter((t) => t.itemType === 'user')
          .map((t) => t.itemId || t.payload?.uid)
          .filter(Boolean)
      );
      const anonymousAuth = allAuthUsers.filter((u) => u.isAnonymous || !u.email);
      const authUsers = allAuthUsers.filter(
        (u) => !u.isAnonymous && Boolean(u.email) && !trashedUids.has(u.uid)
      );
      const anonymousUidsSet = new Set(anonymousAuth.map((u) => u.uid));
      const profiles = allProfileDocs.filter((p) => {
        const uid = p.uid || p.id;
        if (anonymousUidsSet.has(uid) || trashedUids.has(uid)) return false;
        return Boolean(p.email || p.roomId);
      });
      return res.status(200).json({
        ok: true,
        authUsers,
        profiles,
        rooms: roomDocs,
        anonymousCount: anonymousAuth.length + allProfileDocs.filter((p) => !p.email && !p.roomId).length,
      });
    }

    if (action === 'purge-anonymous-users') {
      if (!isFirebaseAdminConfigured()) {
        return res.status(400).json({ ok: false, error: 'Firebase Admin SDK required for account purge.' });
      }
      const [allAuth, allProfiles] = await Promise.all([
        listAllAuthUsers(400).catch(() => []),
        firestoreListCollection('users', 400).catch(() => []),
      ]);
      const founderUid = elevated.creds.founderUid || elevated.authUser.uid;
      const toDelete = new Set();
      allAuth.forEach((u) => {
        if ((u.isAnonymous || !u.email) && u.uid !== founderUid) toDelete.add(u.uid);
      });
      allProfiles.forEach((p) => {
        const pid = p.uid || p.id;
        if ((!p.email && !p.roomId) && pid !== founderUid) toDelete.add(pid);
      });

      const { deleteFirebaseAuthUser } = await import('./_lib/firebaseAdminRest.js');
      let deletedCount = 0;
      for (const targetUid of toDelete) {
        await deleteFirebaseAuthUser(targetUid).catch(() => {});
        await firestoreDeleteDoc(`users/${targetUid}`).catch(() => {});
        deletedCount += 1;
      }
      await writePrivateAudit({
        action: 'PURGED_ANONYMOUS_ACCOUNTS',
        note: `Deleted ${deletedCount} anonymous/orphan accounts permanently`,
      });
      return res.status(200).json({ ok: true, deletedCount });
    }

    const recoveryHandled = await handleRecoveryAction({ action, req, res, elevated, writePrivateAudit });
    if (recoveryHandled) return recoveryHandled;

    if (action === 'revoke-user-sessions') {
      const { uid: targetUid } = parseRequestJson(req);
      if (!targetUid) return res.status(400).json({ ok: false, error: 'Missing target UID.' });
      if (isFirebaseAdminConfigured()) {
        await revokeFirebaseRefreshTokens(targetUid);
      }
      await writePrivateAudit({ action: 'SESSIONS_REVOKED', targetUid });
      return res.status(200).json({ ok: true });
    }

    if (action === 'list-lockouts') {
      if (isFirebaseAdminConfigured()) {
        const lockouts = await firestoreListCollection('security_lockouts', 200).catch(() => []);
        lockouts.sort((a, b) => Number(b.lockedAtMs || 0) - Number(a.lockedAtMs || 0));
        return res.status(200).json({ ok: true, lockouts });
      }
      const lockouts = Object.values(readDevVaultStore().lockouts || {});
      lockouts.sort((a, b) => Number(b.lockedAtMs || 0) - Number(a.lockedAtMs || 0));
      return res.status(200).json({ ok: true, lockouts });
    }

    if (action === 'unlock-lockout') {
      const { lockId, email: targetEmail } = parseRequestJson(req);
      if (!lockId) return res.status(400).json({ ok: false, error: 'Missing lockId.' });
      if (isFirebaseAdminConfigured()) {
        await firestoreDeleteDoc(`security_lockouts/${lockId}`);
      } else if (isLocalDevBridgeAllowed()) {
        const s = readDevVaultStore();
        if (s.lockouts?.[lockId]) {
          delete s.lockouts[lockId];
          writeDevVaultStore(s);
        }
      }
      await writePrivateAudit({
        action: 'UNLOCKED_24H_PASSWORD_LOCK',
        note: targetEmail || lockId,
      });
      return res.status(200).json({ ok: true });
    }

    if (action === 'room-snapshot') {
      const roomId = String(req.query?.roomId || parseRequestJson(req)?.roomId || '').trim();
      if (!roomId) return res.status(400).json({ ok: false, error: 'Missing roomId' });
      if (!isFirebaseAdminConfigured()) {
        return res.status(200).json({ ok: true, mode: 'client-firestore-sync' });
      }
      const [roomMeta, cycles] = await Promise.all([
        firestoreGetDoc(`rooms/${roomId}`),
        firestoreListCollection(`rooms/${roomId}/cycles`, 100),
      ]);
      return res.status(200).json({ ok: true, roomMeta, cycles });
    }

    if (action === 'list-orders') {
      if (isFirebaseAdminConfigured()) {
        const orders = await firestoreListCollection('payment_orders', 250).catch(() => []);
        orders.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        return res.status(200).json({ ok: true, orders });
      }
      const orders = Object.values(readDevVaultStore().orders || {});
      orders.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      return res.status(200).json({ ok: true, orders });
    }

    if (action === 'approve-order') {
      const { orderId, utr } = parseRequestJson(req);
      const updated = await approveOrderInBackend({
        orderId,
        adminUid: elevated.authUser.uid,
        verifiedBy: 'founder_manual',
        bankUtr: utr,
      });
      await writePrivateAudit({
        action: 'PAYMENT_APPROVED',
        targetUid: updated.uid,
        orderId: updated.id,
        amount: updated.amount,
        utr: updated.utr,
      });
      return res.status(200).json({ ok: true, order: sanitizeOrderPaymentResponse(updated) });
    }

    if (action === 'reject-order') {
      const { orderId, reason } = parseRequestJson(req);
      const patch = {
        status: 'rejected',
        rejectionReason: String(reason || 'UTR could not be verified in bank statement').slice(0, 180),
        rejectedAt: new Date().toISOString(),
        rejectedBy: elevated.authUser.uid,
      };
      if (isFirebaseAdminConfigured()) {
        await firestoreSetDoc(`payment_orders/${orderId}`, patch, true);
      } else if (isLocalDevBridgeAllowed()) {
        const store = readDevVaultStore();
        if (store.orders?.[orderId]) {
          store.orders[orderId] = { ...store.orders[orderId], ...patch };
          writeDevVaultStore(store);
        }
      }
      await writePrivateAudit({ action: 'PAYMENT_REJECTED', orderId, reason: patch.rejectionReason });
      return res.status(200).json({ ok: true });
    }

    if (action === 'append-private-audit') {
      const entry = parseRequestJson(req);
      const saved = await writePrivateAudit({ ...entry, byUid: elevated.authUser.uid });
      return res.status(200).json({ ok: true, entry: saved });
    }

    if (action === 'list-private-audit') {
      if (isFirebaseAdminConfigured()) {
        const logs = await firestoreListCollection('founder_private_audit', 150).catch(() => []);
        logs.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        return res.status(200).json({ ok: true, logs });
      }
      const logs = readDevVaultStore().privateAudit || [];
      return res.status(200).json({ ok: true, logs });
    }

    return res.status(400).json({ ok: false, error: `Unknown vault action: ${action}` });
  } catch (err) {
    const msg = err?.message || 'Vault request failed.';
    const code = /forbidden|unauthorized|expired|locked/i.test(msg) ? 403 : 400;
    return res.status(code).json({ ok: false, error: msg });
  }
}
