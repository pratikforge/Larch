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
  CheerResponseSchema,
  TranslateResponseSchema,
  DictateNoteResponseSchema,
  JourneyWrapResponseSchema,
  ContentStudioResponseSchema,
  VoiceAgentResponseSchema,
} from '../../src/contracts/schemas';
import { INDIAN_LANGUAGE_CODES } from '../../src/contracts/types';
import { LANGUAGE_OPTIONS, getCopy, normalizeLanguageCode } from '../../src/lib/i18n';
import { createClubRepository } from '../../src/lib/clubRepository';
import { resetLocalDatabase } from '../../src/lib/db';
import { SEED_CLUB_POSTS } from '../../src/lib/seedData';
import { lookupOfflineSeedTranslation } from '../../src/lib/seedTranslations';
import themesJson from '../../public/themes/themes.json';

describe('Tier 2: Domain Logic, Schemas & Supabase Fallback', () => {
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

  it('blends hex colors cleanly for HTML5 Canvas muscle heatmap levels', () => {
    const blended = blendHexColors('#2B5D47', '#FFFFFF', 0.35);
    expect(blended).toMatch(/^#[0-9a-fA-F]{6}$/);
    expect(blended.toLowerCase()).not.toBe('#ffffff');
    expect(computeDaysOut('2027-02-05', '2026-12-25')).toBe(42);
  });

  it('automatically falls back to local Dexie/seeded Club data when Supabase throws or is unset', async () => {
    const failingSupabase = {
      fetchPosts: vi.fn().mockRejectedValue(new Error('Supabase network unreachable')),
      insertPost: vi.fn().mockRejectedValue(new Error('Supabase timeout')),
      fetchFriends: vi.fn().mockRejectedValue(new Error('Supabase timeout')),
      upsertFriend: vi.fn().mockRejectedValue(new Error('Supabase timeout')),
    };
    const repo = createClubRepository({ remote: failingSupabase });
    const feed = await repo.listPosts('friends');
    expect(feed.source).toBe('local_fallback');
    expect(feed.posts.length).toBeGreaterThanOrEqual(4);
    expect(feed.posts.every((p) => p.selfLogged === true)).toBe(true);
  });

  it('validates Sarvam Prism readiness and Cheer response contracts strictly', () => {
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

    expect(() =>
      CheerResponseSchema.parse({
        audioBase64: '',
        mimeType: 'audio/wav',
        captionText: 'Checkpoint 14 locked in, Aarav. Showing up always counts.',
        latencyMs: 320,
        cached: true,
        fallbackUsed: false,
      }),
    ).not.toThrow();
  });

  it('ships complete native-script UI copy for all 10 Indian languages plus English', () => {
    expect(INDIAN_LANGUAGE_CODES).toHaveLength(10);
    expect(LANGUAGE_OPTIONS).toHaveLength(11);
    for (const code of INDIAN_LANGUAGE_CODES) {
      expect(normalizeLanguageCode(code)).toBe(code);
      const copy = getCopy(code);
      expect(copy.tabYou.length).toBeGreaterThan(0);
      expect(copy.welcomeHeadline.length).toBeGreaterThan(4);
      expect(copy.holdBreatheBegin.length).toBeGreaterThan(4);
    }
    expect(normalizeLanguageCode('unsupported-XX')).toBe('en-IN');
  });

  it('validates all 5 new Sarvam product response contracts strictly (Translate, Dictate, Token Factory, Content Studio, Voice Agents)', () => {
    expect(() =>
      TranslateResponseSchema.parse({
        translatedText: 'आज का वर्कआउट बढ़िया रहा',
        detectedSourceLanguage: 'en-IN',
        targetLanguageCode: 'hi-IN',
        modelUsed: 'mayura:v1',
        latencyMs: 180,
        cached: false,
        fallbackUsed: false,
      }),
    ).not.toThrow();

    expect(() =>
      DictateNoteResponseSchema.parse({
        rawTranscript: 'uhh felt heavy on set 3 but showed up',
        cleanNote: 'Felt heavy on set 3, but showed up.',
        detectedLanguage: 'en-IN',
        modelUsed: 'dictate-v1',
        latencyMs: 210,
        cached: false,
        fallbackUsed: false,
      }),
    ).not.toThrow();

    expect(() =>
      JourneyWrapResponseSchema.parse({
        headline: '14 checkpoints banked calmly',
        summary: 'Consistent weekly cadence across chest and legs.',
        pacingCue: 'Keep two steady sessions before next week.',
        modelUsed: 'gemma4',
        latencyMs: 420,
        cached: false,
        fallbackUsed: false,
      }),
    ).not.toThrow();

    expect(() =>
      ContentStudioResponseSchema.parse({
        action: 'dub_recap',
        status: 'upload_ready',
        jobId: 'dub_123',
        targetLanguages: ['hi-IN', 'ta-IN', 'te-IN'],
        note: 'Multilingual dubbing job created.',
        latencyMs: 310,
        cached: false,
        fallbackUsed: false,
      }),
    ).not.toThrow();

    expect(() =>
      VoiceAgentResponseSchema.parse({
        userTranscript: 'Low energy today',
        agentReplyText: 'Showing up still counts. Trim a set and keep it smooth.',
        audioBase64: '',
        mimeType: 'audio/wav',
        languageCode: 'hi-IN',
        latencyMs: 510,
        cached: false,
        fallbackUsed: false,
      }),
    ).not.toThrow();
  });

  it('seeds Connect feed posts in authentic regional Indian languages with clean offline English translations', () => {
    const languages = new Set(SEED_CLUB_POSTS.map((p) => p.noteLanguageCode));
    expect(languages.has('ml-IN')).toBe(true);
    expect(languages.has('mr-IN')).toBe(true);
    expect(languages.has('ta-IN')).toBe(true);
    expect(languages.has('hi-IN')).toBe(true);
    expect(languages.has('te-IN')).toBe(true);

    for (const post of SEED_CLUB_POSTS) {
      const translated = lookupOfflineSeedTranslation(post.humanNote, 'en-IN');
      expect(translated).toBeTruthy();
      expect(translated).not.toContain('[');
      expect(translated).not.toBe(post.humanNote);
    }
  });
});
