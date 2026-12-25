import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  Loader2,
  Play,
  RefreshCw,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import type {
  CoworkPlanResponse,
  CoworkPlannedSession,
  MuscleGroup,
  MuscleIntensityMap,
  PlanMode,
  UserProfile,
  WorkoutCheckpoint,
  WorkoutRoutine,
} from '../../contracts/types';
import { normalizeLanguageCode } from '../../lib/i18n';
import { STARTER_PLAN_BUNDLES } from '../../lib/proLifter';
import { fetchCoworkWeeklyPlan } from '../../lib/sarvamClient';
import { computeDaysOut, createEmptyMuscleMap } from '../../lib/workoutLogic';
import { MuscleHeatmap } from '../common/MuscleHeatmap';

export interface PlanTabProps {
  profile: UserProfile;
  routines: WorkoutRoutine[];
  checkpoints: WorkoutCheckpoint[];
  onUpdateRoutines: (routines: WorkoutRoutine[]) => Promise<void>;
  onUpdateProfilePrefs: (updates: Partial<UserProfile>) => Promise<void>;
  onStartRoutine: (routine: WorkoutRoutine) => void;
  onLoadCoworkSession: (session: CoworkPlannedSession) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const ROTATION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

function computeRoutineMuscleMap(routine: WorkoutRoutine): MuscleIntensityMap {
  const counts: Record<MuscleGroup, number> = {
    chest: 0,
    back: 0,
    shoulders: 0,
    biceps: 0,
    triceps: 0,
    quads: 0,
    hamstrings: 0,
    glutes: 0,
    calves: 0,
    core: 0,
  };

  for (const ex of routine.exercises) {
    const sets = Math.max(1, ex.targetSets || 3);
    for (let i = 0; i < ex.muscleGroups.length; i++) {
      const m = ex.muscleGroups[i];
      counts[m] += i === 0 ? sets : Math.ceil(sets * 0.5);
    }
  }

  const map = createEmptyMuscleMap();
  (Object.keys(counts) as MuscleGroup[]).forEach((m) => {
    const total = counts[m];
    map[m] = total >= 6 ? 3 : total >= 3 ? 2 : total >= 1 ? 1 : 0;
  });
  return map;
}

export const PlanTab: React.FC<PlanTabProps> = ({
  profile,
  routines,
  checkpoints,
  onUpdateRoutines,
  onUpdateProfilePrefs,
  onStartRoutine,
  onLoadCoworkSession,
}) => {
  const planMode: PlanMode = profile.planMode ?? 'rotation';
  const gender = profile.bodyDiagramGender ?? 'male';
  const activeLanguage = normalizeLanguageCode(profile.voiceLanguage);

  const [selectedWeekday, setSelectedWeekday] = useState<number>(() => {
    const jsDay = new Date().getDay();
    return jsDay === 0 ? 6 : jsDay - 1;
  });
  const [swappingBundleId, setSwappingBundleId] = useState<string | null>(null);
  const [coworkPlan, setCoworkPlan] = useState<CoworkPlanResponse | null>(null);
  const [coworkLoading, setCoworkLoading] = useState(false);

  const sortedRoutines = useMemo(
    () => [...routines].sort((a, b) => a.rotationOrder - b.rotationOrder),
    [routines],
  );

  const cursorIndex =
    sortedRoutines.length > 0
      ? (((profile.rotationCursor ?? 0) % sortedRoutines.length) + sortedRoutines.length) %
        sortedRoutines.length
      : 0;

  const upNextRoutine = sortedRoutines[cursorIndex] ?? null;

  const activeBundleId = useMemo(() => {
    const currentIds = sortedRoutines.map((r) => r.id).join('|');
    const matched = STARTER_PLAN_BUNDLES.find(
      (b) => b.routines.map((r) => r.id).join('|') === currentIds,
    );
    return matched?.id ?? null;
  }, [sortedRoutines]);

  const weeklyDone = useMemo(() => {
    const sevenDaysAgo = Date.now() - 7 * 86_400_000;
    const recent = checkpoints.filter((cp) => cp.createdAt >= sevenDaysAgo).length;
    return Math.min(profile.weeklyRhythm, recent);
  }, [checkpoints, profile.weeklyRhythm]);

  const topMuscles = useMemo<MuscleGroup[]>(() => {
    const counts = new Map<MuscleGroup, number>();
    for (const cp of checkpoints.slice(-6)) {
      for (const ex of cp.exercises) {
        for (const m of ex.muscleGroups) {
          counts.set(m, (counts.get(m) ?? 0) + ex.sets.length);
        }
      }
    }
    const ranked = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([m]) => m)
      .slice(0, 3);
    return ranked.length > 0 ? ranked : ['chest', 'back', 'quads'];
  }, [checkpoints]);

