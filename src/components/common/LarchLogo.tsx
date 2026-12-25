import React from 'react';
import { BRAND_NAME } from '../../config/brand';

export interface LarchLogoProps {
  size?: number;
  showWordmark?: boolean;
  inverted?: boolean;
  className?: string;
}

export const LarchLogo: React.FC<LarchLogoProps> = ({
  size = 28,
  showWordmark = true,
  inverted = false,
  className = '',
}) => {
  const primaryColor = inverted ? '#FFFFFF' : 'var(--brand-primary)';
  const accentColor = inverted ? 'rgba(255,255,255,0.68)' : 'var(--brand-accent)';
  const textColor = inverted ? '#FFFFFF' : 'var(--ink-primary)';

  return (
    <span
      className={`inline-flex items-center gap-2 select-none ${className}`}
      aria-label={BRAND_NAME}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Top crown layer of the layered larch silhouette */}
        <path
          d="M18 3.5L25.5 13.5H10.5L18 3.5Z"
          fill={primaryColor}
          stroke={primaryColor}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Middle canopy layer */}
        <path
          d="M18 10.5L28 21.5H8L18 10.5Z"
          fill={primaryColor}
          fillOpacity="0.82"
          stroke={primaryColor}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Lower grounded canopy layer */}
        <path
          d="M18 18L30 28.5H6L18 18Z"
          fill={primaryColor}
          fillOpacity="0.62"
          stroke={primaryColor}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Steady trunk + seasonal accent trail dot */}
        <path
          d="M18 28.5V33"
          stroke={primaryColor}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <circle cx="18" cy="14.5" r="2" fill={accentColor} />
      </svg>
      {showWordmark && (
        <span
          className="font-display font-extrabold tracking-[-0.03em]"
          style={{
            color: textColor,
            fontSize: `${Math.max(16, Math.round(size * 0.72))}px`,
            lineHeight: 1,
          }}
        >
          {BRAND_NAME}
        </span>
      )}
    </span>
  );
};
