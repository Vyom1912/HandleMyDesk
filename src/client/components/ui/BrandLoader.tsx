import React from 'react';
import { WakingUpNote } from './Skeleton';

/**
 * Clean, signature HandleMyDesk loading emblem:
 * Soft ambient halo + precision squircle perimeter trace around the stacked
 * "Handle / My / Desk" app tile + smooth gliding progress beam.
 */
export const BrandLoader: React.FC<{
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  fullScreen?: boolean;
}> = ({ label = 'Loading workspace…', size = 'md', fullScreen = false }) => {
  const px = size === 'sm' ? 54 : size === 'lg' ? 104 : 84;
  const uid = React.useId().replace(/:/g, '');

  const inner = (
    <div className="flex flex-col items-center justify-center gap-4 p-6 text-center" role="status" aria-live="polite">
      <div className="hmd-loader-stage" style={{ width: px, height: px }}>
        <div className="hmd-halo" aria-hidden="true" />
        <svg viewBox="0 0 120 120" width={px} height={px} className="hmd-loader-svg" aria-hidden="true">
          <defs>
            <linearGradient id={`hmd-accent-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6093fa" />
              <stop offset="55%" stopColor="var(--accent, #2b63d9)" />
              <stop offset="100%" stopColor="var(--accent-ink, #1f4fae)" />
            </linearGradient>
            <linearGradient id={`hmd-sheen-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="rgba(255,255,255,0)" />
              <stop offset="50%" stopColor="rgba(255,255,255,0.22)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0)" />
            </linearGradient>
            <clipPath id={`hmd-tile-clip-${uid}`}>
              <rect x="16" y="16" width="88" height="88" rx="21" />
            </clipPath>
          </defs>

          {/* Subtle outer hairline */}
          <rect
            x="11"
            y="11"
            width="98"
            height="98"
            rx="25"
            fill="none"
            stroke="var(--line-strong, #d4d4d8)"
            strokeOpacity="0.45"
            strokeWidth="1.4"
          />

          {/* Continuous squircle perimeter trace */}
          <rect
            className="hmd-squircle-trace"
            x="11"
            y="11"
            width="98"
            height="98"
            rx="25"
            fill="none"
            stroke={`url(#hmd-accent-${uid})`}
            strokeWidth="2.6"
            strokeLinecap="round"
          />

          {/* Signature HandleMyDesk squircle tile */}
          <g className="hmd-tile-core">
            <rect
              x="16"
              y="16"
              width="88"
              height="88"
              rx="21"
              fill="#1c1c1f"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="1.2"
            />
            <g clipPath={`url(#hmd-tile-clip-${uid})`}>
              <rect
                className="hmd-sheen"
                x="-65"
                y="0"
                width="42"
                height="130"
                fill={`url(#hmd-sheen-${uid})`}
                transform="rotate(24 60 60)"
              />
            </g>

            {/* Stacked Handle / My / Desk wordmark */}
            <text
              x="27"
              y="44"
              fill="#ffffff"
              fontSize="19"
              fontWeight="800"
              fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
              letterSpacing="-0.5"
              className="hmd-word-1"
            >
              Handle
            </text>
            <text
              x="27"
              y="66"
              fill="#6093fa"
              fontSize="19.5"
              fontWeight="800"
              fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
              letterSpacing="-0.4"
              className="hmd-word-2"
            >
              My
            </text>
            <text
              x="27"
              y="88"
              fill="#ffffff"
              fontSize="19"
              fontWeight="800"
              fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
              letterSpacing="-0.5"
              className="hmd-word-3"
            >
              Desk
            </text>
          </g>
        </svg>
      </div>

      {/* Sleek gliding progress bar */}
      <div className="w-28 h-1 rounded-full bg-subtle border border-line/60 overflow-hidden" aria-hidden="true">
        <div className="hmd-beam-glide h-full rounded-full bg-accent" />
      </div>

      {label && <p className="text-sm font-medium text-fg-muted tracking-tight -mt-1">{label}</p>}
      <WakingUpNote />
    </div>
  );

  if (fullScreen) {
    return <main className="h-full w-full flex items-center justify-center bg-canvas">{inner}</main>;
  }
  return inner;
};
