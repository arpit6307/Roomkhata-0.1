import FeatureLockedCard from '../components/FeatureLockedCard.jsx';
import TrendAndAudit from '../components/TrendAndAudit.jsx';

export default function AnalyticsPage({
  cycles,
  activeCycle,
  isFeatureUnlocked = true,
  onRequestUpgrade,
}) {
  if (!isFeatureUnlocked) {
    return (
      <FeatureLockedCard
        title="Trends & Audit Analytics Studio"
        description="Unlock 6-month Rent vs. Grocery comparison charts, monthly burn telemetry, and complete transparent edit history with RoomKhata Pro."
        featureLabel="Trends & Financial Insights Studio"
        onRequestUpgrade={onRequestUpgrade}
      />
    );
  }

  return (
    <div className="rk-page-enter d-flex flex-column gap-4">
      <div>
        <h4 className="mb-0 rk-heading">Trends &amp; Audit Log</h4>
        <small className="rk-muted">
          6-month Rent vs. Grocery comparison and transparent edit accountability
        </small>
      </div>

      <TrendAndAudit cycles={cycles} activeCycle={activeCycle} />
    </div>
  );
}
