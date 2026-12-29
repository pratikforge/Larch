import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Filter,
  Loader2,
  Plus,
  Repeat2,
  Search,
} from 'lucide-react';
import {
  ALL_MUSCLE_GROUPS,
  type BodyDiagramGender,
  type CatalogExercise,
  type MuscleGroup,
  type MuscleIntensityMap,
  type TrackingMode,
} from '../../contracts/types';
import {
  findBackupExercises,
  loadExerciseCatalog,
  searchExerciseCatalog,
} from '../../lib/proLifter';
import { sanitizeUserText } from '../../lib/sanitizer';
import { createEmptyMuscleMap } from '../../lib/workoutLogic';
import { ModalShell } from '../common/ModalShell';
import { MuscleHeatmap } from '../common/MuscleHeatmap';

export interface ExerciseLibraryModalProps {
  mode: 'add' | 'swap';
  initialMuscle?: MuscleGroup | 'all';
  swapSourceName?: string;
  customExercises?: CatalogExercise[];
  ownedEquipment?: readonly string[];
  gender?: BodyDiagramGender;
  onSelectExercise: (exercise: CatalogExercise) => void;
  onCreateCustomExercise?: (exercise: CatalogExercise) => Promise<void>;
  onClose: () => void;
}

const EQUIPMENT_PILLS = [
  'All',
  'Barbell',
  'Dumbbell',
  'Cable',
  'Machine',
  'Bodyweight',
  'Kettlebell',
  'EZ Bar',
  'HYROX',
] as const;

const CUSTOM_EQUIPMENT_OPTIONS = [
  'Barbell',
  'Dumbbell',
  'Cable',
  'Machine',
  'Bodyweight',
  'Kettlebell',
  'EZ Bar',
  'Smith Machine',
  'Band',
  'HYROX',
] as const;

const TRACKING_LABELS: Record<TrackingMode, string> = {
  weighted: 'Weighted',
  bodyweight: 'Bodyweight',
  timed: 'Timed',
  distance: 'Distance',
};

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

const PAGE_SIZE = 36;

