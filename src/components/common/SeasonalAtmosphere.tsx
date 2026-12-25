import React from 'react';
import type { SeasonThemeId } from '../../contracts/types';

export interface SeasonalAtmosphereProps {
  themeId: SeasonThemeId;
  enabled?: boolean;
}

const WINTER_BULBS = [
  { x: 52, y: 15, c: '#C43B2B' },
  { x: 118, y: 21, c: '#D89B28' },
  { x: 184, y: 17, c: '#2B5D47' },
  { x: 252, y: 22, c: '#C43B2B' },
  { x: 320, y: 16, c: '#D89B28' },
  { x: 388, y: 21, c: '#2E7D5B' },
  { x: 456, y: 16, c: '#C43B2B' },
  { x: 524, y: 22, c: '#D89B28' },
  { x: 592, y: 17, c: '#2B5D47' },
  { x: 660, y: 21, c: '#C43B2B' },
  { x: 728, y: 16, c: '#D89B28' },
  { x: 796, y: 21, c: '#2E7D5B' },
  { x: 864, y: 16, c: '#C43B2B' },
  { x: 932, y: 20, c: '#D89B28' },
];

const FESTIVE_BULBS = [
  { x: 52, y: 15, c: '#D48A14' },
  { x: 126, y: 22, c: '#B5382A' },
  { x: 200, y: 16, c: '#E6A825' },
  { x: 274, y: 22, c: '#B5382A' },
  { x: 348, y: 16, c: '#D48A14' },
  { x: 422, y: 22, c: '#B5382A' },
  { x: 496, y: 16, c: '#E6A825' },
  { x: 570, y: 22, c: '#B5382A' },
  { x: 644, y: 16, c: '#D48A14' },
  { x: 718, y: 22, c: '#B5382A' },
  { x: 792, y: 16, c: '#E6A825' },
  { x: 866, y: 22, c: '#B5382A' },
  { x: 940, y: 16, c: '#D48A14' },
];

const MOTES = [
  { left: '6%', size: 6, delay: '0s', dur: '11s' },
  { left: '15%', size: 4, delay: '2.4s', dur: '14s' },
  { left: '26%', size: 5, delay: '5.1s', dur: '12s' },
  { left: '38%', size: 4, delay: '1.3s', dur: '15s' },
  { left: '51%', size: 6, delay: '3.8s', dur: '13s' },
  { left: '64%', size: 4, delay: '0.8s', dur: '16s' },
  { left: '76%', size: 5, delay: '4.4s', dur: '12s' },
  { left: '87%', size: 6, delay: '2.1s', dur: '14s' },
  { left: '94%', size: 4, delay: '6.2s', dur: '13s' },
  { left: '21%', size: 5, delay: '7.0s', dur: '15s' },
  { left: '58%', size: 5, delay: '6.5s', dur: '14s' },
  { left: '81%', size: 4, delay: '8.1s', dur: '16s' },
];

export const SeasonalAtmosphere: React.FC<SeasonalAtmosphereProps> = React.memo(
  ({ themeId, enabled = true }) => {
    if (!enabled) return null;

    const isWinter = themeId === 'winter_christmas';
    const isFestive = themeId === 'festive';
    const isSpring = themeId === 'spring';
    const isAutumn = themeId === 'autumn';
    const bulbs = isFestive ? FESTIVE_BULBS : WINTER_BULBS;

    const moteColor = isWinter
      ? 'rgba(43, 93, 71, 0.22)'
      : isSpring
        ? 'rgba(184, 74, 98, 0.24)'
        : isAutumn
          ? 'rgba(158, 75, 40, 0.24)'
          : isFestive
            ? 'rgba(196, 132, 24, 0.28)'
            : 'rgba(158, 75, 40, 0.14)';

    return (
      <div
        aria-hidden="true"
        className="larch-atmosphere pointer-events-none fixed inset-0 z-20 overflow-hidden"
      >
        {/* Top String Lights / Garland for Winter Christmas & Festive */}
        {(isWinter || isFestive) && (
          <svg
            viewBox="0 0 1000 38"
            preserveAspectRatio="none"
            className="absolute top-0 left-0 h-[30px] w-full opacity-90"
          >
            <path
              d="M0 4 Q125 22 250 10 T500 12 T750 10 T1000 6"
              stroke="rgba(26, 25, 24, 0.22)"
              strokeWidth="1.4"
              fill="none"
            />
            {bulbs.map((b, idx) => (
              <g key={idx}>
                <circle cx={b.x} cy={b.y} r="7.5" fill={b.c} opacity="0.16" />
                <circle cx={b.x} cy={b.y} r="3.4" fill={b.c} opacity="0.92" />
              </g>
            ))}
          </svg>
        )}

        {/* Delicate Seasonal Corner Sprig Accent */}
        {isWinter && (
          <svg
            width="64"
            height="48"
            viewBox="0 0 64 48"
            fill="none"
            className="absolute top-7 right-3 opacity-30"
          >
            <path
              d="M8 34C18 22 34 15 54 12M20 26C24 14 34 8 44 6M26 24C34 26 42 29 50 34"
              stroke="#2B5D47"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="24" cy="24" r="3.2" fill="#B5382A" />
            <circle cx="31" cy="21" r="2.8" fill="#B5382A" />
            <circle cx="28" cy="28" r="2.6" fill="#B5382A" />
          </svg>
        )}

        {/* Subtle Ambient Drifting Motes (Snow / Blossoms / Golden Larch Needles) */}
        <div className="larch-motes-layer absolute inset-0">
          {MOTES.map((m, idx) => (
            <span
              key={idx}
              className="larch-mote"
              style={{
                left: m.left,
                width: `${m.size}px`,
                height: isAutumn ? `${m.size * 1.9}px` : `${m.size}px`,
                borderRadius: isSpring ? '60% 0 60% 0' : isAutumn ? '40%' : '9999px',
                backgroundColor: moteColor,
                animationDelay: m.delay,
                animationDuration: m.dur,
              }}
            />
          ))}
        </div>
      </div>
    );
  },
);

SeasonalAtmosphere.displayName = 'SeasonalAtmosphere';
