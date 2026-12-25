import { z } from 'zod';

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

export const MuscleGroupSchema = z.enum([
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'core',
]);

export const SeasonThemeIdSchema = z.enum([
  'winter_christmas',
  'spring',
  'summer',
  'autumn',
  'festive',
]);

export const ThemeTokensSchema = z.object({
  '--bg-canvas': z.string().regex(HEX_COLOR),
  '--bg-surface': z.string().regex(HEX_COLOR),
  '--bg-surface-alt': z.string().regex(HEX_COLOR),
  '--border-subtle': z.string().regex(HEX_COLOR),
  '--ink-primary': z.string().regex(HEX_COLOR),
  '--ink-muted': z.string().regex(HEX_COLOR),
  '--brand-primary': z.string().regex(HEX_COLOR),
  '--brand-primary-ink': z.string().regex(HEX_COLOR),
  '--brand-primary-soft': z.string().regex(HEX_COLOR),
  '--brand-accent': z.string().regex(HEX_COLOR),
  '--brand-accent-ink': z.string().regex(HEX_COLOR),
  '--brand-accent-soft': z.string().regex(HEX_COLOR),
  '--hold-wave-bg': z.string().regex(HEX_COLOR),
  '--path-track': z.string().regex(HEX_COLOR),
  '--cta-disabled-bg': z.string().regex(HEX_COLOR),
  '--cta-disabled-ink': z.string().regex(HEX_COLOR),
  '--desktop-backdrop': z.string().regex(HEX_COLOR),
});

export const OtaThemeDefinitionSchema = z.object({
  id: SeasonThemeIdSchema,
  label: z.string().min(1).max(40),
  season: z.string().min(1).max(20),
  terrainMotif: z.string().min(1).max(40),
  tokens: ThemeTokensSchema,
});

export const OtaThemeManifestSchema = z.object({
  schemaVersion: z.string().min(1).max(20),
  defaultThemeId: SeasonThemeIdSchema,
  themes: z.object({
    winter_christmas: OtaThemeDefinitionSchema,
    spring: OtaThemeDefinitionSchema,
    summer: OtaThemeDefinitionSchema,
    autumn: OtaThemeDefinitionSchema,
    festive: OtaThemeDefinitionSchema,
  }),
});

export const ReadinessRequestSchema = z
  .object({
    energy: z.enum(['low', 'medium', 'high']),
    soreness: z.enum(['fresh', 'mild', 'sore']),
    sleep: z.enum(['short', 'good']),
    sessionsThisWeek: z.number().int().min(0).max(14),
  })
  .strict();

export const ReadinessResponseSchema = z.object({
  decision: z.enum(['push', 'steady', 'go_easy']),
  confidence: z.number().min(0).max(1),
  partnerNote: z.string().min(1).max(200),
  latencyMs: z.number().min(0),
  cached: z.boolean(),
  fallbackUsed: z.boolean(),
});

export const ParseWorkoutRequestSchema = z
  .object({
    transcript: z.string().trim().min(2).max(800),
    languageHint: z
      .string()
      .regex(/^[a-z]{2,3}(-[A-Z]{2})?$/)
      .optional(),
    existingExercises: z.array(z.string().max(80)).max(25).optional(),
  })
  .strict();

export const SampleIdRequestSchema = z
  .object({
    sampleId: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .regex(/^[a-zA-Z0-9_-]+$/),
  })
  .strict();

export const ParsedExerciseDraftSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .refine((val) => !/[<>]/.test(val), 'Disallowed HTML brackets in exercise name'),
  muscleGroups: z.array(MuscleGroupSchema).min(1).max(4),
  sets: z
    .array(
      z.object({
        kg: z.number().min(0).max(600),
        reps: z.number().int().min(1).max(200),
      }),
    )
    .min(1)
    .max(12),
});

export const ParseWorkoutResponseSchema = z.object({
  exercises: z.array(ParsedExerciseDraftSchema).min(1).max(12),
  relativeMilestoneHint: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .refine((val) => !/[<>]/.test(val), 'Disallowed HTML brackets in milestone'),
  latencyMs: z.number().min(0),
  cached: z.boolean(),
  fallbackUsed: z.boolean(),
});

export const TranscribeResponseSchema = z.object({
  transcript: z.string().min(1).max(800),
  detectedLanguage: z.string().min(2).max(20),
  latencyMs: z.number().min(0),
  cached: z.boolean(),
  fallbackUsed: z.boolean(),
});

export const ImportedSplitDaySchema = z.object({
  dayLabel: z.string().min(1).max(50),
  exercises: z
    .array(
      z.object({
        name: z.string().min(2).max(80),
        targetSets: z.number().int().min(1).max(10),
        targetReps: z.string().min(1).max(20),
        muscleGroups: z.array(MuscleGroupSchema).min(1).max(4),
      }),
    )
    .min(1)
    .max(12),
});

export const ImportSplitResponseSchema = z.object({
  splitTitle: z.string().min(1).max(80),
  days: z.array(ImportedSplitDaySchema).min(1).max(7),
  latencyMs: z.number().min(0),
  cached: z.boolean(),
  fallbackUsed: z.boolean(),
});

export const CheerRequestSchema = z
  .object({
    userName: z
      .string()
      .trim()
      .min(1)
      .max(30)
      .refine((val) => !/[<>]/.test(val), 'Invalid characters in name'),
    checkpointCount: z.number().int().min(1).max(10000),
    milestoneType: z.enum(['checkpoint', 'pr', 'event_prep']),
    eventName: z.string().trim().max(40).optional(),
    languageCode: z.enum(['en-IN', 'hi-IN', 'ta-IN', 'mr-IN', 'bn-IN']).default('en-IN'),
  })
  .strict();

export const CheerResponseSchema = z.object({
  audioBase64: z.string(),
  mimeType: z.string().min(3).max(40),
  captionText: z.string().min(1).max(220),
  latencyMs: z.number().min(0),
  cached: z.boolean(),
  fallbackUsed: z.boolean(),
});
