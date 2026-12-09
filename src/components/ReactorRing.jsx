import { formatINR } from '../utils/calculateSplit.js';

export default function ReactorRing({ summary, size = 196 }) {
  const totalDataset = Math.max(0, Number(summary?.exactDatasetTotal) || 0);
  const totalPaid = Math.max(0, Number(summary?.totalPaid) || 0);
  const totalPending = Math.max(0, Number(summary?.totalPending) || 0);

  const ratio = totalDataset > 0 ? Math.min(1, totalPaid / totalDataset) : 0;
  const pct = Math.round(ratio * 100);

  const radius = 78;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - ratio);

  return (
    <div
      className="d-flex flex-column align-items-center justify-content-center position-relative mx-auto"
      style={{ width: size, height: size }}
      aria-label={`Collection Progress ${pct}% — Pending ${formatINR(totalPending)}`}
    >
      <svg viewBox="0 0 200 200" width={size} height={size} className="overflow-visible">
        <defs>
          <linearGradient id="rkCollectionArcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#059669" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>

        {/* Clean subtle base track */}
        <circle
          cx="100"
          cy="100"
          r={radius}
          fill="var(--rk-surface-elevated)"
          stroke="var(--rk-border)"
          strokeWidth="12"
        />

        {/* Emerald collection progress arc */}
        <circle
          cx="100"
          cy="100"
          r={radius}
          fill="none"
          stroke="url(#rkCollectionArcGrad)"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          transform="rotate(-90 100 100)"
          style={{ transition: 'stroke-dashoffset 0.45s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>

      {/* Center Readout */}
      <div
        className="position-absolute top-50 start-50 translate-middle text-center px-1"
        style={{ width: size * 0.68 }}
      >
        {size <= 125 ? (
          <>
            <div
              className="tabular-nums fw-bold lh-1"
              style={{
                fontSize: '1.15rem',
                color: pct >= 100 || totalPending <= 0 ? 'var(--rk-mint)' : 'var(--rk-text)',
              }}
            >
              {pct}%
            </div>
            <div
              className="rk-hud-title text-uppercase fw-semibold mt-1"
              style={{ fontSize: '0.54rem', letterSpacing: '0.08em', color: 'var(--rk-text-muted)' }}
            >
              {totalPending <= 0 && totalDataset > 0 ? 'CLEARED' : 'PAID'}
            </div>
          </>
        ) : (
          <>
            <div
              className="rk-hud-title text-uppercase fw-semibold"
              style={{ fontSize: size >= 180 ? '0.62rem' : '0.54rem', letterSpacing: '0.07em', color: 'var(--rk-text-muted)' }}
            >
              {totalPending <= 0 && totalDataset > 0 ? 'ALL CLEARED' : 'PENDING DUE'}
            </div>
            <div
              className="tabular-nums fw-bold lh-1 mt-1"
              style={{
                fontSize: size >= 180 ? '1.16rem' : size >= 130 ? '0.86rem' : '0.78rem',
                color: totalPending > 0 ? 'var(--rk-alarm)' : 'var(--rk-mint)',
              }}
            >
              ₹{formatINR(totalPending)}
            </div>
            <div
              className="tabular-nums fw-semibold mt-1"
              style={{ fontSize: size >= 180 ? '0.72rem' : '0.66rem', color: 'var(--rk-mint)' }}
            >
              {pct}% PAID
            </div>
          </>
        )}
      </div>
    </div>
  );
}
