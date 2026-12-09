import {
  DEFAULT_CAMPAIGNS_CONFIG,
  DEFAULT_FEATURE_CONFIG,
  DEFAULT_PRICING_CONFIG,
} from '../../src/utils/featureGate.js';
import { randomToken } from './vaultSecurity.js';

function cleanUserDocId(doc) {
  return doc?.id || doc?.uid || '';
}

function cleanRoomDocId(doc) {
  return doc?.id || doc?.roomId || '';
}

function isMissingField(doc, key) {
  return !doc || !(key in doc) || doc[key] === undefined || doc[key] === null;
}

function repairSystemFeatures(doc) {
  const missing = [];
  const patch = {};

  if (isMissingField(doc, 'maintenanceMode')) {
    missing.push('maintenanceMode');
    patch.maintenanceMode = DEFAULT_FEATURE_CONFIG.maintenanceMode;
  }
  if (isMissingField(doc, 'maintenanceMessage')) {
    missing.push('maintenanceMessage');
    patch.maintenanceMessage = DEFAULT_FEATURE_CONFIG.maintenanceMessage;
  }
  if (isMissingField(doc, 'globalDisabled') || typeof doc.globalDisabled !== 'object') {
    missing.push('globalDisabled');
    patch.globalDisabled = {};
  }

  const nextTiers = {
    free: { ...(doc?.tiers?.free || {}) },
    pro: { ...(doc?.tiers?.pro || {}) },
  };
  let tierRepaired = false;

  for (const tierName of ['free', 'pro']) {
    const defaults = DEFAULT_FEATURE_CONFIG.tiers[tierName];
    const existingTier = doc?.tiers?.[tierName];
    if (!existingTier || typeof existingTier !== 'object') {
      missing.push(`tiers.${tierName}`);
      nextTiers[tierName] = { ...defaults };
      tierRepaired = true;
      continue;
    }
    for (const [k, defVal] of Object.entries(defaults)) {
      if (isMissingField(existingTier, k)) {
        missing.push(`tiers.${tierName}.${k}`);
        nextTiers[tierName][k] = defVal;
        tierRepaired = true;
      }
    }
  }

  if (tierRepaired) {
    patch.tiers = nextTiers;
  }

  return missing.length
    ? { docPath: 'system_config/features', kind: 'config_fields', label: 'Feature Flags Config', missingFields: missing, patch }
    : null;
}

function repairSystemPricing(doc) {
  const missing = [];
  const patch = {};

  if (isMissingField(doc, 'headline') || !String(doc.headline || '').trim()) {
    missing.push('headline');
    patch.headline = DEFAULT_PRICING_CONFIG.headline;
  }
  if (isMissingField(doc, 'subheadline') || !String(doc.subheadline || '').trim()) {
    missing.push('subheadline');
    patch.subheadline = DEFAULT_PRICING_CONFIG.subheadline;
  }
  if (!Array.isArray(doc?.plans) || doc.plans.length === 0) {
    missing.push('plans');
    patch.plans = DEFAULT_PRICING_CONFIG.plans;
  }
  if (!Array.isArray(doc?.coupons)) {
    missing.push('coupons');
    patch.coupons = DEFAULT_PRICING_CONFIG.coupons;
  }

  return missing.length
    ? { docPath: 'system_config/pricing_plans', kind: 'config_fields', label: 'Pricing & Coupons Config', missingFields: missing, patch }
    : null;
}

function repairSystemCampaigns(doc) {
  if (doc && Array.isArray(doc.items)) return null;
  return {
    docPath: 'system_config/campaigns',
    kind: 'config_fields',
    label: 'Promo Campaigns Config',
    missingFields: ['items'],
    patch: { items: DEFAULT_CAMPAIGNS_CONFIG.items },
  };
}

function repairPayoutConfig(doc) {
  const missing = [];
  const patch = {};
  if (isMissingField(doc, 'brandName') || !String(doc?.brandName || '').trim()) {
    missing.push('brandName');
    patch.brandName = 'RoomKhata';
  }
  if (isMissingField(doc, 'merchantUpiId')) {
    missing.push('merchantUpiId');
    patch.merchantUpiId = '';
  }
  if (isMissingField(doc, 'autoGraceMinutes')) {
    missing.push('autoGraceMinutes');
    patch.autoGraceMinutes = 0;
  }
  if (isMissingField(doc, 'supportContact')) {
    missing.push('supportContact');
    patch.supportContact = '';
  }
  if (isMissingField(doc, 'webhookSecret') || !String(doc?.webhookSecret || '').trim()) {
    missing.push('webhookSecret');
    patch.webhookSecret = randomToken(24);
  }

  return missing.length
    ? { docPath: 'founder_private_vault/payout_config', kind: 'vault_fields', label: 'Vault Payout Config', missingFields: missing, patch }
    : null;
}

