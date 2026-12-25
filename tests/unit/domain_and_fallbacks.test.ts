import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  parseWorkoutFallback,
  computeRelativeMilestone,
  computeDaysOut,
  blendHexColors,
} from '../../src/lib/workoutLogic';
import {
  ParseWorkoutResponseSchema,
  ReadinessResponseSchema,
  OtaThemeManifestSchema,
} from '../../src/contracts/schemas';
import { resetLocalDatabase } from '../../src/lib/db';
import themesJson from '../../public/themes/themes.json';

describe('Tier 2: Domain Logic, Schemas & Fallbacks', () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    await resetLocalDatabase();
  });

  it('validates all 5 OTA themes against strict schema and winter_christmas default', () => {
    const parsed = OtaThemeManifestSchema.parse(themesJson);
    expect(parsed.defaultThemeId).toBe('winter_christmas');
    expect(Object.keys(parsed.themes)).toEqual([
      'winter_christmas',
      'spring',
      'summer',
      'autumn',
      'festive',
    ]);
  });

  it('parses Hinglish and English gym voice logs deterministically when offline', () => {
    const res = parseWorkoutFallback(
      'Incline dumbbell press 20 kilo 3 sets of 10, lat pulldown 55 kg 4 sets of 8',
    );
    expect(res.exercises.length).toBeGreaterThanOrEqual(2);
    expect(res.exercises[0].sets).toHaveLength(3);
    expect(res.exercises[0].sets[0].kg).toBe(20);
    expect(res.exercises[0].sets[0].reps).toBe(10);
    expect(() =>
      ParseWorkoutResponseSchema.parse({
        ...res,
        latencyMs: 12,
        cached: false,
        fallbackUsed: true,
      }),
    ).not.toThrow();
  });

  it('computes relative milestone without leaking raw weights by default', () => {
    const label = computeRelativeMilestone(14, ['chest', 'triceps'], 4200, 3900);
    expect(label).toMatch(/Stronger|Checkpoint #14/i);
    expect(label).not.toMatch(/\d+\s*kg/i);
  });

  it('blends hex colors cleanly and computes event countdown days deterministically', () => {
    const blended = blendHexColors('#2B5D47', '#FFFFFF', 0.35);
    expect(blended).toMatch(/^#[0-9a-fA-F]{6}$/);
    expect(blended.toLowerCase()).not.toBe('#ffffff');
    expect(computeDaysOut('2027-02-05', '2026-12-25')).toBe(42);
  });

  it('validates Sarvam Prism readiness response contract strictly', () => {
    expect(() =>
      ReadinessResponseSchema.parse({
        decision: 'steady',
        confidence: 0.88,
        partnerNote: 'Let us keep sets crisp and steady today.',
        latencyMs: 44,
        cached: false,
        fallbackUsed: false,
      }),
    ).not.toThrow();
  });
});
