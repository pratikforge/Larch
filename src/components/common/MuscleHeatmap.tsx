import React, { useMemo } from 'react';
import type { MuscleGroup, MuscleIntensityMap } from '../../contracts/types';

export interface MuscleHeatmapProps {
  intensity: MuscleIntensityMap;
  compact?: boolean;
  className?: string;
}

const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
  core: 'Core',
};

function getIntensityFill(level: 0 | 1 | 2 | 3): string {
  switch (level) {
    case 1:
      return 'color-mix(in srgb, var(--brand-primary) 30%, #FFFFFF)';
    case 2:
      return 'color-mix(in srgb, var(--brand-primary) 65%, #FFFFFF)';
    case 3:
      return 'var(--brand-primary)';
    default:
      return 'var(--bg-surface)';
  }
}

export const MuscleHeatmap: React.FC<MuscleHeatmapProps> = React.memo(({
  intensity,
  compact = false,
  className = '',
}) => {
  const ariaLabel = useMemo(() => {
    const workedMuscles = (Object.keys(intensity) as MuscleGroup[])
      .filter((group) => intensity[group] > 0)
      .sort((a, b) => intensity[b] - intensity[a])
      .map((group) => MUSCLE_LABELS[group]);

    return workedMuscles.length > 0
      ? `Muscle heatmap highlighting ${workedMuscles.join(', ')}`
      : 'Muscle heatmap with no muscles logged yet';
  }, [intensity]);

  const outlineColor = '#8A857E';
  const bodyBaseFill = 'var(--bg-surface)';
  const svgHeight = compact ? 64 : 132;
  const svgWidth = compact ? 92 : 196;

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className={`inline-flex flex-col items-center justify-center ${className}`}
    >
      <svg
        width={svgWidth}
        height={svgHeight}
        viewBox="0 0 200 136"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* FRONT SILHOUETTE (Left half: x 0..95) */}
        <g>
          {/* Head */}
          <circle
            cx="48"
            cy="14"
            r="9.5"
            fill={bodyBaseFill}
            stroke={outlineColor}
            strokeWidth="1"
          />
          {/* Shoulders (Front Delts) */}
          <rect
            x="24"
            y="27"
            width="12"
            height="14"
            rx="6"
            fill={getIntensityFill(intensity.shoulders)}
            stroke={outlineColor}
            strokeWidth="1"
          />
          <rect
            x="60"
            y="27"
            width="12"
            height="14"
            rx="6"
            fill={getIntensityFill(intensity.shoulders)}
            stroke={outlineColor}
            strokeWidth="1"
          />
          {/* Chest */}
          <rect
            x="35"
            y="28"
            width="26"
            height="18"
            rx="7"
            fill={getIntensityFill(intensity.chest)}
            stroke={outlineColor}
            strokeWidth="1"
          />
          {/* Core / Abs */}
          <rect
            x="37"
            y="48"
            width="22"
            height="24"
            rx="7"
            fill={getIntensityFill(intensity.core)}
            stroke={outlineColor}
            strokeWidth="1"
          />
          {/* Biceps (Arms) */}
          <rect
            x="22"
            y="43"
            width="10"
            height="25"
            rx="5"
            fill={getIntensityFill(intensity.biceps)}
            stroke={outlineColor}
            strokeWidth="1"
          />
          <rect
            x="64"
            y="43"
            width="10"
            height="25"
            rx="5"
            fill={getIntensityFill(intensity.biceps)}
            stroke={outlineColor}
            strokeWidth="1"
          />
          {/* Quads */}
          <rect
            x="34"
            y="74"
            width="12.5"
            height="32"
            rx="6"
            fill={getIntensityFill(intensity.quads)}
            stroke={outlineColor}
            strokeWidth="1"
          />
          <rect
            x="49.5"
            y="74"
            width="12.5"
            height="32"
            rx="6"
            fill={getIntensityFill(intensity.quads)}
            stroke={outlineColor}
            strokeWidth="1"
          />
          {/* Front Lower Legs */}
          <rect
            x="35.5"
            y="108"
            width="9.5"
            height="22"
            rx="4.5"
            fill={getIntensityFill(intensity.calves)}
            stroke={outlineColor}
            strokeWidth="1"
          />
          <rect
            x="51"
            y="108"
            width="9.5"
            height="22"
            rx="4.5"
            fill={getIntensityFill(intensity.calves)}
            stroke={outlineColor}
            strokeWidth="1"
          />
        </g>

        {/* BACK SILHOUETTE (Right half: x 105..200) */}
        <g>
          {/* Head */}
          <circle
            cx="152"
            cy="14"
            r="9.5"
            fill={bodyBaseFill}
            stroke={outlineColor}
            strokeWidth="1"
          />
          {/* Rear Shoulders */}
          <rect
            x="128"
            y="27"
            width="12"
            height="14"
            rx="6"
            fill={getIntensityFill(intensity.shoulders)}
            stroke={outlineColor}
            strokeWidth="1"
          />
          <rect
            x="164"
            y="27"
            width="12"
            height="14"
            rx="6"
            fill={getIntensityFill(intensity.shoulders)}
            stroke={outlineColor}
            strokeWidth="1"
          />
          {/* Upper & Mid Back */}
          <rect
            x="138"
            y="28"
            width="28"
            height="33"
            rx="8"
            fill={getIntensityFill(intensity.back)}
            stroke={outlineColor}
            strokeWidth="1"
          />
          {/* Triceps */}
          <rect
            x="126"
            y="43"
            width="10"
            height="25"
            rx="5"
            fill={getIntensityFill(intensity.triceps)}
            stroke={outlineColor}
            strokeWidth="1"
          />
          <rect
            x="168"
            y="43"
            width="10"
            height="25"
            rx="5"
            fill={getIntensityFill(intensity.triceps)}
            stroke={outlineColor}
            strokeWidth="1"
          />
          {/* Glutes */}
          <rect
            x="138"
            y="63"
            width="28"
            height="16"
            rx="7"
            fill={getIntensityFill(intensity.glutes)}
            stroke={outlineColor}
            strokeWidth="1"
          />
          {/* Hamstrings */}
          <rect
            x="138"
            y="81"
            width="12.5"
            height="26"
            rx="6"
            fill={getIntensityFill(intensity.hamstrings)}
            stroke={outlineColor}
            strokeWidth="1"
          />
          <rect
            x="153.5"
            y="81"
            width="12.5"
            height="26"
            rx="6"
            fill={getIntensityFill(intensity.hamstrings)}
            stroke={outlineColor}
            strokeWidth="1"
          />
          {/* Calves */}
          <rect
            x="139.5"
            y="109"
            width="9.5"
            height="21"
            rx="4.5"
            fill={getIntensityFill(intensity.calves)}
            stroke={outlineColor}
            strokeWidth="1"
          />
          <rect
            x="155"
            y="109"
            width="9.5"
            height="21"
            rx="4.5"
            fill={getIntensityFill(intensity.calves)}
            stroke={outlineColor}
            strokeWidth="1"
          />
        </g>
      </svg>

      {!compact && (
        <div className="mt-1.5 flex w-full max-w-[196px] justify-around text-[11px] font-semibold tracking-wide text-[var(--ink-muted)]">
          <span>Front</span>
          <span>Back</span>
        </div>
      )}
    </div>
  );
});

MuscleHeatmap.displayName = 'MuscleHeatmap';
