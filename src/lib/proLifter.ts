import {
  ALL_MUSCLE_GROUPS,
  type CatalogExercise,
  type ExerciseBlock,
  type GymEquipmentProfile,
  type MuscleGroup,
  type MuscleIntensityMap,
  type WorkoutCheckpoint,
  type WorkoutRoutine,
} from '../contracts/types';
import { sanitizeUserText } from './sanitizer';
import { aggregateMuscleIntensity, createEmptyMuscleMap } from './workoutLogic';

export const DEFAULT_EQUIPMENT_PROFILE: GymEquipmentProfile = {
  id: 'default-gym',
  name: 'Main Gym',
  barWeightKg: 20,
  availablePlatesKg: [25, 20, 15, 10, 5, 2.5, 1.25],
  ownedEquipment: [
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
  ],
};

export const FALLBACK_CORE_EXERCISES: readonly CatalogExercise[] = [
  { id: 'core-1', n: 'Barbell Bench Press', m: ['chest', 'triceps', 'shoulders'], e: 'Barbell', t: 'weighted', s: ['Plant feet firmly, retract shoulder blades, lower bar to mid-chest.', 'Press smoothly back to lockout.'] },
  { id: 'core-2', n: 'Incline Dumbbell Press', m: ['chest', 'shoulders', 'triceps'], e: 'Dumbbell', t: 'weighted', s: ['Set bench at 30 degrees and lower dumbbells with control.', 'Drive straight up without banging bells together.'] },
  { id: 'core-3', n: 'Dumbbell Chest Fly', m: ['chest', 'shoulders'], e: 'Dumbbell', t: 'weighted', s: ['Keep a soft bend in elbows and arc arms wide.', 'Squeeze chest smoothly back over center.'] },
  { id: 'core-4', n: 'Cable Chest Fly', m: ['chest', 'shoulders'], e: 'Cable', t: 'weighted' },
  { id: 'core-5', n: 'Push-Up', m: ['chest', 'triceps', 'core'], e: 'Bodyweight', t: 'bodyweight' },
  { id: 'core-6', n: 'Lat Pulldown', m: ['back', 'biceps'], e: 'Cable', t: 'weighted' },
  { id: 'core-7', n: 'Barbell Bent-Over Row', m: ['back', 'biceps', 'core'], e: 'Barbell', t: 'weighted' },
  { id: 'core-8', n: 'Chest-Supported Dumbbell Row', m: ['back', 'biceps'], e: 'Dumbbell', t: 'weighted' },
  { id: 'core-9', n: 'Seated Cable Row', m: ['back', 'biceps'], e: 'Cable', t: 'weighted' },
  { id: 'core-10', n: 'Pull-Up', m: ['back', 'biceps', 'core'], e: 'Bodyweight', t: 'bodyweight' },
  { id: 'core-11', n: 'Back Squat', m: ['quads', 'glutes', 'core'], e: 'Barbell', t: 'weighted' },
  { id: 'core-12', n: 'Goblet Squat', m: ['quads', 'glutes', 'core'], e: 'Dumbbell', t: 'weighted' },
  { id: 'core-13', n: 'Leg Press', m: ['quads', 'glutes'], e: 'Machine', t: 'weighted' },
  { id: 'core-14', n: 'Romanian Deadlift', m: ['hamstrings', 'glutes', 'back'], e: 'Barbell', t: 'weighted' },
  { id: 'core-15', n: 'Walking Dumbbell Lunges', m: ['quads', 'glutes'], e: 'Dumbbell', t: 'weighted' },
  { id: 'core-16', n: 'Seated Leg Curl', m: ['hamstrings'], e: 'Machine', t: 'weighted' },
  { id: 'core-17', n: 'Standing Calf Raise', m: ['calves'], e: 'Machine', t: 'weighted' },
  { id: 'core-18', n: 'Overhead Barbell Press', m: ['shoulders', 'triceps', 'core'], e: 'Barbell', t: 'weighted' },
  { id: 'core-19', n: 'Cable Lateral Raise', m: ['shoulders'], e: 'Cable', t: 'weighted' },
  { id: 'core-20', n: 'Dumbbell Lateral Raise', m: ['shoulders'], e: 'Dumbbell', t: 'weighted' },
  { id: 'core-21', n: 'Face Pull', m: ['shoulders', 'back'], e: 'Cable', t: 'weighted' },
  { id: 'core-22', n: 'EZ-Bar Bicep Curl', m: ['biceps'], e: 'EZ Bar', t: 'weighted' },
  { id: 'core-23', n: 'Cable Tricep Pushdown', m: ['triceps'], e: 'Cable', t: 'weighted' },
  { id: 'core-24', n: 'Forearm Plank Hold', m: ['core'], e: 'Bodyweight', t: 'timed' },
  { id: 'core-25', n: 'Dead Bug Core Hold', m: ['core'], e: 'Bodyweight', t: 'bodyweight' },
  { id: 'hyrox-sled-push', n: 'HYROX Sled Push', m: ['quads', 'glutes', 'core'], e: 'HYROX', t: 'distance' },
  { id: 'hyrox-sled-pull', n: 'HYROX Sled Pull', m: ['back', 'biceps', 'hamstrings'], e: 'HYROX', t: 'distance' },
  { id: 'hyrox-wall-balls', n: 'HYROX Wall Balls', m: ['quads', 'glutes', 'shoulders'], e: 'HYROX', t: 'weighted' },
  { id: 'hyrox-farmers-carry', n: 'HYROX Farmers Carry', m: ['core', 'back', 'shoulders'], e: 'HYROX', t: 'distance' },
] as const;