export const ExerciseLibraryModal: React.FC<ExerciseLibraryModalProps> = ({
  mode,
  initialMuscle = 'all',
  swapSourceName,
  customExercises = [],
  ownedEquipment,
  gender = 'male',
  onSelectExercise,
  onCreateCustomExercise,
  onClose,
}) => {
  const [catalog, setCatalog] = useState<CatalogExercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'all'>(initialMuscle);
  const [selectedEquipment, setSelectedEquipment] = useState<string>('All');
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [showMusclePicker, setShowMusclePicker] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [expandedStepsId, setExpandedStepsId] = useState<string | null>(null);

  // Custom exercise inline form
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customMuscle, setCustomMuscle] = useState<MuscleGroup>(
    initialMuscle !== 'all' ? initialMuscle : 'chest',
  );
  const [customEquipment, setCustomEquipment] = useState<string>('Dumbbell');
  const [customTracking, setCustomTracking] = useState<TrackingMode>('weighted');
  const [customError, setCustomError] = useState<string | null>(null);
  const [savingCustom, setSavingCustom] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadExerciseCatalog(customExercises)
      .then((items) => {
        if (active) {
          setCatalog(items);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [customExercises]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [deferredQuery, selectedMuscle, selectedEquipment, onlyOwned]);

  const pickerIntensity = useMemo<MuscleIntensityMap>(() => {
    const map = createEmptyMuscleMap();
    if (selectedMuscle !== 'all') {
      map[selectedMuscle] = 3;
    } else {
      for (const m of ALL_MUSCLE_GROUPS) {
        map[m] = 1;
      }
    }
    return map;
  }, [selectedMuscle]);

  const filteredExercises = useMemo(() => {
    const baseFiltered = searchExerciseCatalog(catalog, {
      query: deferredQuery,
      muscle: selectedMuscle,
      equipment: selectedEquipment === 'All' ? 'all' : selectedEquipment,
      ownedEquipment,
      onlyOwned,
    });

    if (mode !== 'swap' || !swapSourceName) {
      return baseFiltered;
    }

    const targetMuscles: MuscleGroup[] =
      selectedMuscle !== 'all'
        ? [selectedMuscle]
        : initialMuscle !== 'all'
          ? [initialMuscle]
          : ['chest'];

    const backups = findBackupExercises(baseFiltered, swapSourceName, targetMuscles, 12);
    if (backups.length === 0) {
      return baseFiltered.filter(
        (item) => item.n.toLowerCase() !== swapSourceName.trim().toLowerCase(),
      );
    }

    const backupIds = new Set(backups.map((b) => b.id));
    const sourceLower = swapSourceName.trim().toLowerCase();
    const rest = baseFiltered.filter(
      (item) => !backupIds.has(item.id) && item.n.toLowerCase() !== sourceLower,
    );
    return [...backups, ...rest];
  }, [
    catalog,
    deferredQuery,
    selectedMuscle,
    selectedEquipment,
    ownedEquipment,
    onlyOwned,
    mode,
    swapSourceName,
    initialMuscle,
  ]);

  const visibleExercises = useMemo(
    () => filteredExercises.slice(0, visibleCount),
    [filteredExercises, visibleCount],
  );

  const remainingCount = Math.max(0, filteredExercises.length - visibleExercises.length);

  const handleToggleMuscle = (muscle: MuscleGroup) => {
    setSelectedMuscle((prev) => (prev === muscle ? 'all' : muscle));
  };

  const handleCreateCustom = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = sanitizeUserText(customName, 60);
    if (cleaned.length < 2) {
      setCustomError('Enter an exercise name (at least 2 characters).');
      return;
    }
    setCustomError(null);
    setSavingCustom(true);
    try {
      const created: CatalogExercise = {
        id: `custom-${Date.now()}`,
        n: cleaned,
        m: [customMuscle],
        e: customEquipment,
        t: customTracking,
        isCustom: true,
      };
      if (onCreateCustomExercise) {
        await onCreateCustomExercise(created);
      }
      onSelectExercise(created);
    } catch {
      setCustomError('Could not save custom exercise right now.');
    } finally {
      setSavingCustom(false);
    }
  };

  const modalTitle = mode === 'swap' ? 'Swap Exercise' : 'Exercise Library';
  const modalSubtitle = loading
    ? 'Loading exercise library...'
    : `${catalog.length.toLocaleString()} movements ready offline`;

  return (
    <ModalShell title={modalTitle} subtitle={modalSubtitle} onClose={onClose} variant="sheet">
      <div className="flex flex-col gap-3">
        {/* Swap context banner */}
        {mode === 'swap' && swapSourceName && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] px-3.5 py-2.5">
            <Repeat2 size={16} className="mt-0.5 shrink-0 text-[var(--brand-primary)]" />
            <p className="text-[12px] leading-snug font-bold text-[var(--brand-primary)]">
              Swapping {swapSourceName}. Keeping your sets and reps.
            </p>
          </div>
        )}

        {/* Instant Search Input */}
        <label className="flex min-h-[44px] items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5">
          <Search size={16} className="shrink-0 text-[var(--ink-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 1,326 exercises..."
            aria-label="Search exercises"
            className="min-h-[42px] w-full bg-transparent text-[14px] font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
        </label>

        {/* By Muscle toggle + Only my equipment toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMusclePicker((prev) => !prev)}
            aria-expanded={showMusclePicker}
            className="larch-flow-btn flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 text-[12px] font-bold"
            style={{
              backgroundColor:
                selectedMuscle !== 'all' || showMusclePicker
                  ? 'var(--brand-primary-soft)'
                  : 'var(--bg-surface-alt)',
              borderColor:
                selectedMuscle !== 'all' || showMusclePicker
                  ? 'var(--brand-primary)'
                  : 'var(--border-subtle)',
              color:
                selectedMuscle !== 'all' || showMusclePicker
                  ? 'var(--brand-primary)'
                  : 'var(--ink-primary)',
            }}
          >
            <Filter size={13} />
            <span>
              By Muscle{selectedMuscle !== 'all' ? `: ${MUSCLE_LABELS[selectedMuscle]}` : ''}
            </span>
            {showMusclePicker ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          {ownedEquipment && ownedEquipment.length > 0 && (
            <button
              type="button"
              role="switch"
              aria-checked={onlyOwned}
              onClick={() => setOnlyOwned((prev) => !prev)}
              className="larch-flow-btn flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 text-[12px] font-bold"
              style={{
                backgroundColor: onlyOwned ? 'var(--brand-accent-soft)' : 'var(--bg-surface-alt)',
                borderColor: onlyOwned ? 'var(--brand-accent)' : 'var(--border-subtle)',
                color: onlyOwned ? 'var(--brand-accent)' : 'var(--ink-muted)',
              }}
            >
              <Dumbbell size={13} />
              <span>Only my equipment</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowCustomForm((prev) => !prev)}
            aria-expanded={showCustomForm}
            className="larch-flow-btn ml-auto flex min-h-[40px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 text-[12px] font-bold text-[var(--ink-primary)]"
          >
            <Plus size={14} />
            <span>Custom</span>
          </button>
        </div>

        {/* Collapsible Anatomical Muscle Picker */}
        {showMusclePicker && (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-3">
            <div className="flex w-full items-center justify-between">
              <span className="text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
                Tap any muscle to filter
              </span>
              {selectedMuscle !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedMuscle('all')}
                  className="text-[12px] font-bold text-[var(--brand-primary)]"
                >
                  Show all
                </button>
              )}
            </div>
            <MuscleHeatmap
              intensity={pickerIntensity}
              gender={gender}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={handleToggleMuscle}
            />
            <div className="flex flex-wrap justify-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedMuscle('all')}
                className="min-h-[34px] rounded-lg border px-2.5 text-[11px] font-bold"
                style={{
                  backgroundColor:
                    selectedMuscle === 'all' ? 'var(--brand-primary)' : 'var(--bg-surface)',
                  borderColor:
                    selectedMuscle === 'all' ? 'var(--brand-primary)' : 'var(--border-subtle)',
                  color: selectedMuscle === 'all' ? '#FFFFFF' : 'var(--ink-primary)',
                }}
              >
                All
              </button>
              {ALL_MUSCLE_GROUPS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleToggleMuscle(m)}
                  className="min-h-[34px] rounded-lg border px-2.5 text-[11px] font-bold"
                  style={{
                    backgroundColor:
                      selectedMuscle === m ? 'var(--brand-primary)' : 'var(--bg-surface)',
                    borderColor:
                      selectedMuscle === m ? 'var(--brand-primary)' : 'var(--border-subtle)',
                    color: selectedMuscle === m ? '#FFFFFF' : 'var(--ink-primary)',
                  }}
                >
                  {MUSCLE_LABELS[m]}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Inline Create Custom Exercise Form */}
        {showCustomForm && (
          <form
            onSubmit={handleCreateCustom}
            className="flex flex-col gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-3.5"
          >
            <div className="flex items-center justify-between">
              <p className="font-display text-[14px] font-bold text-[var(--ink-primary)]">
                Create Custom Exercise
              </p>
            </div>
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              maxLength={60}
              placeholder="e.g. Landmine Press or Sled Drag"
              aria-label="Custom exercise name"
              className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[13px] font-semibold text-[var(--ink-primary)]"
            />
            <div className="grid grid-cols-3 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold text-[var(--ink-muted)] uppercase">
                  Muscle
                </span>
                <div className="relative">
                  <select
                    value={customMuscle}
                    onChange={(e) => setCustomMuscle(e.target.value as MuscleGroup)}
                    aria-label="Primary muscle"
                    className="h-10 w-full appearance-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-0 pr-7 pl-2.5 text-[12px] leading-10 font-bold text-[var(--ink-primary)]"
                  >
                    {ALL_MUSCLE_GROUPS.map((m) => (
                      <option key={m} value={m}>
                        {MUSCLE_LABELS[m]}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={13}
                    className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-[var(--ink-muted)]"
                  />
                </div>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold text-[var(--ink-muted)] uppercase">
                  Equipment
                </span>
                <div className="relative">
                  <select
                    value={customEquipment}
                    onChange={(e) => setCustomEquipment(e.target.value)}
                    aria-label="Equipment"
                    className="h-10 w-full appearance-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-0 pr-7 pl-2.5 text-[12px] leading-10 font-bold text-[var(--ink-primary)]"
                  >
                    {CUSTOM_EQUIPMENT_OPTIONS.map((eq) => (
                      <option key={eq} value={eq}>
                        {eq}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={13}
                    className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-[var(--ink-muted)]"
                  />
                </div>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold text-[var(--ink-muted)] uppercase">
                  Tracking
                </span>
                <div className="relative">
                  <select
                    value={customTracking}
                    onChange={(e) => setCustomTracking(e.target.value as TrackingMode)}
                    aria-label="Tracking mode"
                    className="h-10 w-full appearance-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-0 pr-7 pl-2.5 text-[12px] leading-10 font-bold text-[var(--ink-primary)]"
                  >
                    <option value="weighted">Weighted</option>
                    <option value="bodyweight">Bodyweight</option>
                    <option value="timed">Timed</option>
                    <option value="distance">Distance</option>
                  </select>
                  <ChevronDown
                    size={13}
                    className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-[var(--ink-muted)]"
                  />
                </div>
              </label>
            </div>
            {customError && (
              <p className="text-[12px] font-bold text-[var(--state-warning-ink)]">{customError}</p>
            )}
            <button
              type="submit"
              disabled={savingCustom}
              className="larch-flow-btn flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl text-[13px] font-bold"
              style={{
                backgroundColor: 'var(--brand-primary)',
                color: 'var(--brand-primary-ink)',
              }}
            >
              {savingCustom ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
              <span>Save &amp; {mode === 'swap' ? 'Swap In' : 'Add to Workout'}</span>
            </button>
          </form>
        )}

        {/* Equipment Filter Pills */}
        <div
          role="tablist"
          aria-label="Equipment filter"
          className="flex gap-1.5 overflow-x-auto pb-1"
        >
          {EQUIPMENT_PILLS.map((eq) => {
            const active = selectedEquipment === eq;
            return (
              <button
                key={eq}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedEquipment(eq)}
                className="min-h-[36px] shrink-0 rounded-lg border px-3 text-[12px] font-bold transition-colors"
                style={{
                  backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-surface-alt)',
                  borderColor: active ? 'var(--brand-primary)' : 'var(--border-subtle)',
                  color: active ? '#FFFFFF' : 'var(--ink-primary)',
                }}
              >
                {eq}
              </button>
            );
          })}
        </div>

        {/* Result Count */}
        <div className="flex items-center justify-between px-1">
          <span className="num-tabular text-[11px] font-bold text-[var(--ink-muted)]">
            {loading
              ? 'Loading movements...'
              : `${filteredExercises.length.toLocaleString()} matching movement${filteredExercises.length === 1 ? '' : 's'}`}
          </span>
          {mode === 'swap' && !query && (
            <span className="text-[11px] font-bold text-[var(--brand-primary)]">
              Best muscle matches first
            </span>
          )}
        </div>

        {/* Exercise List (Strictly Sliced to visibleCount for DOM performance) */}
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-[13px] font-semibold text-[var(--ink-muted)]">
            <Loader2 size={16} className="animate-spin" />
            <span>Loading 1,326 exercises...</span>
          </div>
        ) : visibleExercises.length === 0 ? (
          <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 py-7 text-center">
            <p className="font-display text-[14.5px] font-bold text-[var(--ink-primary)]">
              {query.trim() ? `Add "${query.trim()}" as your own exercise` : 'Add your own exercise'}
            </p>
            <p className="text-[12px] font-medium text-[var(--ink-muted)]">
              Create it once and it stays searchable in your local catalog.
            </p>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (query.trim()) setCustomName(query.trim());
                  setShowCustomForm(true);
                }}
                className="larch-flow-btn inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-4 text-[12.5px] font-bold text-[var(--brand-primary-ink)]"
              >
                <Plus size={14} />
                <span>Add Your Own</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSelectedMuscle('all');
                  setSelectedEquipment('All');
                  setOnlyOwned(false);
                }}
                className="min-h-[40px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-[12px] font-bold text-[var(--ink-muted)]"
              >
                Reset filters
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {visibleExercises.map((item) => {
              const hasSteps = Array.isArray(item.s) && item.s.length > 0;
              const isExpanded = expandedStepsId === item.id;
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-3"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-display text-[14px] leading-snug font-bold text-[var(--ink-primary)]">
                          {item.n}
                        </p>
                        {item.isCustom && (
                          <span className="text-[10px] font-bold tracking-wider text-[var(--brand-accent)] uppercase">
                            Custom
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] font-semibold text-[var(--ink-muted)] capitalize">
                        {item.m.join(' · ')}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-bold tracking-wider text-[var(--ink-primary)] uppercase">
                          {item.e}
                        </span>
                        <span className="text-[10px] font-bold tracking-wider text-[var(--brand-primary)] uppercase">
                          · {TRACKING_LABELS[item.t]}
                        </span>
                        {hasSteps && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedStepsId((prev) => (prev === item.id ? null : item.id))
                            }
                            aria-expanded={isExpanded}
                            className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[var(--ink-muted)] underline-offset-2 hover:underline"
                          >
                            <span>How to do it</span>
                            {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                          </button>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectExercise(item)}
                      className="larch-flow-btn flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl px-3.5 text-[12px] font-bold"
                      style={{
                        backgroundColor: 'var(--brand-primary)',
                        color: 'var(--brand-primary-ink)',
                      }}
                    >
                      {mode === 'swap' ? <Repeat2 size={13} /> : <Plus size={14} />}
                      <span>{mode === 'swap' ? 'Swap' : 'Add'}</span>
                    </button>
                  </div>

                  {hasSteps && isExpanded && (
                    <ol className="flex flex-col gap-1 rounded-xl bg-[var(--bg-surface)] px-3 py-2 text-[12px] leading-relaxed font-medium text-[var(--ink-primary)]">
                      {item.s!.slice(0, 4).map((step, idx) => (
                        <li key={idx}>
                          <span className="font-bold text-[var(--brand-primary)]">{idx + 1}. </span>
                          {step}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              );
            })}

            {remainingCount > 0 && (
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="larch-flow-btn mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[13px] font-bold text-[var(--ink-primary)]"
              >
                Show 36 more ({remainingCount.toLocaleString()} left)
              </button>
            )}
          </div>
        )}
      </div>
    </ModalShell>
  );
};
