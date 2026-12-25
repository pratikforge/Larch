import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Calculator,
  Camera,
  Flag,
  Images,
  Loader2,
  Lock,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  ALL_MUSCLE_GROUPS,
  type BodyDiagramGender,
  type CoworkPlanResponse,
  type CoworkPlannedSession,
  type JourneyWrapResponse,
  type LocalProgressPhoto,
  type MuscleGroup,
  type MuscleMapMode,
  type UserProfile,
  type WorkoutCheckpoint,
} from '../../contracts/types';
import { getCopy, normalizeLanguageCode } from '../../lib/i18n';
import {
  WEEKLY_MUSCLE_TARGETS,
  calculateBarbellPlates,
  computeActivityHeatmap,
  computeExerciseHistoryStats,
  computeMuscleAnalytics,
  estimateEpley1RM,
} from '../../lib/proLifter';
import { fetchCoworkWeeklyPlan, fetchJourneyWrap } from '../../lib/sarvamClient';
import { computeDaysOut, computeTotalVolume } from '../../lib/workoutLogic';
import { MuscleHeatmap } from '../common/MuscleHeatmap';

export interface StatsTabProps {
  profile: UserProfile;
  checkpoints: WorkoutCheckpoint[];
  photos: LocalProgressPhoto[];
  onAddPhoto: (file: File) => Promise<void>;
  onDeletePhoto: (photoId: string) => Promise<void>;
  onSeedDemoPhotos: () => Promise<void>;
  onCreateStory: (checkpointId: string) => void;
  onOpenStage2: () => void;
  onLoadCoworkSession: (session: CoworkPlannedSession) => void;
}

type StatsSubTab = 'overview' | 'muscles' | 'lifts' | 'vault';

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

function formatVolumeLabel(kgTotal: number): string {
  if (kgTotal >= 10_000) {
    return `${(kgTotal / 1000).toFixed(1)} t`;
  }
  return `${kgTotal.toLocaleString()} kg`;
}

function getHeatmapCellColor(level: 0 | 1 | 2 | 3): string {
  if (level === 0) return 'var(--bg-surface)';
  if (level === 1) return 'color-mix(in srgb, var(--brand-primary) 28%, var(--bg-surface-alt))';
  if (level === 2) return 'color-mix(in srgb, var(--brand-primary) 62%, var(--bg-surface-alt))';
  return 'var(--brand-primary)';
}

function getRirDotColor(rir?: number): string {
  if (typeof rir !== 'number') return 'var(--brand-primary)';
  if (rir <= 1) return 'var(--brand-accent)';
  if (rir <= 2.5) return 'var(--brand-primary)';
  return '#4C8B6E';
}

