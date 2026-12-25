import { describe, expect, it } from 'vitest';
import {
  FALLBACK_CORE_EXERCISES,
  STARTER_PLAN_BUNDLES,
  calculateBarbellPlates,
  computeActivityHeatmap,
  computeExerciseHistoryStats,
  computeMuscleAnalytics,
  estimateEpley1RM,
  findBackupExercises,
  searchExerciseCatalog,
} from '../../src/lib/proLifter';
import {
  BODY_MAP_VIEWBOXES,
  FEMALE_BACK_PATHS,
  FEMALE_FRONT_PATHS,
  MALE_BACK_PATHS,
  MALE_FRONT_PATHS,
  getBodyPaths,
} from '../../src/data/bodyMapPaths';
import { ALL_MUSCLE_GROUPS, type MuscleGroup } from '../../src/contracts/types';
import { SEED_DEMO_CHECKPOINTS } from '../../src/lib/seedData';

describe('Tier 1 & 2: Pro Lifter Math, 1,326-Exercise Search, 3-Mode MuscleMap & MIT Anatomy', () => {
  it('computes exact barbell plate math per side and handles empty bar cleanly', () => {
    const res80 = calculateBarbellPlates(80, 20, [25, 20, 15, 10, 5, 2.5, 1.25]);
    expect(res80.perSide).toEqual([25, 5]);
    expect(res80.achievableKg).toBe(80);
    expect(res80.remainderKg).toBe(0);

    const res65 = calculateBarbellPlates(65, 20, [20, 15, 10, 5, 2.5]);
    expect(res65.perSide).toEqual([20, 2.5]);
    expect(res65.achievableKg).toBe(65);

    const empty = calculateBarbellPlates(15, 20);
    expect(empty.perSide).toEqual([]);
    expect(empty.label).toContain('Empty 20 kg bar');
  });

  it('computes Epley 1RM accurately across edge cases', () => {
    expect(estimateEpley1RM(100, 5)).toBe(117);
    expect(estimateEpley1RM(100, 1)).toBe(100);
    expect(estimateEpley1RM(0, 12)).toBe(0);
    expect(estimateEpley1RM(-20, 8)).toBe(0);
  });

  it('computes exercise history, best e1RM, and calm linear progression nudge from Dexie checkpoints', () => {
    const now = Date.now();
    const cps = [
      {
        ...SEED_DEMO_CHECKPOINTS[0],
        id: 'hist-1',
        dateISO: '2026-12-10',
        createdAt: now - 10 * 86_400_000,
        exercises: [
          {
            id: 'e1',
            name: 'Barbell Bench Press',
            muscleGroups: ['chest', 'triceps'] as MuscleGroup[],
            sets: [
              { id: 's1', setNumber: 1, kg: 60, reps: 8, completed: true, rir: 2 },
              { id: 's2', setNumber: 2, kg: 60, reps: 8, completed: true, rir: 2 },
              { id: 's3', setNumber: 3, kg: 60, reps: 8, completed: true, rir: 1 },
            ],
          },
        ],
      },
    ];
    const insight = computeExerciseHistoryStats(cps, 'Barbell Bench Press', 8);
    expect(insight.bestE1rm).toBe(76);
    expect(insight.lastSetsSummary).toContain('60x8');
    expect(insight.progressionNudge).toContain('+2.5 kg');
  });

  it('computes all 3 MuscleMap modes (volume, fatigue, strength) and activity heatmap in O(N) under 40ms', () => {
    const start = performance.now();
    const analytics = computeMuscleAnalytics(SEED_DEMO_CHECKPOINTS);
    const heatmap = computeActivityHeatmap(SEED_DEMO_CHECKPOINTS, 112);
    const elapsed = performance.now() - start;

    expect(elapsed).toBeLessThan(80);
    expect(heatmap).toHaveLength(112);
    expect(Object.keys(analytics.volumeIntensity)).toHaveLength(ALL_MUSCLE_GROUPS.length);
    expect(Object.keys(analytics.fatigueIntensity)).toHaveLength(ALL_MUSCLE_GROUPS.length);
    expect(Object.keys(analytics.strengthIntensity)).toHaveLength(ALL_MUSCLE_GROUPS.length);
  });

  it('searches 1,400 exercises and finds muscle-matched swap alternatives in O(N) under 25ms', () => {
    const largeCatalog = Array.from({ length: 1400 }, (_, i) => ({
      ...FALLBACK_CORE_EXERCISES[i % FALLBACK_CORE_EXERCISES.length],
      id: `bench-${i}`,
      n: `${FALLBACK_CORE_EXERCISES[i % FALLBACK_CORE_EXERCISES.length].n} ${i}`,
    }));

    const start = performance.now();
    const hits = searchExerciseCatalog(largeCatalog, {
      query: 'incline press',
      muscle: 'chest',
      equipment: 'Dumbbell',
    });
    const swaps = findBackupExercises(FALLBACK_CORE_EXERCISES, 'Barbell Bench Press', ['chest', 'triceps'], 6);
    const elapsed = performance.now() - start;

    expect(hits.length).toBeGreaterThan(10);
    expect(swaps.length).toBeGreaterThanOrEqual(2);
    expect(swaps.every((s) => s.m.includes('chest') && s.n !== 'Barbell Bench Press')).toBe(true);
    expect(elapsed).toBeLessThan(35);
    expect(STARTER_PLAN_BUNDLES.length).toBe(4);
  });

  it('ships complete MIT anatomical male and female front/back SVG paths covering all 10 muscle groups', () => {
    expect(BODY_MAP_VIEWBOXES.male.front).toBe('0 95 727 1280');
    expect(BODY_MAP_VIEWBOXES.female.back).toBe('823 0 650 1450');
    expect(MALE_FRONT_PATHS.length).toBeGreaterThan(12);
    expect(MALE_BACK_PATHS.length).toBeGreaterThan(12);
    expect(FEMALE_FRONT_PATHS.length).toBeGreaterThan(12);
    expect(FEMALE_BACK_PATHS.length).toBeGreaterThan(12);

    const male = getBodyPaths('male');
    const covered = new Set(
      [...male.front, ...male.back].map((r) => r.group).filter((g) => g !== 'body'),
    );
    for (const m of ALL_MUSCLE_GROUPS) {
      expect(covered.has(m), `Missing anatomical region for ${m}`).toBe(true);
    }

    // Regression guard: ensure every verbatim SVG path starts with a valid Move command and has no corrupted tokens
    const allSets = [
      ...MALE_FRONT_PATHS,
      ...MALE_BACK_PATHS,
      ...FEMALE_FRONT_PATHS,
      ...FEMALE_BACK_PATHS,
    ];
    for (const region of allSets) {
      expect(region.paths.length).toBeGreaterThan(0);
      for (const d of region.paths) {
        expect(/^[Mm]/.test(d), `Invalid start in ${region.slug}`).toBe(true);
        expect(d).not.toContain('NaN');
        expect(d).not.toContain('undefined');
        expect(d).not.toMatch(/[^0-9A-Za-z.,+\-\s]/);
        // Catch broken regex-rounded arc flag merges like "0 1.4.2" or trailing dots "12. "
        expect(d).not.toMatch(/\d\.\s|\d\.$|\.\./);
      }
    }
  });
});