function repairSecurityCredentials(doc, founderContext = {}) {
  const missing = [];
  const patch = {};
  if (isMissingField(doc, 'founderUid') && founderContext.founderUid) {
    missing.push('founderUid');
    patch.founderUid = founderContext.founderUid;
  }
  if (isMissingField(doc, 'founderEmail') && founderContext.founderEmail) {
    missing.push('founderEmail');
    patch.founderEmail = founderContext.founderEmail;
  }
  if (!Array.isArray(doc?.passkeys)) {
    missing.push('passkeys');
    patch.passkeys = [];
  }
  if (!doc?.challenges || typeof doc.challenges !== 'object') {
    missing.push('challenges');
    patch.challenges = {};
  }
  if (!doc?.rateLimits || typeof doc.rateLimits !== 'object') {
    missing.push('rateLimits');
    patch.rateLimits = {};
  }
  if (isMissingField(doc, 'totpEnabled')) {
    missing.push('totpEnabled');
    patch.totpEnabled = Boolean(doc?.totpSecret);
  }

  return missing.length
    ? { docPath: 'founder_private_vault/security_credentials', kind: 'vault_fields', label: 'Vault Security Metadata', missingFields: missing, patch }
    : null;
}

/**
 * Inspects live Firestore state against canonical RoomKhata schema without touching existing valid values.
 * Returns a deterministic list of repair actions ready for dry-run preview or atomic apply.
 */
