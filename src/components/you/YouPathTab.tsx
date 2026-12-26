import React, { useMemo, useState } from 'react';
import {
  Camera,
  Check,
  ChevronRight,
  Flag,
  Palette,
  Plus,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  LocalProgressPhoto,
  SeasonThemeId,
  SupportedLanguageCode,
  UserProfile,
  WorkoutCheckpoint,
} from '../../contracts/types';
import { LANGUAGE_OPTIONS, getCopy, normalizeLanguageCode } from '../../lib/i18n';
import { computeDaysOut, computeSCurveNodes } from '../../lib/workoutLogic';
import { LarchLogo } from '../common/LarchLogo';

export interface YouPathTabProps {
  profile: UserProfile;
  checkpoints: WorkoutCheckpoint[];
  photos: LocalProgressPhoto[];
  onTapToday: () => void;
  onTapPastNode: (checkpointId: string) => void;
  onOpenStage2: () => void;
  onOpenSettings: () => void;
  onOpenJourney: () => void;
  onQuickLanguageChange?: (code: SupportedLanguageCode) => void;
  terrainMotif?: string;
}

const DEFAULT_WINDOW_SIZE = 30;
const SVG_WIDTH = 350;
const STEP_Y = 104;

function formatShortDate(dateISO: string): string {
  const parts = dateISO.split('-');
  if (parts.length !== 3) return dateISO;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const d = new Date(year, month, day);
  if (Number.isNaN(d.getTime())) return dateISO;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getWeeklyDone(checkpoints: WorkoutCheckpoint[]): number {
  const now = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  return checkpoints.filter((cp) => now - cp.createdAt <= sevenDaysMs).length;
}

function motifFromTheme(themeId: SeasonThemeId): string {
  switch (themeId) {
    case 'spring':
      return 'leaf_sprig_minimal';
    case 'summer':
      return 'sun_arc_minimal';
    case 'autumn':
      return 'drifting_leaf_minimal';
    case 'festive':
      return 'diya_sparkle_minimal';
    default:
      return 'pine_snow_minimal';
  }
}

function buildCubicPath(points: Array<{ x: number; y: number }>): string {
  if (points.length < 2) return '';
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const midY = (prev.y + curr.y) / 2;
    d += ` C ${prev.x} ${midY}, ${curr.x} ${midY}, ${curr.x} ${curr.y}`;
  }
  return d;
}

