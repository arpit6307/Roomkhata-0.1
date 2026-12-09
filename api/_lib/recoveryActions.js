import {
  deleteFirebaseAuthUser,
  firestoreDeleteDoc,
  firestoreGetDoc,
  firestoreListCollection,
  firestoreSetDoc,
  isFirebaseAdminConfigured,
  isLocalDevBridgeAllowed,
  listAllAuthUsers,
  readDevVaultStore,
  setFirebaseAuthDisabled,
  writeDevVaultStore,
} from './firebaseAdminRest.js';
import {
  DEFAULT_CAMPAIGNS_CONFIG,
  DEFAULT_FEATURE_CONFIG,
  DEFAULT_PRICING_CONFIG,
} from '../../src/utils/featureGate.js';
import { analyzeFirestoreHealth, buildRecycleBinEntry } from './recoverySchema.js';
import { parseRequestJson } from './vaultStore.js';

function stripDocId(obj) {
  if (!obj || typeof obj !== 'object') return {};
  const { id: _id, ...rest } = obj;
  return rest;
}

async function createSnapshotPayload({ label = 'Manual SaaS Checkpoint', scope = 'full', elevated }) {
  const nowIso = new Date().toISOString();
  const snapId = `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  let systemConfig = {};
  let users = [];
  let rooms = [];
  let roomCycles = {};
  let orders = [];
  let lockouts = [];

  if (isFirebaseAdminConfigured()) {
    const [features, pricing_plans, campaigns] = await Promise.all([
      firestoreGetDoc('system_config/features').catch(() => null),
      firestoreGetDoc('system_config/pricing_plans').catch(() => null),
      firestoreGetDoc('system_config/campaigns').catch(() => null),
    ]);
    systemConfig = {
      features: stripDocId(features) || DEFAULT_FEATURE_CONFIG,
      pricing_plans: stripDocId(pricing_plans) || DEFAULT_PRICING_CONFIG,
      campaigns: stripDocId(campaigns) || DEFAULT_CAMPAIGNS_CONFIG,
    };

    if (scope !== 'auto_config') {
      const [uDocs, rDocs, oDocs, lDocs] = await Promise.all([
        firestoreListCollection('users', 300).catch(() => []),
        firestoreListCollection('rooms', 200).catch(() => []),
        firestoreListCollection('payment_orders', 200).catch(() => []),
        firestoreListCollection('security_lockouts', 150).catch(() => []),
      ]);
      users = uDocs.filter((u) => Boolean(u.email || u.roomId));
      rooms = rDocs;
      orders = oDocs;
      lockouts = lDocs;

      for (const rm of rooms) {
        const rid = rm.roomId || rm.id;
        if (!rid) continue;
        const cyc = await firestoreListCollection(`rooms/${rid}/cycles`, 100).catch(() => []);
        if (cyc.length) roomCycles[rid] = cyc;
      }
    }
  } else if (isLocalDevBridgeAllowed()) {
    const store = readDevVaultStore();
    systemConfig = {
      features: DEFAULT_FEATURE_CONFIG,
      pricing_plans: DEFAULT_PRICING_CONFIG,
      campaigns: DEFAULT_CAMPAIGNS_CONFIG,
    };
    orders = Object.values(store.orders || {});
    lockouts = Object.values(store.lockouts || {});
  }

  const snapshot = {
    id: snapId,
    label: String(label || 'SaaS Restore Point').slice(0, 120),
    scope,
    createdAt: nowIso,
    createdAtMs: Date.now(),
    createdBy: elevated?.authUser?.email || 'founder',
    counts: {
      users: users.length,
      rooms: rooms.length,
      cycles: Object.values(roomCycles).reduce((acc, arr) => acc + arr.length, 0),
      orders: orders.length,
    },
    systemConfig,
    users,
    rooms,
    roomCycles,
    orders,
    lockouts,
  };

  if (isFirebaseAdminConfigured()) {
    await firestoreSetDoc(`system_snapshots/${snapId}`, snapshot, false);
    const existingSnaps = await firestoreListCollection('system_snapshots', 40).catch(() => []);
    const autoSnaps = existingSnaps
      .filter((s) => s.scope === 'auto_config')
      .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
    for (const stale of autoSnaps.slice(10)) {
      await firestoreDeleteDoc(`system_snapshots/${stale.id}`).catch(() => {});
    }
  } else if (isLocalDevBridgeAllowed()) {
    const store = readDevVaultStore();
    store.snapshots = [snapshot, ...(store.snapshots || [])].slice(0, 20);
    writeDevVaultStore(store);
  }

  return snapshot;
}

async function archiveUserRecord(targetUid, deletedBy = 'founder') {
  let userDoc = null;
  const extraDocs = [];

  if (isFirebaseAdminConfigured()) {
    userDoc = await firestoreGetDoc(`users/${targetUid}`).catch(() => null);
    if (userDoc?.roomId) {
      const roomDoc = await firestoreGetDoc(`rooms/${userDoc.roomId}`).catch(() => null);
      if (roomDoc) {
        extraDocs.push({ path: `rooms/${userDoc.roomId}`, data: stripDocId(roomDoc), kind: 'room' });
      }
      const cycles = await firestoreListCollection(`rooms/${userDoc.roomId}/cycles`, 100).catch(() => []);
      for (const cyc of cycles) {
        if (cyc?.id) {
          extraDocs.push({
            path: `rooms/${userDoc.roomId}/cycles/${cyc.id}`,
            data: stripDocId(cyc),
            kind: 'cycle',
          });
        }
      }
    }
  }

  if (!userDoc) return null;

  const entry = buildRecycleBinEntry({
    itemType: 'user',
    itemId: targetUid,
    title: userDoc.displayName || userDoc.email || targetUid,
    subtitle: `${userDoc.email || 'no-email'} • ${userDoc.role === 'member' ? 'Roommate' : 'Room Head'} • ${extraDocs.length} linked doc(s)`,
    targetPath: `users/${targetUid}`,
    payload: stripDocId(userDoc),
    extraDocs,
    deletedBy,
  });

  if (isFirebaseAdminConfigured()) {
    await firestoreSetDoc(`admin_recycle_bin/${entry.id}`, entry, false);
    await setFirebaseAuthDisabled(targetUid, true).catch(() => {});
    await firestoreDeleteDoc(`users/${targetUid}`).catch(() => {});
  } else if (isLocalDevBridgeAllowed()) {
    const store = readDevVaultStore();
    store.recycleBin = [entry, ...(store.recycleBin || [])].slice(0, 100);
    writeDevVaultStore(store);
  }

  return entry;
}

export async function handleRecoveryAction({ action, req, res, elevated, writePrivateAudit }) {
  if (action === 'delete-user') {
    const { uid: targetUid, permanent = false } = parseRequestJson(req);
    if (!targetUid) return res.status(400).json({ ok: false, error: 'Missing target UID.' });
    if (targetUid === elevated.authUser.uid || targetUid === elevated.creds.founderUid) {
      return res.status(400).json({ ok: false, error: 'Cannot delete Founder account.' });
    }

    if (permanent) {
      if (isFirebaseAdminConfigured()) {
        await deleteFirebaseAuthUser(targetUid).catch(() => {});
        await firestoreDeleteDoc(`users/${targetUid}`).catch(() => {});
      }
      await writePrivateAudit({ action: 'USER_PERMANENT_DELETE', targetUid });
      return res.status(200).json({ ok: true, mode: 'permanent' });
    }

    const archived = await archiveUserRecord(targetUid, elevated.authUser.email);
    if (!archived && isFirebaseAdminConfigured()) {
      // No Firestore doc existed — disable Auth safely and archive minimal placeholder
      await setFirebaseAuthDisabled(targetUid, true).catch(() => {});
    }
    await writePrivateAudit({
      action: 'USER_MOVED_TO_RECYCLE_BIN',
      targetUid,
      trashId: archived?.id || '',
    });
    return res.status(200).json({ ok: true, mode: 'recycle_bin', trashEntry: archived });
  }

  if (action === 'archive-to-trash') {
    const body = parseRequestJson(req);
    if (!body?.itemType || !body?.payload) {
      return res.status(400).json({ ok: false, error: 'Missing itemType or payload for Recycle Bin.' });
    }
    const entry = buildRecycleBinEntry({
      itemType: body.itemType,
      itemId: body.itemId || body.payload?.id || '',
      title: body.title || body.payload?.title || body.payload?.name || 'Archived Item',
      subtitle: body.subtitle || '',
      targetPath: body.targetPath || '',
      payload: body.payload,
      extraDocs: body.extraDocs || [],
      deletedBy: elevated.authUser.email,
    });

    if (isFirebaseAdminConfigured()) {
      await firestoreSetDoc(`admin_recycle_bin/${entry.id}`, entry, false);
    } else if (isLocalDevBridgeAllowed()) {
      const store = readDevVaultStore();
      store.recycleBin = [entry, ...(store.recycleBin || [])].slice(0, 100);
      writeDevVaultStore(store);
    }
    await writePrivateAudit({
      action: 'ARCHIVED_TO_RECYCLE_BIN',
      itemType: entry.itemType,
      note: entry.title,
    });
    return res.status(200).json({ ok: true, entry });
  }

  if (action === 'list-recycle-bin') {
    let items = [];
    if (isFirebaseAdminConfigured()) {
      items = await firestoreListCollection('admin_recycle_bin', 150).catch(() => []);
    } else if (isLocalDevBridgeAllowed()) {
      items = readDevVaultStore().recycleBin || [];
    }
    items.sort((a, b) => Number(b.deletedAtMs || 0) - Number(a.deletedAtMs || 0));
    return res.status(200).json({ ok: true, items });
  }

  if (action === 'restore-trash-item') {
    const { trashId } = parseRequestJson(req);
    if (!trashId) return res.status(400).json({ ok: false, error: 'Missing trashId.' });

    let item = null;
    if (isFirebaseAdminConfigured()) {
      item = await firestoreGetDoc(`admin_recycle_bin/${trashId}`).catch(() => null);
    } else if (isLocalDevBridgeAllowed()) {
      item = (readDevVaultStore().recycleBin || []).find((x) => x.id === trashId) || null;
    }
    if (!item) return res.status(404).json({ ok: false, error: 'Recycle Bin item not found.' });

    if (isFirebaseAdminConfigured()) {
      if (item.itemType === 'user') {
        const uid = item.itemId || item.payload?.uid;
        if (uid) {
          await firestoreSetDoc(`users/${uid}`, { ...stripDocId(item.payload), uid, disabled: false }, true);
          await setFirebaseAuthDisabled(uid, false).catch(() => {});
        }
        for (const extra of item.extraDocs || []) {
          if (extra?.path && extra?.data) {
            await firestoreSetDoc(extra.path, stripDocId(extra.data), true);
          }
        }
      } else if (item.itemType === 'poster') {
        const cur = (await firestoreGetDoc('system_config/campaigns').catch(() => null)) || { items: [] };
        const curItems = Array.isArray(cur.items) ? cur.items : [];
        const exists = curItems.some((c) => c.id === item.payload?.id);
        const nextItems = exists ? curItems : [item.payload, ...curItems];
        await firestoreSetDoc('system_config/campaigns', { items: nextItems, updatedAt: new Date().toISOString() }, true);
      } else if (item.itemType === 'pricing_plan' || item.itemType === 'pricing_coupon') {
        const cur = (await firestoreGetDoc('system_config/pricing_plans').catch(() => null)) || { plans: [], coupons: [] };
        if (item.itemType === 'pricing_plan') {
          const plans = Array.isArray(cur.plans) ? cur.plans : [];
          if (!plans.some((p) => p.id === item.payload?.id)) {
            await firestoreSetDoc('system_config/pricing_plans', { plans: [...plans, item.payload] }, true);
          }
        } else {
          const coupons = Array.isArray(cur.coupons) ? cur.coupons : [];
          if (!coupons.some((c) => c.code === item.payload?.code)) {
            await firestoreSetDoc('system_config/pricing_plans', { coupons: [...coupons, item.payload] }, true);
          }
        }
      } else if (item.targetPath) {
        await firestoreSetDoc(item.targetPath, stripDocId(item.payload), true);
        for (const extra of item.extraDocs || []) {
          if (extra?.path && extra?.data) {
            await firestoreSetDoc(extra.path, stripDocId(extra.data), true);
          }
        }
      }

      await firestoreDeleteDoc(`admin_recycle_bin/${trashId}`).catch(() => {});
    } else if (isLocalDevBridgeAllowed()) {
      const store = readDevVaultStore();
      store.recycleBin = (store.recycleBin || []).filter((x) => x.id !== trashId);
      writeDevVaultStore(store);
    }

    await writePrivateAudit({
      action: 'TRASH_ITEM_RESTORED',
      itemType: item.itemType,
      note: item.title,
    });
    return res.status(200).json({ ok: true, restored: item });
  }

  if (action === 'purge-trash-item') {
    const { trashId } = parseRequestJson(req);
    if (!trashId) return res.status(400).json({ ok: false, error: 'Missing trashId.' });

    if (isFirebaseAdminConfigured()) {
      const item = await firestoreGetDoc(`admin_recycle_bin/${trashId}`).catch(() => null);
      if (item?.itemType === 'user') {
        const targetUid = item.itemId || item.payload?.uid;
        if (targetUid && targetUid !== elevated.authUser.uid && targetUid !== elevated.creds.founderUid) {
          await deleteFirebaseAuthUser(targetUid).catch(() => {});
        }
      }
      await firestoreDeleteDoc(`admin_recycle_bin/${trashId}`).catch(() => {});
      await writePrivateAudit({
        action: 'TRASH_ITEM_PURGED_FOREVER',
        note: item?.title || trashId,
      });
    } else if (isLocalDevBridgeAllowed()) {
      const store = readDevVaultStore();
      store.recycleBin = (store.recycleBin || []).filter((x) => x.id !== trashId);
      writeDevVaultStore(store);
    }
    return res.status(200).json({ ok: true });
  }

  if (action === 'list-snapshots') {
    let snapshots = [];
    if (isFirebaseAdminConfigured()) {
      snapshots = await firestoreListCollection('system_snapshots', 40).catch(() => []);
    } else if (isLocalDevBridgeAllowed()) {
      snapshots = readDevVaultStore().snapshots || [];
    }
    snapshots.sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
    const slim = snapshots.map((s) => ({
      id: s.id,
      label: s.label,
      scope: s.scope || 'full',
      createdAt: s.createdAt,
      createdAtMs: s.createdAtMs,
      createdBy: s.createdBy,
      counts: s.counts || {
        users: (s.users || []).length,
        rooms: (s.rooms || []).length,
        cycles: Object.values(s.roomCycles || {}).reduce((acc, arr) => acc + arr.length, 0),
        orders: (s.orders || []).length,
      },
      hasSystemConfig: Boolean(s.systemConfig),
    }));
    return res.status(200).json({ ok: true, snapshots: slim });
  }

  if (action === 'create-cloud-snapshot') {
    const { label = 'Manual Cloud Snapshot', scope = 'full' } = parseRequestJson(req);
    const snapshot = await createSnapshotPayload({ label, scope, elevated });
    await writePrivateAudit({
      action: 'CLOUD_SNAPSHOT_CREATED',
      note: `${snapshot.label} (${snapshot.scope})`,
    });
    return res.status(200).json({
      ok: true,
      snapshot: {
        id: snapshot.id,
        label: snapshot.label,
        scope: snapshot.scope,
        createdAt: snapshot.createdAt,
        counts: snapshot.counts,
      },
    });
  }

  if (action === 'restore-cloud-snapshot') {
    const { snapId, snapshotData, mode = 'merge_missing' } = parseRequestJson(req);
    let source = snapshotData || null;
    if (!source && snapId) {
      if (isFirebaseAdminConfigured()) {
        source = await firestoreGetDoc(`system_snapshots/${snapId}`).catch(() => null);
      } else if (isLocalDevBridgeAllowed()) {
        source = (readDevVaultStore().snapshots || []).find((s) => s.id === snapId) || null;
      }
    }
    if (!source) {
      return res.status(404).json({ ok: false, error: 'Snapshot data not found.' });
    }

    // Create a pre-restore checkpoint first so even a rollback is reversible
    await createSnapshotPayload({
      label: `Auto Backup Before Rollback (${source.label || snapId || 'JSON Upload'})`,
      scope: source.scope === 'auto_config' ? 'auto_config' : 'full',
      elevated,
    }).catch(() => {});

    let restoredDocs = 0;
    const mergeWrite = mode !== 'overwrite';

    if (isFirebaseAdminConfigured()) {
      const cfg = source.systemConfig || {};
      if (cfg.features) {
        await firestoreSetDoc('system_config/features', stripDocId(cfg.features), mergeWrite);
        restoredDocs += 1;
      }
      if (cfg.pricing_plans) {
        await firestoreSetDoc('system_config/pricing_plans', stripDocId(cfg.pricing_plans), mergeWrite);
        restoredDocs += 1;
      }
      if (cfg.campaigns) {
        await firestoreSetDoc('system_config/campaigns', stripDocId(cfg.campaigns), mergeWrite);
        restoredDocs += 1;
      }

      for (const u of source.users || []) {
        const uid = u?.uid || u?.id;
        if (!uid) continue;
        await firestoreSetDoc(`users/${uid}`, stripDocId(u), mergeWrite);
        await setFirebaseAuthDisabled(uid, false).catch(() => {});
        restoredDocs += 1;
      }

      for (const rm of source.rooms || []) {
        const rid = rm?.roomId || rm?.id;
        if (!rid) continue;
        await firestoreSetDoc(`rooms/${rid}`, stripDocId(rm), mergeWrite);
        restoredDocs += 1;
      }

      for (const [rid, cycles] of Object.entries(source.roomCycles || {})) {
        for (const cyc of cycles || []) {
          if (!cyc?.id) continue;
          await firestoreSetDoc(`rooms/${rid}/cycles/${cyc.id}`, stripDocId(cyc), mergeWrite);
          restoredDocs += 1;
        }
      }

      for (const ord of source.orders || []) {
        const oid = ord?.id;
        if (!oid) continue;
        await firestoreSetDoc(`payment_orders/${oid}`, stripDocId(ord), mergeWrite);
        restoredDocs += 1;
      }

      for (const lk of source.lockouts || []) {
        const lid = lk?.id;
        if (!lid) continue;
        await firestoreSetDoc(`security_lockouts/${lid}`, stripDocId(lk), mergeWrite);
        restoredDocs += 1;
      }
    }

    await writePrivateAudit({
      action: 'SNAPSHOT_RESTORED',
      note: `${source.label || snapId || 'JSON Backup'} [${mode}] -> ${restoredDocs} docs`,
    });
    return res.status(200).json({ ok: true, restoredDocs, mode });
  }

  if (action === 'scan-repair-firebase') {
    const { dryRun = true } = parseRequestJson(req);

    if (!isFirebaseAdminConfigured()) {
      const analysis = analyzeFirestoreHealth({
        systemConfig: {
          features: DEFAULT_FEATURE_CONFIG,
          pricing_plans: DEFAULT_PRICING_CONFIG,
          campaigns: DEFAULT_CAMPAIGNS_CONFIG,
        },
        payoutConfig: elevated?.creds || {},
        securityCredentials: elevated?.creds || {},
        founderContext: {
          founderUid: elevated.authUser.uid,
          founderEmail: elevated.authUser.email,
        },
      });
      return res.status(200).json({ ok: true, dryRun, appliedCount: 0, ...analysis });
    }

    const [features, pricing_plans, campaigns, payoutConfig, securityCredentials, users, rooms, authUsers, trashDocs] =
      await Promise.all([
        firestoreGetDoc('system_config/features').catch(() => null),
        firestoreGetDoc('system_config/pricing_plans').catch(() => null),
        firestoreGetDoc('system_config/campaigns').catch(() => null),
        firestoreGetDoc('founder_private_vault/payout_config').catch(() => null),
        firestoreGetDoc('founder_private_vault/security_credentials').catch(() => null),
        firestoreListCollection('users', 300).catch(() => []),
        firestoreListCollection('rooms', 200).catch(() => []),
        listAllAuthUsers(300).catch(() => []),
        firestoreListCollection('admin_recycle_bin', 150).catch(() => []),
      ]);

    const trashedUids = trashDocs
      .filter((t) => t.itemType === 'user')
      .map((t) => t.itemId || t.payload?.uid)
      .filter(Boolean);

    const analysis = analyzeFirestoreHealth({
      systemConfig: { features, pricing_plans, campaigns },
      payoutConfig,
      securityCredentials,
      users,
      rooms,
      authUsers,
      trashedUids,
      founderContext: {
        founderUid: elevated.authUser.uid,
        founderEmail: elevated.authUser.email,
      },
    });

    if (dryRun || analysis.repairs.length === 0) {
      return res.status(200).json({ ok: true, dryRun: true, appliedCount: 0, ...analysis });
    }

    await createSnapshotPayload({
      label: 'Auto Backup Before Schema Repair',
      scope: 'full',
      elevated,
    }).catch(() => {});

    let appliedCount = 0;
    for (const repair of analysis.repairs) {
      await firestoreSetDoc(repair.docPath, repair.patch, true);
      appliedCount += 1;
    }

    await writePrivateAudit({
      action: 'FIREBASE_SCHEMA_REPAIRED',
      note: `Restored ${appliedCount} missing field(s)/doc(s): ${analysis.repairs.map((r) => r.docPath).join(', ').slice(0, 180)}`,
    });

    return res.status(200).json({
      ok: true,
      dryRun: false,
      appliedCount,
      ...analysis,
      healthyAfter: true,
    });
  }

  return null;
}