export interface StarterPlanBundle {
  id: string;
  name: string;
  subtitle: string;
  daysPerWeek: number;
  routines: WorkoutRoutine[];
}

export const STARTER_PLAN_BUNDLES: readonly StarterPlanBundle[] = [
  {
    id: 'ppl',
    name: 'Push / Pull / Legs',
    subtitle: 'Classic 3-day split with balanced recovery',
    daysPerWeek: 3,
    routines: [
      {
        id: 'rt-ppl-push',
        name: 'Push Day',
        weekday: 0,
        rotationOrder: 0,
        focusTag: 'Chest · Shoulders · Triceps',
        exercises: [
          { name: 'Barbell Bench Press', muscleGroups: ['chest', 'triceps', 'shoulders'], targetSets: 3, targetReps: '6-8', equipment: 'Barbell', trackingMode: 'weighted' },
          { name: 'Incline Dumbbell Press', muscleGroups: ['chest', 'shoulders', 'triceps'], targetSets: 3, targetReps: '8-10', equipment: 'Dumbbell', trackingMode: 'weighted' },
          { name: 'Cable Lateral Raise', muscleGroups: ['shoulders'], targetSets: 3, targetReps: '12-15', equipment: 'Cable', trackingMode: 'weighted' },
          { name: 'Cable Tricep Pushdown', muscleGroups: ['triceps'], targetSets: 3, targetReps: '10-12', equipment: 'Cable', trackingMode: 'weighted' },
        ],
      },
      {
        id: 'rt-ppl-pull',
        name: 'Pull Day',
        weekday: 2,
        rotationOrder: 1,
        focusTag: 'Back · Rear Delts · Biceps',
        exercises: [
          { name: 'Lat Pulldown', muscleGroups: ['back', 'biceps'], targetSets: 3, targetReps: '8-10', equipment: 'Cable', trackingMode: 'weighted' },
          { name: 'Chest-Supported Dumbbell Row', muscleGroups: ['back', 'biceps'], targetSets: 3, targetReps: '8-10', equipment: 'Dumbbell', trackingMode: 'weighted' },
          { name: 'Face Pull', muscleGroups: ['shoulders', 'back'], targetSets: 3, targetReps: '12-15', equipment: 'Cable', trackingMode: 'weighted' },
          { name: 'EZ-Bar Bicep Curl', muscleGroups: ['biceps'], targetSets: 3, targetReps: '10-12', equipment: 'EZ Bar', trackingMode: 'weighted' },
        ],
      },
      {
        id: 'rt-ppl-legs',
        name: 'Leg Day',
        weekday: 4,
        rotationOrder: 2,
        focusTag: 'Quads · Hamstrings · Glutes',
        exercises: [
          { name: 'Back Squat', muscleGroups: ['quads', 'glutes', 'core'], targetSets: 3, targetReps: '6-8', equipment: 'Barbell', trackingMode: 'weighted' },
          { name: 'Romanian Deadlift', muscleGroups: ['hamstrings', 'glutes', 'back'], targetSets: 3, targetReps: '8-10', equipment: 'Barbell', trackingMode: 'weighted' },
          { name: 'Walking Dumbbell Lunges', muscleGroups: ['quads', 'glutes'], targetSets: 3, targetReps: '10', equipment: 'Dumbbell', trackingMode: 'weighted' },
          { name: 'Standing Calf Raise', muscleGroups: ['calves'], targetSets: 3, targetReps: '12-15', equipment: 'Machine', trackingMode: 'weighted' },
        ],
      },
    ],
  },
  {
    id: 'upper_lower',
    name: 'Upper / Lower',
    subtitle: '4 calm sessions mixing strength and posture',
    daysPerWeek: 4,
    routines: [
      {
        id: 'rt-ul-upper-a',
        name: 'Upper Strength A',
        weekday: 0,
        rotationOrder: 0,
        focusTag: 'Horizontal Push & Pull',
        exercises: [
          { name: 'Incline Dumbbell Press', muscleGroups: ['chest', 'shoulders', 'triceps'], targetSets: 3, targetReps: '8-10', equipment: 'Dumbbell', trackingMode: 'weighted' },
          { name: 'Seated Cable Row', muscleGroups: ['back', 'biceps'], targetSets: 3, targetReps: '8-10', equipment: 'Cable', trackingMode: 'weighted' },
          { name: 'Dumbbell Lateral Raise', muscleGroups: ['shoulders'], targetSets: 3, targetReps: '12-15', equipment: 'Dumbbell', trackingMode: 'weighted' },
        ],
      },
      {
        id: 'rt-ul-lower-a',
        name: 'Lower Strength A',
        weekday: 1,
        rotationOrder: 1,
        focusTag: 'Squat & Posterior Chain',
        exercises: [
          { name: 'Back Squat', muscleGroups: ['quads', 'glutes', 'core'], targetSets: 3, targetReps: '6-8', equipment: 'Barbell', trackingMode: 'weighted' },
          { name: 'Seated Leg Curl', muscleGroups: ['hamstrings'], targetSets: 3, targetReps: '10-12', equipment: 'Machine', trackingMode: 'weighted' },
          { name: 'Forearm Plank Hold', muscleGroups: ['core'], targetSets: 3, targetReps: '45', equipment: 'Bodyweight', trackingMode: 'timed' },
        ],
      },
      {
        id: 'rt-ul-upper-b',
        name: 'Upper Balance B',
        weekday: 3,
        rotationOrder: 2,
        focusTag: 'Vertical Push & Pull',
        exercises: [
          { name: 'Overhead Barbell Press', muscleGroups: ['shoulders', 'triceps', 'core'], targetSets: 3, targetReps: '6-8', equipment: 'Barbell', trackingMode: 'weighted' },
          { name: 'Lat Pulldown', muscleGroups: ['back', 'biceps'], targetSets: 3, targetReps: '8-10', equipment: 'Cable', trackingMode: 'weighted' },
          { name: 'Cable Chest Fly', muscleGroups: ['chest'], targetSets: 3, targetReps: '12', equipment: 'Cable', trackingMode: 'weighted' },
        ],
      },
      {
        id: 'rt-ul-lower-b',
        name: 'Lower Hinge B',
        weekday: 5,
        rotationOrder: 3,
        focusTag: 'Hinge & Single-Leg',
        exercises: [
          { name: 'Romanian Deadlift', muscleGroups: ['hamstrings', 'glutes', 'back'], targetSets: 3, targetReps: '8', equipment: 'Barbell', trackingMode: 'weighted' },
          { name: 'Leg Press', muscleGroups: ['quads', 'glutes'], targetSets: 3, targetReps: '10-12', equipment: 'Machine', trackingMode: 'weighted' },
          { name: 'Standing Calf Raise', muscleGroups: ['calves'], targetSets: 3, targetReps: '12-15', equipment: 'Machine', trackingMode: 'weighted' },
        ],
      },
    ],
  },
  {
    id: 'hyrox_engine',
    name: 'HYROX Engine + Strength',
    subtitle: '3-day hybrid lifting & functional stations',
    daysPerWeek: 3,
    routines: [
      {
        id: 'rt-hyrox-a',
        name: 'HYROX Lower & Sleds',
        weekday: 1,
        rotationOrder: 0,
        focusTag: 'Sled Push · Squats · Core',
        exercises: [
          { name: 'Back Squat', muscleGroups: ['quads', 'glutes', 'core'], targetSets: 3, targetReps: '6-8', equipment: 'Barbell', trackingMode: 'weighted' },
          { name: 'HYROX Sled Push', muscleGroups: ['quads', 'glutes', 'core'], targetSets: 4, targetReps: '25', equipment: 'HYROX', trackingMode: 'distance' },
          { name: 'HYROX Wall Balls', muscleGroups: ['quads', 'glutes', 'shoulders'], targetSets: 3, targetReps: '15', equipment: 'HYROX', trackingMode: 'weighted' },
        ],
      },
      {
        id: 'rt-hyrox-b',
        name: 'HYROX Pull & Carries',
        weekday: 3,
        rotationOrder: 1,
        focusTag: 'Sled Pull · Carries · Upper',
        exercises: [
          { name: 'HYROX Sled Pull', muscleGroups: ['back', 'biceps', 'hamstrings'], targetSets: 4, targetReps: '25', equipment: 'HYROX', trackingMode: 'distance' },
          { name: 'Incline Dumbbell Press', muscleGroups: ['chest', 'shoulders', 'triceps'], targetSets: 3, targetReps: '10', equipment: 'Dumbbell', trackingMode: 'weighted' },
          { name: 'HYROX Farmers Carry', muscleGroups: ['core', 'back', 'shoulders'], targetSets: 3, targetReps: '40', equipment: 'HYROX', trackingMode: 'distance' },
        ],
      },
      {
        id: 'rt-hyrox-c',
        name: 'HYROX Lunges & Conditioning',
        weekday: 5,
        rotationOrder: 2,
        focusTag: 'Lunges · Hinge · Engine',
        exercises: [
          { name: 'Romanian Deadlift', muscleGroups: ['hamstrings', 'glutes', 'back'], targetSets: 3, targetReps: '8', equipment: 'Barbell', trackingMode: 'weighted' },
          { name: 'HYROX Sandbag Lunges', muscleGroups: ['quads', 'glutes', 'core'], targetSets: 3, targetReps: '20', equipment: 'HYROX', trackingMode: 'distance' },
          { name: 'Forearm Plank Hold', muscleGroups: ['core'], targetSets: 3, targetReps: '45', equipment: 'Bodyweight', trackingMode: 'timed' },
        ],
      },
    ],
  },
  {
    id: 'full_body',
    name: 'Full Body Rhythm',
    subtitle: '2-3 forgiving full-body checkpoints',
    daysPerWeek: 3,
    routines: [
      {
        id: 'rt-fb-a',
        name: 'Full Body A',
        weekday: 0,
        rotationOrder: 0,
        focusTag: 'Squat · Press · Pull',
        exercises: [
          { name: 'Goblet Squat', muscleGroups: ['quads', 'glutes', 'core'], targetSets: 3, targetReps: '10', equipment: 'Dumbbell', trackingMode: 'weighted' },
          { name: 'Incline Dumbbell Press', muscleGroups: ['chest', 'shoulders', 'triceps'], targetSets: 3, targetReps: '10', equipment: 'Dumbbell', trackingMode: 'weighted' },
          { name: 'Lat Pulldown', muscleGroups: ['back', 'biceps'], targetSets: 3, targetReps: '10', equipment: 'Cable', trackingMode: 'weighted' },
        ],
      },
      {
        id: 'rt-fb-b',
        name: 'Full Body B',
        weekday: 3,
        rotationOrder: 1,
        focusTag: 'Hinge · Overhead · Row',
        exercises: [
          { name: 'Romanian Deadlift', muscleGroups: ['hamstrings', 'glutes', 'back'], targetSets: 3, targetReps: '8', equipment: 'Barbell', trackingMode: 'weighted' },
          { name: 'Overhead Barbell Press', muscleGroups: ['shoulders', 'triceps', 'core'], targetSets: 3, targetReps: '8', equipment: 'Barbell', trackingMode: 'weighted' },
          { name: 'Seated Cable Row', muscleGroups: ['back', 'biceps'], targetSets: 3, targetReps: '10', equipment: 'Cable', trackingMode: 'weighted' },
        ],
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// 1. Barbell Plate Calculator (Pure Math, O(P))
// ---------------------------------------------------------------------------
export interface PlateBreakdown {
  barWeightKg: number;
  targetKg: number;
  achievableKg: number;
  perSide: number[];
  remainderKg: number;
  label: string;
}

export function calculateBarbellPlates(
  targetKg: number,
  barWeightKg = 20,
  availablePlatesKg: readonly number[] = [25, 20, 15, 10, 5, 2.5, 1.25],
): PlateBreakdown {
  const safeTarget = Number.isFinite(targetKg) ? Math.max(0, targetKg) : 0;
  const safeBar = Number.isFinite(barWeightKg) ? Math.max(0, barWeightKg) : 20;

  if (safeTarget <= safeBar) {
    return {
      barWeightKg: safeBar,
      targetKg: safeTarget,
      achievableKg: safeBar,
      perSide: [],
      remainderKg: 0,
      label: safeBar > 0 ? `Empty ${safeBar} kg bar` : 'No plates needed',
    };
  }

  const sortedPlates = [...availablePlatesKg]
    .filter((p) => Number.isFinite(p) && p > 0)
    .sort((a, b) => b - a);

  let remainingPerSide = (safeTarget - safeBar) / 2;
  const perSide: number[] = [];

  for (const plate of sortedPlates) {
    let guard = 0;
    while (remainingPerSide + 0.001 >= plate && guard < 12) {
      perSide.push(plate);
      remainingPerSide -= plate;
      guard++;
    }
  }

  const loadedPerSide = perSide.reduce((sum, p) => sum + p, 0);
  const achievableKg = Math.round((safeBar + loadedPerSide * 2) * 100) / 100;
  const remainderKg = Math.max(0, Math.round((safeTarget - achievableKg) * 100) / 100);
  const label =
    perSide.length > 0
      ? `${perSide.join(' + ')} kg/side on ${safeBar} kg bar`
      : `Empty ${safeBar} kg bar`;

  return {
    barWeightKg: safeBar,
    targetKg: safeTarget,
    achievableKg,
    perSide,
    remainderKg,
    label,
  };
}

// ---------------------------------------------------------------------------
// 2. Estimated 1RM (Epley) & Linear Progression Engine
// ---------------------------------------------------------------------------
export function estimateEpley1RM(kg: number, reps: number): number {
  if (!Number.isFinite(kg) || !Number.isFinite(reps) || kg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(kg);
  const clampedReps = Math.min(30, reps);
  return Math.round(kg * (1 + clampedReps / 30));
}

export interface ExerciseHistoryInsight {
  lastDateISO?: string;
  lastSetsSummary?: string;
  lastWorkingSets: Array<{ kg: number; reps: number; rir?: number }>;
  bestSetLabel?: string;
  bestE1rm: number;
  progressionNudge?: string;
  e1rmSeries: Array<{ dateISO: string; e1rm: number; topKg: number; topReps: number; avgRir?: number }>;
}

export function computeExerciseHistoryStats(
  checkpoints: readonly WorkoutCheckpoint[],
  exerciseName: string,
  targetRepsHint = 8,
): ExerciseHistoryInsight {
  const norm = exerciseName.trim().toLowerCase();
  const sorted = [...checkpoints].sort((a, b) => a.createdAt - b.createdAt);

  let bestE1rm = 0;
  let bestSetLabel: string | undefined;
  let lastDateISO: string | undefined;
  let lastWorkingSets: Array<{ kg: number; reps: number; rir?: number }> = [];
  const e1rmSeries: ExerciseHistoryInsight['e1rmSeries'] = [];

  for (const cp of sorted) {
    const match = cp.exercises.find((e) => e.name.trim().toLowerCase() === norm);
    if (!match) continue;

    const working = match.sets.filter((s) => s.completed && s.setType !== 'warmup');
    const setsToCheck = working.length > 0 ? working : match.sets.filter((s) => s.completed);
    if (setsToCheck.length === 0) continue;

    let sessionBestE1rm = 0;
    let sessionTopKg = 0;
    let sessionTopReps = 0;
    let rirSum = 0;
    let rirCount = 0;

    for (const s of setsToCheck) {
      const e1 = estimateEpley1RM(s.kg, s.reps);
      if (e1 > sessionBestE1rm) {
        sessionBestE1rm = e1;
        sessionTopKg = s.kg;
        sessionTopReps = s.reps;
      }
      if (e1 > bestE1rm) {
        bestE1rm = e1;
        bestSetLabel = s.kg > 0 ? `${s.kg} kg x ${s.reps}` : `${s.reps} reps`;
      }
      if (typeof s.rir === 'number' && Number.isFinite(s.rir)) {
        rirSum += s.rir;
        rirCount++;
      }
    }

    lastDateISO = cp.dateISO;
    lastWorkingSets = setsToCheck.map((s) => ({ kg: s.kg, reps: s.reps, rir: s.rir }));
    if (sessionBestE1rm > 0) {
      e1rmSeries.push({
        dateISO: cp.dateISO,
        e1rm: sessionBestE1rm,
        topKg: sessionTopKg,
        topReps: sessionTopReps,
        avgRir: rirCount > 0 ? Math.round((rirSum / rirCount) * 10) / 10 : undefined,
      });
    }
  }

  const lastSetsSummary =
    lastWorkingSets.length > 0
      ? lastWorkingSets
          .slice(0, 4)
          .map((s) => `${s.kg > 0 ? `${s.kg}x` : ''}${s.reps}${typeof s.rir === 'number' ? ` (RIR ${s.rir})` : ''}`)
          .join(', ')
      : undefined;

  let progressionNudge: string | undefined;
  if (lastWorkingSets.length >= 2) {
    const allHitTarget = lastWorkingSets.every((s) => s.reps >= targetRepsHint && s.kg > 0);
    const hasHardSet = lastWorkingSets.some((s) => typeof s.rir === 'number' && s.rir === 0);
    if (allHitTarget && !hasHardSet) {
      const bump = lastWorkingSets[0].kg >= 40 ? 2.5 : 1.25;
      progressionNudge = `Cleared every rep last time. Ready for +${bump} kg today if it feels smooth.`;
    } else if (lastWorkingSets.some((s) => s.reps < Math.max(4, targetRepsHint - 2))) {
      progressionNudge = 'Hold the same load today and keep reps calm and clean.';
    }
  }

  return {
    lastDateISO,
    lastSetsSummary,
    lastWorkingSets,
    bestSetLabel,
    bestE1rm,
    progressionNudge,
    e1rmSeries,
  };
}

// ---------------------------------------------------------------------------
// 3. Three-Mode Anatomical Muscle Analytics (Volume | Fatigue | Strength)
// ---------------------------------------------------------------------------
export const WEEKLY_MUSCLE_TARGETS: Record<MuscleGroup, [number, number]> = {
  chest: [8, 16],
  back: [10, 18],
  shoulders: [8, 16],
  biceps: [6, 14],
  triceps: [6, 14],
  quads: [8, 16],
  hamstrings: [6, 14],
  glutes: [6, 14],
  calves: [6, 12],
  core: [6, 14],
};

export interface MuscleAnalyticsBundle {
  weeklySets: Record<MuscleGroup, number>;
  volumeIntensity: MuscleIntensityMap;
  recoveryHoursLeft: Record<MuscleGroup, number>;
  fatigueIntensity: MuscleIntensityMap;
  bestE1rmByMuscle: Record<MuscleGroup, number>;
  strengthIntensity: MuscleIntensityMap;
  untrainedThisWeek: MuscleGroup[];
}

export function computeMuscleAnalytics(
  checkpoints: readonly WorkoutCheckpoint[],
  nowMs = Date.now(),
): MuscleAnalyticsBundle {
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const weeklySets = createEmptyMuscleMap() as Record<MuscleGroup, number>;
  const lastTrainedAt: Partial<Record<MuscleGroup, number>> = {};
  const bestE1rmByMuscle = createEmptyMuscleMap() as Record<MuscleGroup, number>;

  for (const cp of checkpoints) {
    const isThisWeek = nowMs - cp.createdAt <= sevenDaysMs;
    for (const ex of cp.exercises) {
      const workingSets = ex.sets.filter((s) => s.completed && s.setType !== 'warmup');
      const effectiveSets = workingSets.length > 0 ? workingSets : ex.sets.filter((s) => s.completed);
      const count = effectiveSets.length;
      if (count === 0) continue;

      let maxE1 = 0;
      for (const s of effectiveSets) {
        const e1 = estimateEpley1RM(s.kg, s.reps);
        if (e1 > maxE1) maxE1 = e1;
      }

      for (let mIdx = 0; mIdx < ex.muscleGroups.length; mIdx++) {
        const m = ex.muscleGroups[mIdx];
        const credit = mIdx === 0 ? count : Math.round(count * 0.5 * 10) / 10;
        if (isThisWeek) {
          weeklySets[m] = Math.round((weeklySets[m] + credit) * 10) / 10;
        }
        if (!lastTrainedAt[m] || cp.createdAt > lastTrainedAt[m]!) {
          lastTrainedAt[m] = cp.createdAt;
        }
        if (maxE1 > bestE1rmByMuscle[m]) {
          bestE1rmByMuscle[m] = maxE1;
        }
      }
    }
  }

  const volumeIntensity = createEmptyMuscleMap();
  const recoveryHoursLeft = createEmptyMuscleMap() as Record<MuscleGroup, number>;
  const fatigueIntensity = createEmptyMuscleMap();
  const strengthIntensity = createEmptyMuscleMap();
  const untrainedThisWeek: MuscleGroup[] = [];

  for (const m of ALL_MUSCLE_GROUPS) {
    const sets = weeklySets[m];
    const [minTarget, maxTarget] = WEEKLY_MUSCLE_TARGETS[m];
    if (sets === 0) {
      untrainedThisWeek.push(m);
      volumeIntensity[m] = 0;
    } else if (sets >= maxTarget * 0.85) {
      volumeIntensity[m] = 3;
    } else if (sets >= minTarget * 0.7) {
      volumeIntensity[m] = 2;
    } else {
      volumeIntensity[m] = 1;
    }

    const lastAt = lastTrainedAt[m];
    if (lastAt) {
      const hoursElapsed = Math.max(0, (nowMs - lastAt) / 3_600_000);
      const remaining = Math.max(0, Math.round(48 - hoursElapsed));
      recoveryHoursLeft[m] = remaining;
      fatigueIntensity[m] = remaining >= 30 ? 3 : remaining >= 14 ? 2 : remaining > 0 ? 1 : 0;
    } else {
      recoveryHoursLeft[m] = 0;
      fatigueIntensity[m] = 0;
    }

    const e1 = bestE1rmByMuscle[m];
    strengthIntensity[m] = e1 >= 90 ? 3 : e1 >= 50 ? 2 : e1 > 0 ? 1 : 0;
  }

  return {
    weeklySets,
    volumeIntensity,
    recoveryHoursLeft,
    fatigueIntensity,
    bestE1rmByMuscle,
    strengthIntensity,
    untrainedThisWeek,
  };
}

// ---------------------------------------------------------------------------
// 4. Activity Heatmap (GitHub-style Shaded Calendar Grid)
// ---------------------------------------------------------------------------
export interface HeatmapDayCell {
  dateISO: string;
  count: number;
  level: 0 | 1 | 2 | 3;
  title?: string;
}

export function computeActivityHeatmap(
  checkpoints: readonly WorkoutCheckpoint[],
  days = 112,
  anchorDateISO?: string,
): HeatmapDayCell[] {
  const byDate = new Map<string, { count: number; sets: number; title: string }>();
  for (const cp of checkpoints) {
    const prev = byDate.get(cp.dateISO);
    const cpSets = cp.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);
    byDate.set(cp.dateISO, {
      count: (prev?.count ?? 0) + 1,
      sets: (prev?.sets ?? 0) + cpSets,
      title: cp.title,
    });
  }

  const end = anchorDateISO ? new Date(`${anchorDateISO}T12:00:00Z`) : new Date();
  const cells: HeatmapDayCell[] = [];
  for (let offset = days - 1; offset >= 0; offset--) {
    const d = new Date(end.getTime() - offset * 86_400_000);
    const iso = d.toISOString().slice(0, 10);
    const hit = byDate.get(iso);
    const count = hit?.count ?? 0;
    const sets = hit?.sets ?? 0;
    const level: 0 | 1 | 2 | 3 =
      count === 0 ? 0 : sets >= 12 || count >= 2 ? 3 : sets >= 7 ? 2 : 1;
    cells.push({ dateISO: iso, count, level, title: hit?.title });
  }
  return cells;
}

// ---------------------------------------------------------------------------
// 5. Lazy MIT 1,326-Exercise Catalog Loader & O(N) Search + Machine-Taken Swap
// ---------------------------------------------------------------------------
type IndexedCatalogExercise = CatalogExercise & { _hay?: string };

function precomputeCatalogHaystack(item: CatalogExercise): IndexedCatalogExercise {
  const indexed = item as IndexedCatalogExercise;
  if (typeof indexed._hay !== 'string') {
    const hay = `${item.n} ${item.hi ?? ''} ${item.e} ${item.m.join(' ')}`.toLowerCase();
    try {
      Object.defineProperty(indexed, '_hay', {
        value: hay,
        enumerable: false,
        configurable: true,
        writable: true,
      });
    } catch {
      return { ...item, _hay: hay };
    }
  }
  return indexed;
}

function getCatalogHaystack(item: CatalogExercise): string {
  const existing = (item as IndexedCatalogExercise)._hay;
  if (typeof existing === 'string') return existing;
  return precomputeCatalogHaystack(item)._hay ?? `${item.n} ${item.hi ?? ''} ${item.e} ${item.m.join(' ')}`.toLowerCase();
}

let cachedCatalog: CatalogExercise[] | null = null;
let catalogInFlight: Promise<CatalogExercise[]> | null = null;

export async function loadExerciseCatalog(
  customExercises: readonly CatalogExercise[] = [],
): Promise<CatalogExercise[]> {
  if (cachedCatalog) {
    return customExercises.length > 0
      ? [...customExercises.map(precomputeCatalogHaystack), ...cachedCatalog]
      : cachedCatalog;
  }
  if (!catalogInFlight) {
    catalogInFlight = (async () => {
      try {
        const res = await fetch('/data/exercises.json');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const raw = (await res.json()) as unknown;
        if (Array.isArray(raw) && raw.length > 0) {
          cachedCatalog = (raw as CatalogExercise[]).map(precomputeCatalogHaystack);
          return cachedCatalog;
        }
      } catch {
        // Offline or jsdom fallback
      }
      cachedCatalog = FALLBACK_CORE_EXERCISES.map((ex) => precomputeCatalogHaystack({ ...ex }));
      return cachedCatalog;
    })();
  }
  const base = await catalogInFlight;
  return customExercises.length > 0
    ? [...customExercises.map(precomputeCatalogHaystack), ...base]
    : base;
}

export function searchExerciseCatalog(
  catalog: readonly CatalogExercise[],
  filters: {
    query?: string;
    muscle?: MuscleGroup | 'all';
    equipment?: string | 'all';
    ownedEquipment?: readonly string[];
    onlyOwned?: boolean;
  },
): CatalogExercise[] {
  const tokens = (filters.query ?? '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const ownedSet =
    filters.onlyOwned && filters.ownedEquipment
      ? new Set(filters.ownedEquipment.map((e) => e.toLowerCase()))
      : null;

  const out: CatalogExercise[] = [];
  for (let i = 0; i < catalog.length; i++) {
    const item = catalog[i];
    if (filters.muscle && filters.muscle !== 'all' && !item.m.includes(filters.muscle)) {
      continue;
    }
    if (
      filters.equipment &&
      filters.equipment !== 'all' &&
      item.e.toLowerCase() !== filters.equipment.toLowerCase()
    ) {
      continue;
    }
    if (ownedSet && !ownedSet.has(item.e.toLowerCase())) {
      continue;
    }
    if (tokens.length > 0) {
      const hay = getCatalogHaystack(item);
      let matchedAll = true;
      for (let t = 0; t < tokens.length; t++) {
        if (!hay.includes(tokens[t])) {
          matchedAll = false;
          break;
        }
      }
      if (!matchedAll) continue;
    }
    out.push(item);
  }
  return out;
}

export function findBackupExercises(
  catalog: readonly CatalogExercise[],
  currentName: string,
  primaryMuscles: readonly MuscleGroup[],
  limit = 8,
): CatalogExercise[] {
  const currentLower = currentName.trim().toLowerCase();
  const primary = primaryMuscles[0] ?? 'chest';
  const matches: Array<{ item: CatalogExercise; score: number }> = [];

  for (let i = 0; i < catalog.length; i++) {
    const item = catalog[i];
    if (item.n.toLowerCase() === currentLower) continue;
    if (!item.m.includes(primary)) continue;
    let score = item.m[0] === primary ? 3 : 1;
    for (let j = 1; j < primaryMuscles.length; j++) {
      if (item.m.includes(primaryMuscles[j])) score += 1;
    }
    matches.push({ item, score });
  }

  matches.sort((a, b) => b.score - a.score);
  return matches.slice(0, limit).map((m) => m.item);
}

// ---------------------------------------------------------------------------
// 6. Hardened Client-Side Workout CSV Importer
//    - Linear O(N) RFC-4180 state machine (zero backtracking regex / ReDoS)
//    - 2 MB byte cap, 10,000 row cap, 32 column cap
//    - Object.create(null) header map (zero prototype pollution)
//    - Leading-whitespace-trimmed CSV formula neutralization (=,+,-,@,\t,\r)
// ---------------------------------------------------------------------------
const MAX_CSV_BYTES = 2 * 1024 * 1024;
const MAX_CSV_ROWS = 10_000;
const MAX_CSV_COLS = 32;

export function neutralizeCsvCell(raw: string, maxLen = 160): string {
  const cleaned = sanitizeUserText(raw, maxLen);
  if (!cleaned) return '';
  const strippedFormula = cleaned.replace(/^[\s=+\-@\t\r]+/, '').trim();
  return sanitizeUserText(strippedFormula, maxLen);
}

function parseCsvRowsLinear(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      if (row.length >= MAX_CSV_COLS) {
        throw new Error('CSV exceeds maximum 32 columns');
      }
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      if (row.some((c) => c.trim().length > 0)) {
        rows.push(row);
        if (rows.length > MAX_CSV_ROWS) {
          throw new Error('CSV exceeds maximum 10,000 rows');
        }
      }
      row = [];
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    if (row.some((c) => c.trim().length > 0)) {
      rows.push(row);
    }
  }
  return rows;
}

function inferMusclesQuick(name: string): MuscleGroup[] {
  const l = name.toLowerCase();
  if (/(bench|chest|fly|push-?up|dip)/.test(l)) return ['chest', 'triceps'];
  if (/(squat|lunge|leg press|quad|sled push)/.test(l)) return ['quads', 'glutes'];
  if (/(deadlift|rdl|hamstring|leg curl|hip thrust)/.test(l)) return ['hamstrings', 'glutes'];
  if (/(row|pull|lat|chin)/.test(l)) return ['back', 'biceps'];
  if (/(shoulder|overhead|lateral|delt|arnold)/.test(l)) return ['shoulders'];
  if (/(curl|bicep)/.test(l)) return ['biceps'];
  if (/(tricep|pushdown|skullcrusher)/.test(l)) return ['triceps'];
  if (/(calf|calves)/.test(l)) return ['calves'];
  return ['core'];
}

export interface CsvImportResult {
  ok: boolean;
  checkpoints: WorkoutCheckpoint[];
  importedRows: number;
  error?: string;
}

export function parseStrongHevyCsv(
  csvText: string,
  startingCheckpointNumber = 1,
): CsvImportResult {
  const byteSize = new TextEncoder().encode(csvText).byteLength;
  if (byteSize === 0) {
    return { ok: false, checkpoints: [], importedRows: 0, error: 'CSV file is empty.' };
  }
  if (byteSize > MAX_CSV_BYTES) {
    return { ok: false, checkpoints: [], importedRows: 0, error: 'CSV file exceeds 2 MB safety cap.' };
  }

  let rows: string[][];
  try {
    rows = parseCsvRowsLinear(csvText);
  } catch (err) {
    return {
      ok: false,
      checkpoints: [],
      importedRows: 0,
      error: err instanceof Error ? err.message : 'Unable to parse CSV.',
    };
  }

  if (rows.length < 2) {
    return { ok: false, checkpoints: [], importedRows: 0, error: 'CSV needs a header row and at least one set.' };
  }

  // Prototype-safe header lookup
  const headerIdx: Record<string, number> = Object.create(null);
  const rawHeaders = rows[0];
  for (let i = 0; i < rawHeaders.length; i++) {
    const h = rawHeaders[i].trim().toLowerCase().replace(/^\ufeff/, '');
    if (h === '__proto__' || h === 'constructor' || h === 'prototype') continue;
    headerIdx[h] = i;
  }

  const col = (...candidates: string[]): number => {
    for (const c of candidates) {
      if (typeof headerIdx[c] === 'number') return headerIdx[c];
    }
    return -1;
  };

  const dateCol = col('date', 'start_time', 'workout date');
  const titleCol = col('workout name', 'title', 'workout');
  const exCol = col('exercise name', 'exercise_title', 'exercise');
  const weightCol = col('weight', 'weight_kg', 'weight (kg)', 'weight (lbs)');
  const repsCol = col('reps', 'rep');
  const rirCol = col('rir', 'rpe');

  if (exCol === -1) {
    return {
      ok: false,
      checkpoints: [],
      importedRows: 0,
      error: 'Could not detect an exercise column in this CSV file.',
    };
  }

  const grouped = new Map<
    string,
    { dateISO: string; title: string; exercises: Map<string, ExerciseBlock> }
  >();
  let importedRows = 0;

  for (let r = 1; r < rows.length; r++) {
    const line = rows[r];
    const exName = neutralizeCsvCell(line[exCol] ?? '', 72);
    if (!exName) continue;

    const rawDate = dateCol >= 0 ? (line[dateCol] ?? '').trim() : '';
    const isoMatch = rawDate.match(/(\d{4}-\d{2}-\d{2})/);
    const dateISO = isoMatch ? isoMatch[1] : new Date().toISOString().slice(0, 10);
    const title =
      (titleCol >= 0 ? neutralizeCsvCell(line[titleCol] ?? '', 60) : '') || 'Imported Workout';

    const kgNum = weightCol >= 0 ? Number.parseFloat(line[weightCol] ?? '0') : 0;
    const repsNum = repsCol >= 0 ? Number.parseInt(line[repsCol] ?? '10', 10) : 10;
    const rirNum = rirCol >= 0 ? Number.parseFloat(line[rirCol] ?? '') : Number.NaN;

    const safeKg = Number.isFinite(kgNum) && kgNum >= 0 && kgNum <= 600 ? Math.round(kgNum * 10) / 10 : 0;
    const safeReps = Number.isFinite(repsNum) && repsNum >= 1 && repsNum <= 200 ? repsNum : 10;
    const safeRir = Number.isFinite(rirNum) && rirNum >= 0 && rirNum <= 5 ? rirNum : undefined;

    const groupKey = `${dateISO}::${title.toLowerCase()}`;
    let bucket = grouped.get(groupKey);
    if (!bucket) {
      bucket = { dateISO, title, exercises: new Map() };
      grouped.set(groupKey, bucket);
    }

    const exKey = exName.toLowerCase();
    let block = bucket.exercises.get(exKey);
    if (!block) {
      block = {
        id: `ex-csv-${r}`,
        name: exName,
        muscleGroups: inferMusclesQuick(exName),
        sets: [],
      };
      bucket.exercises.set(exKey, block);
    }
    block.sets.push({
      id: `s-csv-${r}`,
      setNumber: block.sets.length + 1,
      kg: safeKg,
      reps: safeReps,
      completed: true,
      rir: safeRir,
    });
    importedRows++;
  }

  const sortedBuckets = Array.from(grouped.values()).sort((a, b) =>
    a.dateISO.localeCompare(b.dateISO),
  );

  const checkpoints: WorkoutCheckpoint[] = sortedBuckets.map((b, idx) => {
    const exercises = Array.from(b.exercises.values());
    const cpNum = startingCheckpointNumber + idx;
    const ts = Date.parse(`${b.dateISO}T10:00:00Z`);
    return {
      id: `cp-csv-${Date.now()}-${idx}`,
      checkpointNumber: cpNum,
      dateISO: b.dateISO,
      title: b.title,
      exercises,
      muscleIntensity: aggregateMuscleIntensity(exercises),
      relativeMilestone: `Imported Checkpoint #${cpNum} (${exercises.length} exercises)`,
      sharedVisibility: 'private',
      createdAt: Number.isFinite(ts) ? ts : Date.now() - (sortedBuckets.length - idx) * 86_400_000,
    };
  });

  return { ok: checkpoints.length > 0, checkpoints, importedRows };
}
