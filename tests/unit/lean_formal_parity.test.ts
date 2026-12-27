import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  GET as voiceAgentGet,
  POST as voiceAgentPost,
  OPTIONS as voiceAgentOptions,
} from '../../api/sarvam/voice-agent';
import { VoiceAgentResponseSchema } from '../../src/contracts/schemas';
import { calculateBarbellPlates, estimateEpley1RM } from '../../src/lib/proLifter';
import { aggregateMuscleIntensity, computeRelativeMilestone } from '../../src/lib/workoutLogic';
import type { ExerciseBlock } from '../../src/contracts/types';

describe('Lean 4 Formal Proof Parity, Samvaad Voice Agent & CSP Hardening', () => {
  it('matches Lean 4 PlateMath conservation and exactness theorems across differential vectors', () => {
    const standardPlates = [25, 20, 15, 10, 5, 2.5, 1.25];
    const targetsKg = [15, 20, 22.5, 25, 35, 50, 65, 80, 100, 140];

    for (const targetKg of targetsKg) {
      const res = calculateBarbellPlates(targetKg, 20, standardPlates);
      if (targetKg <= 20) {
        expect(res.perSide).toEqual([]);
        expect(res.achievableKg).toBe(20);
        expect(res.remainderKg).toBe(0);
      } else {
        expect(res.achievableKg).toBeLessThanOrEqual(targetKg);
        expect(Math.round((res.achievableKg + res.remainderKg) * 100) / 100).toBe(targetKg);
        const sideSum = res.perSide.reduce((acc, p) => acc + p, 0);
        expect(Math.round((20 + sideSum * 2) * 100) / 100).toBe(res.achievableKg);
      }
    }
  });

  it('matches Lean 4 Epley1RM monotonicity, lower-bound, and 30-rep saturation theorems', () => {
    const weights = [0, 20, 40, 60, 80, 100, 140];
    const repsList = [1, 3, 5, 8, 12, 20, 30, 40];

    for (const kg of weights) {
      expect(estimateEpley1RM(kg, 0)).toBe(0);
      expect(estimateEpley1RM(kg, 1)).toBe(kg);
      expect(estimateEpley1RM(kg, 30)).toBe(2 * kg);
      expect(estimateEpley1RM(kg, 40)).toBe(2 * kg);

      let prev = 0;
      for (const reps of repsList) {
        const val = estimateEpley1RM(kg, reps);
        expect(val).toBeGreaterThanOrEqual(kg);
        expect(val).toBeLessThanOrEqual(2 * kg);
        expect(val).toBeGreaterThanOrEqual(prev);
        prev = val;
      }
    }

    // Weight monotonicity for fixed reps
    for (const reps of repsList) {
      let prev = 0;
      for (const kg of weights) {
        const val = estimateEpley1RM(kg, reps);
        expect(val).toBeGreaterThanOrEqual(prev);
        prev = val;
      }
    }
  });

  it('matches Lean 4 TrailInvariants muscle intensity tiers (0..3) and milestone bounds', () => {
    const buildBlock = (setCount: number): ExerciseBlock[] => [
      {
        id: 'ex-1',
        name: 'Incline Dumbbell Press',
        muscleGroups: ['chest'],
        sets: Array.from({ length: setCount }, (_, i) => ({
          id: `s-${i}`,
          setNumber: i + 1,
          kg: 22.5,
          reps: 10,
          completed: true,
        })),
      },
    ];

    expect(aggregateMuscleIntensity([]).chest).toBe(0);
    expect(aggregateMuscleIntensity(buildBlock(1)).chest).toBe(1);
    expect(aggregateMuscleIntensity(buildBlock(3)).chest).toBe(1);
    expect(aggregateMuscleIntensity(buildBlock(4)).chest).toBe(2);
    expect(aggregateMuscleIntensity(buildBlock(8)).chest).toBe(2);
    expect(aggregateMuscleIntensity(buildBlock(9)).chest).toBe(3);
    expect(aggregateMuscleIntensity(buildBlock(15)).chest).toBe(3);

    const lowBoost = computeRelativeMilestone(5, ['chest'], 1005, 1000);
    const hugeBoost = computeRelativeMilestone(5, ['chest'], 5000, 1000);
    expect(lowBoost).toContain('+2%');
    expect(hugeBoost).toContain('+45%');
  });

  it('exposes Samvaad Voice Agent GET bootstrap cleanly with CORS enforcement and zero secret leaks', async () => {
    const badOpt = await voiceAgentOptions(
      new Request('http://localhost:5173/api/sarvam/voice-agent', {
        method: 'OPTIONS',
        headers: { origin: 'https://evil.example.com' },
      }),
    );
    expect(badOpt.status).toBe(403);

    const getRes = await voiceAgentGet(
      new Request('http://localhost:5173/api/sarvam/voice-agent?user=Aarav', {
        method: 'GET',
        headers: {
          origin: 'http://localhost:5173',
          'x-forwarded-for': '10.0.1.11',
        },
      }),
    );
    expect(getRes.status).toBe(200);
    const getJson = (await getRes.json()) as Record<string, unknown>;
    expect(getJson.platform).toBe('sarvam-voice-agents-samvaad');
    expect(getJson.runtimeBase).toBe('https://apps.sarvam.ai/api/app-runtime');
    expect(JSON.stringify(getJson)).not.toContain('sk_');

    const postRes = await voiceAgentPost(
      new Request('http://localhost:5173/api/sarvam/voice-agent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          origin: 'http://localhost:5173',
          'x-forwarded-for': '10.0.1.12',
        },
        body: JSON.stringify({
          userMessage: 'Felt steady on push day',
          languageCode: 'hi-IN',
          userName: 'Aarav',
          checkpointCount: 14,
          speakReply: false,
        }),
      }),
    );
    expect(postRes.status).toBe(200);
    const postJson = await postRes.json();
    expect(VoiceAgentResponseSchema.safeParse(postJson).success).toBe(true);
  });

  it('enforces zero inline script in index.html and strict font-src data: CSP in vercel.json', () => {
    const root = path.resolve(__dirname, '../..');
    const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const themeInit = fs.readFileSync(path.join(root, 'public/theme-init.js'), 'utf8');
    const vercelJson = fs.readFileSync(path.join(root, 'vercel.json'), 'utf8');

    expect(indexHtml).toContain('<script src="/theme-init.js"></script>');
    expect(indexHtml).not.toMatch(/<script>\s*\(/);
    expect(themeInit).toContain('larch-color-mode');
    expect(vercelJson).toContain("font-src 'self' data:");
    expect(vercelJson).toContain('theme-init\\\\.js');
  });
});
