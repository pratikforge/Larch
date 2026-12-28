import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CalendarDays,
  Check,
  ChevronDown,
  Flag,
  Loader2,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  SkipForward,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  ALL_MUSCLE_GROUPS,
  type CatalogExercise,
  type CoworkPlanResponse,
  type CoworkPlannedSession,
  type MuscleGroup,
  type MuscleIntensityMap,
  type PlanMode,
  type ReadinessResponse,
  type RoutineExerciseSpec,
  type UserProfile,
  type WorkoutCheckpoint,
  type WorkoutRoutine,
} from '../../contracts/types';
import { normalizeLanguageCode } from '../../lib/i18n';
import {
  STARTER_PLAN_BUNDLES,
  loadExerciseCatalog,
  searchExerciseCatalog,
} from '../../lib/proLifter';
import { fetchCoworkWeeklyPlan, fetchReadiness } from '../../lib/sarvamClient';
import { computeDaysOut, createEmptyMuscleMap } from '../../lib/workoutLogic';
import { ModalShell } from '../common/ModalShell';
import { MuscleHeatmap } from '../common/MuscleHeatmap';
import { FlowButton } from '../fcore';

export interface PlanTabProps {
  profile: UserProfile;
  routines: WorkoutRoutine[];
  checkpoints: WorkoutCheckpoint[];
  customExercises?: CatalogExercise[];
  onSaveCustomExercise?: (exercise: CatalogExercise) => Promise<void>;
  onUpdateRoutines: (routines: WorkoutRoutine[]) => Promise<void>;
  onUpdateProfilePrefs: (updates: Partial<UserProfile>) => Promise<void>;
  onStartRoutine: (routine: WorkoutRoutine) => void;
  onLoadCoworkSession: (session: CoworkPlannedSession) => void;
  onBack?: () => void;
  backLabel?: string;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const ROTATION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const;

const MUSCLE_PRETTY: Record<MuscleGroup, string> = {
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

function getCurrentWeekDates(): Array<{ dayIdx: number; label: string; dateNum: number; isToday: boolean }> {
  const now = new Date();
  const jsDay = now.getDay();
  const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset);
  const todayStr = now.toDateString();

  return WEEKDAYS.map((label, idx) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    return {
      dayIdx: idx,
      label,
      dateNum: d.getDate(),
      isToday: d.toDateString() === todayStr,
    };
  });
}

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
  customExercises = [],
  onSaveCustomExercise,
  onUpdateRoutines,
  onUpdateProfilePrefs,
  onStartRoutine,
  onLoadCoworkSession,
  onBack,
  backLabel = 'Profile',
}) => {
  const planMode: PlanMode = profile.planMode ?? 'rotation';
  const [planSection, setPlanSection] = useState<'rotation' | 'fixed_week' | 'specials'>(
    planMode,
  );
  const gender = profile.bodyDiagramGender ?? 'male';
  const activeLanguage = normalizeLanguageCode(profile.voiceLanguage);
  const weekDates = useMemo(() => getCurrentWeekDates(), []);

  const [specialEventName, setSpecialEventName] = useState(
    profile.activeEventPrep?.name ?? 'HYROX Mumbai Prep',
  );
  const [specialEventDate, setSpecialEventDate] = useState(
    profile.activeEventPrep?.targetDateISO ?? '2027-02-05',
  );
  const [savingSpecial, setSavingSpecial] = useState(false);
  const [specialSavedMsg, setSpecialSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile.activeEventPrep?.name) {
      setSpecialEventName(profile.activeEventPrep.name);
    }
    if (profile.activeEventPrep?.targetDateISO) {
      setSpecialEventDate(profile.activeEventPrep.targetDateISO);
    }
  }, [profile.activeEventPrep?.name, profile.activeEventPrep?.targetDateISO]);

  // Searchable exercise catalog for Routine Editor (zero hardcoded chips)
  const [catalog, setCatalog] = useState<CatalogExercise[]>([]);
  const [catalogLoaded, setCatalogLoaded] = useState(false);

  const regularStarterBundles = useMemo(
    () => STARTER_PLAN_BUNDLES.filter((b) => !b.id.toLowerCase().includes('hyrox')),
    [],
  );
  const specialBundles = useMemo(
    () => STARTER_PLAN_BUNDLES.filter((b) => b.id.toLowerCase().includes('hyrox')),
    [],
  );

  const [selectedWeekday, setSelectedWeekday] = useState<number>(() => {
    const jsDay = new Date().getDay();
    return jsDay === 0 ? 6 : jsDay - 1;
  });
  const [swappingBundleId, setSwappingBundleId] = useState<string | null>(null);
  const [starterPlansOpen, setStarterPlansOpen] = useState(false);
  const [coworkPlan, setCoworkPlan] = useState<CoworkPlanResponse | null>(null);
  const [prismPacing, setPrismPacing] = useState<ReadinessResponse | null>(null);
  const [coworkLoading, setCoworkLoading] = useState(false);

  // Customization modals
  const [editingRoutine, setEditingRoutine] = useState<WorkoutRoutine | null>(null);
  const [exerciseSearchQuery, setExerciseSearchQuery] = useState('');
  const [newExerciseSets, setNewExerciseSets] = useState('3');
  const [newExerciseReps, setNewExerciseReps] = useState('8-10');
  const [newExerciseMuscle, setNewExerciseMuscle] = useState<MuscleGroup>('chest');
  const [lastAddedExerciseName, setLastAddedExerciseName] = useState<string | null>(null);
  const [planBuilderOpen, setPlanBuilderOpen] = useState(false);

  useEffect(() => {
    if (!editingRoutine || catalogLoaded) return;
    let active = true;
    void loadExerciseCatalog()
      .then((items) => {
        if (!active) return;
        setCatalog(items);
        setCatalogLoaded(true);
      })
      .catch(() => {
        if (active) setCatalogLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [editingRoutine, catalogLoaded]);

  const combinedCatalog = useMemo(() => {
    const map = new Map<string, CatalogExercise>();
    for (const item of customExercises) {
      map.set(item.n.toLowerCase(), item);
    }
    for (const item of catalog) {
      const key = item.n.toLowerCase();
      if (!map.has(key)) map.set(key, item);
    }
    return Array.from(map.values());
  }, [catalog, customExercises]);

  const searchedCatalogExercises = useMemo(() => {
    const q = exerciseSearchQuery.trim();
    if (!q) {
      return combinedCatalog.slice(0, 14);
    }
    return searchExerciseCatalog(combinedCatalog, {
      query: q,
    }).slice(0, 18);
  }, [combinedCatalog, exerciseSearchQuery]);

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

  const activeEventDateISO = specialEventDate || profile.activeEventPrep?.targetDateISO;
  const daysOut = activeEventDateISO ? computeDaysOut(activeEventDateISO) : undefined;

  const handleSaveSpecialGoal = async () => {
    const cleanName = specialEventName.replace(/[<>]/g, '').trim();
    if (!cleanName || savingSpecial) return;
    const cleanDate =
      /^\d{4}-\d{2}-\d{2}$/.test(specialEventDate) ? specialEventDate : '2027-02-05';
    setSavingSpecial(true);
    setSpecialSavedMsg(null);
    try {
      await onUpdateProfilePrefs({
        activeEventPrep: {
          id: profile.activeEventPrep?.id ?? `event-${Date.now()}`,
          name: cleanName,
          targetDateISO: cleanDate,
          targetSessions: profile.activeEventPrep?.targetSessions ?? 16,
          completedSessions: profile.activeEventPrep?.completedSessions ?? 0,
        },
      });
      setSpecialSavedMsg('Saved');
      window.setTimeout(() => setSpecialSavedMsg(null), 2400);
    } finally {
      setSavingSpecial(false);
    }
  };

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
      const loadRatio = profile.weeklyRhythm > 0 ? weeklyDone / profile.weeklyRhythm : 0;
      const [pacingRes, res] = await Promise.all([
        fetchReadiness({
          energy: loadRatio >= 1 ? 'medium' : 'high',
          soreness: loadRatio >= 1 ? 'mild' : 'fresh',
          sleep: 'good',
          sessionsThisWeek: weeklyDone,
        }),
        fetchCoworkWeeklyPlan({
          userName: profile.name,
          totalCheckpoints: checkpoints.length,
          weeklyDone,
          weeklyRhythm: profile.weeklyRhythm,
          topMuscles,
          eventPrepName: profile.activeEventPrep?.name,
          daysOut:
            profile.activeEventPrep && typeof daysOut === 'number'
              ? Math.min(1000, Math.max(0, daysOut))
              : undefined,
          languageCode: activeLanguage,
        }),
      ]);
      setPrismPacing(pacingRes);
      setCoworkPlan(res);
    } finally {
      setCoworkLoading(false);
    }
  };

  const openRoutineEditor = (routine: WorkoutRoutine) => {
    setEditingRoutine({
      ...routine,
      exercises: routine.exercises.map((ex) => ({
        ...ex,
        muscleGroups: [...ex.muscleGroups],
      })),
    });
    setExerciseSearchQuery('');
    setNewExerciseSets('3');
    setNewExerciseReps('8-10');
    setLastAddedExerciseName(null);
  };

  const handleAddCatalogExerciseToDraft = (exercise: CatalogExercise) => {
    if (!editingRoutine) return;
    const parsedSets = Math.max(1, Math.min(10, Number.parseInt(newExerciseSets, 10) || 3));
    const cleanReps = newExerciseReps.trim() || '8-10';
    const muscles: MuscleGroup[] =
      exercise.m.length > 0 ? [...exercise.m] : [newExerciseMuscle];
    const nextSpec: RoutineExerciseSpec = {
      name: exercise.n,
      muscleGroups: muscles,
      targetSets: parsedSets,
      targetReps: cleanReps,
    };
    setEditingRoutine((prev) =>
      prev ? { ...prev, exercises: [...prev.exercises, nextSpec] } : prev,
    );
    setExerciseSearchQuery('');
    setLastAddedExerciseName(exercise.n);
    window.setTimeout(() => {
      setLastAddedExerciseName((prev) => (prev === exercise.n ? null : prev));
    }, 1800);
  };

  const handleAddCustomExerciseToDraft = async (overrideName?: string) => {
    if (!editingRoutine) return;
    const clean = (overrideName ?? exerciseSearchQuery).trim();
    if (!clean) return;
    const parsedSets = Math.max(1, Math.min(10, Number.parseInt(newExerciseSets, 10) || 3));
    const cleanReps = newExerciseReps.trim() || '8-10';
    const nextSpec: RoutineExerciseSpec = {
      name: clean,
      muscleGroups: [newExerciseMuscle],
      targetSets: parsedSets,
      targetReps: cleanReps,
    };
    setEditingRoutine((prev) =>
      prev ? { ...prev, exercises: [...prev.exercises, nextSpec] } : prev,
    );
    setExerciseSearchQuery('');
    setLastAddedExerciseName(clean);
    window.setTimeout(() => {
      setLastAddedExerciseName((prev) => (prev === clean ? null : prev));
    }, 1800);

    if (onSaveCustomExercise) {
      const customItem: CatalogExercise = {
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        n: clean,
        m: [newExerciseMuscle],
        e: 'Custom',
        t: 'weighted',
        isCustom: true,
      };
      await onSaveCustomExercise(customItem);
    }
  };

  const handleSaveEditedRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRoutine) return;
    const cleanName = editingRoutine.name.trim() || 'Workout Day';
    const nextExercises = editingRoutine.exercises.map((ex) => ({
      ...ex,
      name: ex.name.trim() || 'Exercise',
      muscleGroups: [...ex.muscleGroups],
    }));

    // If user typed a brand-new exercise name in search with 0 catalog matches and pressed Save directly, append it so nothing is lost
    const pendingQuery = exerciseSearchQuery.trim();
    if (
      pendingQuery.length >= 2 &&
      searchedCatalogExercises.length === 0 &&
      !nextExercises.some((ex) => ex.name.toLowerCase() === pendingQuery.toLowerCase())
    ) {
      const parsedSets = Math.max(1, Math.min(10, Number.parseInt(newExerciseSets, 10) || 3));
      const cleanReps = newExerciseReps.trim() || '8-10';
      nextExercises.push({
        name: pendingQuery,
        muscleGroups: [newExerciseMuscle],
        targetSets: parsedSets,
        targetReps: cleanReps,
      });
      if (onSaveCustomExercise) {
        await onSaveCustomExercise({
          id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          n: pendingQuery,
          m: [newExerciseMuscle],
          e: 'Custom',
          t: 'weighted',
          isCustom: true,
        });
      }
    }

    const cleanRoutine: WorkoutRoutine = {
      ...editingRoutine,
      name: cleanName,
      focusTag: editingRoutine.focusTag?.trim() || undefined,
      exercises: nextExercises,
    };
    const exists = sortedRoutines.some((r) => r.id === cleanRoutine.id);
    const nextList = exists
      ? sortedRoutines.map((r) => (r.id === cleanRoutine.id ? cleanRoutine : r))
      : [...sortedRoutines, cleanRoutine];
    await onUpdateRoutines(
      nextList.map((r, i) => ({ ...r, rotationOrder: i + 1 })),
    );
    setExerciseSearchQuery('');
    setEditingRoutine(null);
  };

  const handleAddRotationStep = async () => {
    const nextOrder = sortedRoutines.length + 1;
    const letter = ROTATION_LETTERS[sortedRoutines.length] ?? String(nextOrder);
    const created: WorkoutRoutine = {
      id: `custom-step-${Date.now()}`,
      name: `Session ${letter}`,
      focusTag: 'Custom focus',
      rotationOrder: nextOrder,
      exercises: [
        { name: 'Barbell Bench Press', muscleGroups: ['chest', 'triceps'], targetSets: 3, targetReps: '8-10' },
        { name: 'Lat Pulldown', muscleGroups: ['back', 'biceps'], targetSets: 3, targetReps: '8-10' },
      ],
    };
    await onUpdateRoutines([...sortedRoutines, created]);
    setPlanBuilderOpen(false);
    openRoutineEditor(created);
  };

  const handleMoveRotationStep = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sortedRoutines.length) return;
    const copyList = [...sortedRoutines];
    const [moved] = copyList.splice(index, 1);
    copyList.splice(target, 0, moved);
    await onUpdateRoutines(copyList.map((r, i) => ({ ...r, rotationOrder: i + 1 })));
  };

  const handleDeleteRoutine = async (routineId: string) => {
    if (sortedRoutines.length <= 1) return;
    const next = sortedRoutines
      .filter((r) => r.id !== routineId)
      .map((r, i) => ({ ...r, rotationOrder: i + 1 }));
    await onUpdateRoutines(next);
  };

  const handleAssignWeekdaySplit = async (dayIdx: number, routineId: string) => {
    if (routineId === 'rest') {
      const next = sortedRoutines.map((r) =>
        r.weekday === dayIdx ? { ...r, weekday: undefined } : r,
      );
      await onUpdateRoutines(next);
      return;
    }
    if (routineId === '__new__') {
      const created: WorkoutRoutine = {
        id: `weekday-${dayIdx}-${Date.now()}`,
        name: `${WEEKDAYS[dayIdx]} Split`,
        weekday: dayIdx,
        focusTag: 'Custom focus',
        rotationOrder: sortedRoutines.length + 1,
        exercises: [
          { name: 'Back Squat', muscleGroups: ['quads', 'glutes'], targetSets: 3, targetReps: '6-8' },
          { name: 'Barbell Bench Press', muscleGroups: ['chest', 'triceps'], targetSets: 3, targetReps: '8-10' },
        ],
      };
      await onUpdateRoutines([...sortedRoutines, created]);
      setPlanBuilderOpen(false);
      openRoutineEditor(created);
      return;
    }
    const next = sortedRoutines.map((r) => {
      if (r.id === routineId) return { ...r, weekday: dayIdx };
      if (r.weekday === dayIdx) return { ...r, weekday: undefined };
      return r;
    });
    await onUpdateRoutines(next);
  };

  const selectedDayRoutines = useMemo(
    () => sortedRoutines.filter((r) => r.weekday === selectedWeekday),
    [sortedRoutines, selectedWeekday],
  );

  return (
    <div className="flex flex-col gap-5 px-4 pt-6 pb-8">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label={`Back to ${backLabel}`}
          className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 py-1.5 text-[12.5px] font-bold text-[var(--ink-primary)] hover:border-[var(--brand-primary)]"
        >
          <ArrowLeft size={14} strokeWidth={2.4} />
          <span>Back to {backLabel}</span>
        </button>
      )}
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
          <button
            type="button"
            onClick={() => setPlanBuilderOpen(true)}
            className="larch-flow-btn inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] px-3.5 text-[12px] font-bold text-[var(--brand-primary)]"
          >
            <SlidersHorizontal size={13} strokeWidth={2.4} />
            <span>{planMode === 'rotation' ? 'Plan' : 'Plan Week'}</span>
          </button>
        </div>

        {/* Rotation vs Fixed Week vs Specials 3-Way Toggle */}
        <div
          role="radiogroup"
          aria-label="Schedule mode"
          className="grid grid-cols-3 gap-1 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
        >
          <button
            type="button"
            role="radio"
            aria-checked={planSection === 'rotation'}
            onClick={() => {
              setPlanSection('rotation');
              void handleModeChange('rotation');
            }}
            className="flex min-h-[42px] items-center justify-center gap-1 whitespace-nowrap rounded-[14px] px-1.5 text-[11.5px] font-bold transition-colors"
            style={{
              backgroundColor:
                planSection === 'rotation' ? 'var(--bg-surface-alt)' : 'transparent',
              color:
                planSection === 'rotation' ? 'var(--brand-primary)' : 'var(--ink-muted)',
              boxShadow: planSection === 'rotation' ? 'var(--shadow-card)' : 'none',
            }}
          >
            <RefreshCw size={12} strokeWidth={2.4} className="shrink-0" />
            <span>Rotation</span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={planSection === 'fixed_week'}
            onClick={() => {
              setPlanSection('fixed_week');
              void handleModeChange('fixed_week');
            }}
            className="flex min-h-[42px] items-center justify-center gap-1 whitespace-nowrap rounded-[14px] px-1.5 text-[11.5px] font-bold transition-colors"
            style={{
              backgroundColor:
                planSection === 'fixed_week' ? 'var(--bg-surface-alt)' : 'transparent',
              color:
                planSection === 'fixed_week' ? 'var(--brand-primary)' : 'var(--ink-muted)',
              boxShadow: planSection === 'fixed_week' ? 'var(--shadow-card)' : 'none',
            }}
          >
            <CalendarDays size={12} strokeWidth={2.4} className="shrink-0" />
            <span>Fixed Week</span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={planSection === 'specials'}
            onClick={() => setPlanSection('specials')}
            className="flex min-h-[42px] items-center justify-center gap-1 whitespace-nowrap rounded-[14px] px-1.5 text-[11.5px] font-bold transition-colors"
            style={{
              backgroundColor:
                planSection === 'specials' ? 'var(--bg-surface-alt)' : 'transparent',
              color:
                planSection === 'specials' ? 'var(--brand-accent)' : 'var(--ink-muted)',
              boxShadow: planSection === 'specials' ? 'var(--shadow-card)' : 'none',
            }}
          >
            <Flag size={12} strokeWidth={2.4} className="shrink-0" />
            <span>Specials</span>
          </button>
        </div>
      </header>

      {/* Specials Mode: Event-Focused Prep (HYROX, Marathons, Meets) */}
      {planSection === 'specials' && (
        <section aria-label="Specials event prep" className="flex flex-col gap-4">
          <div className="rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flag size={16} style={{ color: 'var(--brand-accent)' }} />
                <h2 className="font-display text-[17px] font-extrabold text-[var(--ink-primary)]">
                  Event-Based Focus Prep
                </h2>
              </div>
              {typeof daysOut === 'number' && !Number.isNaN(daysOut) && (
                <span className="num-tabular text-[12px] font-extrabold text-[var(--brand-accent)]">
                  {daysOut}d out
                </span>
              )}
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2.5">
              <input
                type="text"
                value={specialEventName}
                onChange={(e) => setSpecialEventName(e.target.value)}
                maxLength={44}
                placeholder="e.g. HYROX Mumbai, Half Marathon, Meet"
                aria-label="Event prep title"
                className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13.5px] font-bold text-[var(--ink-primary)]"
              />
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={specialEventDate}
                  onChange={(e) => setSpecialEventDate(e.target.value)}
                  aria-label="Event target date"
                  className="num-tabular min-h-[42px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13px] font-bold text-[var(--ink-primary)]"
                />
                <button
                  type="button"
                  disabled={savingSpecial || !specialEventName.trim()}
                  onClick={() => void handleSaveSpecialGoal()}
                  className="larch-flow-btn inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--brand-accent)] px-4 text-[12.5px] font-bold text-white disabled:opacity-60"
                >
                  {specialSavedMsg ? <Check size={14} strokeWidth={2.6} /> : null}
                  <span>
                    {savingSpecial ? 'Saving...' : specialSavedMsg ? 'Saved' : 'Save Goal'}
                  </span>
                </button>
              </div>
              {specialSavedMsg && (
                <p
                  role="status"
                  aria-live="polite"
                  className="text-[12px] font-bold text-[var(--state-success-ink)]"
                >
                  Saved {specialEventName.trim()} ({typeof daysOut === 'number' ? `${daysOut}d out` : specialEventDate}).
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <h3 className="font-display text-[15px] font-extrabold text-[var(--ink-primary)]">
              Special Training Blocks
            </h3>
            {specialBundles.map((bundle) => {
              const isSelected = activeBundleId === bundle.id;
              const isBusy = swappingBundleId === bundle.id;
              return (
                <div
                  key={bundle.id}
                  className="flex flex-col gap-3 rounded-[20px] border bg-[var(--bg-surface-alt)] p-4 shadow-[var(--shadow-card)]"
                  style={{
                    borderColor: isSelected ? 'var(--brand-accent)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
                        {bundle.name}
                      </p>
                      <p className="mt-0.5 text-[12.5px] font-medium text-[var(--ink-muted)]">
                        {bundle.subtitle}
                      </p>
                    </div>
                    <span className="num-tabular shrink-0 text-[11.5px] font-bold text-[var(--brand-accent)]">
                      {bundle.daysPerWeek}d/wk
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    {bundle.routines.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface)] px-3 py-2 text-[12px]"
                      >
                        <span className="truncate font-bold text-[var(--ink-primary)]">
                          {r.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => onStartRoutine(r)}
                          className="larch-flow-btn inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-full bg-[var(--brand-primary)] px-3 text-[11px] font-bold text-[var(--brand-primary-ink)]"
                        >
                          <Play size={10} fill="currentColor" />
                          <span>Start</span>
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleSelectBundle(bundle.id)}
                    className="larch-flow-btn flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full border border-[var(--brand-accent)] bg-[var(--brand-accent-soft)] text-[12.5px] font-bold text-[var(--brand-accent)]"
                  >
                    {isSelected ? <Check size={14} /> : <Flag size={13} />}
                    <span>{isSelected ? 'Active Special Plan' : 'Load into My Plan'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Rotation Mode: Up Next Spotlight */}
      {planSection === 'rotation' && upNextRoutine && (
        <section
          aria-label="Up next session"
          className="rounded-[24px] border-2 border-[var(--brand-primary)] bg-[var(--bg-surface-alt)] p-5 shadow-[var(--shadow-card)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-extrabold tracking-[0.06em] text-[var(--brand-primary)] uppercase">
                  Up Next · Step {ROTATION_LETTERS[cursorIndex] ?? cursorIndex + 1}
                </span>
              </div>
              <h2 className="mt-1.5 font-display text-[20px] leading-tight font-extrabold text-[var(--ink-primary)]">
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

          <div className="mt-3 flex flex-col gap-1.5">
            {upNextRoutine.exercises.map((ex, i) => (
              <div
                key={`${upNextRoutine.id}-up-${i}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[12px]"
              >
                <span className="truncate font-semibold text-[var(--ink-primary)]">{ex.name}</span>
                <span className="num-tabular shrink-0 font-mono text-[11.5px] font-bold text-[var(--brand-primary)]">
                  {ex.targetSets} x {ex.targetReps}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onStartRoutine(upNextRoutine)}
              className="larch-flow-btn inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[13.5px] font-extrabold transition-colors"
              style={{
                backgroundColor: 'var(--brand-primary)',
                color: 'var(--brand-primary-ink)',
              }}
            >
              <Play size={14} fill="currentColor" strokeWidth={2.2} className="shrink-0" />
              <span>Start Next</span>
            </button>

            <button
              type="button"
              onClick={() => openRoutineEditor(upNextRoutine)}
              aria-label={`Edit ${upNextRoutine.name}`}
              className="larch-flow-btn flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]"
            >
              <Pencil size={15} />
            </button>

            {sortedRoutines.length > 1 && (
              <button
                type="button"
                onClick={() => void handleSkipNext()}
                className="larch-flow-btn inline-flex min-h-[46px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 text-[12.5px] font-bold text-[var(--ink-primary)]"
              >
                <SkipForward size={14} className="shrink-0" />
                <span>Next</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* Fixed Week Mode: Mon-Sun Calendar Strip with Dates */}
      {planSection === 'fixed_week' && (
        <section
          aria-label="Weekly schedule"
          className="rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4"
        >
          <div className="grid grid-cols-7 gap-1.5" role="tablist" aria-label="Days of week">
            {weekDates.map((d) => {
              const assigned = sortedRoutines.filter((r) => r.weekday === d.dayIdx);
              const isSelected = selectedWeekday === d.dayIdx;
              return (
                <button
                  key={d.label}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedWeekday(d.dayIdx)}
                  className="flex min-h-[66px] flex-col items-center justify-center gap-1 rounded-[14px] border transition-colors"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--brand-primary)'
                      : assigned.length > 0
                        ? 'var(--brand-primary-soft)'
                        : 'var(--bg-canvas)',
                    color: isSelected ? 'var(--brand-primary-ink)' : 'var(--ink-primary)',
                    borderColor: isSelected
                      ? 'var(--brand-primary)'
                      : d.isToday
                        ? 'var(--brand-primary)'
                        : 'var(--border-subtle)',
                  }}
                >
                  <span className="text-[10.5px] font-bold opacity-85">{d.label}</span>
                  <span className="num-tabular font-display text-[14px] leading-none font-extrabold">
                    {d.dateNum}
                  </span>
                  <span className="flex h-1.5 items-center gap-0.5" aria-hidden="true">
                    {assigned.length > 0 ? (
                      assigned.map((r) => (
                        <span
                          key={r.id}
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor: isSelected ? '#0A0907' : 'var(--brand-primary)',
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
              <div className="flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold tracking-[0.05em] text-[var(--brand-primary)] uppercase">
                    {weekDates[selectedWeekday]?.label} {weekDates[selectedWeekday]?.dateNum} · Planned
                  </p>
                  <p className="truncate font-display text-[15px] font-bold text-[var(--ink-primary)]">
                    {selectedDayRoutines[0].name}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`Edit ${WEEKDAYS[selectedWeekday]} split`}
                    onClick={() => openRoutineEditor(selectedDayRoutines[0])}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--ink-primary)]"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartRoutine(selectedDayRoutines[0])}
                    className="larch-flow-btn flex min-h-[40px] items-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-4 text-[13px] font-bold text-[var(--brand-primary-ink)]"
                  >
                    <Play size={13} fill="currentColor" />
                    <span>Start</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <p className="text-[12.5px] font-semibold text-[var(--ink-muted)]">
                  {weekDates[selectedWeekday]?.label} {weekDates[selectedWeekday]?.dateNum} is an open rest day.
                </p>
                <button
                  type="button"
                  onClick={() => setPlanBuilderOpen(true)}
                  className="shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 py-1.5 text-[12px] font-bold text-[var(--brand-primary)]"
                >
                  Assign Split
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Routines List with Per-Day Edit Icon + A x B Sets/Reps */}
      {planSection !== 'specials' && (
      <section aria-label="Planned routines" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
            Active Routines
          </h2>
          <button
            type="button"
            onClick={() => setPlanBuilderOpen(true)}
            className="text-[12px] font-bold text-[var(--brand-primary)] hover:underline"
          >
            {planMode === 'rotation' ? 'Customize rotation' : 'Customize week'}
          </button>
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
                className="rounded-[20px] border bg-[var(--bg-surface-alt)] p-4 shadow-[var(--shadow-card)]"
                style={{
                  borderColor: isUpNext ? 'var(--brand-primary)' : 'var(--border-subtle)',
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="text-[11px] font-extrabold tracking-[0.05em] uppercase"
                        style={{
                          color: isUpNext ? 'var(--brand-primary)' : 'var(--ink-muted)',
                        }}
                      >
                        {dayTag}
                      </span>
                      <span className="num-tabular text-[11.5px] font-semibold text-[var(--ink-muted)]">
                        {routine.exercises.length} exercises · {totalSets} sets
                      </span>
                    </div>

                    <div className="mt-1 flex items-center gap-2">
                      <h3 className="truncate font-display text-[17px] leading-snug font-extrabold text-[var(--ink-primary)]">
                        {routine.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => openRoutineEditor(routine)}
                        aria-label={`Edit ${routine.name}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-muted)] transition-colors hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)]"
                      >
                        <Pencil size={13} />
                      </button>
                    </div>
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

                {/* Exercise Rows with A x B Sets x Reps */}
                <div className="mt-3 flex flex-col gap-1.5">
                  {routine.exercises.map((ex, exIdx) => (
                    <div
                      key={`${routine.id}-ex-${exIdx}`}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-surface)] px-2.5 py-1.5 text-[12px]"
                    >
                      <span className="truncate font-semibold text-[var(--ink-primary)]">
                        {ex.name}
                      </span>
                      <span className="num-tabular shrink-0 font-mono text-[11.5px] font-bold text-[var(--brand-primary)]">
                        {ex.targetSets} x {ex.targetReps}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openRoutineEditor(routine)}
                    className="larch-flow-btn inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 text-[12.5px] font-bold text-[var(--ink-primary)] hover:border-[var(--brand-primary)]"
                  >
                    <Pencil size={13} />
                    <span>Edit Day</span>
                  </button>
                  <FlowButton
                    variant="primary"
                    size="sm"
                    onClick={() => onStartRoutine(routine)}
                    className="min-h-[42px]"
                  >
                    <Play size={13} fill="currentColor" />
                    <span>Start Session</span>
                  </FlowButton>
                </div>
              </article>
            );
          })}
        </div>
      </section>
      )}

      {/* Starter Plans Picker (Collapsible to keep Plan clean on mobile) */}
      {planSection !== 'specials' && (
      <section aria-label="Starter plans" className="flex flex-col gap-2.5">
        <button
          type="button"
          aria-expanded={starterPlansOpen}
          onClick={() => setStarterPlansOpen((prev) => !prev)}
          className="flex min-h-[48px] w-full items-center justify-between gap-2 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 py-3 text-left transition-colors"
        >
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-extrabold text-[var(--ink-primary)]">
              Browse Starter Splits
            </h2>
            <p className="text-[12px] font-medium text-[var(--ink-muted)]">
              {regularStarterBundles.length} ready templates · Swap anytime
            </p>
          </div>
          <span className="shrink-0 text-[12px] font-bold text-[var(--brand-primary)]">
            {starterPlansOpen ? 'Hide' : 'Show'}
          </span>
        </button>

        {starterPlansOpen && (
          <div className="grid grid-cols-1 gap-2.5">
            {regularStarterBundles.map((bundle) => {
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
                      <span className="num-tabular shrink-0 text-[11.5px] font-bold text-[var(--ink-muted)]">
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
        )}
      </section>
      )}

      {/* Weekly Coach (Scoped exclusively to Specials so it never repeats across Rotation & Fixed Week) */}
      {planSection === 'specials' && (
      <section
        aria-label="Weekly Coach"
        className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 py-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-[16px] font-extrabold tracking-[-0.02em] text-[var(--ink-primary)]">
              Weekly Coach
            </h2>
            <p className="mt-0.5 text-[12.5px] font-medium text-[var(--ink-muted)]">
              3 balanced sessions shaped around your week.
            </p>
          </div>

          <button
            type="button"
            disabled={coworkLoading}
            onClick={() => void handleAskCowork()}
            className="larch-flow-btn inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--ink-primary)] px-4 text-[12.5px] font-bold text-[var(--bg-canvas)] transition-colors hover:bg-[var(--brand-primary)] hover:text-[var(--brand-primary-ink)] disabled:opacity-60"
          >
            {coworkLoading ? <Loader2 size={13} className="animate-spin" /> : null}
            <span>{coworkLoading ? 'Planning...' : coworkPlan ? 'Refresh' : 'Plan Week'}</span>
            {!coworkLoading && <ArrowRight size={13} />}
          </button>
        </div>

        {coworkPlan && (
          <div className="mt-4 flex flex-col gap-3.5">
            <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
              <p className="font-display text-[15px] leading-snug font-extrabold text-[var(--ink-primary)]">
                {coworkPlan.coachHeadline}
              </p>
              <p className="mt-1.5 text-[13px] leading-[1.55] font-medium text-[var(--ink-muted)]">
                {coworkPlan.encouragement}
              </p>
              {prismPacing && (
                <p className="mt-2 border-t border-[var(--border-subtle)] pt-2 text-[11.5px] font-semibold text-[var(--ink-muted)]">
                  <span className="font-mono text-[10.5px] font-bold tracking-[0.06em] text-[var(--brand-primary)] uppercase">
                    Pacing ({prismPacing.decision.replace('_', ' ')})
                  </span>
                  {' · '}
                  {prismPacing.partnerNote}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-3">
              {coworkPlan.sessions.slice(0, 3).map((session, sIdx) => (
                <article
                  key={`${session.dayLabel}-${sIdx}`}
                  className="flex flex-col gap-3 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
                >
                  <div>
                    <p className="font-mono text-[11px] font-extrabold tracking-[0.08em] text-[var(--brand-primary)] uppercase">
                      {session.dayLabel}
                    </p>
                    <h3 className="mt-1 font-display text-[15.5px] leading-snug font-bold text-[var(--ink-primary)]">
                      {session.focus}
                    </h3>
                  </div>

                  <ul className="flex flex-col divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3">
                    {session.exercises.map((ex, eIdx) => (
                      <li
                        key={`${session.dayLabel}-ex-${eIdx}`}
                        className="flex items-center justify-between gap-3 py-2 text-[12.5px]"
                      >
                        <span className="min-w-0 flex-1 font-semibold text-[var(--ink-primary)]">
                          {ex.name}
                        </span>
                        <span className="num-tabular shrink-0 font-mono text-[11.5px] font-bold text-[var(--brand-primary)]">
                          {ex.sets} x {ex.reps}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => onLoadCoworkSession(session)}
                    className="larch-flow-btn flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] px-4 text-[13px] font-bold text-[var(--brand-primary)]"
                  >
                    <span>Load into Log</span>
                    <ArrowRight size={14} />
                  </button>
                </article>
              ))}
            </div>
          </div>
        )}
      </section>
      )}

      {/* Central Plan Customizer Modal (Rotation OR Fixed Week) */}
      {planBuilderOpen && (
        <ModalShell
          title={planMode === 'rotation' ? 'Customize Rotation' : 'Plan Your Week'}
          subtitle={
            planMode === 'rotation'
              ? 'Reorder steps, add days, or edit any routine'
              : 'Tap any day to assign or customize its split'
          }
          onClose={() => setPlanBuilderOpen(false)}
          variant="sheet"
        >
          {planMode === 'rotation' ? (
            <div className="flex flex-col gap-3 pb-3">
              {sortedRoutines.map((routine, idx) => (
                <div
                  key={`builder-rot-${routine.id}`}
                  className="flex items-center justify-between gap-2 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[10.5px] font-bold text-[var(--brand-primary)] uppercase">
                      Step {ROTATION_LETTERS[idx] ?? idx + 1}
                    </p>
                    <p className="truncate font-display text-[14.5px] font-bold text-[var(--ink-primary)]">
                      {routine.name}
                    </p>
                    <p className="text-[11.5px] text-[var(--ink-muted)]">
                      {routine.exercises.length} exercises
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label={`Move ${routine.name} up`}
                      onClick={() => void handleMoveRotationStep(idx, -1)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] disabled:opacity-35"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sortedRoutines.length - 1}
                      aria-label={`Move ${routine.name} down`}
                      onClick={() => void handleMoveRotationStep(idx, 1)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] disabled:opacity-35"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit ${routine.name}`}
                      onClick={() => {
                        setPlanBuilderOpen(false);
                        openRoutineEditor(routine);
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--brand-primary)]"
                    >
                      <Pencil size={14} />
                    </button>
                    {sortedRoutines.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Remove ${routine.name}`}
                        onClick={() => void handleDeleteRoutine(routine.id)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--state-danger-ink)]"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => void handleAddRotationStep()}
                className="larch-flow-btn mt-1 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] text-[14px] font-bold text-[var(--brand-primary-ink)]"
              >
                <Plus size={16} />
                <span>Add Rotation Step</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5 pb-3">
              {weekDates.map((d) => {
                const assigned = sortedRoutines.find((r) => r.weekday === d.dayIdx);
                return (
                  <div
                    key={`week-plan-${d.label}`}
                    className="flex items-center justify-between gap-2.5 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 py-2.5"
                  >
                    <div className="w-[54px] shrink-0">
                      <p className="font-display text-[14px] font-extrabold text-[var(--ink-primary)]">
                        {d.label}
                      </p>
                      <p className="num-tabular text-[11px] font-semibold text-[var(--ink-muted)]">
                        {d.dateNum}
                      </p>
                    </div>

                    <div className="relative min-w-0 flex-1">
                      <select
                        aria-label={`Assign workout for ${d.label}`}
                        value={assigned?.id ?? 'rest'}
                        onChange={(e) => void handleAssignWeekdaySplit(d.dayIdx, e.target.value)}
                        className="h-10 w-full appearance-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-0 pr-8 pl-3 text-[12.5px] leading-10 font-bold text-[var(--ink-primary)]"
                      >
                        <option value="rest">Rest / Recovery</option>
                        {sortedRoutines.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                        <option value="__new__">+ New custom split...</option>
                      </select>
                      <ChevronDown
                        size={14}
                        className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[var(--ink-muted)]"
                      />
                    </div>

                    {assigned && (
                      <button
                        type="button"
                        aria-label={`Edit ${d.label} split`}
                        onClick={() => {
                          setPlanBuilderOpen(false);
                          openRoutineEditor(assigned);
                        }}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--brand-primary)]"
                      >
                        <Pencil size={14} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </ModalShell>
      )}

      {/* Per-Day Routine Editor Modal */}
      {editingRoutine && (
        <ModalShell
          title={`Edit ${editingRoutine.name}`}
          subtitle="Rename, adjust sets x reps, or add exercises"
          onClose={() => setEditingRoutine(null)}
          variant="sheet"
        >
          <form onSubmit={handleSaveEditedRoutine} className="flex flex-col gap-4 pb-4">
            <div className="grid grid-cols-1 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-[11.5px] font-bold text-[var(--ink-muted)]">Day Name</span>
                <input
                  type="text"
                  value={editingRoutine.name}
                  onChange={(e) =>
                    setEditingRoutine({ ...editingRoutine, name: e.target.value.slice(0, 36) })
                  }
                  required
                  className="h-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 text-[14px] font-bold text-[var(--ink-primary)]"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11.5px] font-bold text-[var(--ink-muted)]">Focus Tag</span>
                <input
                  type="text"
                  value={editingRoutine.focusTag ?? ''}
                  onChange={(e) =>
                    setEditingRoutine({
                      ...editingRoutine,
                      focusTag: e.target.value.slice(0, 48),
                    })
                  }
                  placeholder="e.g. Chest · Shoulders · Triceps"
                  className="h-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 text-[13.5px] font-semibold text-[var(--ink-primary)]"
                />
              </label>
            </div>

            {/* Existing Exercises with Inline Sets x Reps Controls */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] font-bold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
                  Exercises ({editingRoutine.exercises.length})
                </p>
                {lastAddedExerciseName && (
                  <span
                    role="status"
                    aria-live="polite"
                    className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[var(--state-success-ink)]"
                  >
                    <Check size={12} strokeWidth={2.8} />
                    <span>Added {lastAddedExerciseName}</span>
                  </span>
                )}
              </div>
              {editingRoutine.exercises.map((ex, idx) => (
                <div
                  key={`edit-ex-${idx}`}
                  className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-2.5"
                >
                  <input
                    type="text"
                    value={ex.name}
                    aria-label="Exercise name"
                    onChange={(e) => {
                      const next = [...editingRoutine.exercises];
                      next[idx] = { ...ex, name: e.target.value };
                      setEditingRoutine({ ...editingRoutine, exercises: next });
                    }}
                    className="min-w-0 flex-1 bg-transparent text-[13px] font-bold text-[var(--ink-primary)] focus:outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={ex.targetSets}
                    aria-label="Target sets"
                    onChange={(e) => {
                      const next = [...editingRoutine.exercises];
                      next[idx] = {
                        ...ex,
                        targetSets: Math.max(1, Number.parseInt(e.target.value, 10) || 1),
                      };
                      setEditingRoutine({ ...editingRoutine, exercises: next });
                    }}
                    className="num-tabular h-8 w-11 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-center text-[12px] font-bold text-[var(--ink-primary)]"
                  />
                  <span className="text-[11px] font-bold text-[var(--ink-muted)]">x</span>
                  <input
                    type="text"
                    value={ex.targetReps}
                    aria-label="Target reps"
                    onChange={(e) => {
                      const next = [...editingRoutine.exercises];
                      next[idx] = { ...ex, targetReps: e.target.value.slice(0, 12) };
                      setEditingRoutine({ ...editingRoutine, exercises: next });
                    }}
                    className="num-tabular h-8 w-14 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-center text-[12px] font-bold text-[var(--ink-primary)]"
                  />
                  <button
                    type="button"
                    aria-label={`Delete ${ex.name}`}
                    onClick={() => {
                      const next = editingRoutine.exercises.filter((_, i) => i !== idx);
                      setEditingRoutine({ ...editingRoutine, exercises: next });
                    }}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--state-danger-ink)]"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            {/* Searchable Exercise Picker (Zero Hardcoded Option Chips; Empty Search -> Add Your Own) */}
            <div className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11.5px] font-bold text-[var(--ink-muted)]">Add Exercise</p>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={newExerciseSets}
                    onChange={(e) => setNewExerciseSets(e.target.value)}
                    aria-label="New exercise sets"
                    className="num-tabular h-7 w-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-center text-[11.5px] font-bold text-[var(--ink-primary)]"
                  />
                  <span className="text-[10.5px] font-bold text-[var(--ink-muted)]">x</span>
                  <input
                    type="text"
                    value={newExerciseReps}
                    onChange={(e) => setNewExerciseReps(e.target.value)}
                    aria-label="New exercise reps"
                    className="num-tabular h-7 w-14 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-center text-[11.5px] font-bold text-[var(--ink-primary)]"
                  />
                </div>
              </div>

              <label className="relative mt-2 flex items-center">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 text-[var(--ink-muted)]"
                />
                <input
                  type="search"
                  value={exerciseSearchQuery}
                  onChange={(e) => setExerciseSearchQuery(e.target.value)}
                  placeholder="Search exercises or type your own..."
                  aria-label="Search exercises to add"
                  className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] pr-3 pl-9 text-[13px] font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--brand-primary)] focus:outline-none"
                />
              </label>

              {searchedCatalogExercises.length > 0 ? (
                <ul
                  aria-label="Exercise search results"
                  className="mt-2.5 flex max-h-[196px] flex-col divide-y divide-[var(--border-subtle)] overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]"
                >
                  {searchedCatalogExercises.map((item) => {
                    const alreadyInPlan = editingRoutine.exercises.some(
                      (ex) => ex.name.toLowerCase() === item.n.toLowerCase(),
                    );
                    const primaryMuscle = item.m[0] ? MUSCLE_PRETTY[item.m[0]] : 'General';
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => handleAddCatalogExerciseToDraft(item)}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors hover:bg-[var(--bg-surface)]"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-bold text-[var(--ink-primary)]">
                              {item.n}
                            </p>
                            <p className="truncate text-[11px] font-semibold text-[var(--ink-muted)]">
                              {primaryMuscle} · {item.e}
                            </p>
                          </div>
                          <span
                            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold"
                            style={{
                              backgroundColor: alreadyInPlan
                                ? 'var(--brand-primary-soft)'
                                : 'var(--brand-primary)',
                              color: alreadyInPlan
                                ? 'var(--brand-primary)'
                                : 'var(--brand-primary-ink)',
                            }}
                          >
                            <Plus size={12} />
                            <span>{alreadyInPlan ? 'Add again' : 'Add'}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="mt-2.5 flex flex-col gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-3">
                  <div>
                    <p className="text-[12.5px] font-extrabold text-[var(--ink-primary)]">
                      Add &ldquo;{exerciseSearchQuery.trim() || 'your own exercise'}&rdquo;
                    </p>
                    <p className="mt-0.5 text-[11.5px] font-medium text-[var(--ink-muted)]">
                      Not in the list yet. Pick its primary muscle and add it to your block.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <select
                        aria-label="Primary muscle group"
                        value={newExerciseMuscle}
                        onChange={(e) => setNewExerciseMuscle(e.target.value as MuscleGroup)}
                        className="h-10 w-full appearance-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-0 pr-8 pl-3 text-[12.5px] leading-10 font-bold text-[var(--ink-primary)]"
                      >
                        {ALL_MUSCLE_GROUPS.map((m) => (
                          <option key={m} value={m}>
                            {MUSCLE_PRETTY[m]}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        size={14}
                        className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[var(--ink-muted)]"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={!exerciseSearchQuery.trim()}
                      onClick={() => void handleAddCustomExerciseToDraft()}
                      className="larch-flow-btn inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-4 text-[12px] font-bold text-[var(--brand-primary-ink)] disabled:opacity-50"
                    >
                      <Plus size={14} />
                      <span>Add Your Own</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              className="larch-flow-btn flex min-h-[48px] w-full items-center justify-center rounded-full bg-[var(--brand-primary)] text-[14.5px] font-bold text-[var(--brand-primary-ink)]"
            >
              Save Routine
            </button>
          </form>
        </ModalShell>
      )}
    </div>
  );
};
