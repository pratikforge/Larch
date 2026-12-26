import React, { useMemo } from 'react';
import type {
  BodyDiagramGender,
  MuscleGroup,
  MuscleIntensityMap,
  MuscleMapMode,
} from '../../contracts/types';
import { getBodyPaths } from '../../data/bodyMapPaths';

export interface MuscleHeatmapProps {
  intensity: MuscleIntensityMap;
  mode?: MuscleMapMode;
  gender?: BodyDiagramGender;
  compact?: boolean;
  size?: 'compact' | 'default' | 'lg';
  selectedMuscle?: MuscleGroup | 'all';
  onSelectMuscle?: (muscle: MuscleGroup) => void;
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

function getModeFill(level: 0 | 1 | 2 | 3, mode: MuscleMapMode): string {
  if (level === 0) return 'color-mix(in srgb, var(--ink-muted) 14%, var(--bg-surface))';
  if (mode === 'fatigue') {
    if (level === 1) return 'color-mix(in srgb, var(--brand-accent) 30%, var(--bg-surface-alt))';
    if (level === 2) return 'color-mix(in srgb, var(--brand-accent) 64%, var(--bg-surface-alt))';
    return 'var(--brand-accent)';
  }
  if (mode === 'strength') {
    if (level === 1) return 'color-mix(in srgb, var(--brand-primary) 38%, var(--bg-surface-alt))';
    if (level === 2) return 'color-mix(in srgb, var(--brand-primary) 74%, #E5A932)';
    return 'var(--brand-primary)';
  }
  if (level === 1) return 'color-mix(in srgb, var(--brand-primary) 34%, var(--bg-surface-alt))';
  if (level === 2) return 'color-mix(in srgb, var(--brand-primary) 68%, var(--bg-surface-alt))';
  return 'var(--brand-primary)';
}

export const MuscleHeatmap: React.FC<MuscleHeatmapProps> = React.memo(
  ({
    intensity,
    mode = 'volume',
    gender = 'male',
    compact = false,
    size,
    selectedMuscle = 'all',
    onSelectMuscle,
    className = '',
  }) => {
    const bodyData = useMemo(() => getBodyPaths(gender), [gender]);
    const resolvedSize = size ?? (compact ? 'compact' : 'default');
    const isCompact = resolvedSize === 'compact';

    const ariaLabel = useMemo(() => {
      const workedMuscles = (Object.keys(intensity) as MuscleGroup[])
        .filter((group) => intensity[group] > 0)
        .sort((a, b) => intensity[b] - intensity[a])
        .map((group) => MUSCLE_LABELS[group]);

      return workedMuscles.length > 0
        ? `Anatomical muscle heatmap (${mode}) highlighting ${workedMuscles.join(', ')}`
        : `Anatomical muscle heatmap (${mode}) with no muscles highlighted`;
    }, [intensity, mode]);

    const figureHeight = resolvedSize === 'compact' ? 76 : resolvedSize === 'lg' ? 286 : 196;
    const figureWidth = resolvedSize === 'compact' ? 44 : resolvedSize === 'lg' ? 164 : 112;
    const outlineStroke = 'color-mix(in srgb, var(--ink-primary) 26%, transparent)';
    const neutralBodyFill = 'color-mix(in srgb, var(--ink-muted) 11%, var(--bg-surface))';
    const interactive = typeof onSelectMuscle === 'function';

    const renderSide = (
      side: 'front' | 'back',
      regions: readonly { slug: string; group: MuscleGroup | 'body'; paths: readonly string[] }[],
      viewBox: string,
    ) => (
      <div className="flex flex-col items-center">
        <svg
          width={figureWidth}
          height={figureHeight}
          viewBox={viewBox}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="select-none"
        >
          {regions.map((region) => {
            const isMuscle = region.group !== 'body';
            const group = region.group as MuscleGroup;
            const level = isMuscle ? intensity[group] : 0;
            const isSelected = isMuscle && selectedMuscle === group;
            const fill = isMuscle ? getModeFill(level, mode) : neutralBodyFill;

            return (
              <g
                key={`${side}-${region.slug}`}
                onClick={interactive && isMuscle ? () => onSelectMuscle(group) : undefined}
                style={{
                  cursor: interactive && isMuscle ? 'pointer' : 'default',
                  transition: 'opacity 150ms ease',
                  opacity:
                    selectedMuscle !== 'all' && isMuscle && !isSelected ? 0.42 : 1,
                }}
              >
                {region.paths.map((d, idx) => (
                  <path
                    key={idx}
                    d={d}
                    fill={fill}
                    stroke={isSelected ? 'var(--ink-primary)' : outlineStroke}
                    strokeWidth={isSelected ? 10 : 4}
                    strokeLinejoin="round"
                  />
                ))}
              </g>
            );
          })}
        </svg>
        {!isCompact && (
          <span className="mt-2 text-[11.5px] font-bold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
            {side === 'front' ? 'Front' : 'Back'}
          </span>
        )}
      </div>
    );

    return (
      <div
        role="img"
        aria-label={ariaLabel}
        className={`inline-flex items-center justify-center ${
          isCompact ? 'gap-2' : resolvedSize === 'lg' ? 'gap-10' : 'gap-6'
        } ${className}`}
      >
        {renderSide('front', bodyData.front, bodyData.viewBox.front)}
        {renderSide('back', bodyData.back, bodyData.viewBox.back)}
      </div>
    );
  },
);

MuscleHeatmap.displayName = 'MuscleHeatmap';
