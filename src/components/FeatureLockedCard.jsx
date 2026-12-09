import { CrownIcon, LockIcon } from './Icons.jsx';

export default function FeatureLockedCard({
  title,
  description,
  featureLabel,
  onRequestUpgrade,
}) {
  return (
    <div className="rk-page-enter">
      <div className="rk-card p-4 p-md-5 text-center d-flex flex-column align-items-center gap-3">
        <div
          className="rounded-circle d-grid"
          style={{
            width: 64,
            height: 64,
            placeItems: 'center',
            backgroundColor: 'var(--rk-brand-soft)',
            color: 'var(--rk-brand)',
          }}
        >
          <LockIcon size={28} />
        </div>
        <div>
          <h4 className="fw-bold rk-heading mb-1">{title}</h4>
          <p className="small rk-muted mb-0" style={{ maxWidth: 460 }}>
            {description}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onRequestUpgrade?.(featureLabel || title)}
          className="btn rk-btn-brand px-4 rk-btn-touch d-inline-flex align-items-center gap-2"
        >
          <CrownIcon size={17} />
          <span>Unlock with RoomKhata Pro</span>
        </button>
      </div>
    </div>
  );
}
