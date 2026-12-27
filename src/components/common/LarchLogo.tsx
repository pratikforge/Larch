import React, { useId } from 'react';
import { BRAND_NAME } from '../../config/brand';

export interface LarchLogoProps {
  size?: number;
  showWordmark?: boolean;
  inverted?: boolean;
  className?: string;
}

const PRIMARY_ANGLES = [0, 60, 120, 180, 240, 300] as const;
const SECONDARY_ANGLES = [30, 90, 150, 210, 270, 330] as const;

export const LarchLogo: React.FC<LarchLogoProps> = ({
  size = 38,
  showWordmark = true,
  inverted = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const gradMain = `larch-gold-${uid}`;
  const gradSoft = `larch-gold-soft-${uid}`;
  const textColor = inverted ? '#F7F3EA' : 'var(--ink-primary)';

  return (
    <span
      className={`inline-flex items-center gap-2.5 select-none ${className}`.trim()}
      aria-label={BRAND_NAME}
    >
      {/* Top-view golden Larch crown rosette (resembles a golden snowflake, zero box background) */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id={gradMain} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FAD875" />
            <stop offset="50%" stopColor="#E09D1E" />
            <stop offset="100%" stopColor="#9A6006" />
          </linearGradient>
          <linearGradient id={gradSoft} x1="14" y1="14" x2="50" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFE8A3" />
            <stop offset="100%" stopColor="#C98412" />
          </linearGradient>
        </defs>

        <g stroke={`url(#${gradMain})`} strokeLinecap="round" strokeLinejoin="round">
          {PRIMARY_ANGLES.map((deg) => (
            <g key={`p-${deg}`} transform={`rotate(${deg} 32 32)`}>
              <path d="M32 32V5.5" strokeWidth="3.1" />
              <path d="M32 13L25.5 9M32 13L38.5 9" strokeWidth="2.4" />
              <path d="M32 20.5L24.2 16M32 20.5L39.8 16" strokeWidth="2.3" />
              <circle cx="32" cy="5.5" r="1.4" fill={`url(#${gradMain})`} stroke="none" />
            </g>
          ))}
        </g>

        <g stroke={`url(#${gradSoft})`} strokeLinecap="round" strokeWidth="2" opacity="0.92">
          {SECONDARY_ANGLES.map((deg) => (
            <g key={`s-${deg}`} transform={`rotate(${deg} 32 32)`}>
              <path d="M32 32V14.2" />
              <path d="M32 20.2L28.4 17.6M32 20.2L35.6 17.6" />
            </g>
          ))}
        </g>

        <circle cx="32" cy="32" r="4.5" fill={`url(#${gradMain})`} />
        <circle cx="32" cy="32" r="1.8" fill="#FFF8E1" />
      </svg>

      {showWordmark && (
        <span
          className="font-display font-black tracking-[-0.055em]"
          style={{
            color: textColor,
            fontSize: `${Math.max(20, Math.round(size * 0.62))}px`,
            fontWeight: 900,
            lineHeight: 0.95,
            WebkitTextStroke: '0.35px currentColor',
          }}
        >
          {BRAND_NAME}
        </span>
      )}
    </span>
  );
};