const SeasonalTerrainDecor: React.FC<{ motif: string; height: number }> = React.memo(
  ({ motif, height }) => {
  const rows = Math.max(2, Math.floor(height / 190));

  return (
    <g style={{ opacity: 0.16, color: 'var(--brand-primary)' }} aria-hidden="true">
      {Array.from({ length: rows }, (_, idx) => {
        const y = 95 + idx * 190;
        const leftSide = idx % 2 === 0;
        const x = leftSide ? 36 : 302;

        if (motif === 'leaf_sprig_minimal') {
          return (
            <g key={idx} transform={`translate(${x - 16}, ${y - 16})`}>
              <path
                d="M16 30C16 18 22 8 30 4C20 4 10 10 8 22"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M14 22C8 18 4 14 2 8"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          );
        }

        if (motif === 'sun_arc_minimal') {
          return (
            <g key={idx} transform={`translate(${x - 18}, ${y - 18})`}>
              <circle cx="18" cy="18" r="10" stroke="currentColor" strokeWidth="1.8" fill="none" />
              <path
                d="M18 2V5M18 31V34M2 18H5M31 18H34M7 7L9.5 9.5M26.5 26.5L29 29"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </g>
          );
        }

        if (motif === 'drifting_leaf_minimal') {
          return (
            <g key={idx} transform={`translate(${x - 16}, ${y - 16})`}>
              <path
                d="M6 26C12 10 20 6 28 6C26 18 18 26 6 26Z"
                stroke="currentColor"
                strokeWidth="1.8"
                fill="none"
              />
              <path d="M6 26L22 12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </g>
          );
        }

        if (motif === 'diya_sparkle_minimal') {
          return (
            <g key={idx} transform={`translate(${x - 16}, ${y - 16})`}>
              <path
                d="M16 4L18.5 13.5L28 16L18.5 18.5L16 28L13.5 18.5L4 16L13.5 13.5L16 4Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
                fill="none"
              />
            </g>
          );
        }

        // Default winter_christmas pine_snow_minimal
        return (
          <g key={idx} transform={`translate(${x - 16}, ${y - 18})`}>
            <path
              d="M16 3L25 15H7L16 3Z"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
              fill="none"
            />
            <path
              d="M16 12L28 26H4L16 12Z"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
              fill="none"
            />
            <line x1="16" y1="26" x2="16" y2="33" stroke="currentColor" strokeWidth="1.8" />
            <circle cx="30" cy="7" r="1.8" fill="currentColor" />
            <circle cx="3" cy="11" r="1.5" fill="currentColor" />
          </g>
        );
      })}
    </g>
  );
});

SeasonalTerrainDecor.displayName = 'SeasonalTerrainDecor';

export const YouPathTab: React.FC<YouPathTabProps> = ({
  profile,
  checkpoints,
  photos,
  onTapToday,
  onTapPastNode,
  onOpenStage2,
  onOpenSettings,
  onOpenJourney,
  onQuickLanguageChange,
  terrainMotif,
}) => {
  const [stage2Dismissed, setStage2Dismissed] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(DEFAULT_WINDOW_SIZE);
  const activeLanguage = normalizeLanguageCode(profile.voiceLanguage);
  const copy = getCopy(activeLanguage);

  const sortedCheckpoints = useMemo(
    () => [...checkpoints].sort((a, b) => b.checkpointNumber - a.checkpointNumber),
    [checkpoints],
  );

  const photoCheckpointIds = useMemo(() => {
    const ids = new Set<string>();
    for (const p of photos) {
      if (p.checkpointId) ids.add(p.checkpointId);
    }
    return ids;
  }, [photos]);

  const weeklyDone = useMemo(() => getWeeklyDone(checkpoints), [checkpoints]);
  const daysOut = profile.activeEventPrep
    ? computeDaysOut(profile.activeEventPrep.targetDateISO)
    : null;

  const visibleCheckpoints = sortedCheckpoints.slice(0, visibleLimit);
  const hasEarlier = sortedCheckpoints.length > visibleLimit;

  // Node 0 = Today's Glowing Node, Nodes 1..k = visible completed checkpoints
  const totalMapNodes = 1 + visibleCheckpoints.length;
  const coords = useMemo(
    () => computeSCurveNodes(Math.max(2, totalMapNodes), SVG_WIDTH, STEP_Y),
    [totalMapNodes],
  );

  const activeCoords = useMemo(() => coords.slice(0, totalMapNodes), [coords, totalMapNodes]);
  const svgHeight = Math.max(300, totalMapNodes * STEP_Y + 96);
  const resolvedMotif = terrainMotif ?? motifFromTheme(profile.activeThemeId);

  const todayPoint = activeCoords[0] ?? { index: 0, x: SVG_WIDTH / 2, y: 64 };
  const completedPoints = useMemo(() => activeCoords.slice(1), [activeCoords]);
  const completedCurveD = useMemo(() => buildCubicPath(completedPoints), [completedPoints]);
  const todayConnectorD = useMemo(
    () => (completedPoints.length > 0 ? buildCubicPath([todayPoint, completedPoints[0]]) : ''),
    [todayPoint, completedPoints],
  );

  return (
    <div className="flex flex-col px-4 pt-4 pb-6">
      {/* Compact Header */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <LarchLogo size={24} showWordmark={false} />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-[18px] leading-snug font-bold tracking-[-0.02em] text-[var(--ink-primary)]">
              {copy.hiPrefix}, {profile.name}
            </h1>
            <p className="num-tabular text-[11.5px] leading-snug font-semibold text-[var(--ink-muted)]">
              {weeklyDone}/{profile.weeklyRhythm} {copy.thisWeekLabel} · {checkpoints.length}{' '}
              {copy.checkpointsLabel}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <div className="relative inline-flex h-11 items-center">
            <select
              aria-label="App language"
              value={activeLanguage}
              onChange={(event) =>
                onQuickLanguageChange?.(event.target.value as SupportedLanguageCode)
              }
              style={{ WebkitAppearance: 'none', appearance: 'none', backgroundImage: 'none' }}
              className="h-11 max-w-[88px] cursor-pointer appearance-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] py-0 pr-6 pl-2.5 text-[11.5px] leading-[42px] font-bold text-[var(--ink-primary)] focus:border-[var(--brand-primary)]"
            >
              {LANGUAGE_OPTIONS.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.nativeLabel}
                </option>
              ))}
            </select>
            <svg
              aria-hidden="true"
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              className="pointer-events-none absolute right-2.5 text-[var(--ink-muted)]"
            >
              <path
                d="M3 4.5L6 7.5L9 4.5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <button
            type="button"
            aria-label="Seasonal themes"
            onClick={onOpenSettings}
            className="larch-flow-btn flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--brand-primary)]"
          >
            <Palette size={19} strokeWidth={2.1} />
          </button>
          <button
            type="button"
            aria-label="Settings"
            onClick={onOpenSettings}
            className="larch-flow-btn flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--ink-primary)]"
          >
            <Settings size={19} strokeWidth={2.1} />
          </button>
        </div>
      </header>

      {/* Non-blocking Stage 2 Endowed-Progress Card */}
      {!profile.stage2Completed && !stage2Dismissed && (
        <div
          className="mt-4 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 text-[11.5px] font-extrabold tracking-[0.04em] uppercase"
                style={{
                  color: 'var(--state-success-ink)',
                }}
              >
                <Check size={13} strokeWidth={2.8} />
                1 of 2 ready
              </span>
            </div>
            <button
              type="button"
              aria-label="Dismiss personalization card"
              onClick={() => setStage2Dismissed(true)}
              className="-mt-1.5 -mr-1.5 flex h-11 w-11 items-center justify-center rounded-full text-[var(--ink-muted)]"
            >
              <X size={16} />
            </button>
          </div>

          <h2 className="mt-1 font-display text-[17px] font-bold tracking-[-0.02em] text-[var(--ink-primary)]">
            Let&apos;s know YOU better
          </h2>
          <p className="mt-0.5 text-[13px] font-medium text-[var(--ink-muted)]">
            Share your split, voice language, and any event we are prepping for.
          </p>

          <button
            type="button"
            onClick={onOpenStage2}
            className="larch-flow-btn mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-4 text-[13px] font-bold text-[var(--brand-primary-ink)]"
          >
            Personalize
            <ChevronRight size={15} strokeWidth={2.4} />
          </button>
        </div>
      )}

      {/* Active Event Prep Subtle Banner */}
      {profile.activeEventPrep && daysOut !== null && (
        <button
          type="button"
          onClick={onOpenJourney}
          className="larch-flow-btn mt-3.5 flex min-h-[52px] w-full items-center justify-between gap-3 rounded-[16px] border px-4 py-2.5 text-left"
          style={{
            backgroundColor: 'var(--brand-accent-soft)',
            borderColor: 'color-mix(in srgb, var(--brand-accent) 28%, transparent)',
          }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Flag size={16} strokeWidth={2.3} style={{ color: 'var(--brand-accent)' }} />
            <span className="truncate text-[13px] font-bold text-[var(--ink-primary)]">
              {profile.activeEventPrep.name} ·{' '}
              <span className="num-tabular" style={{ color: 'var(--brand-accent)' }}>
                {daysOut} days out
              </span>
            </span>
          </div>
          <ChevronRight size={16} className="shrink-0 text-[var(--ink-muted)]" />
        </button>
      )}

      {/* Scrollable S-Curve Checkpoint Map */}
      <section
        aria-label="Your checkpoint path"
        className="relative mt-5 flex flex-col items-center rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-2 py-5"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div
          className="relative w-full max-w-[350px]"
          style={{ height: `${svgHeight}px` }}
        >
          {/* SVG Path + Subtle Seasonal Terrain */}
          <svg
            width="100%"
            height={svgHeight}
            viewBox={`0 0 ${SVG_WIDTH} ${svgHeight}`}
            fill="none"
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
          >
            <SeasonalTerrainDecor motif={resolvedMotif} height={svgHeight} />

            {/* Connector from Today to latest completed checkpoint */}
            {todayConnectorD && (
              <path
                d={todayConnectorD}
                stroke="var(--path-track)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray="10 10"
              />
            )}

            {/* Completed checkpoint trail */}
            {completedCurveD && (
              <path
                d={completedCurveD}
                stroke="var(--brand-primary)"
                strokeWidth="8"
                strokeLinecap="round"
              />
            )}
          </svg>

          {/* Today's Glowing Node */}
          <div
            className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
            style={{
              left: `${(todayPoint.x / SVG_WIDTH) * 100}%`,
              top: `${todayPoint.y}px`,
            }}
          >
            <span
              className="mb-1.5 whitespace-nowrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--brand-primary)]"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              {copy.todayTapToLog}
            </span>

            <div className="relative flex items-center justify-center">
              <span
                aria-hidden="true"
                className="larch-today-halo pointer-events-none absolute h-16 w-16 rounded-full"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              />
              <button
                type="button"
                aria-label="Today: Tap to log workout"
                onClick={onTapToday}
                className="larch-flow-btn relative flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-white bg-[var(--brand-primary)] text-[var(--brand-primary-ink)]"
                style={{ boxShadow: '0 8px 22px rgba(26, 25, 24, 0.14)' }}
              >
                <Plus size={28} strokeWidth={2.6} />
              </button>
            </div>
          </div>

          {/* Past Completed Checkpoint Nodes */}
          {visibleCheckpoints.map((checkpoint, idx) => {
            const pt = completedPoints[idx];
            if (!pt) return null;

            const hasPhoto =
              Boolean(checkpoint.localPhotoId) || photoCheckpointIds.has(checkpoint.id);
            const isEventMilestone = Boolean(checkpoint.eventPrepId || checkpoint.eventPrepLabel);

            return (
              <div
                key={checkpoint.id}
                className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                style={{
                  left: `${(pt.x / SVG_WIDTH) * 100}%`,
                  top: `${pt.y}px`,
                }}
              >
                <div className="relative">
                  <button
                    type="button"
                    aria-label={`Checkpoint #${checkpoint.checkpointNumber} - ${checkpoint.title}`}
                    onClick={() => onTapPastNode(checkpoint.id)}
                    className="larch-flow-btn flex h-14 w-14 items-center justify-center rounded-full border-[3px] transition-transform"
                    style={{
                      backgroundColor: isEventMilestone
                        ? 'var(--brand-accent-soft)'
                        : 'var(--brand-primary)',
                      borderColor: isEventMilestone ? 'var(--brand-accent)' : '#FFFFFF',
                      color: isEventMilestone
                        ? 'var(--brand-accent)'
                        : 'var(--brand-primary-ink)',
                      boxShadow: 'var(--shadow-card)',
                    }}
                  >
                    {isEventMilestone ? (
                      <Flag size={22} strokeWidth={2.4} />
                    ) : (
                      <Check size={24} strokeWidth={2.8} />
                    )}
                  </button>

                  {hasPhoto && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white"
                      style={{
                        backgroundColor: 'var(--brand-accent)',
                        color: 'var(--brand-accent-ink)',
                      }}
                    >
                      <Camera size={10} strokeWidth={2.6} />
                    </span>
                  )}
                </div>

                <span
                  className="mt-1.5 max-w-[144px] truncate rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink-primary)]"
                  style={{ boxShadow: 'var(--shadow-card)' }}
                >
                  {formatShortDate(checkpoint.dateISO)} · {checkpoint.title}
                </span>
              </div>
            );
          })}

          {/* Empty Day-1 Grounding Cue */}
          {visibleCheckpoints.length === 0 && (
            <div
              className="absolute right-4 bottom-6 left-4 flex flex-col items-center rounded-[16px] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-4 text-center"
            >
              <Sparkles size={18} className="text-[var(--brand-primary)]" />
              <p className="mt-1.5 font-display text-[14px] font-bold text-[var(--ink-primary)]">
                Checkpoint 1 starts whenever we are ready.
              </p>
              <p className="mt-0.5 text-[12px] font-medium text-[var(--ink-muted)]">
                Tap Today above to log by voice or manual tap.
              </p>
            </div>
          )}
        </div>

        {/* Show Earlier Pagination Trigger (DOM ceiling safety) */}
        {hasEarlier && (
          <button
            type="button"
            onClick={() => setVisibleLimit((prev) => prev + 30)}
            className="larch-flow-btn mt-2 min-h-[44px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 text-[13px] font-bold text-[var(--ink-primary)]"
          >
            Show earlier checkpoints ({sortedCheckpoints.length - visibleLimit} more)
          </button>
        )}
      </section>
    </div>
  );
};
