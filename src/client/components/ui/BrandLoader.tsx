import React from 'react';
import { WakingUpNote } from './Skeleton';

/**
 * Original HandleMyDesk loading emblem:
 * Layered "desk tab" cards behind the signature dark squircle tile ("Handle / My / Desk"),
 * framed by a continuous accent perimeter trace and subtle glass sheen.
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
              <rect x="18" y="20" width="84" height="84" rx="20" />
            </clipPath>
          </defs>

          {/* Layered "desk tabs" peeking above the main app tile */}
          <rect
            className="hmd-desk-back-2"
            x="30"
            y="8"
            width="60"
            height="22"
            rx="7"
            fill="var(--accent, #2b63d9)"
            opacity="0.22"
          />
          <rect
            className="hmd-desk-back-1"
            x="24"
            y="14"
            width="72"
            height="24"
            rx="8"
            fill="var(--accent, #2b63d9)"
            opacity="0.4"
          />

          {/* Subtle outer track */}
          <rect
            x="14"
            y="16"
            width="92"
            height="92"
            rx="23"
            fill="none"
            stroke="var(--accent, #2b63d9)"
            strokeOpacity="0.18"
            strokeWidth="2"
          />

          {/* Continuous squircle perimeter trace */}
          <rect
            className="hmd-squircle-trace"
            x="14"
            y="16"
            width="92"
            height="92"
            rx="23"
            fill="none"
            stroke={`url(#hmd-accent-${uid})`}
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {/* Signature HandleMyDesk squircle tile */}
          <g className="hmd-tile-core">
            <rect
              x="18"
              y="20"
              width="84"
              height="84"
              rx="20"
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
              x="28"
              y="47"
              fill="#ffffff"
              fontSize="18.5"
              fontWeight="800"
              fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
              letterSpacing="-0.5"
              className="hmd-word-1"
            >
              Handle
            </text>
            <text
              x="28"
              y="68"
              fill="#6093fa"
              fontSize="19"
              fontWeight="800"
              fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
              letterSpacing="-0.4"
              className="hmd-word-2"
            >
              My
            </text>
            <text
              x="28"
              y="89"
              fill="#ffffff"
              fontSize="18.5"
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

      {/* Three-tab workspace indicator */}
      <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
        <span className="hmd-tab-bar-1 h-1 w-4 rounded-full bg-accent origin-center" />
        <span className="hmd-tab-bar-2 h-1 w-6 rounded-full bg-accent origin-center" />
        <span className="hmd-tab-bar-3 h-1 w-4 rounded-full bg-accent origin-center" />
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
