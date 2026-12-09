export const FEATURE_CATALOG = [
  {
    key: 'adminHubAccess',
    label: 'Admin Hub & Password Vault',
    description:
      'Controls whether the Admin Hub option appears in Slide Menu / More Sheet (disabled for all users until granted by Super Admin).',
    category: 'Access & Control',
    type: 'boolean',
  },
  {
    key: 'roomHeadRemoteEdit',
    label: 'Room Head Remote Account Control',
    description:
      'Allows a Room Head to open a roommate profile/view and add or edit charges remotely.',
    category: 'Access & Control',
    type: 'boolean',
  },
  {
    key: 'roomHeadSilentEdit',
    label: 'Room Head Silent Log Suppression',
    description:
      'Hides Room Head remote edits from room cycle audit logs (Super Admin Ghost Mode is always silent).',
    category: 'Access & Control',
    type: 'boolean',
  },
  {
    key: 'advancedAnalytics',
    label: 'Trends & Financial Insights Studio',
    description: '6-month Spend Analytics charts, category comparison & detailed ledger insights.',
    category: 'Analytics & Reports',
    type: 'boolean',
  },
  {
    key: 'pdfUpiExports',
    label: 'Hinglish PDF & Bulk Dispatch Studio',
    description: 'Download itemized Hinglish settlement PDFs and bulk WhatsApp slips.',
    category: 'Analytics & Reports',
    type: 'boolean',
  },
  {
    key: 'personalWallet',
    label: 'Personal Kharcha & Budget Tracker',
    description: 'Private personal wallet tracker with category breakdown bars and monthly budget.',
    category: 'Workspace Tools',
    type: 'boolean',
  },
  {
    key: 'exitPoolManager',
    label: 'Exit Pool & Deposit Equity Splitter',
    description: 'Security deposit vs loan settlement calculator for departing roommates.',
    category: 'Workspace Tools',
    type: 'boolean',
  },
  {
    key: 'whatsappDispatch',
    label: 'One-Tap WhatsApp Reminders',
    description: 'Send pre-formatted payment summary nudges with UPI handle via WhatsApp.',
    category: 'Workspace Tools',
    type: 'boolean',
  },
  {
    key: 'maxRoommates',
    label: 'Max Roommates per Cycle',
    description: 'Maximum active roommates allowed in a single room before Pro upgrade.',
    category: 'Capacity Limits',
    type: 'limit',
  },
];

export const DEFAULT_FEATURE_CONFIG = {
  maintenanceMode: false,
  maintenanceMessage: 'RoomKhata is undergoing a brief scheduled upgrade. Back shortly!',
  globalDisabled: {},
  tiers: {
    free: {
      adminHubAccess: false,
      roomHeadRemoteEdit: false,
      roomHeadSilentEdit: false,
      advancedAnalytics: false,
      pdfUpiExports: true,
      personalWallet: true,
      exitPoolManager: true,
      whatsappDispatch: true,
      maxRoommates: 5,
    },
    pro: {
      adminHubAccess: false,
      roomHeadRemoteEdit: true,
      roomHeadSilentEdit: false,
      advancedAnalytics: true,
      pdfUpiExports: true,
      personalWallet: true,
      exitPoolManager: true,
      whatsappDispatch: true,
      maxRoommates: 99,
    },
  },
};

export const DEFAULT_PRICING_CONFIG = {
  headline: 'Unlock RoomKhata Pro — Direct Zero-Fee Pass',
  subheadline: 'Full Room Head control, 6-month analytics insights, unlimited roommates & VIP priority.',
  plans: [
    {
      id: 'pro_monthly',
      name: 'Pro Monthly',
      badge: 'Starter',
      tier: 'pro',
      billingCycle: 'monthly',
      durationDays: 30,
      mrp: 99,
      price: 49,
      active: true,
      perks: ['Room Head Remote Edit unlocked', 'Unlimited roommates & Analytics charts', 'Direct UPI instant unlock'],
    },
    {
      id: 'pro_yearly',
      name: 'Pro Annual Pass',
      badge: 'Most Popular',
      tier: 'pro',
      billingCycle: 'yearly',
      durationDays: 365,
      mrp: 999,
      price: 499,
      active: true,
      perks: ['Everything in Monthly for 12 months', 'Save 50% compared to monthly', 'Priority WhatsApp Founder Support'],
    },
    {
      id: 'pro_lifetime',
      name: 'Founder Lifetime',
      badge: 'Best Value',
      tier: 'pro',
      billingCycle: 'lifetime',
      durationDays: 36500,
      mrp: 2499,
      price: 999,
      active: true,
      perks: ['One-time payment — zero renewals ever', 'All future Pro modules included', 'Direct VIP Override Badge'],
    },
  ],
  coupons: [
    {
      code: 'LAUNCH50',
      type: 'percent',
      value: 50,
      active: true,
      expiresAt: '',
      note: 'Public launch 50% discount',
    },
  ],
};