export function analyzeFirestoreHealth({
  systemConfig = {},
  payoutConfig = null,
  securityCredentials = null,
  users = [],
  rooms = [],
  authUsers = [],
  trashedUids = [],
  founderContext = {},
  nowIso = new Date().toISOString(),
}) {
  const repairs = [];

  const featureRepair = repairSystemFeatures(systemConfig.features);
  if (featureRepair) repairs.push(featureRepair);

  const pricingRepair = repairSystemPricing(systemConfig.pricing_plans);
  if (pricingRepair) repairs.push(pricingRepair);

  const campaignRepair = repairSystemCampaigns(systemConfig.campaigns);
  if (campaignRepair) repairs.push(campaignRepair);

  const payoutRepair = repairPayoutConfig(payoutConfig);
  if (payoutRepair) repairs.push(payoutRepair);

  const credsRepair = repairSecurityCredentials(securityCredentials, founderContext);
  if (credsRepair) repairs.push(credsRepair);

  const userByUid = new Map();
  users.forEach((u) => {
    const uid = cleanUserDocId(u);
    if (uid) userByUid.set(uid, u);
  });

  const authByUid = new Map();
  authUsers.forEach((au) => {
    if (au?.uid) authByUid.set(au.uid, au);
  });

  const roomById = new Map();
  const roomByAdminUid = new Map();
  rooms.forEach((r) => {
    const rid = cleanRoomDocId(r);
    if (rid) {
      roomById.set(rid, r);
      if (r.adminUid) roomByAdminUid.set(r.adminUid, { ...r, id: rid });
    }
  });

  const defaultRoomId = Array.from(roomById.keys())[0] || '';

  const trashedSet = new Set(trashedUids || []);

  // 1) Auth accounts whose Firestore /users/{uid} doc is missing
  for (const au of authUsers) {
    if (!au?.uid || au.isAnonymous || !au.email || userByUid.has(au.uid) || trashedSet.has(au.uid)) continue;
    const ownedRoom = roomByAdminUid.get(au.uid);
    const isAppProvisionedMember = !ownedRoom && au.email.toLowerCase().endsWith('@roomkhata.app');
    const inferredRole = isAppProvisionedMember ? 'member' : 'admin';
    const inferredRoomId = ownedRoom?.id || (isAppProvisionedMember ? defaultRoomId || null : `room_${au.uid.slice(0, 10)}`);
    const cleanName = au.displayName || au.email.split('@')[0] || (inferredRole === 'admin' ? 'Admin' : 'Roommate');

    const restoredUser = {
      uid: au.uid,
      email: au.email,
      displayName: cleanName,
      memberName: cleanName,
      role: inferredRole,
      roomId: inferredRoomId,
      upiId: '',
      whatsappReminders: true,
      planTier: au.superAdmin ? 'founder' : 'free',
      disabled: Boolean(au.disabled),
      featureOverrides: {},
      createdAt: au.createdAtMs ? new Date(au.createdAtMs).toISOString() : nowIso,
      repairedAt: nowIso,
    };

    repairs.push({
      docPath: `users/${au.uid}`,
      kind: 'missing_user_doc',
      label: `Missing User Profile: ${au.email}`,
      missingFields: ['entire user document'],
      patch: restoredUser,
    });
    userByUid.set(au.uid, restoredUser);
  }

  // 2) Existing /users/{uid} docs missing critical fields
  for (const [uid, u] of userByUid.entries()) {
    const au = authByUid.get(uid);
    if (!u.email && !u.roomId && !au?.email) continue;
    const missing = [];
    const patch = {};
    const inferredRole = u.role === 'member' || u.role === 'admin' ? u.role : 'admin';

    if (isMissingField(u, 'uid')) {
      missing.push('uid');
      patch.uid = uid;
    }
    if (isMissingField(u, 'email') && au?.email) {
      missing.push('email');
      patch.email = au.email;
    }
    if (isMissingField(u, 'displayName')) {
      missing.push('displayName');
      patch.displayName = u.memberName || u.email?.split('@')[0] || 'User';
    }
    if (isMissingField(u, 'memberName')) {
      missing.push('memberName');
      patch.memberName = u.displayName || patch.displayName || u.email?.split('@')[0] || 'User';
    }
    if (isMissingField(u, 'role')) {
      missing.push('role');
      patch.role = inferredRole;
    }
    if (isMissingField(u, 'roomId')) {
      const targetRoomId = roomByAdminUid.get(uid)?.id || (inferredRole === 'admin' ? `room_${uid.slice(0, 10)}` : defaultRoomId || null);
      if (targetRoomId) {
        missing.push('roomId');
        patch.roomId = targetRoomId;
      }
    }
    if (isMissingField(u, 'planTier')) {
      missing.push('planTier');
      patch.planTier = u.superAdmin || au?.superAdmin ? 'founder' : 'free';
    }
    if (isMissingField(u, 'upiId')) {
      missing.push('upiId');
      patch.upiId = '';
    }
    if (isMissingField(u, 'whatsappReminders')) {
      missing.push('whatsappReminders');
      patch.whatsappReminders = true;
    }
    if (!u.featureOverrides || typeof u.featureOverrides !== 'object') {
      missing.push('featureOverrides');
      patch.featureOverrides = {};
    }

    if (missing.length) {
      repairs.push({
        docPath: `users/${uid}`,
        kind: 'user_fields',
        label: `User Fields: ${u.displayName || u.email || uid}`,
        missingFields: missing,
        patch,
      });
    }
  }

  // 3) Users pointing to a deleted /rooms/{roomId} doc
  const allUsersMerged = Array.from(userByUid.entries()).map(([uid, u]) => ({ uid, ...u }));
  const referencedRoomIds = Array.from(new Set(allUsersMerged.map((u) => u.roomId).filter(Boolean)));

  for (const rid of referencedRoomIds) {
    const existingRoom = roomById.get(rid);
    const adminUser =
      allUsersMerged.find((u) => u.roomId === rid && u.role === 'admin') ||
      allUsersMerged.find((u) => u.roomId === rid);

    if (!existingRoom && adminUser) {
      const adminName = adminUser.displayName || adminUser.email?.split('@')[0] || 'Room Admin';
      repairs.push({
        docPath: `rooms/${rid}`,
        kind: 'missing_room_doc',
        label: `Missing Room Document: ${rid}`,
        missingFields: ['entire room document'],
        patch: {
          roomName: `${adminName}'s Room`,
          adminUid: adminUser.uid,
          adminName,
          upiId: adminUser.upiId || '',
          createdAt: nowIso,
          repairedAt: nowIso,
        },
      });
      continue;
    }

    if (existingRoom) {
      const missing = [];
      const patch = {};
      if (isMissingField(existingRoom, 'roomName')) {
        missing.push('roomName');
        patch.roomName = existingRoom.adminName ? `${existingRoom.adminName}'s Room` : 'My RoomKhata';
      }
      if (isMissingField(existingRoom, 'adminUid') && adminUser?.uid) {
        missing.push('adminUid');
        patch.adminUid = adminUser.uid;
      }
      if (isMissingField(existingRoom, 'adminName')) {
        missing.push('adminName');
        patch.adminName = adminUser?.displayName || 'Room Admin';
      }
      if (isMissingField(existingRoom, 'upiId')) {
        missing.push('upiId');
        patch.upiId = adminUser?.upiId || '';
      }
      if (missing.length) {
        repairs.push({
          docPath: `rooms/${rid}`,
          kind: 'room_fields',
          label: `Room Fields: ${existingRoom.roomName || rid}`,
          missingFields: missing,
          patch,
        });
      }
    }
  }

  return {
    checkedAt: nowIso,
    healthy: repairs.length === 0,
    issueCount: repairs.length,
    repairs,
  };
}

export function buildRecycleBinEntry({
  itemType,
  itemId,
  title,
  subtitle = '',
  targetPath,
  payload,
  extraDocs = [],
  deletedBy = 'founder',
}) {
  const nowIso = new Date().toISOString();
  const id = `trash_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    itemType,
    itemId: String(itemId || ''),
    title: String(title || 'Archived Item').slice(0, 120),
    subtitle: String(subtitle || '').slice(0, 160),
    targetPath: String(targetPath || ''),
    payload: payload || {},
    extraDocs: Array.isArray(extraDocs) ? extraDocs : [],
    deletedBy,
    deletedAt: nowIso,
    deletedAtMs: Date.now(),
    restored: false,
  };
}