export const StatsTab: React.FC<StatsTabProps> = ({
  profile,
  checkpoints,
  photos,
  onAddPhoto,
  onDeletePhoto,
  onSeedDemoPhotos,
  onCreateStory,
  onOpenStage2,
  onLoadCoworkSession,
}) => {
  const activeLanguage = normalizeLanguageCode(profile.voiceLanguage);
  const copy = getCopy(activeLanguage);

  const [subTab, setSubTab] = useState<StatsSubTab>('overview');
  const [muscleMode, setMuscleMode] = useState<MuscleMapMode>('volume');
  const [diagramGender, setDiagramGender] = useState<BodyDiagramGender>(
    profile.bodyDiagramGender ?? 'male',
  );
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'all'>('all');
  const [hoveredDay, setHoveredDay] = useState<{ dateISO: string; label: string } | null>(null);

  const [wrapData, setWrapData] = useState<JourneyWrapResponse | null>(null);
  const [wrapLoading, setWrapLoading] = useState(false);
  const [coworkData, setCoworkData] = useState<CoworkPlanResponse | null>(null);
  const [coworkLoading, setCoworkLoading] = useState(false);

  const exerciseNames = useMemo(() => {
    const counts = new Map<string, number>();
    for (const cp of checkpoints) {
      for (const ex of cp.exercises) {
        counts.set(ex.name, (counts.get(ex.name) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
  }, [checkpoints]);

  const [selectedExercise, setSelectedExercise] = useState<string>('');
  const effectiveExercise = selectedExercise || exerciseNames[0] || '';
  const [calcKg, setCalcKg] = useState<string>('60');
  const [calcReps, setCalcReps] = useState<string>('8');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [sliderPct, setSliderPct] = useState(50);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);

  const weeklyDone = useMemo(() => {
    const sevenDaysAgo = Date.now() - 7 * 86_400_000;
    const recent = checkpoints.filter((cp) => cp.createdAt >= sevenDaysAgo).length;
    return Math.min(profile.weeklyRhythm, recent);
  }, [checkpoints, profile.weeklyRhythm]);

  const totalVolumeKg = useMemo(
    () => checkpoints.reduce((sum, cp) => sum + computeTotalVolume(cp.exercises), 0),
    [checkpoints],
  );

  const daysOut = profile.activeEventPrep
    ? computeDaysOut(profile.activeEventPrep.targetDateISO)
    : null;

  const heatmapCells = useMemo(
    () => computeActivityHeatmap(checkpoints, 112),
    [checkpoints],
  );

  const muscleAnalytics = useMemo(
    () => computeMuscleAnalytics(checkpoints),
    [checkpoints],
  );

  const activeMuscleIntensity =
    muscleMode === 'volume'
      ? muscleAnalytics.volumeIntensity
      : muscleMode === 'fatigue'
        ? muscleAnalytics.fatigueIntensity
        : muscleAnalytics.strengthIntensity;

  const topMuscles = useMemo<MuscleGroup[]>(() => {
    const ranked = ALL_MUSCLE_GROUPS.slice().sort(
      (a, b) => muscleAnalytics.weeklySets[b] - muscleAnalytics.weeklySets[a],
    );
    return ranked.slice(0, 3);
  }, [muscleAnalytics.weeklySets]);

  const weeksActiveLast4 = useMemo(() => {
    const now = Date.now();
    const weekBuckets = new Set<number>();
    for (const cp of checkpoints) {
      const diffDays = (now - cp.createdAt) / 86_400_000;
      if (diffDays >= 0 && diffDays < 28) {
        weekBuckets.add(Math.floor(diffDays / 7));
      }
    }
    return Math.min(4, weekBuckets.size);
  }, [checkpoints]);

  const trainedMajorMusclesCount =
    ALL_MUSCLE_GROUPS.length - muscleAnalytics.untrainedThisWeek.length;

  const exerciseStats = useMemo(
    () =>
      effectiveExercise
        ? computeExerciseHistoryStats(checkpoints, effectiveExercise)
        : null,
    [checkpoints, effectiveExercise],
  );

  const parsedCalcKg = Number.parseFloat(calcKg);
  const parsedCalcReps = Number.parseInt(calcReps, 10);
  const quickE1rm = estimateEpley1RM(
    Number.isFinite(parsedCalcKg) ? parsedCalcKg : 0,
    Number.isFinite(parsedCalcReps) ? parsedCalcReps : 0,
  );
  const quickPlates = useMemo(
    () =>
      calculateBarbellPlates(
        Number.isFinite(parsedCalcKg) ? parsedCalcKg : 0,
        profile.equipmentProfile?.barWeightKg ?? 20,
        profile.equipmentProfile?.availablePlatesKg,
      ),
    [parsedCalcKg, profile.equipmentProfile],
  );

  const sortedPhotos = useMemo(
    () => [...photos].sort((a, b) => a.createdAt - b.createdAt),
    [photos],
  );
  const beforePhoto = sortedPhotos[0];
  const afterPhoto = sortedPhotos[sortedPhotos.length - 1];
  const latestCheckpoint = checkpoints[checkpoints.length - 1];

  const handleGenerateWrap = async () => {
    setWrapLoading(true);
    try {
      const res = await fetchJourneyWrap({
        userName: profile.name,
        totalCheckpoints: checkpoints.length,
        weeklyDone,
        weeklyRhythm: profile.weeklyRhythm,
        topMuscles,
        eventPrepName: profile.activeEventPrep?.name,
        daysOut: daysOut ?? undefined,
        languageCode: activeLanguage,
      });
      setWrapData(res);
    } finally {
      setWrapLoading(false);
    }
  };

  const handleAskCowork = async () => {
    setCoworkLoading(true);
    try {
      const res = await fetchCoworkWeeklyPlan({
        userName: profile.name,
        totalCheckpoints: checkpoints.length,
        weeklyDone,
        weeklyRhythm: profile.weeklyRhythm,
        topMuscles,
        eventPrepName: profile.activeEventPrep?.name,
        daysOut: daysOut ?? undefined,
        languageCode: activeLanguage,
      });
      setCoworkData(res);
    } finally {
      setCoworkLoading(false);
    }
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      await onAddPhoto(file);
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSeedDemo = async () => {
    setSeedingDemo(true);
    try {
      await onSeedDemoPhotos();
    } finally {
      setSeedingDemo(false);
    }
  };

  const chartPoints = useMemo(() => {
    const series = exerciseStats?.e1rmSeries ?? [];
    if (series.length === 0) return null;
    const width = 560;
    const height = 210;
    const padL = 42;
    const padR = 20;
    const padT = 18;
    const padB = 34;

    const values = series.map((s) => s.e1rm);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const minVal = Math.max(0, Math.floor((rawMin - 5) / 5) * 5);
    const maxVal = Math.max(minVal + 10, Math.ceil((rawMax + 5) / 5) * 5);
    const spanX = width - padL - padR;
    const spanY = height - padT - padB;

    const coords = series.map((pt, idx) => {
      const x =
        series.length === 1
          ? padL + spanX / 2
          : padL + (idx / (series.length - 1)) * spanX;
      const y = padT + spanY - ((pt.e1rm - minVal) / (maxVal - minVal)) * spanY;
      return { ...pt, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
    });

    const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');
    const yTicks = [minVal, Math.round((minVal + maxVal) / 2), maxVal];
    return { width, height, padL, padR, padT, padB, coords, polyline, yTicks };
  }, [exerciseStats]);

  return (
    <div className="flex flex-col gap-5 px-4 pt-6 pb-8">
      {/* Header + Sticky Sub-Nav Pills */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
            Analytics &amp; Reflection
          </p>
          <h1 className="mt-0.5 font-display text-[24px] leading-tight font-extrabold tracking-[-0.025em] text-[var(--ink-primary)]">
            {profile.name}&apos;s Training Stats
          </h1>
        </div>

        <div
          role="tablist"
          aria-label="Stats sections"
          className="sticky top-2 z-20 flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white/92 p-1 shadow-[var(--shadow-card)] backdrop-blur-md"
        >
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'muscles', label: 'Muscles' },
              { id: 'lifts', label: 'Lifts' },
              { id: 'vault', label: 'Vault' },
            ] as const
          ).map((item) => {
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(item.id)}
                className="min-h-[40px] rounded-full px-3.5 text-[13px] font-bold transition-colors"
                style={{
                  backgroundColor: active ? 'var(--brand-primary)' : 'transparent',
                  color: active ? 'var(--brand-primary-ink)' : 'var(--ink-muted)',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* SUB-TAB 1: OVERVIEW */}
      {subTab === 'overview' && (
        <div className="flex flex-col gap-5">
          {/* 4 KPI Tiles */}
          <section
            aria-label="Key metrics"
            className="grid grid-cols-2 gap-3 lg:grid-cols-4"
          >
            <div className="larch-snow-cap rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4 shadow-[var(--shadow-card)]">
              <p className="text-[11px] font-bold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
                Checkpoints
              </p>
              <p className="num-tabular mt-1.5 font-display text-[28px] leading-none font-extrabold text-[var(--ink-primary)]">
                {checkpoints.length}
              </p>
              <p className="mt-1 text-[12px] font-semibold text-[var(--ink-muted)]">
                All-time logged
              </p>
            </div>

            <div className="larch-snow-cap rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4 shadow-[var(--shadow-card)]">
              <p className="text-[11px] font-bold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
                This Week
              </p>
              <p className="num-tabular mt-1.5 font-display text-[28px] leading-none font-extrabold text-[var(--brand-primary)]">
                {weeklyDone}/{profile.weeklyRhythm}
              </p>
              <p className="mt-1 text-[12px] font-semibold text-[var(--ink-muted)]">
                Weekly rhythm
              </p>
            </div>

            <div className="larch-snow-cap rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4 shadow-[var(--shadow-card)]">
              <p className="text-[11px] font-bold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
                Total Lifted
              </p>
              <p className="num-tabular mt-1.5 font-display text-[28px] leading-none font-extrabold text-[var(--ink-primary)]">
                {formatVolumeLabel(totalVolumeKg)}
              </p>
              <p className="mt-1 text-[12px] font-semibold text-[var(--ink-muted)]">
                Private on-device
              </p>
            </div>

            <div className="larch-snow-cap rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4 shadow-[var(--shadow-card)]">
              <p className="text-[11px] font-bold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
                Event Prep
              </p>
              {profile.activeEventPrep && daysOut !== null ? (
                <>
                  <p className="num-tabular mt-1.5 font-display text-[28px] leading-none font-extrabold text-[var(--brand-accent)]">
                    {daysOut}d
                  </p>
                  <p className="mt-1 truncate text-[12px] font-semibold text-[var(--ink-muted)]">
                    {profile.activeEventPrep.name}
                  </p>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onOpenStage2}
                  className="mt-2 inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[var(--brand-primary-soft)] px-3 text-[12px] font-bold text-[var(--brand-primary)]"
                >
                  <Flag size={13} />
                  <span>Set Event</span>
                </button>
              )}
            </div>
          </section>

          {/* Activity Heatmap + Monthly Consistency Challenges */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <section
              aria-label="16-week activity heatmap"
              className="larch-snow-cap rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4 shadow-[var(--shadow-card)] lg:col-span-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
                    16-Week Consistency Grid
                  </h2>
                  <p className="text-[12px] font-medium text-[var(--ink-muted)]">
                    {hoveredDay
                      ? `${hoveredDay.dateISO} · ${hoveredDay.label}`
                      : 'Hover or tap any day to inspect your checkpoints.'}
                  </p>
                </div>
                <div className="flex items-center gap-1 text-[11px] font-semibold text-[var(--ink-muted)]">
                  <span>Rest</span>
                  {([0, 1, 2, 3] as const).map((lvl) => (
                    <span
                      key={lvl}
                      aria-hidden="true"
                      className="h-3 w-3 rounded-[3px]"
                      style={{ backgroundColor: getHeatmapCellColor(lvl) }}
                    />
                  ))}
                  <span>Full</span>
                </div>
              </div>

              <div className="mt-3.5 overflow-x-auto pb-1">
                <div className="inline-grid grid-flow-col grid-rows-7 gap-1.5">
                  {heatmapCells.map((cell) => {
                    const label =
                      cell.count > 0
                        ? `${cell.title ?? 'Checkpoint'} (${cell.count})`
                        : 'Rest day';
                    return (
                      <button
                        key={cell.dateISO}
                        type="button"
                        aria-label={`${cell.dateISO}: ${label}`}
                        onMouseEnter={() => setHoveredDay({ dateISO: cell.dateISO, label })}
                        onFocus={() => setHoveredDay({ dateISO: cell.dateISO, label })}
                        onClick={() => setHoveredDay({ dateISO: cell.dateISO, label })}
                        className="h-3.5 w-3.5 rounded-[4px] transition-transform hover:scale-110 focus-visible:scale-110"
                        style={{ backgroundColor: getHeatmapCellColor(cell.level) }}
                      />
                    );
                  })}
                </div>
              </div>
            </section>

            <section
              aria-label="Monthly consistency challenges"
              className="larch-snow-cap rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4 shadow-[var(--shadow-card)] lg:col-span-5"
            >
              <h2 className="font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
                Monthly Rhythm Goals
              </h2>
              <p className="text-[12px] font-medium text-[var(--ink-muted)]">
                Quiet milestones built around showing up.
              </p>

              <div className="mt-4 flex flex-col gap-3.5">
                {[
                  {
                    label: 'Show up every week',
                    value: weeksActiveLast4,
                    target: 4,
                    unit: 'wks',
                  },
                  {
                    label: 'Train every major muscle',
                    value: trainedMajorMusclesCount,
                    target: 10,
                    unit: 'groups',
                  },
                  {
                    label: 'Hit weekly rhythm',
                    value: weeklyDone,
                    target: profile.weeklyRhythm,
                    unit: 'sessions',
                  },
                ].map((bar) => {
                  const pct = Math.min(100, Math.round((bar.value / Math.max(1, bar.target)) * 100));
                  return (
                    <div key={bar.label}>
                      <div className="flex items-center justify-between text-[12.5px]">
                        <span className="font-bold text-[var(--ink-primary)]">{bar.label}</span>
                        <span className="num-tabular font-bold text-[var(--brand-primary)]">
                          {bar.value} / {bar.target} {bar.unit}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: 'var(--brand-primary)',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Sarvam Token Factory Weekly Wrap + Sarvam Cowork Coach Side-by-Side */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="larch-snow-cap rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4 shadow-[var(--shadow-card)]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-extrabold tracking-[0.06em] text-[var(--brand-primary)] uppercase">
                    Sarvam Token Factory
                  </span>
                  <h2 className="mt-0.5 font-display text-[17px] font-extrabold text-[var(--ink-primary)]">
                    Weekly Consistency Wrap
                  </h2>
                </div>
                <button
                  type="button"
                  disabled={wrapLoading}
                  onClick={() => void handleGenerateWrap()}
                  className="larch-flow-btn flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-4 text-[12.5px] font-bold text-[var(--brand-primary-ink)]"
                >
                  {wrapLoading ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Sparkles size={14} />
                  )}
                  <span>{wrapLoading ? 'Writing...' : wrapData ? 'Refresh Wrap' : 'Generate Wrap'}</span>
                </button>
              </div>

              {wrapData ? (
                <div className="mt-3.5 rounded-[16px] bg-[var(--bg-canvas)] p-3.5">
                  <p className="font-display text-[15px] font-extrabold text-[var(--ink-primary)]">
                    {wrapData.headline}
                  </p>
                  <p className="mt-1.5 text-[13px] leading-relaxed font-medium text-[var(--ink-primary)]">
                    {wrapData.summary}
                  </p>
                  <p className="mt-2 rounded-[10px] bg-[var(--brand-primary-soft)] px-3 py-2 text-[12px] font-bold text-[var(--brand-primary)]">
                    {wrapData.pacingCue}
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-[13px] leading-relaxed font-medium text-[var(--ink-muted)]">
                  Get a calm reflection on your weekly consistency, muscle focus, and pacing without pressure.
                </p>
              )}
            </section>

            <section className="larch-snow-cap rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4 shadow-[var(--shadow-card)]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-extrabold tracking-[0.06em] text-[var(--brand-primary)] uppercase">
                    Sarvam Cowork
                  </span>
                  <h2 className="mt-0.5 font-display text-[17px] font-extrabold text-[var(--ink-primary)]">
                    Weekly Cowork Coach
                  </h2>
                </div>
                <button
                  type="button"
                  disabled={coworkLoading}
                  onClick={() => void handleAskCowork()}
                  className="larch-flow-btn flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--brand-primary-soft)] px-4 text-[12.5px] font-bold text-[var(--brand-primary)]"
                >
                  {coworkLoading ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Activity size={14} />
                  )}
                  <span>{coworkLoading ? 'Planning...' : coworkData ? 'Refresh Coach' : 'Ask Cowork Coach'}</span>
                </button>
              </div>

              {coworkData ? (
                <div className="mt-3.5 flex flex-col gap-2">
                  <p className="font-display text-[14px] font-bold text-[var(--ink-primary)]">
                    {coworkData.coachHeadline}
                  </p>
                  {coworkData.sessions.slice(0, 3).map((session, idx) => (
                    <div
                      key={`${session.dayLabel}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-[14px] bg-[var(--bg-canvas)] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-[var(--brand-primary)] uppercase">
                          {session.dayLabel}
                        </p>
                        <p className="truncate text-[13px] font-bold text-[var(--ink-primary)]">
                          {session.focus}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onLoadCoworkSession(session)}
                        className="flex min-h-[38px] shrink-0 items-center gap-1 rounded-full bg-[var(--brand-primary)] px-3 text-[12px] font-bold text-[var(--brand-primary-ink)]"
                      >
                        <span>Load</span>
                        <ArrowRight size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-[13px] leading-relaxed font-medium text-[var(--ink-muted)]">
                  Let Cowork plan your next 3 balanced workouts from your recent muscle load and load any session straight into Log.
                </p>
              )}
            </section>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: MUSCLES (3-MODE ANATOMICAL MUSCLEMAP) */}
      {subTab === 'muscles' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="radiogroup"
              aria-label="Muscle map mode"
              className="flex flex-wrap items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
            >
              {(
                [
                  { id: 'volume', label: 'Sets (Volume)' },
                  { id: 'fatigue', label: 'Fatigue (48h)' },
                  { id: 'strength', label: 'Strength (1RM)' },
                ] as const
              ).map((m) => {
                const active = muscleMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setMuscleMode(m.id)}
                    className="min-h-[40px] rounded-full px-3.5 text-[12.5px] font-bold transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--bg-surface-alt)' : 'transparent',
                      color: active ? 'var(--brand-primary)' : 'var(--ink-muted)',
                      boxShadow: active ? 'var(--shadow-card)' : 'none',
                    }}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            <div
              role="radiogroup"
              aria-label="Body diagram style"
              className="flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
            >
              {(['male', 'female'] as const).map((g) => {
                const active = diagramGender === g;
                return (
                  <button
                    key={g}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setDiagramGender(g)}
                    className="min-h-[40px] rounded-full px-3 text-[12px] font-bold capitalize transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--bg-surface-alt)' : 'transparent',
                      color: active ? 'var(--ink-primary)' : 'var(--ink-muted)',
                    }}
                  >
                    {g}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <section className="larch-snow-cap flex flex-col items-center justify-between rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-5 shadow-[var(--shadow-card)] lg:col-span-5">
              <div className="flex w-full items-center justify-between">
                <h2 className="font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
                  Anatomical View
                </h2>
                {selectedMuscle !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedMuscle('all')}
                    className="text-[12px] font-bold text-[var(--brand-primary)] underline"
                  >
                    Clear filter
                  </button>
                )}
              </div>

              <div className="my-5 flex justify-center">
                <MuscleHeatmap
                  mode={muscleMode}
                  gender={diagramGender}
                  intensity={activeMuscleIntensity}
                  selectedMuscle={selectedMuscle}
                  onSelectMuscle={(m) =>
                    setSelectedMuscle((prev) => (prev === m ? 'all' : m))
                  }
                />
              </div>

              <p className="text-center text-[12px] font-medium text-[var(--ink-muted)]">
                Tap any muscle region to spotlight its weekly workload, recovery window, or best 1RM.
              </p>
            </section>

            <section className="larch-snow-cap rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4 shadow-[var(--shadow-card)] lg:col-span-7">
              <h2 className="font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
                {muscleMode === 'volume'
                  ? 'Weekly Sets vs Target Range'
                  : muscleMode === 'fatigue'
                    ? '48-Hour Recovery Window'
                    : 'Best Estimated 1RM by Muscle'}
              </h2>

              <div className="mt-3.5 flex flex-col gap-2">
                {ALL_MUSCLE_GROUPS.map((m) => {
                  const isSpotlit = selectedMuscle === m;
                  const sets = muscleAnalytics.weeklySets[m];
                  const [minT, maxT] = WEEKLY_MUSCLE_TARGETS[m];
                  const hoursLeft = muscleAnalytics.recoveryHoursLeft[m];
                  const bestE1 = muscleAnalytics.bestE1rmByMuscle[m];

                  let pct = 0;
                  let rightLabel = '';
                  let barColor = 'var(--brand-primary)';

                  if (muscleMode === 'volume') {
                    pct = Math.min(100, Math.round((sets / maxT) * 100));
                    rightLabel = `${sets} / ${minT}-${maxT} sets`;
                  } else if (muscleMode === 'fatigue') {
                    pct = Math.min(100, Math.round((hoursLeft / 48) * 100));
                    rightLabel = hoursLeft > 0 ? `~${hoursLeft}h recovery` : 'Fresh';
                    barColor = hoursLeft > 0 ? 'var(--brand-accent)' : 'var(--brand-primary)';
                  } else {
                    pct = Math.min(100, Math.round((bestE1 / 120) * 100));
                    rightLabel = bestE1 > 0 ? `${bestE1} kg e1RM` : 'No weighted sets';
                  }

                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSelectedMuscle((prev) => (prev === m ? 'all' : m))}
                      className="flex flex-col gap-1 rounded-[14px] px-3 py-2 text-left transition-colors"
                      style={{
                        backgroundColor: isSpotlit
                          ? 'var(--brand-primary-soft)'
                          : 'var(--bg-canvas)',
                      }}
                    >
                      <div className="flex items-center justify-between text-[12.5px]">
                        <span className="font-bold text-[var(--ink-primary)]">
                          {MUSCLE_LABELS[m]}
                        </span>
                        <span className="num-tabular font-bold text-[var(--ink-muted)]">
                          {rightLabel}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: barColor,
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              {muscleMode === 'volume' && muscleAnalytics.untrainedThisWeek.length > 0 && (
                <div className="mt-4 rounded-[16px] bg-[var(--bg-canvas)] p-3">
                  <p className="text-[11.5px] font-bold tracking-[0.04em] text-[var(--ink-muted)] uppercase">
                    Untrained this week
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {muscleAnalytics.untrainedThisWeek.map((m) => (
                      <span
                        key={m}
                        className="rounded-full bg-[var(--bg-surface-alt)] px-2.5 py-0.5 text-[12px] font-semibold text-[var(--ink-primary)]"
                      >
                        {MUSCLE_LABELS[m]}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: LIFTS (E1RM CHART + CALCULATOR) */}
      {subTab === 'lifts' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <section className="larch-snow-cap rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4 shadow-[var(--shadow-card)] lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <TrendingUp size={18} className="text-[var(--brand-primary)]" />
                <h2 className="font-display text-[17px] font-extrabold text-[var(--ink-primary)]">
                  Estimated 1RM Progression
                </h2>
              </div>

              {exerciseNames.length > 0 && (
                <label className="flex items-center gap-2">
                  <span className="sr-only">Choose exercise</span>
                  <select
                    aria-label="Choose exercise"
                    value={effectiveExercise}
                    onChange={(e) => setSelectedExercise(e.target.value)}
                    className="min-h-[42px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-[13px] font-bold text-[var(--ink-primary)]"
                  >
                    {exerciseNames.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            {exerciseStats && chartPoints ? (
              <>
                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-[14px] bg-[var(--bg-canvas)] px-3 py-2.5">
                    <p className="text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                      Best e1RM
                    </p>
                    <p className="num-tabular mt-0.5 font-display text-[20px] font-extrabold text-[var(--brand-primary)]">
                      {exerciseStats.bestE1rm} kg
                    </p>
                  </div>
                  <div className="rounded-[14px] bg-[var(--bg-canvas)] px-3 py-2.5">
                    <p className="text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                      Best Set
                    </p>
                    <p className="num-tabular mt-0.5 font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
                      {exerciseStats.bestSetLabel ?? 'None'}
                    </p>
                  </div>
                  <div className="col-span-2 rounded-[14px] bg-[var(--bg-canvas)] px-3 py-2.5 sm:col-span-1">
                    <p className="text-[11px] font-bold text-[var(--ink-muted)] uppercase">
                      Sessions Logged
                    </p>
                    <p className="num-tabular mt-0.5 font-display text-[20px] font-extrabold text-[var(--ink-primary)]">
                      {exerciseStats.e1rmSeries.length}
                    </p>
                  </div>
                </div>

                {/* Responsive SVG Line + Dot Chart */}
                <div className="mt-4 w-full overflow-x-auto rounded-[16px] bg-[var(--bg-canvas)] p-3">
                  <svg
                    viewBox={`0 0 ${chartPoints.width} ${chartPoints.height}`}
                    role="img"
                    aria-label={`Estimated 1RM trend for ${effectiveExercise}`}
                    className="h-auto w-full min-w-[300px]"
                  >
                    {chartPoints.yTicks.map((tick, idx) => {
                      const ratio = idx / (chartPoints.yTicks.length - 1);
                      const y =
                        chartPoints.padT +
                        (chartPoints.height - chartPoints.padT - chartPoints.padB) * (1 - ratio);
                      return (
                        <g key={tick}>
                          <line
                            x1={chartPoints.padL}
                            y1={y}
                            x2={chartPoints.width - chartPoints.padR}
                            y2={y}
                            stroke="var(--border-subtle)"
                            strokeDasharray="3 3"
                          />
                          <text
                            x={chartPoints.padL - 8}
                            y={y + 4}
                            textAnchor="end"
                            fontSize="11"
                            fontWeight="700"
                            fill="var(--ink-muted)"
                          >
                            {tick}
                          </text>
                        </g>
                      );
                    })}

                    {chartPoints.coords.length > 1 && (
                      <polyline
                        fill="none"
                        stroke="var(--brand-primary)"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={chartPoints.polyline}
                      />
                    )}

                    {chartPoints.coords.map((pt, idx) => (
                      <g key={`${pt.dateISO}-${idx}`}>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r="6"
                          fill={getRirDotColor(pt.avgRir)}
                          stroke="#FFFFFF"
                          strokeWidth="2"
                        >
                          <title>
                            {`${pt.dateISO}: ${pt.e1rm} kg e1RM (${pt.topKg} kg x ${pt.topReps}${
                              typeof pt.avgRir === 'number' ? `, RIR ${pt.avgRir}` : ''
                            })`}
                          </title>
                        </circle>
                        <text
                          x={pt.x}
                          y={chartPoints.height - 10}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="600"
                          fill="var(--ink-muted)"
                        >
                          {pt.dateISO.slice(5)}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>

                {exerciseStats.progressionNudge && (
                  <p className="mt-3 rounded-[14px] bg-[var(--brand-primary-soft)] px-3.5 py-2.5 text-[12.5px] font-bold text-[var(--brand-primary)]">
                    {exerciseStats.progressionNudge}
                  </p>
                )}
              </>
            ) : (
              <p className="mt-4 rounded-[16px] bg-[var(--bg-canvas)] px-4 py-8 text-center text-[13px] font-semibold text-[var(--ink-muted)]">
                Log weighted sets to see your Estimated 1RM trend here.
              </p>
            )}
          </section>

          {/* Compact Inline 1RM & Plate Quick Estimator */}
          <section className="larch-snow-cap rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4 shadow-[var(--shadow-card)] lg:col-span-4">
            <div className="flex items-center gap-2">
              <Calculator size={17} className="text-[var(--brand-primary)]" />
              <h2 className="font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
                1RM &amp; Plate Estimator
              </h2>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="text-[11.5px] font-bold text-[var(--ink-muted)]">Weight (kg)</span>
                <input
                  type="number"
                  min={0}
                  max={500}
                  step={2.5}
                  value={calcKg}
                  onChange={(e) => setCalcKg(e.target.value)}
                  className="num-tabular min-h-[44px] rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[15px] font-bold text-[var(--ink-primary)]"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11.5px] font-bold text-[var(--ink-muted)]">Reps</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  step={1}
                  value={calcReps}
                  onChange={(e) => setCalcReps(e.target.value)}
                  className="num-tabular min-h-[44px] rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[15px] font-bold text-[var(--ink-primary)]"
                />
              </label>
            </div>

            <div className="mt-4 flex flex-col gap-3 rounded-[16px] bg-[var(--bg-canvas)] p-3.5">
              <div>
                <p className="text-[11px] font-bold tracking-[0.05em] text-[var(--ink-muted)] uppercase">
                  Estimated 1RM (Epley)
                </p>
                <p className="num-tabular mt-1 font-display text-[26px] leading-none font-extrabold text-[var(--brand-primary)]">
                  {quickE1rm} kg
                </p>
              </div>

              <div className="h-px w-full bg-[var(--border-subtle)]" aria-hidden="true" />

              <div>
                <p className="text-[11px] font-bold tracking-[0.05em] text-[var(--ink-muted)] uppercase">
                  Barbell Loading ({quickPlates.barWeightKg} kg bar)
                </p>
                <p className="num-tabular mt-1 text-[13px] font-bold text-[var(--ink-primary)]">
                  {quickPlates.label}
                </p>
                {quickPlates.perSide.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {quickPlates.perSide.map((plate, i) => (
                      <span
                        key={`${plate}-${i}`}
                        className="num-tabular rounded-md bg-[var(--brand-primary-soft)] px-2 py-0.5 text-[11.5px] font-extrabold text-[var(--brand-primary)]"
                      >
                        {plate}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* SUB-TAB 4: VAULT (ON-DEVICE VISUAL PROGRESS VAULT) */}
      {subTab === 'vault' && (
        <section className="larch-snow-cap rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-5 shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[19px] font-extrabold text-[var(--ink-primary)]">
                Visual Progress Vault
              </h2>
              <p className="mt-1 text-[13px] font-medium text-[var(--ink-muted)]">
                Private before and after timeline for your eyes only.
              </p>
            </div>

            <div
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-bold"
              style={{
                backgroundColor: 'var(--brand-primary-soft)',
                color: 'var(--brand-primary)',
              }}
            >
              <Lock size={13} strokeWidth={2.5} />
              <span>{copy.onDevicePhotosNote}</span>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handlePhotoFileChange}
            className="hidden"
          />

          <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="flex flex-col items-center lg:col-span-6">
              {sortedPhotos.length >= 2 && beforePhoto && afterPhoto ? (
                <div className="mx-auto w-full max-w-[380px]">
                  <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[18px] bg-[var(--bg-surface)]">
                    <img
                      src={afterPhoto.dataUrl}
                      alt={`Latest progress photo from ${afterPhoto.dateISO}`}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <div
                      className="absolute inset-0 overflow-hidden"
                      style={{ clipPath: `inset(0 ${100 - sliderPct}% 0 0)` }}
                    >
                      <img
                        src={beforePhoto.dataUrl}
                        alt={`Earlier progress photo from ${beforePhoto.dateISO}`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white shadow"
                      style={{ left: `${sliderPct}%` }}
                    />
                    <span className="num-tabular absolute top-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold text-white">
                      Earlier · {beforePhoto.dateISO}
                    </span>
                    <span className="num-tabular absolute top-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold text-white">
                      Latest · {afterPhoto.dateISO}
                    </span>
                  </div>
                  <div className="mt-2.5 px-1">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={sliderPct}
                      onChange={(e) => setSliderPct(Number(e.target.value))}
                      aria-label="Compare before and after progress photos"
                      className="h-11 w-full cursor-pointer accent-[var(--brand-primary)]"
                    />
                  </div>
                </div>
              ) : sortedPhotos.length === 1 && beforePhoto ? (
                <div className="mx-auto w-full max-w-[380px] overflow-hidden rounded-[18px] bg-[var(--bg-surface)]">
                  <img
                    src={beforePhoto.dataUrl}
                    alt={`Progress photo from ${beforePhoto.dateISO}`}
                    className="aspect-[4/5] w-full object-cover"
                  />
                  <p className="px-3 py-2 text-[12px] font-semibold text-[var(--ink-muted)]">
                    1 local photo saved ({beforePhoto.dateISO}). Add one more to unlock the comparison slider.
                  </p>
                </div>
              ) : (
                <div className="mx-auto flex w-full max-w-[380px] flex-col items-center rounded-[18px] bg-[var(--bg-canvas)] px-5 py-10 text-center">
                  <Camera size={28} className="text-[var(--brand-primary)]" />
                  <p className="mt-2.5 font-display text-[15px] font-bold text-[var(--ink-primary)]">
                    Your private progress mirror
                  </p>
                  <p className="mt-1 max-w-[300px] text-[12.5px] font-medium text-[var(--ink-muted)]">
                    Photos stay inside your browser IndexedDB vault and are never sent to any server.
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-col justify-between gap-4 lg:col-span-6">
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className="larch-flow-btn flex min-h-[48px] items-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-4 text-[13px] font-bold text-[var(--brand-primary-ink)]"
                >
                  <Plus size={16} strokeWidth={2.5} />
                  <span>{uploadingPhoto ? 'Saving...' : 'Add Local Progress Photo'}</span>
                </button>

                {sortedPhotos.length < 2 && (
                  <button
                    type="button"
                    disabled={seedingDemo}
                    onClick={() => void handleSeedDemo()}
                    className="larch-flow-btn flex min-h-[48px] items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-4 text-[13px] font-bold text-[var(--ink-primary)]"
                  >
                    {seedingDemo ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Images size={15} />
                    )}
                    <span>{seedingDemo ? 'Creating...' : 'Preview Before/After Demo'}</span>
                  </button>
                )}

                {latestCheckpoint && (
                  <button
                    type="button"
                    onClick={() => onCreateStory(latestCheckpoint.id)}
                    className="larch-flow-btn flex min-h-[48px] items-center gap-1.5 rounded-full bg-[var(--brand-primary-soft)] px-4 text-[13px] font-bold text-[var(--brand-primary)]"
                  >
                    <Sparkles size={15} />
                    <span>Create 9:16 Journey Story</span>
                  </button>
                )}
              </div>

              {sortedPhotos.length > 0 && (
                <div>
                  <p className="text-[11.5px] font-bold tracking-[0.05em] text-[var(--ink-muted)] uppercase">
                    Saved on this device ({sortedPhotos.length})
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-3">
                    {sortedPhotos.map((photo) => (
                      <div
                        key={photo.id}
                        className="group relative h-20 w-16 rounded-[12px] bg-[var(--bg-surface)]"
                      >
                        <img
                          src={photo.dataUrl}
                          alt={`Progress photo ${photo.dateISO}`}
                          className="h-full w-full rounded-[11px] object-cover"
                        />
                        <button
                          type="button"
                          aria-label={`Delete photo from ${photo.dateISO}`}
                          onClick={() => void onDeletePhoto(photo.id)}
                          className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full text-white"
                        >
                          <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white/80 bg-black/75 shadow-sm">
                            <Trash2 size={12} />
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
