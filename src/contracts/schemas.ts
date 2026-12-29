import { z } from 'zod';

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

export const SupportedLanguageCodeSchema = z.enum([
  'en-IN',
  'hi-IN',
  'ta-IN',
  'te-IN',
  'kn-IN',
  'ml-IN',
  'mr-IN',
  'bn-IN',
  'gu-IN',
  'pa-IN',
  'od-IN',
]);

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
      .regex(/^(?:unknown|auto|[a-z]{2,3}(?:-[A-Za-z]{2,4})?)$/)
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

export const ParsedExerciseActionSchema = z.enum([
  'log',
  'replace',
  'append',
  'update_set',
  'remove',
]);

export const ParsedExerciseDraftSchema = z
  .object({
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
      .min(0)
      .max(12),
    action: ParsedExerciseActionSchema.optional(),
    targetSetNumber: z.number().int().min(1).max(20).optional(),
    removeLastSet: z.boolean().optional(),
    weightSpecified: z.boolean().optional(),
    repsSpecified: z.boolean().optional(),
    setsSpecified: z.boolean().optional(),
  })
  .refine(
    (draft) => draft.action === 'remove' || draft.sets.length >= 1,
    'At least one set is required unless removing an exercise or set',
  );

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
    languageCode: SupportedLanguageCodeSchema.default('en-IN'),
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

export const TranslateRequestSchema = z
  .object({
    input: z
      .string()
      .trim()
      .min(1)
      .max(600)
      .refine((val) => !/[<>]/.test(val), 'Invalid characters in text'),
    sourceLanguageCode: z.union([SupportedLanguageCodeSchema, z.literal('auto')]).default('auto'),
    targetLanguageCode: SupportedLanguageCodeSchema,
    mode: z.enum(['formal', 'modern-colloquial', 'classic-colloquial']).default('modern-colloquial'),
  })
  .strict();

export const TranslateResponseSchema = z.object({
  translatedText: z.string().min(1).max(1200),
  detectedSourceLanguage: z.string().min(2).max(20),
  targetLanguageCode: SupportedLanguageCodeSchema,
  modelUsed: z.string().min(1).max(60),
  latencyMs: z.number().min(0),
  cached: z.boolean(),
  fallbackUsed: z.boolean(),
});

export const DictateRequestSchema = z
  .object({
    rawText: z.string().trim().min(2).max(600).optional(),
    sampleId: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .regex(/^[a-zA-Z0-9_-]+$/)
      .optional(),
    languageCode: SupportedLanguageCodeSchema.default('en-IN'),
  })
  .strict();

export const DictateNoteResponseSchema = z.object({
  rawTranscript: z.string().min(1).max(800),
  cleanNote: z
    .string()
    .min(1)
    .max(800)
    .refine((val) => !/[<>]/.test(val), 'Invalid HTML in note'),
  detectedLanguage: z.string().min(2).max(20),
  modelUsed: z.string().min(1).max(60),
  latencyMs: z.number().min(0),
  cached: z.boolean(),
  fallbackUsed: z.boolean(),
});

export const JourneyWrapRequestSchema = z
  .object({
    userName: z
      .string()
      .trim()
      .min(1)
      .max(30)
      .refine((val) => !/[<>]/.test(val), 'Invalid characters in name'),
    totalCheckpoints: z.number().int().min(0).max(10000),
    weeklyDone: z.number().int().min(0).max(14),
    weeklyRhythm: z.number().int().min(1).max(7),
    topMuscles: z.array(MuscleGroupSchema).max(6).default([]),
    eventPrepName: z.string().trim().max(50).optional(),
    daysOut: z.number().int().min(0).max(1000).optional(),
    languageCode: SupportedLanguageCodeSchema.default('en-IN'),
  })
  .strict();

export const JourneyWrapResponseSchema = z.object({
  headline: z.string().min(1).max(120),
  summary: z.string().min(1).max(320),
  pacingCue: z.string().min(1).max(200),
  modelUsed: z.string().min(1).max(60),
  latencyMs: z.number().min(0),
  cached: z.boolean(),
  fallbackUsed: z.boolean(),
});

export const ContentStudioRequestSchema = z
  .object({
    action: z.enum(['list_voices', 'dub_recap', 'clone_cheer']),
    sourceLanguageCode: SupportedLanguageCodeSchema.default('en-IN'),
    targetLanguages: z.array(SupportedLanguageCodeSchema).min(1).max(10).optional(),
    text: z.string().trim().min(2).max(220).optional(),
    voiceId: z
      .string()
      .trim()
      .min(3)
      .max(80)
      .regex(/^[a-zA-Z0-9_-]+$/)
      .optional(),
  })
  .strict();

