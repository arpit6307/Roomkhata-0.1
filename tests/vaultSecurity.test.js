import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  base64UrlEncode,
  createTotpSecret,
  generateTotpCode,
  hashVaultPin,
  parseBankCreditAlert,
  signBankWebhookPayload,
  signElevatedToken,
  verifyBankWebhookSignature,
  verifyElevatedToken,
  verifyTotpToken,
  verifyVaultPin,
  verifyWebAuthnAssertion,
} from '../api/_lib/vaultSecurity.js';

test('RFC 6238 TOTP generates and verifies valid 6-digit codes', () => {
  const { secret, otpauthUri } = createTotpSecret('founder@roomkhata.app');
  assert.ok(otpauthUri.includes('otpauth://totp/'));
  const now = 1_760_000_000_000;
  const code = generateTotpCode(secret, now);
  assert.match(code, /^\d{6}$/);
  assert.equal(verifyTotpToken(secret, code, 1, now), true);
  assert.equal(verifyTotpToken(secret, '000000', 1, now), false);
});

test('scrypt Master Vault PIN hashing resists wrong guesses', () => {
  const stored = hashVaultPin('Arpit#8492');
  assert.equal(verifyVaultPin('Arpit#8492', stored), true);
  assert.equal(verifyVaultPin('Arpit#8491', stored), false);
});

test('elevated vault session token enforces signature & expiration TTL', () => {
  const secret = 'super-secret-32-byte-hmac-key-test';
  const token = signElevatedToken({ uid: 'u1', level: 'sovereign' }, secret, 5000);
  const valid = verifyElevatedToken(token, secret, Date.now());
  assert.equal(valid?.uid, 'u1');

  const tampered = `${token.slice(0, -4)}XXXX`;
  assert.equal(verifyElevatedToken(tampered, secret), null);
  assert.equal(verifyElevatedToken(token, secret, Date.now() + 60_000), null);
});

test('WebAuthn ES256 SPKI hardware passkey assertion verifies cleanly and rejects tampered challenge', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const spkiDer = publicKey.export({ format: 'der', type: 'spki' });
  const publicKeyBase64 = base64UrlEncode(spkiDer);

  const challenge = 'random-challenge-xyz';
  const origin = 'https://roomkhata.app';
  const clientDataObj = { type: 'webauthn.get', challenge, origin };
  const clientDataBuf = Buffer.from(JSON.stringify(clientDataObj));
  const rpIdHash = crypto.createHash('sha256').update('roomkhata.app').digest();
  const flagsBuf = Buffer.from([0x05]); // UP (0x01) + UV (0x04)
  const signCountBuf = Buffer.alloc(4);
  const authDataBuf = Buffer.concat([rpIdHash, flagsBuf, signCountBuf]);

  const clientHash = crypto.createHash('sha256').update(clientDataBuf).digest();
  const signedBytes = Buffer.concat([authDataBuf, clientHash]);
  const signatureBuf = crypto.sign('sha256', signedBytes, privateKey);

  const okRes = verifyWebAuthnAssertion({
    expectedChallenge: challenge,
    allowedOrigins: [origin],
    storedPublicKeyBase64: publicKeyBase64,
    storedAlgorithm: -7,
    clientDataJSONB64Url: base64UrlEncode(clientDataBuf),
    authenticatorDataB64Url: base64UrlEncode(authDataBuf),
    signatureB64Url: base64UrlEncode(signatureBuf),
  });
  assert.equal(okRes.ok, true);

  const badChallengeRes = verifyWebAuthnAssertion({
    expectedChallenge: 'different-challenge',
    allowedOrigins: [origin],
    storedPublicKeyBase64: publicKeyBase64,
    storedAlgorithm: -7,
    clientDataJSONB64Url: base64UrlEncode(clientDataBuf),
    authenticatorDataB64Url: base64UrlEncode(authDataBuf),
    signatureB64Url: base64UrlEncode(signatureBuf),
  });
  assert.equal(badChallengeRes.ok, false);
});

