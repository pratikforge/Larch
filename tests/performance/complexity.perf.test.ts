import { describe, it, expect } from 'vitest';
import { computeSCurveNodes, aggregateMuscleIntensity, BoundedLruCache } from '../../src/lib/workoutLogic';
import { sanitizeUserText } from '../../src/lib/sanitizer';
import type { ExerciseBlock } from '../../src/contracts/types';

describe('Tier 1: Space & Time Complexity Bounds', () => {
  it('computes S-curve coordinates for 1,000 checkpoints in O(N) under 50ms', () => {
    const start = performance.now();
    const nodes = computeSCurveNodes(1000, 350, 104);
    const elapsed = performance.now() - start;
    expect(nodes).toHaveLength(1000);
    expect(nodes[0].x).toBeGreaterThan(0);
    expect(nodes[999].y).toBeGreaterThan(nodes[0].y);
    expect(elapsed).toBeLessThan(50);
  });

  it('aggregates muscle intensity across 10,000 sets in O(N) under 80ms', () => {
    const sets = Array.from({ length: 10_000 }, (_, i) => ({
      id: `s-${i}`,
      setNumber: (i % 4) + 1,
      kg: 60,
      reps: 10,
      completed: true,
    }));
    const exercises: ExerciseBlock[] = [
      { id: 'e1', name: 'Incline Press', muscleGroups: ['chest', 'shoulders', 'triceps'], sets },
    ];
    const start = performance.now();
    const map = aggregateMuscleIntensity(exercises);
    const elapsed = performance.now() - start;
    expect(map.chest).toBe(3);
    expect(map.shoulders).toBe(3);
    expect(map.quads).toBe(0);
    expect(elapsed).toBeLessThan(80);
  });

  it('enforces O(1) bounded memory eviction on LRU credit cache across 5,000 inserts', () => {
    const cache = new BoundedLruCache<string>(64, 60_000);
    const start = performance.now();
    for (let i = 0; i < 5000; i++) {
      cache.set(`key-${i}`, `val-${i}`);
    }
    const elapsed = performance.now() - start;
    expect(cache.size).toBeLessThanOrEqual(64);
    expect(cache.get('key-0')).toBeUndefined();
    expect(cache.get('key-4999')).toBe('val-4999');
    expect(elapsed).toBeLessThan(50);
  });

  it('resists ReDoS adversarial input strings under 25ms', () => {
    const adversarial = `${'a'.repeat(4000)}<script>${'!'.repeat(4000)}`;
    const start = performance.now();
    const clean = sanitizeUserText(adversarial, 500);
    const elapsed = performance.now() - start;
    expect(clean.length).toBeLessThanOrEqual(500);
    expect(elapsed).toBeLessThan(25);
  });
});
