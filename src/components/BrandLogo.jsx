import { useId } from 'react';

export function RoomKhataCrest({ size = 36, className = '' }) {
  const uid = useId().replace(/:/g, '');
  const bgId = `rkLogoBg-${uid}`;
  const sheenId = `rkLogoSheen-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      className={`flex-shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <linearGradient id={sheenId} x1="8" y1="6" x2="52" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect x="4" y="4" width="56" height="56" rx="16" fill={`url(#${bgId})`} />
      <rect
        x="5"
        y="5"
        width="54"
        height="54"
        rx="15"
        fill={`url(#${sheenId})`}
        stroke="#FFFFFF"
        strokeOpacity="0.22"
        strokeWidth="1.2"
      />
      <path
        d="M16 30L32 16.5L48 30"
        stroke="#FFFFFF"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="32"
        cy="39"
        r="11.5"
        fill="#FFFFFF"
        fillOpacity="0.16"
        stroke="#FFFFFF"
        strokeOpacity="0.4"
        strokeWidth="1.2"
      />
      <path
        d="M27.6 33.4H36.6M27.6 36.8H36.6M30.8 33.4C34.5 33.4 34.5 39.6 28.2 39.6L35.4 45.2"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function BrandLogo({
  size = 36,
  showText = true,
  showSub = false,
  compact = false,
  labelClassName = '',
}) {
  return (
    <span className="d-inline-flex align-items-center gap-2 rk-brand-lockup">
      <RoomKhataCrest size={size} />
      {showText && (
        <span className={`d-flex flex-column lh-1 text-start ${labelClassName}`}>
          <span
            className="rk-wordmark d-inline-flex align-items-baseline"
            style={{ fontSize: compact ? '1.02rem' : size >= 40 ? '1.38rem' : '1.12rem' }}
          >
            <span className="rk-wordmark-room">Room</span>
            <span style={{ color: 'var(--rk-primary)' }}>Khata</span>
          </span>
          {showSub && (
            <span
              className="rk-muted fw-semibold mt-1"
              style={{ fontSize: '0.62rem', letterSpacing: '0.08em' }}
            >
              SHARED ROOM LEDGER
            </span>
          )}
        </span>
      )}
    </span>
  );
}