  const daysOut = profile.activeEventPrep
    ? computeDaysOut(profile.activeEventPrep.targetDateISO)
    : undefined;

  const handleModeChange = async (nextMode: PlanMode) => {
    if (nextMode === planMode) return;
    await onUpdateProfilePrefs({ planMode: nextMode });
  };

  const handleSkipNext = async () => {
    if (sortedRoutines.length <= 1) return;
    const nextCursor = (cursorIndex + 1) % sortedRoutines.length;
    await onUpdateProfilePrefs({ rotationCursor: nextCursor });
  };

  const handleSelectBundle = async (bundleId: string) => {
    const bundle = STARTER_PLAN_BUNDLES.find((b) => b.id === bundleId);
    if (!bundle) return;
    setSwappingBundleId(bundleId);
    try {
      await onUpdateRoutines(bundle.routines.map((r) => ({ ...r })));
      await onUpdateProfilePrefs({
        preferredSplit: bundle.name,
        rotationCursor: 0,
      });
    } finally {
      setSwappingBundleId(null);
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
        daysOut,
        languageCode: activeLanguage,
      });
      setCoworkPlan(res);
    } finally {
      setCoworkLoading(false);
    }
  };

  const selectedDayRoutines = useMemo(
    () => sortedRoutines.filter((r) => r.weekday === selectedWeekday),
    [sortedRoutines, selectedWeekday],
  );

  return (
    <div className="flex flex-col gap-5 px-4 pt-6 pb-8">
      {/* Header + Mode Segmented Toggle */}
      <header className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
              Training Plan
            </p>
            <h1 className="mt-0.5 font-display text-[24px] leading-tight font-extrabold tracking-[-0.025em] text-[var(--ink-primary)]">
              Your Rhythm, Zero Guilt
            </h1>
          </div>
          <span className="num-tabular shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 py-1 text-[12px] font-bold text-[var(--brand-primary)]">
            {sortedRoutines.length} sessions
          </span>
        </div>

        {/* Fixed Week vs Rotation Segmented Toggle */}
        <div
          role="radiogroup"
          aria-label="Schedule mode"
          className="grid grid-cols-2 gap-1.5 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
        >
          <button
            type="button"
            role="radio"
            aria-checked={planMode === 'rotation'}
            onClick={() => void handleModeChange('rotation')}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-[14px] px-3 text-[13px] font-bold transition-colors"
            style={{
              backgroundColor:
                planMode === 'rotation' ? 'var(--bg-surface-alt)' : 'transparent',
              color:
                planMode === 'rotation' ? 'var(--brand-primary)' : 'var(--ink-muted)',
              boxShadow: planMode === 'rotation' ? 'var(--shadow-card)' : 'none',
            }}
          >
            <RefreshCw size={14} strokeWidth={2.4} />
            <span>Rotation (A → B → C)</span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={planMode === 'fixed_week'}
            onClick={() => void handleModeChange('fixed_week')}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-[14px] px-3 text-[13px] font-bold transition-colors"
            style={{
              backgroundColor:
                planMode === 'fixed_week' ? 'var(--bg-surface-alt)' : 'transparent',
              color:
                planMode === 'fixed_week' ? 'var(--brand-primary)' : 'var(--ink-muted)',
              boxShadow: planMode === 'fixed_week' ? 'var(--shadow-card)' : 'none',
            }}
          >
            <CalendarDays size={14} strokeWidth={2.4} />
            <span>Fixed Week</span>
          </button>
        </div>
      </header>

      {/* Rotation Mode: Up Next Spotlight */}
      {planMode === 'rotation' && upNextRoutine && (
        <section
          aria-label="Up next session"
          className="larch-snow-cap rounded-[24px] border-2 border-[var(--brand-primary)] bg-[var(--bg-surface-alt)] p-5 shadow-[var(--shadow-card)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tracking-[0.04em] uppercase"
                  style={{
                    backgroundColor: 'var(--brand-primary-soft)',
                    color: 'var(--brand-primary)',
                  }}
                >
                  Up Next · Step {ROTATION_LETTERS[cursorIndex] ?? cursorIndex + 1}
                </span>
                <span className="text-[12px] font-semibold text-[var(--ink-muted)]">
                  Rest days never break your chain
                </span>
              </div>
              <h2 className="mt-2 font-display text-[20px] leading-tight font-extrabold text-[var(--ink-primary)]">
                {upNextRoutine.name}
              </h2>
              {upNextRoutine.focusTag && (
                <p className="mt-0.5 text-[13px] font-semibold text-[var(--ink-muted)]">
                  {upNextRoutine.focusTag}
                </p>
              )}
            </div>

            <div className="shrink-0 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
              <MuscleHeatmap
                compact
                gender={gender}
                intensity={computeRoutineMuscleMap(upNextRoutine)}
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {upNextRoutine.exercises.map((ex, i) => (
              <span
                key={`${upNextRoutine.id}-up-${i}`}
                className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--ink-primary)]"
              >
                {ex.name} · {ex.targetSets}x{ex.targetReps}
              </span>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onStartRoutine(upNextRoutine)}
              className="larch-flow-btn flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full bg-[var(--brand-primary)] px-5 text-[14px] font-extrabold text-[var(--brand-primary-ink)]"
            >
              <Play size={16} fill="currentColor" strokeWidth={2.2} />
              <span>Start Next Session</span>
            </button>

            {sortedRoutines.length > 1 && (
              <button
                type="button"
                onClick={() => void handleSkipNext()}
                className="larch-flow-btn flex min-h-[48px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-[13px] font-bold text-[var(--ink-primary)]"
              >
                <SkipForward size={15} />
                <span>Next</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* Fixed Week Mode: Mon-Sun Day Strip */}
      {planMode === 'fixed_week' && (
        <section
          aria-label="Weekly schedule"
          className="larch-snow-cap rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4"
        >
          <div className="grid grid-cols-7 gap-1.5" role="tablist" aria-label="Days of week">
            {WEEKDAYS.map((day, idx) => {
              const assigned = sortedRoutines.filter((r) => r.weekday === idx);
              const isSelected = selectedWeekday === idx;
              return (
                <button
                  key={day}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedWeekday(idx)}
                  className="flex min-h-[56px] flex-col items-center justify-center gap-1.5 rounded-[14px] border transition-colors"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--brand-primary)'
                      : assigned.length > 0
                        ? 'var(--brand-primary-soft)'
                        : 'var(--bg-canvas)',
                    color: isSelected ? 'var(--brand-primary-ink)' : 'var(--ink-primary)',
                    borderColor: isSelected ? 'var(--brand-primary)' : 'var(--border-subtle)',
                  }}
                >
                  <span className="text-[11.5px] font-bold">{day}</span>
                  <span className="flex h-2 items-center gap-0.5" aria-hidden="true">
                    {assigned.length > 0 ? (
                      assigned.map((r) => (
                        <span
                          key={r.id}
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor: isSelected ? '#FFFFFF' : 'var(--brand-primary)',
                          }}
                        />
                      ))
                    ) : (
                      <span className="h-1 w-1 rounded-full bg-current opacity-25" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3.5 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-3">
            {selectedDayRoutines.length > 0 ? (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold tracking-[0.05em] text-[var(--brand-primary)] uppercase">
                    {WEEKDAYS[selectedWeekday]} Planned
                  </p>
                  <p className="truncate font-display text-[15px] font-bold text-[var(--ink-primary)]">
                    {selectedDayRoutines[0].name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onStartRoutine(selectedDayRoutines[0])}
                  className="larch-flow-btn flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-4 text-[13px] font-bold text-[var(--brand-primary-ink)]"
                >
                  <Play size={14} fill="currentColor" />
                  <span>Start</span>
                </button>
              </div>
            ) : (
              <p className="text-[13px] font-semibold text-[var(--ink-muted)]">
                {WEEKDAYS[selectedWeekday]} is an open recovery day. Pick any routine below if you feel like moving.
              </p>
            )}
          </div>
        </section>
      )}

      {/* Routines List with Mini Anatomical MuscleHeatmap */}
      <section aria-label="Planned routines" className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
            Active Routines
          </h2>
          <span className="text-[12px] font-semibold text-[var(--ink-muted)]">
            {profile.preferredSplit ?? 'Custom Split'}
          </span>
        </div>

        <div className="flex flex-col gap-3">
          {sortedRoutines.map((routine, idx) => {
            const isUpNext = planMode === 'rotation' && idx === cursorIndex;
            const totalSets = routine.exercises.reduce((acc, ex) => acc + ex.targetSets, 0);
            const dayTag =
              planMode === 'fixed_week' && typeof routine.weekday === 'number'
                ? WEEKDAYS[routine.weekday] ?? 'Flex'
                : `Step ${ROTATION_LETTERS[idx] ?? idx + 1}`;

            return (
              <article
                key={routine.id}
                className="larch-snow-cap rounded-[20px] border bg-[var(--bg-surface-alt)] p-4 shadow-[var(--shadow-card)]"
                style={{
                  borderColor: isUpNext ? 'var(--brand-primary)' : 'var(--border-subtle)',
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                        style={{
                          backgroundColor: isUpNext
                            ? 'var(--brand-primary-soft)'
                            : 'var(--bg-surface)',
                          color: isUpNext ? 'var(--brand-primary)' : 'var(--ink-muted)',
                        }}
                      >
                        {dayTag}
                      </span>
                      <span className="num-tabular text-[11.5px] font-semibold text-[var(--ink-muted)]">
                        {routine.exercises.length} exercises · {totalSets} sets
                      </span>
                    </div>

                    <h3 className="mt-1.5 font-display text-[17px] leading-snug font-extrabold text-[var(--ink-primary)]">
                      {routine.name}
                    </h3>
                    {routine.focusTag && (
                      <p className="text-[12.5px] font-semibold text-[var(--ink-muted)]">
                        {routine.focusTag}
                      </p>
                    )}
                  </div>

                  <div className="shrink-0 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1.5">
                    <MuscleHeatmap
                      compact
                      gender={gender}
                      intensity={computeRoutineMuscleMap(routine)}
                    />
                  </div>
                </div>

                {/* Exercise Preview Tags */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {routine.exercises.map((ex, exIdx) => (
                    <span
                      key={`${routine.id}-ex-${exIdx}`}
                      className="rounded-full bg-[var(--bg-surface)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--ink-primary)]"
                    >
                      {ex.name}
                    </span>
                  ))}
                </div>

                <div className="mt-3.5 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onStartRoutine(routine)}
                    className="larch-flow-btn flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-4 text-[13px] font-bold text-[var(--brand-primary-ink)]"
                  >
                    <Play size={14} fill="currentColor" />
                    <span>Start Session</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Starter Plans Picker (4 Bundles) */}
      <section aria-label="Starter plans" className="flex flex-col gap-3">
        <div>
          <h2 className="font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
            Starter Plans
          </h2>
          <p className="text-[12.5px] font-medium text-[var(--ink-muted)]">
            Swap your routine set in one tap. Your logged checkpoints stay intact.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {STARTER_PLAN_BUNDLES.map((bundle) => {
            const isSelected = activeBundleId === bundle.id;
            const isBusy = swappingBundleId === bundle.id;
            return (
              <button
                key={bundle.id}
                type="button"
                disabled={isBusy}
                aria-pressed={isSelected}
                onClick={() => void handleSelectBundle(bundle.id)}
                className="larch-flow-btn flex min-h-[82px] flex-col justify-between rounded-[18px] border p-3.5 text-left"
                style={{
                  backgroundColor: isSelected
                    ? 'var(--brand-primary-soft)'
                    : 'var(--bg-surface-alt)',
                  borderColor: isSelected ? 'var(--brand-primary)' : 'var(--border-subtle)',
                  borderWidth: isSelected ? '2px' : '1px',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-display text-[14.5px] font-extrabold text-[var(--ink-primary)]">
                    {bundle.name}
                  </span>
                  {isSelected ? (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[var(--brand-primary-ink)]">
                      <Check size={12} strokeWidth={2.8} />
                    </span>
                  ) : (
                    <span className="num-tabular shrink-0 rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink-muted)]">
                      {bundle.daysPerWeek}d
                    </span>
                  )}
                </div>
                <span className="mt-1.5 text-[12px] leading-snug font-medium text-[var(--ink-muted)]">
                  {bundle.subtitle}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Sarvam Cowork Weekly Coach (11th Sarvam Product) */}
      <section
        aria-label="Sarvam Cowork Weekly Coach"
        className="larch-snow-cap rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4 shadow-[var(--shadow-card)]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Sparkles size={15} className="text-[var(--brand-primary)]" />
              <span className="text-[11px] font-extrabold tracking-[0.06em] text-[var(--brand-primary)] uppercase">
                Sarvam Cowork · 11th Product
              </span>
            </div>
            <h2 className="mt-1 font-display text-[17px] font-extrabold text-[var(--ink-primary)]">
              Weekly Cowork Coach
            </h2>
            <p className="text-[12.5px] font-medium text-[var(--ink-muted)]">
              Generates 3 balanced sessions from your recent checkpoints and hands them straight into Log.
            </p>
          </div>

          <button
            type="button"
            disabled={coworkLoading}
            onClick={() => void handleAskCowork()}
            className="larch-flow-btn flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-4 text-[13px] font-bold text-[var(--brand-primary-ink)]"
          >
            {coworkLoading ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Sparkles size={15} />
            )}
            <span>{coworkLoading ? 'Planning...' : coworkPlan ? 'Refresh Plan' : 'Ask Cowork Coach'}</span>
          </button>
        </div>

        {coworkPlan && (
          <div className="mt-4 flex flex-col gap-3">
            <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-3">
              <p className="font-display text-[14.5px] font-extrabold text-[var(--ink-primary)]">
                {coworkPlan.coachHeadline}
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed font-medium text-[var(--ink-muted)]">
                {coworkPlan.encouragement}
              </p>
            </div>

            <div className="flex flex-col gap-2.5">
              {coworkPlan.sessions.slice(0, 3).map((session, sIdx) => (
                <div
                  key={`${session.dayLabel}-${sIdx}`}
                  className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-extrabold tracking-[0.04em] text-[var(--brand-primary)] uppercase">
                        {session.dayLabel}
                      </p>
                      <p className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
                        {session.focus}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onLoadCoworkSession(session)}
                      className="larch-flow-btn flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] px-3.5 text-[12.5px] font-bold text-[var(--brand-primary)]"
                    >
                      <span>Load into Log</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {session.exercises.map((ex, eIdx) => (
                      <span
                        key={`${session.dayLabel}-ex-${eIdx}`}
                        className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--ink-primary)]"
                      >
                        {ex.name} · {ex.sets}x{ex.reps}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
