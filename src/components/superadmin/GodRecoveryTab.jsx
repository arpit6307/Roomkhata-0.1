import { useState } from 'react';
import {
  AlertIcon,
  CheckIcon,
  DatabaseIcon,
  InstallIcon,
  ShieldIcon,
  SyncSpinIcon,
  TrashIcon,
  UndoIcon,
  UploadIcon,
} from '../Icons.jsx';

export default function GodRecoveryTab({
  recycleBin = [],
  snapshots = [],
  scanReport = null,
  busy = false,
  onScanFirebase,
  onRepairFirebase,
  onRestoreTrashItem,
  onPurgeTrashItem,
  onCreateSnapshot,
  onRestoreSnapshot,
  onImportJsonBackup,
  onDownloadFullBackup,
}) {
  const [snapLabel, setSnapLabel] = useState('');
  const [restoreMode, setRestoreMode] = useState('merge_missing'); // 'merge_missing' | 'overwrite'
  const [localMsg, setLocalMsg] = useState('');
  const [localErr, setLocalErr] = useState('');

  const flashMsg = (text) => {
    setLocalErr('');
    setLocalMsg(text);
    setTimeout(() => setLocalMsg(''), 4000);
  };

  const handleJsonUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLocalErr('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('Invalid JSON backup file format.');
      }
      const res = await onImportJsonBackup?.(parsed, restoreMode);
      flashMsg(
        `Restored ${res?.restoredDocs || 0} document(s) from "${file.name}" (${restoreMode === 'overwrite' ? 'Full Rollback' : 'Safe Merge'})!`
      );
    } catch (err) {
      setLocalErr(err?.message || 'Failed to read or restore JSON backup.');
    }
  };

  const repairs = scanReport?.repairs || [];

  return (
    <div className="d-flex flex-column gap-4">
      {localMsg && (
        <div className="alert alert-success py-2 small d-flex align-items-center gap-2 mb-0">
          <CheckIcon size={16} />
          <span>{localMsg}</span>
        </div>
      )}
      {localErr && (
        <div className="alert alert-danger py-2 small d-flex align-items-center gap-2 mb-0">
          <AlertIcon size={16} />
          <span>{localErr}</span>
        </div>
      )}

      {/* =========================================================
          1. FIREBASE SCHEMA SCANNER & AUTO-REPAIR MISSING FIELDS
         ========================================================= */}
      <div className="rk-god-card p-3 p-md-4 d-flex flex-column gap-3">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-start gap-3">
          <div className="rk-god-card-head min-w-0 flex-grow-1">
            <span className="rk-god-icon-badge emerald">
              <ShieldIcon size={18} />
            </span>
            <div className="min-w-0 flex-grow-1">
              <h5 className="mb-0 fw-bold text-white">Firebase Missing Field &amp; Doc Auto-Repair</h5>
              <small className="rk-god-muted d-block mt-1">
                Scans Firestore (<code>system_config</code>, <code>founder_private_vault</code>, <code>users</code>, <code>rooms</code>) + Firebase Auth to detect and safely restore accidentally deleted system fields, user docs, or room docs without touching healthy data.
              </small>
            </div>
          </div>
          <div className="d-flex flex-wrap gap-2 flex-shrink-0">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setLocalErr('');
                await onScanFirebase?.();
              }}
              className="btn btn-sm btn-outline-info fw-semibold d-inline-flex align-items-center gap-1"
            >
              <SyncSpinIcon size={14} className={busy ? 'rk-sync-spinner' : ''} />
              <span>Scan Firebase</span>
            </button>
            <button
              type="button"
              disabled={busy || repairs.length === 0}
              onClick={async () => {
                if (
                  !window.confirm(
                    `Create an automatic backup snapshot and restore ${repairs.length} missing field(s)/doc(s)? Existing values will NOT be overwritten.`
                  )
                ) {
                  return;
                }
                const res = await onRepairFirebase?.();
                flashMsg(`Restored ${res?.appliedCount || 0} missing Firebase item(s) cleanly!`);
              }}
              className="btn btn-sm btn-success fw-bold d-inline-flex align-items-center gap-1"
            >
              <UndoIcon size={14} />
              <span>Restore ({repairs.length})</span>
            </button>
          </div>
        </div>

        <div
          className="rk-god-sub p-2 px-3 rounded-3 small d-flex align-items-start gap-2"
          style={{ borderLeft: '3px solid #F59E0B' }}
        >
          <AlertIcon size={16} className="text-warning flex-shrink-0 mt-1" />
          <span className="rk-god-muted" style={{ fontSize: '0.75rem' }}>
            <strong className="text-white">Note on Firebase Console deletions:</strong> Google Firestore only lets you recover arbitrary custom values if a Snapshot exists beforehand (or GCP Point-In-Time Recovery is active). System configs, Vault metadata, Room docs, and Auth-linked User profiles can always be repaired right here automatically — plus every future Super Admin edit or delete auto-saves to Trash &amp; Cloud Snapshots below.
          </span>
        </div>

        {scanReport ? (
          repairs.length === 0 ? (
            <div className="rk-god-sub p-3 rounded-3 text-success small fw-semibold d-flex align-items-center gap-2">
              <CheckIcon size={16} />
              <span>All scanned Firebase documents, feature flags, vault configs, and Auth user links are intact!</span>
            </div>
          ) : (
            <div className="d-flex flex-column gap-2">
              {repairs.map((item, idx) => (
                <div
                  key={`${item.docPath}_${idx}`}
                  className="rk-god-sub p-3 rounded-3 d-flex flex-wrap justify-content-between align-items-center gap-2 border border-warning border-opacity-50 overflow-hidden"
                >
                  <div className="min-w-0 w-100 flex-grow-1 overflow-hidden">
                    <div className="fw-bold text-white text-truncate">{item.label}</div>
                    <small className="rk-god-muted d-block text-truncate">
                      Path: <code>{item.docPath}</code>
                    </small>
                    <div className="d-flex flex-wrap gap-1 mt-1">
                      {(item.missingFields || []).map((f) => (
                        <span key={f} className="badge bg-warning text-dark" style={{ fontSize: '0.66rem' }}>
                          Missing: {f}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="rk-god-sub p-3 rounded-3 small rk-god-muted text-center">
            Click <strong>Scan Firebase Now</strong> above to inspect your live Firestore database for any missing fields or orphaned records.
          </div>
        )}
      </div>

      {/* =========================================================
          2. RECYCLE BIN (1-CLICK RESTORE SOFT-DELETED ITEMS)
         ========================================================= */}
      <div className="rk-god-card p-3 p-md-4 d-flex flex-column gap-3">
        <div className="rk-god-card-head">
          <span className="rk-god-icon-badge rose">
            <TrashIcon size={18} />
          </span>
          <div className="min-w-0">
            <h5 className="mb-0 fw-bold text-white">Super Admin Recycle Bin ({recycleBin.length})</h5>
            <small className="rk-god-muted d-block mt-1">
              Deleted Users, Rooms, Promo Banners, Plans, and Coupons are safely backed up here before permanent wipe. Tap Restore to bring them right back.
            </small>
          </div>
        </div>

        {recycleBin.length === 0 ? (
          <div className="rk-god-sub p-4 rounded-3 text-center small rk-god-muted">
            Recycle Bin is empty. Any deleted account, promo poster, or pricing item will land here first for safe 1-click undo.
          </div>
        ) : (
          <div className="d-flex flex-column gap-2" style={{ maxHeight: 360, overflowY: 'auto' }}>
            {recycleBin.map((item) => (
              <div
                key={item.id}
                className="rk-god-sub p-3 rounded-3 d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2"
              >
                <div className="min-w-0 flex-grow-1">
                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    <span className="badge bg-danger bg-opacity-75 text-uppercase" style={{ fontSize: '0.62rem' }}>
                      {item.itemType}
                    </span>
                    <span className="fw-bold text-white text-truncate">{item.title}</span>
                  </div>
                  {item.subtitle && (
                    <small className="rk-god-muted d-block text-truncate mt-1">{item.subtitle}</small>
                  )}
                  <small className="rk-god-muted d-block" style={{ fontSize: '0.68rem' }}>
                    Deleted: {item.deletedAt ? new Date(item.deletedAt).toLocaleString('en-IN') : 'Recently'}
                    {item.targetPath ? ` • ${item.targetPath}` : ''}
                  </small>
                </div>
                <div className="d-flex gap-2 flex-shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      await onRestoreTrashItem?.(item);
                      flashMsg(`Restored "${item.title}" back into Firebase!`);
                    }}
                    className="btn btn-sm btn-success fw-bold d-inline-flex align-items-center gap-1"
                  >
                    <UndoIcon size={13} />
                    <span>Restore Wapas</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        window.confirm(
                          `Permanently purge "${item.title}"? This removes any archived backup & deletes Auth permanently.`
                        )
                      ) {
                        await onPurgeTrashItem?.(item);
                        flashMsg(`Permanently purged "${item.title}".`);
                      }
                    }}
                    className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1"
                  >
                    <TrashIcon size={13} />
                    <span>Purge</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* =========================================================
          3. TIME-MACHINE CLOUD SNAPSHOTS & JSON RESTORE
         ========================================================= */}
      <div className="rk-god-card p-3 p-md-4 d-flex flex-column gap-3">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-start gap-3">
          <div className="rk-god-card-head">
            <span className="rk-god-icon-badge sky">
              <DatabaseIcon size={18} />
            </span>
            <div className="min-w-0">
              <h5 className="mb-0 fw-bold text-white">Cloud Snapshots &amp; JSON Backup Rollback</h5>
              <small className="rk-god-muted d-block mt-1">
                Every Flags/Pricing/Poster/Payout edit auto-saves a restore point here. You can also save manual checkpoints or upload a downloaded JSON backup.
              </small>
            </div>
          </div>
          <button
            type="button"
            onClick={onDownloadFullBackup}
            className="btn btn-sm btn-outline-info d-inline-flex align-items-center justify-content-center gap-1 flex-shrink-0"
          >
            <InstallIcon size={14} />
            <span>Download Full JSON</span>
          </button>
        </div>

        {/* Create Snapshot + Upload JSON Bar */}
        <div className="row g-2 align-items-center">
          <div className="col-12 col-md-5">
            <input
              type="text"
              className="form-control form-control-sm bg-dark text-white border-secondary"
              placeholder="Checkpoint label (e.g. Before Price Update)"
              value={snapLabel}
              onChange={(e) => setSnapLabel(e.target.value)}
            />
          </div>
          <div className="col-6 col-md-3">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const label = snapLabel.trim() || `Manual Backup ${new Date().toLocaleTimeString('en-IN')}`;
                await onCreateSnapshot?.(label);
                setSnapLabel('');
                flashMsg(`Saved Cloud Snapshot: "${label}"`);
              }}
              className="btn btn-sm btn-primary fw-bold w-100 d-inline-flex align-items-center justify-content-center gap-1"
            >
              <DatabaseIcon size={14} />
              <span>Save Snapshot</span>
            </button>
          </div>
          <div className="col-6 col-md-4 d-flex gap-2 justify-content-md-end">
            <select
              className="form-select form-select-sm bg-dark text-white border-secondary"
              value={restoreMode}
              onChange={(e) => setRestoreMode(e.target.value)}
              style={{ maxWidth: 165 }}
              aria-label="JSON Restore Mode"
            >
              <option value="merge_missing">Safe Merge Missing</option>
              <option value="overwrite">Full Overwrite</option>
            </select>
            <label className="btn btn-sm btn-outline-warning fw-semibold mb-0 cursor-pointer d-inline-flex align-items-center gap-1 flex-shrink-0">
              <UploadIcon size={14} />
              <span>Upload JSON</span>
              <input type="file" accept=".json,application/json" className="d-none" onChange={handleJsonUpload} />
            </label>
          </div>
        </div>

        {/* Snapshots History List */}
        {snapshots.length === 0 ? (
          <div className="rk-god-sub p-4 rounded-3 text-center small rk-god-muted">
            No Cloud Snapshots recorded yet. Click <strong>Save Snapshot</strong> above or edit any Flags/Pricing setting to auto-create one!
          </div>
        ) : (
          <div className="d-flex flex-column gap-2" style={{ maxHeight: 340, overflowY: 'auto' }}>
            {snapshots.map((snap) => (
              <div
                key={snap.id}
                className="rk-god-sub p-3 rounded-3 d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2"
              >
                <div className="min-w-0 flex-grow-1">
                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    <span
                      className={`badge ${snap.scope === 'auto_config' ? 'bg-info text-dark' : 'bg-primary'}`}
                      style={{ fontSize: '0.62rem' }}
                    >
                      {snap.scope === 'auto_config' ? 'AUTO CONFIG' : 'FULL BACKUP'}
                    </span>
                    <span className="fw-bold text-white text-truncate">{snap.label}</span>
                  </div>
                  <small className="rk-god-muted d-block mt-1" style={{ fontSize: '0.72rem' }}>
                    {snap.createdAt ? new Date(snap.createdAt).toLocaleString('en-IN') : ''}
                    {snap.scope !== 'auto_config' && snap.counts
                      ? ` • ${snap.counts.users || 0} Users • ${snap.counts.rooms || 0} Rooms • ${snap.counts.cycles || 0} Cycles`
                      : ' • System Flags, Pricing & Campaigns'}
                  </small>
                </div>

                <div className="d-flex gap-2 flex-shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      const res = await onRestoreSnapshot?.(snap.id, 'merge_missing');
                      flashMsg(`Restored missing fields/docs (${res?.restoredDocs || 0} docs) from "${snap.label}"!`);
                    }}
                    className="btn btn-sm btn-outline-success fw-semibold"
                  >
                    Restore Missing
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        window.confirm(
                          `Overwrite current Firebase docs with "${snap.label}"? (An auto safety snapshot will be created first just in case.)`
                        )
                      ) {
                        const res = await onRestoreSnapshot?.(snap.id, 'overwrite');
                        flashMsg(`Rolled back ${res?.restoredDocs || 0} docs to "${snap.label}"!`);
                      }
                    }}
                    className="btn btn-sm btn-warning text-dark fw-bold"
                  >
                    Full Rollback
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
