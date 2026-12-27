import { describe, it, expect } from 'vitest';
import {
  sanitizeUserText,
  normalizeGymTranscript,
  safeMergeConfig,
  validateMagicBytes,
  SlidingWindowRateLimiter,
  isAllowedOrigin,
} from '../../src/lib/sanitizer';
import { ParseWorkoutResponseSchema } from '../../src/contracts/schemas';
import { POST as readinessPost } from '../../api/sarvam/readiness';
import { POST as parsePost } from '../../api/sarvam/parse-workout';
import { POST as translatePost } from '../../api/sarvam/translate';
import { POST as dictatePost } from '../../api/sarvam/dictate';
import { POST as wrapPost } from '../../api/sarvam/journey-wrap';
import { POST as studioPost, toDubbingLanguageCode } from '../../api/sarvam/content-studio';
import { POST as voiceAgentPost } from '../../api/sarvam/voice-agent';
import { POST as importSplitPost } from '../../api/sarvam/import-split';
import {
  consumeDailyLiveBudget,
  getDailyLiveBudgetSnapshot,
  resetDailyLiveBudgetForTests,
} from '../../api/sarvam/_shared';

describe('Tier 4: STRIDE, OWASP Top 10 & LLM Boundary Security', () => {
  it('neutralizes XSS payloads in user names, gym notes, and LLM output (Tampering / OWASP A03)', () => {
    const xss = '<img src=x onerror="alert(1)"><script>fetch("https://evil.test")</script>Aarav';
    const clean = sanitizeUserText(xss, 64);
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onerror');
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('Aarav');

    // F-08: nested URI token smuggling must be neutralized by fixed-point stripping
    const nested = sanitizeUserText('javajavascript:script:alert(1)', 64);
    expect(nested.toLowerCase()).not.toContain('javascript:');
    expect(nested).not.toContain('<');
    expect(nested).not.toContain('>');
  });

  it('blocks prototype pollution via __proto__, constructor, and prototype keys (OWASP A08)', () => {
    const target: Record<string, unknown> = { theme: 'winter_christmas' };
    const malicious = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"prototype":{"hacked":true}},"theme":"spring"}',
    );
    const merged = safeMergeConfig(target, malicious);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).hacked).toBeUndefined();
    expect(merged.theme).toBe('spring');
  });

  it('rejects disguised executable/SVG uploads via image and audio magic-byte verification (Spoofing)', () => {
    const svgFakePng = new TextEncoder().encode('<svg onload=alert(1)></svg>');
    expect(validateMagicBytes(svgFakePng, 'image')).toBe(false);
    expect(validateMagicBytes(svgFakePng, 'audio')).toBe(false);

    const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    expect(validateMagicBytes(validPng, 'image')).toBe(true);

    const validWebm = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81]);
    expect(validateMagicBytes(validWebm, 'audio')).toBe(true);

    const validWav = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45]);
    expect(validateMagicBytes(validWav, 'audio')).toBe(true);
  });

  it('rejects malformed or hostile LLM JSON outputs at Zod boundary (OWASP LLM05)', () => {
    const hostileLlmPayload = {
      exercises: [
        {
          name: '<script>alert(1)</script>',
          muscleGroups: ['not_a_muscle'],
          sets: [{ kg: -9999, reps: 999999 }],
        },
      ],
      relativeMilestoneHint: 'ok',
      latencyMs: 10,
      cached: false,
      fallbackUsed: false,
    };
    expect(() => ParseWorkoutResponseSchema.parse(hostileLlmPayload)).toThrow();
  });

  it('enforces per-IP rate limiting and strict CORS allowlist (DoS / OWASP LLM10 & A05)', () => {
    const limiter = new SlidingWindowRateLimiter(3, 60_000);
    expect(limiter.allow('203.0.113.10')).toBe(true);
    expect(limiter.allow('203.0.113.10')).toBe(true);
    expect(limiter.allow('203.0.113.10')).toBe(true);
    expect(limiter.allow('203.0.113.10')).toBe(false);

    expect(isAllowedOrigin('https://localhost')).toBe(true);
    expect(isAllowedOrigin('capacitor://localhost')).toBe(true);
    expect(isAllowedOrigin('https://evil-attacker.example')).toBe(false);
    // F-01: reject arbitrary third-party Vercel subdomains, allow Larch project slug
    expect(isAllowedOrigin('https://evil-proxy.vercel.app')).toBe(false);
    expect(isAllowedOrigin('https://larch-preview.vercel.app')).toBe(true);
    // F-05: explicitly reject literal null origin
    expect(isAllowedOrigin('null')).toBe(false);
    expect(isAllowedOrigin('NULL')).toBe(false);
  });

  it('enforces hard daily global live Sarvam budget cap with clean fallback ceiling (Credit Exhaustion DoS)', () => {
    resetDailyLiveBudgetForTests();
    expect(consumeDailyLiveBudget(2)).toBe(true);
    expect(consumeDailyLiveBudget(2)).toBe(true);
    expect(consumeDailyLiveBudget(2)).toBe(false);
    const snap = getDailyLiveBudgetSnapshot();
    expect(snap.used).toBe(2);
    resetDailyLiveBudgetForTests();
  });

  it('rejects invalid payloads cleanly at server route handlers without leaking stack traces (Info Disclosure)', async () => {
    const badReadiness = new Request('http://localhost:5173/api/sarvam/readiness', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.1' },
      body: JSON.stringify({ energy: 'INVALID', soreness: 'fresh', sleep: 'good', sessionsThisWeek: 999 }),
    });
    const res1 = await readinessPost(badReadiness);
    expect(res1.status).toBe(400);
    const body1 = await res1.text();
    expect(body1).not.toContain('SARVAM_API_KEY');
    expect(body1).not.toContain('at Object.');

    const oversizedTranscript = new Request('http://localhost:5173/api/sarvam/parse-workout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.2' },
      body: JSON.stringify({ transcript: 'A'.repeat(5000) }),
    });
    const res2 = await parsePost(oversizedTranscript);
    expect(res2.status).toBe(400);

    // F-06: extra unknown keys must be rejected by .strict() schemas with 400
    const unknownKeyReq = new Request('http://localhost:5173/api/sarvam/readiness', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.3' },
      body: JSON.stringify({
        energy: 'high',
        soreness: 'fresh',
        sleep: 'good',
        sessionsThisWeek: 3,
        injectedAdminFlag: true,
      }),
    });
    const res3 = await readinessPost(unknownKeyReq);
    expect(res3.status).toBe(400);
  });

  it('returns Retry-After and X-RateLimit headers when rate limit is exceeded (F-04)', async () => {
    let lastRes: Response | null = null;
    for (let i = 0; i < 21; i++) {
      const req = new Request('http://localhost:5173/api/sarvam/readiness', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.77' },
        body: JSON.stringify({
          energy: 'medium',
          soreness: 'mild',
          sleep: 'good',
          sessionsThisWeek: 2,
        }),
      });
      lastRes = await readinessPost(req);
    }
    expect(lastRes).not.toBeNull();
    expect(lastRes!.status).toBe(429);
    const retryAfter = lastRes!.headers.get('Retry-After');
    expect(retryAfter).toBeTruthy();
    expect(Number(retryAfter)).toBeGreaterThanOrEqual(1);
    expect(lastRes!.headers.get('X-RateLimit-Limit')).toBe('12');
    expect(lastRes!.headers.get('X-RateLimit-Remaining')).toBe('0');
    expect(lastRes!.headers.get('X-Frame-Options')).toBe('DENY');
  });

  it('validates and hardens all 5 expanded Sarvam routes (Translate, Dictate, Token Factory, Content Studio, Voice Agents)', async () => {
    // 1. Reject HTML/XSS payloads & unknown strict keys with 400
    const badTranslate = new Request('http://localhost:5173/api/sarvam/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.81' },
      body: JSON.stringify({ input: '<script>alert(1)</script>', targetLanguageCode: 'hi-IN' }),
    });
    expect((await translatePost(badTranslate)).status).toBe(400);

    // 2. Valid offline fallback responses pass strict schemas on all 5 routes
    const okTranslate = await translatePost(
      new Request('http://localhost:5173/api/sarvam/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.82' },
        body: JSON.stringify({
          input: 'Showing up always counts.',
          sourceLanguageCode: 'en-IN',
          targetLanguageCode: 'ta-IN',
        }),
      }),
    );
    expect(okTranslate.status).toBe(200);

    const okDictate = await dictatePost(
      new Request('http://localhost:5173/api/sarvam/dictate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.83' },
        body: JSON.stringify({
          rawText: 'uhh felt kinda heavy on incline press like but showed up',
          languageCode: 'hi-IN',
        }),
      }),
    );
    expect(okDictate.status).toBe(200);
    const dictateJson = (await okDictate.json()) as { cleanNote: string };
    expect(dictateJson.cleanNote).not.toMatch(/\buhh\b/i);

    const okWrap = await wrapPost(
      new Request('http://localhost:5173/api/sarvam/journey-wrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.84' },
        body: JSON.stringify({
          userName: 'Aarav',
          totalCheckpoints: 14,
          weeklyDone: 3,
          weeklyRhythm: 4,
          topMuscles: ['chest', 'back'],
          languageCode: 'te-IN',
        }),
      }),
    );
    expect(okWrap.status).toBe(200);

    const okStudio = await studioPost(
      new Request('http://localhost:5173/api/sarvam/content-studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.85' },
        body: JSON.stringify({
          action: 'dub_recap',
          sourceLanguageCode: 'en-IN',
          targetLanguages: ['hi-IN', 'kn-IN', 'ml-IN'],
        }),
      }),
    );
    expect(okStudio.status).toBe(200);

    const badVoiceAgent = await voiceAgentPost(
      new Request('http://localhost:5173/api/sarvam/voice-agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.86' },
        body: JSON.stringify({
          userMessage: '<img onerror=alert(1)>',
          languageCode: 'bn-IN',
          userName: 'Aarav',
          checkpointCount: 14,
        }),
      }),
    );
    expect(badVoiceAgent.status).toBe(400);

    const okVoiceAgent = await voiceAgentPost(
      new Request('http://localhost:5173/api/sarvam/voice-agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.87' },
        body: JSON.stringify({
          userMessage: 'Felt steady on squats today',
          languageCode: 'mr-IN',
          userName: 'Aarav',
          checkpointCount: 14,
          speakReply: false,
        }),
      }),
    );
    expect(okVoiceAgent.status).toBe(200);
  });

  it('normalizes SARVAM-BUG-001 ASR homophones, maps Odia or-IN for Dubbing API, and validates file alias on Document AI OCR', async () => {
    // 1. SARVAM-BUG-001 post-ASR safety & gym terminology normalization
    const fixed = normalizeGymTranscript(
      'CHINK Point 14 locked in after high rocks lat pull down and incline dumb bell press',
    );
    expect(fixed.toLowerCase()).not.toContain('chink');
    expect(fixed).toContain('checkpoint 14');
    expect(fixed).toContain('HYROX');
    expect(fixed).toContain('lat pulldown');
    expect(fixed).toContain('incline dumbbell');

    // 2. Content Studio Dubbing API BCP-47 Odia normalization (od-IN -> or-IN)
    expect(toDubbingLanguageCode('od-IN')).toBe('or-IN');
    expect(toDubbingLanguageCode('hi-IN')).toBe('hi-IN');
    expect(toDubbingLanguageCode('ta-IN')).toBe('ta-IN');

    // 3. Document AI OCR accepts `file` alias and still enforces magic-byte validation
    const spoofedBlob = new Blob([new TextEncoder().encode('<svg onload=alert(1)>')], {
      type: 'image/png',
    });
    const fakeFormData = {
      get: (key: string) => (key === 'file' ? spoofedBlob : null),
    } as unknown as FormData;
    const spoofedReq = new Request('http://localhost:5173/api/sarvam/import-split', {
      method: 'POST',
      headers: {
        'Content-Type': 'multipart/form-data; boundary=----LarchTest',
        'x-real-ip': '198.51.100.88',
      },
    });
    Object.defineProperty(spoofedReq, 'formData', {
      value: async () => fakeFormData,
    });
    const badRes = await importSplitPost(spoofedReq);
    expect(badRes.status).toBe(400);
    const badJson = (await badRes.json()) as { error: string };
    expect(badJson.error).toContain('Unsupported or invalid image format');
  });
});