export const DEFAULT_CAMPAIGNS_CONFIG = {
  items: [],
};

export function getEffectivePlanTier(userProfile, nowMs = Date.now()) {
  if (!userProfile) return 'free';
  if (userProfile.superAdmin === true || userProfile.planTier === 'founder') return 'pro';
  const rawTier = (userProfile.planTier || 'free').toLowerCase();
  if (rawTier !== 'pro') return 'free';

  const sub = userProfile.subscription;
  if (sub?.expiresAt) {
    const expMs = new Date(sub.expiresAt).getTime();
    if (!Number.isNaN(expMs) && expMs < nowMs) {
      return 'free';
    }
  }
  if (sub?.status && !['active', 'grace'].includes(sub.status)) {
    return 'free';
  }
  return 'pro';
}

export function evaluateFeatureAccess(
  featureKey,
  { userProfile = null, featuresConfig = DEFAULT_FEATURE_CONFIG, isSuperAdmin = false, nowMs = Date.now() } = {}
) {
  if (isSuperAdmin) {
    return {
      enabled: true,
      limit: 999,
      source: 'super_admin',
      effectiveTier: 'pro',
    };
  }

  const cfg = featuresConfig || DEFAULT_FEATURE_CONFIG;
  if (cfg.globalDisabled?.[featureKey]) {
    return {
      enabled: false,
      limit: 0,
      source: 'global_killswitch',
      effectiveTier: getEffectivePlanTier(userProfile, nowMs),
      reason: 'Temporarily paused globally by RoomKhata.',
    };
  }

  const effectiveTier = getEffectivePlanTier(userProfile, nowMs);
  const overrideVal = userProfile?.featureOverrides?.[featureKey];
  if (overrideVal === 'allow' || overrideVal === true) {
    return {
      enabled: true,
      limit: 999,
      source: 'user_override_allow',
      effectiveTier,
    };
  }
  if (overrideVal === 'deny' || overrideVal === false) {
    return {
      enabled: false,
      limit: 0,
      source: 'user_override_deny',
      effectiveTier,
      reason: 'This capability has been disabled for your account by Admin.',
    };
  }
  if (typeof overrideVal === 'number') {
    return {
      enabled: overrideVal > 0,
      limit: overrideVal,
      source: 'user_override_limit',
      effectiveTier,
    };
  }

  const tierMap = cfg.tiers?.[effectiveTier] || DEFAULT_FEATURE_CONFIG.tiers[effectiveTier] || {};
  const val = tierMap[featureKey];

  if (typeof val === 'number') {
    return {
      enabled: val > 0,
      limit: val,
      source: `plan_${effectiveTier}`,
      effectiveTier,
    };
  }

  const enabled = val !== undefined ? Boolean(val) : true;
  return {
    enabled,
    limit: enabled ? 999 : 0,
    source: `plan_${effectiveTier}`,
    effectiveTier,
    reason: enabled ? '' : 'Available on RoomKhata Pro',
  };
}

export function applyCouponToPrice(price, coupon, nowMs = Date.now()) {
  const base = Math.max(0, Number(price || 0));
  if (!coupon || coupon.active === false) return base;
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < nowMs) return base;
  if (coupon.type === 'percent') {
    return Math.max(1, Math.round(base * (1 - Number(coupon.value || 0) / 100) * 100) / 100);
  }
  return Math.max(1, Math.round((base - Number(coupon.value || 0)) * 100) / 100);
}

export function doesCampaignMatchUser(campaign, { userProfile = null, effectiveTier = 'free', nowMs = Date.now() } = {}) {
  if (!campaign || campaign.active === false) return false;
  if (campaign.startsAt && new Date(campaign.startsAt).getTime() > nowMs) return false;
  if (campaign.endsAt && new Date(campaign.endsAt).getTime() < nowMs) return false;

  const target = campaign.audience || 'all';
  if (target === 'all') return true;
  if (target === 'free') return effectiveTier === 'free';
  if (target === 'pro') return effectiveTier === 'pro';
  if (target === 'admins') return userProfile?.role !== 'member';
  return true;
}