test('parses Indian Bank/UPI credit SMS and validates HMAC signature', () => {
  const msg = 'Your A/c XX4521 credited with Rs. 499.00 on 08-Dec-26. UPI Ref No: 432918442019 RoomKhata RK-7741AB';
  const parsed = parseBankCreditAlert(msg);
  assert.equal(parsed.amount, 499);
  assert.equal(parsed.utr, '432918442019');
  assert.equal(parsed.orderCode, 'RK-7741AB');

  const rawBody = JSON.stringify({ rawText: msg });
  const secret = 'webhook-hmac-secret-test';
  const sig = signBankWebhookPayload(rawBody, secret);
  assert.equal(verifyBankWebhookSignature(rawBody, sig, secret), true);
  assert.equal(verifyBankWebhookSignature(rawBody, '0000', secret), false);
});

import {
  applyCouponToPrice,
  DEFAULT_FEATURE_CONFIG,
  doesCampaignMatchUser,
  evaluateFeatureAccess,
  getEffectivePlanTier,
} from '../src/utils/featureGate.js';

test('featureGate respects Free vs Pro defaults, expiry, per-user overrides, and Super Admin bypass', () => {
  const freeUser = { uid: 'u1', planTier: 'free', role: 'admin' };
  const expiredPro = {
    uid: 'u2',
    planTier: 'pro',
    subscription: { status: 'active', expiresAt: '2020-01-01T00:00:00.000Z' },
  };
  const vipOverrideFree = {
    uid: 'u3',
    planTier: 'free',
    featureOverrides: { roomHeadRemoteEdit: 'allow' },
  };

  assert.equal(getEffectivePlanTier(freeUser), 'free');
  assert.equal(getEffectivePlanTier(expiredPro), 'free');
  assert.equal(evaluateFeatureAccess('adminHubAccess', { userProfile: freeUser }).enabled, false);
  assert.equal(evaluateFeatureAccess('adminHubAccess', { userProfile: { uid: 'p1', planTier: 'pro', role: 'admin' } }).enabled, false);
  assert.equal(evaluateFeatureAccess('adminHubAccess', { userProfile: { uid: 'v1', planTier: 'free', featureOverrides: { adminHubAccess: 'allow' } } }).enabled, true);
  assert.equal(evaluateFeatureAccess('roomHeadRemoteEdit', { userProfile: freeUser }).enabled, false);
  assert.equal(evaluateFeatureAccess('roomHeadRemoteEdit', { userProfile: vipOverrideFree }).enabled, true);
  assert.equal(
    evaluateFeatureAccess('roomHeadRemoteEdit', { userProfile: freeUser, isSuperAdmin: true }).enabled,
    true
  );

  const killedCfg = {
    ...DEFAULT_FEATURE_CONFIG,
    globalDisabled: { whatsappDispatch: true },
  };
  assert.equal(
    evaluateFeatureAccess('whatsappDispatch', { userProfile: vipOverrideFree, featuresConfig: killedCfg }).enabled,
    false
  );
  assert.equal(
    applyCouponToPrice(499, { type: 'percent', value: 50, active: true }),
    249.5
  );
  assert.equal(
    doesCampaignMatchUser({ active: true, audience: 'free' }, { effectiveTier: 'pro' }),
    false
  );
  assert.equal(
    doesCampaignMatchUser({ active: true, audience: 'free' }, { effectiveTier: 'free' }),
    true
  );
});

import {
  createEmptyCurrentCycle,
  getCurrentCalendarMonthId,
  pickDefaultCycleIdForToday,
} from '../src/utils/cycleHelpers.js';