export const ContentStudioResponseSchema = z.object({
  action: z.enum(['list_voices', 'dub_recap', 'clone_cheer']),
  status: z.string().min(1).max(40),
  jobId: z.string().max(100).optional(),
  voiceCount: z.number().int().min(0).optional(),
  targetLanguages: z.array(SupportedLanguageCodeSchema).max(11),
  audioBase64: z.string().optional(),
  mimeType: z.string().max(40).optional(),
  note: z.string().min(1).max(260),
  latencyMs: z.number().min(0),
  cached: z.boolean(),
  fallbackUsed: z.boolean(),
});

export const VoiceAgentTurnSchema = z
  .object({
    role: z.enum(['user', 'assistant']),
    content: z.string().trim().min(1).max(400),
  })
  .strict();

export const VoiceAgentRequestSchema = z
  .object({
    userMessage: z
      .string()
      .trim()
      .min(1)
      .max(400)
      .refine((val) => !/[<>]/.test(val), 'Invalid HTML in message'),
    languageCode: SupportedLanguageCodeSchema.default('en-IN'),
    userName: z
      .string()
      .trim()
      .min(1)
      .max(30)
      .refine((val) => !/[<>]/.test(val), 'Invalid characters in name'),
    checkpointCount: z.number().int().min(0).max(10000).default(1),
    history: z.array(VoiceAgentTurnSchema).max(8).optional(),
    speakReply: z.boolean().default(true),
  })
  .strict();

export const VoiceAgentResponseSchema = z.object({
  userTranscript: z.string().min(1).max(400),
  agentReplyText: z.string().min(1).max(320),
  audioBase64: z.string(),
  mimeType: z.string().min(3).max(40),
  languageCode: SupportedLanguageCodeSchema,
  responseId: z.string().max(100).optional(),
  latencyMs: z.number().min(0),
  cached: z.boolean(),
  fallbackUsed: z.boolean(),
});

export const CoworkSessionExerciseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .refine((val) => !/[<>]/.test(val), 'Disallowed HTML in exercise name'),
  sets: z.number().int().min(1).max(10),
  reps: z
    .string()
    .trim()
    .min(1)
    .max(24)
    .refine((val) => !/[<>]/.test(val), 'Disallowed HTML in reps'),
  muscleGroups: z.array(MuscleGroupSchema).min(1).max(4),
});

export const CoworkPlannedSessionSchema = z.object({
  dayLabel: z
    .string()
    .trim()
    .min(1)
    .max(48)
    .refine((val) => !/[<>]/.test(val), 'Disallowed HTML in day label'),
  focus: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .refine((val) => !/[<>]/.test(val), 'Disallowed HTML in focus'),
  exercises: z.array(CoworkSessionExerciseSchema).min(1).max(8),
});

export const CoworkPlanRequestSchema = z
  .object({
    userName: z
      .string()
      .trim()
      .min(1)
      .max(30)
      .refine((val) => !/[<>]/.test(val), 'Invalid characters in name'),
    totalCheckpoints: z.number().int().min(0).max(10000),
    weeklyDone: z.number().int().min(0).max(14),
    weeklyRhythm: z.number().int().min(1).max(7),
    topMuscles: z.array(MuscleGroupSchema).max(6).default([]),
    eventPrepName: z
      .string()
      .trim()
      .max(50)
      .refine((val) => !/[<>]/.test(val), 'Invalid characters in event name')
      .optional(),
    daysOut: z.number().int().min(0).max(1000).optional(),
    languageCode: SupportedLanguageCodeSchema.default('en-IN'),
  })
  .strict();

export const CoworkPlanResponseSchema = z.object({
  coachHeadline: z
    .string()
    .trim()
    .min(1)
    .max(140)
    .refine((val) => !/[<>]/.test(val), 'Disallowed HTML in headline'),
  encouragement: z
    .string()
    .trim()
    .min(1)
    .max(280)
    .refine((val) => !/[<>]/.test(val), 'Disallowed HTML in encouragement'),
  sessions: z.array(CoworkPlannedSessionSchema).min(1).max(5),
  agentId: z.string().min(1).max(100),
  sessionId: z.string().min(1).max(100),
  modelUsed: z.string().min(1).max(80),
  latencyMs: z.number().min(0),
  cached: z.boolean(),
  fallbackUsed: z.boolean(),
});
