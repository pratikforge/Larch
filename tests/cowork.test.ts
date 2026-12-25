import { beforeEach, describe, expect, it } from 'vitest';
import { POST as coworkPost, OPTIONS as coworkOptions } from '../api/sarvam/cowork-agent';
import { CoworkPlanResponseSchema } from '../src/contracts/schemas';
import { SUPPORTED_LANGUAGE_CODES } from '../src/contracts/types';
import { getCopy } from '../src/lib/i18n';
import {
  SARVAM_PRODUCT_CATALOG,
  clearSarvamTelemetry,
  getSarvamTelemetryHistory,
  recordSarvamCall,
  subscribeSarvamTelemetry,
} from '../src/lib/sarvamTelemetry';

function buildReq(body: unknown, origin = 'http://localhost:5173', ip = '10.0.0.10') {
  return new Request('http://localhost:5173/api/sarvam/cowork-agent', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      origin,
      'x-forwarded-for': ip,
    },
    body: JSON.stringify(body),
  });
}

describe('Sarvam Cowork Managed Agents Route & Telemetry (0-credit deterministic tests)', () => {
  beforeEach(() => {
    clearSarvamTelemetry();
  });

  it('returns valid 3-session plan and caches repeated requests cleanly', async () => {
    const payload = {
      userName: 'Aarav',
      totalCheckpoints: 14,
      weeklyDone: 3,
      weeklyRhythm: 4,
      topMuscles: ['chest', 'quads'],
      eventPrepName: 'HYROX Mumbai Prep',
      daysOut: 42,
      languageCode: 'ta-IN',
    };

    const res1 = await coworkPost(buildReq(payload, 'http://localhost:5173', '10.0.0.21'));
    expect(res1.status).toBe(200);
    const json1 = await res1.json();
    const parsed = CoworkPlanResponseSchema.safeParse(json1);
    expect(parsed.success).toBe(true);
    expect(json1.sessions).toHaveLength(3);
    expect(json1.fallbackUsed).toBe(true);
    expect(json1.cached).toBe(false);

    const res2 = await coworkPost(buildReq(payload, 'http://localhost:5173', '10.0.0.22'));
    expect(res2.status).toBe(200);
    const json2 = await res2.json();
    expect(json2.cached).toBe(true);
  });

  it('blocks disallowed origins, HTML injection, unknown keys, and enforces 4/min rate limit', async () => {
    // Disallowed CORS origin on OPTIONS and POST
    const optBad = await coworkOptions(
      new Request('http://localhost:5173/api/sarvam/cowork-agent', {
        method: 'OPTIONS',
        headers: { origin: 'https://evil.example.com' },
      }),
    );
    expect(optBad.status).toBe(403);

    const badOriginRes = await coworkPost(
      buildReq(
        {
          userName: 'Aarav',
          totalCheckpoints: 5,
          weeklyDone: 2,
          weeklyRhythm: 3,
          topMuscles: [],
          languageCode: 'en-IN',
        },
        'https://evil.example.com',
        '10.0.0.30',
      ),
    );
    expect(badOriginRes.status).toBe(403);

    // HTML injection in userName
    const xssRes = await coworkPost(
      buildReq(
        {
          userName: '<script>alert(1)</script>',
          totalCheckpoints: 5,
          weeklyDone: 2,
          weeklyRhythm: 3,
          topMuscles: [],
          languageCode: 'en-IN',
        },
        'http://localhost:5173',
        '10.0.0.31',
      ),
    );
    expect(xssRes.status).toBe(400);

    // Unknown property (strict mass-assignment check)
    const extraFieldRes = await coworkPost(
      buildReq(
        {
          userName: 'Meera',
          totalCheckpoints: 5,
          weeklyDone: 2,
          weeklyRhythm: 3,
          topMuscles: [],
          languageCode: 'en-IN',
          role: 'admin',
        },
        'http://localhost:5173',
        '10.0.0.32',
      ),
    );
    expect(extraFieldRes.status).toBe(400);

    // Credit-guard 4 req / 60s rate limit on same IP
    const ip = '10.0.0.99';
    let lastStatus = 200;
    for (let i = 0; i < 5; i += 1) {
      const r = await coworkPost(
        buildReq(
          {
            userName: `User${i}`,
            totalCheckpoints: i + 1,
            weeklyDone: 1,
            weeklyRhythm: 3,
            topMuscles: [],
            languageCode: 'en-IN',
          },
          'http://localhost:5173',
          ip,
        ),
      );
      lastStatus = r.status;
    }
    expect(lastStatus).toBe(429);
  });

  it('tracks all 11 Sarvam products and streams telemetry updates cleanly', () => {
    expect(SARVAM_PRODUCT_CATALOG).toHaveLength(11);
    const seen: number[] = [];
    const unsubscribe = subscribeSarvamTelemetry((events) => {
      seen.push(events.length);
    });

    recordSarvamCall({
      product: 'cowork',
      route: '/api/sarvam/cowork-agent',
      latencyMs: 420,
      cached: false,
      fallbackUsed: false,
      languageCode: 'hi-IN',
    });

    expect(getSarvamTelemetryHistory()).toHaveLength(1);
    expect(getSarvamTelemetryHistory()[0]?.productLabel).toBe('Sarvam Cowork');
    expect(seen).toEqual([0, 1]);
    unsubscribe();
  });

  it('ships complete non-empty zero-em-dash UI copy across all 10 Indian languages + English', () => {
    const enCopy = getCopy('en-IN');
    const keys = Object.keys(enCopy) as Array<keyof typeof enCopy>;
    expect(keys.length).toBeGreaterThanOrEqual(45);

    for (const lang of SUPPORTED_LANGUAGE_CODES) {
      const copy = getCopy(lang);
      for (const k of keys) {
        const val = copy[k];
        expect(typeof val, `${lang}.${k}`).toBe('string');
        expect(val.trim().length, `${lang}.${k} empty`).toBeGreaterThan(0);
        expect(val.includes('\u2014'), `${lang}.${k} has em dash`).toBe(false);
      }
      if (lang !== 'en-IN') {
        expect(copy.logTitle, `${lang} logTitle localized`).not.toBe(enCopy.logTitle);
        expect(copy.settingsTitle, `${lang} settingsTitle localized`).not.toBe(enCopy.settingsTitle);
        expect(copy.finishCheckpointBtn, `${lang} finish localized`).not.toBe(enCopy.finishCheckpointBtn);
      }
    }
  });
});