test('pickDefaultCycleIdForToday selects exact current month even when past and future cycles exist', () => {
  const fakeToday = new Date('2026-12-09T10:00:00Z');
  assert.equal(getCurrentCalendarMonthId(fakeToday), '2026-12');

  const emptyCycle = createEmptyCurrentCycle(fakeToday);
  assert.equal(emptyCycle.id, '2026-12');
  assert.equal(emptyCycle.members.length, 0);
  assert.equal(emptyCycle.expenses.length, 0);
  assert.equal(emptyCycle.totalRent, 0);

  const mixed = [
    { id: '2026-10', monthLabel: 'October 2026' },
    { id: '2026-11', monthLabel: 'November 2026' },
    { id: '2026-12', monthLabel: 'December 2026' },
    { id: '2027-01', monthLabel: 'January 2027' },
  ];
  assert.equal(pickDefaultCycleIdForToday(mixed, fakeToday), '2026-12');

  const pastOnly = [
    { id: '2026-09', monthLabel: 'September 2026' },
    { id: '2026-11', monthLabel: 'November 2026' },
  ];
  assert.equal(pickDefaultCycleIdForToday(pastOnly, fakeToday), '2026-11');
  assert.equal(pickDefaultCycleIdForToday([], fakeToday), '2026-12');
});

import { analyzeFirestoreHealth, buildRecycleBinEntry } from '../api/_lib/recoverySchema.js';

test('analyzeFirestoreHealth detects missing fields, missing user/room docs, and skips trashed accounts', () => {
  const report = analyzeFirestoreHealth({
    systemConfig: {
      features: {
        tiers: {
          free: { whatsappDispatch: true },
          pro: {},
        },
      },
      pricing_plans: { headline: 'Custom Title', plans: [], coupons: [] },
      campaigns: null,
    },
    payoutConfig: { brandName: 'RoomKhata' },
    securityCredentials: { totpSecret: 'SECRETBASE32' },
    users: [
      {
        id: 'u_admin',
        email: 'head@gmail.com',
        displayName: 'Head',
        role: 'admin',
        roomId: 'room_missing',
      },
      {
        id: 'u_no_uid_prop',
        email: 'monu@roomkhata.app',
        displayName: 'Monu',
        role: 'member',
        roomId: 'room_missing',
      },
    ],
    rooms: [],
    authUsers: [
      { uid: 'u_admin', email: 'head@gmail.com', isAnonymous: false },
      { uid: 'u_no_uid_prop', email: 'monu@roomkhata.app', isAnonymous: false, displayName: 'Monu' },
      { uid: 'u_orphan', email: 'rohit@roomkhata.app', isAnonymous: false, displayName: 'Rohit' },
      { uid: 'u_trashed', email: 'deleted@gmail.com', isAnonymous: false },
    ],
    trashedUids: ['u_trashed'],
    founderContext: { founderUid: 'f1', founderEmail: 'founder@gmail.com' },
  });

  assert.equal(report.healthy, false);
  const paths = report.repairs.map((r) => r.docPath);
  assert.ok(!paths.includes('users/room_missing'));
  assert.ok(!paths.includes('users/u_no_uid_prop') || report.repairs.find((r) => r.docPath === 'users/u_no_uid_prop')?.kind === 'user_fields');
  assert.ok(paths.includes('system_config/features'));
  assert.ok(paths.includes('system_config/pricing_plans'));
  assert.ok(paths.includes('system_config/campaigns'));
  assert.ok(paths.includes('founder_private_vault/payout_config'));
  assert.ok(paths.includes('founder_private_vault/security_credentials'));
  assert.ok(paths.includes('users/u_orphan'));
  assert.ok(paths.includes('rooms/room_missing'));
  assert.ok(!paths.includes('users/u_trashed'));

  const credRepair = report.repairs.find((r) => r.docPath === 'founder_private_vault/security_credentials');
  assert.equal(credRepair.patch.totpEnabled, true);
  assert.equal(credRepair.patch.founderUid, 'f1');

  const trashItem = buildRecycleBinEntry({
    itemType: 'user',
    itemId: 'u99',
    title: 'Test User',
    targetPath: 'users/u99',
    payload: { uid: 'u99', email: 'u99@test.com' },
  });
  assert.match(trashItem.id, /^trash_/);
  assert.equal(trashItem.restored, false);
  assert.equal(trashItem.itemType, 'user');
});
