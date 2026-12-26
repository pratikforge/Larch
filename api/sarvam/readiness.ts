import { ReadinessRequestSchema, ReadinessResponseSchema } from '../../src/contracts/schemas.js';
import type { ReadinessDecision, ReadinessRequest, ReadinessResponse } from '../../src/contracts/types.js';
import { BoundedLruCache } from '../../src/lib/workoutLogic.js';
import {
  checkOriginAndRateLimit,
  fetchWithTimeout,
  getSarvamApiKey,
  handleOptionsRequest,
  jsonResponse,
  readBoundedJson,
  textRateLimiter,
} from './_shared.js';

const serverCache = new BoundedLruCache<ReadinessResponse>(64, 15 * 60_000);

const DECISION_NOTES: Record<ReadinessDecision, string> = {
  push: 'Fresh energy and solid rest. Great day to nudge your top working set cleanly.',
  steady: 'Let us keep sets crisp, controlled, and steady today.',
  go_easy: 'Recovery counts too. Trim a set, move smoothly, and bank the checkpoint.',
};

function computeFallbackDecision(req: ReadinessRequest): ReadinessDecision {
  if (
    req.energy === 'low' ||
    req.soreness === 'sore' ||
    (req.sleep === 'short' && req.sessionsThisWeek >= 4)
  ) {
    return 'go_easy';
  }
  if (req.energy === 'high' && req.soreness === 'fresh' && req.sleep === 'good') {
    return 'push';
  }
  return 'steady';
}

function extractPrismDecision(payload: unknown): { decision: ReadinessDecision; confidence: number } | null {
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as Record<string, unknown>;
  const results = (record.results ?? record.answers ?? record) as Record<string, unknown>;
  const readiness = results.readiness;

  let rawChoice = '';
  let confidence = 0.86;

  if (typeof readiness === 'string') {
    rawChoice = readiness.toLowerCase();
  } else if (readiness && typeof readiness === 'object') {
    const rObj = readiness as Record<string, unknown>;
    rawChoice = String(rObj.selected ?? rObj.answer ?? rObj.value ?? rObj.choice ?? '').toLowerCase();
    const probs = rObj.probabilities as Record<string, unknown> | undefined;
    if (probs && typeof probs[rawChoice] === 'number') {
      confidence = Math.max(0, Math.min(1, probs[rawChoice] as number));
    } else if (typeof rObj.confidence === 'number' && rObj.confidence >= 0 && rObj.confidence <= 1) {
      confidence = rObj.confidence;
    }
  }

  if (rawChoice === 'push' || rawChoice === 'steady' || rawChoice === 'go_easy') {
    return { decision: rawChoice, confidence };
  }
  return null;
}

export async function OPTIONS(request: Request): Promise<Response> {
  return handleOptionsRequest(request);
}

export async function POST(request: Request): Promise<Response> {
  const gate = checkOriginAndRateLimit(request, textRateLimiter);
  if (!gate.ok) {
    return gate.response;
  }

  const bodyResult = await readBoundedJson(request, 16_384);
  if (!bodyResult.ok) {
    return jsonResponse({ error: bodyResult.error }, bodyResult.status, gate.origin, gate.rateHeaders);
  }

  const parsedInput = ReadinessRequestSchema.safeParse(bodyResult.data);
  if (!parsedInput.success) {
    return jsonResponse(
      { error: 'Invalid readiness check parameters' },
      400,
      gate.origin,
      gate.rateHeaders,
    );
  }

  const req = parsedInput.data;
  const cacheKey = `${req.energy}|${req.soreness}|${req.sleep}|${req.sessionsThisWeek}`;
  const cached = serverCache.get(cacheKey);
  if (cached) {
    return jsonResponse({ ...cached, cached: true }, 200, gate.origin, gate.rateHeaders);
  }

  const startedAt = Date.now();
  const apiKey = getSarvamApiKey();

  if (apiKey) {
    try {
      const promptInput = `User readiness check: energy=${req.energy}, soreness=${req.soreness}, sleep=${req.sleep}, sessions_this_week=${req.sessionsThisWeek}.`;
      const upstream = await fetchWithTimeout(
        'https://api.sarvam.ai/v2/systemone',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-subscription-key': apiKey,
          },
          body: JSON.stringify({
            model: 'sarvam-prism',
            state: promptInput,
            questions: {
              readiness: {
                type: 'choice',
                instructions:
                  'Classify gym training intensity recommendation for today based on energy, soreness, sleep, and weekly sessions.',
                criteria: {
                  push: 'High energy, fresh muscles, good sleep, ready to push working sets.',
                  steady: 'Moderate energy or mild soreness, keep planned steady working sets.',
                  go_easy: 'Low energy, sore muscles, or short sleep with high weekly fatigue; take a lighter recovery session.',
                },
              },
            },
          }),
        },
        5000,
      );

      if (upstream.ok) {
        const upstreamData: unknown = await upstream.json();
        const extracted = extractPrismDecision(upstreamData);
        if (extracted) {
          const responsePayload = ReadinessResponseSchema.parse({
            decision: extracted.decision,
            confidence: extracted.confidence,
            partnerNote: DECISION_NOTES[extracted.decision],
            latencyMs: Math.max(1, Date.now() - startedAt),
            cached: false,
            fallbackUsed: false,
          });
          serverCache.set(cacheKey, responsePayload);
          return jsonResponse(responsePayload, 200, gate.origin, gate.rateHeaders);
        }
      }
    } catch {
      // Fall back cleanly without exposing internal error details
    }
  }

  const fallbackDecision = computeFallbackDecision(req);
  const fallbackPayload = ReadinessResponseSchema.parse({
    decision: fallbackDecision,
    confidence: 0.84,
    partnerNote: DECISION_NOTES[fallbackDecision],
    latencyMs: Math.max(1, Date.now() - startedAt),
    cached: false,
    fallbackUsed: true,
  });
  serverCache.set(cacheKey, fallbackPayload);
  return jsonResponse(fallbackPayload, 200, gate.origin, gate.rateHeaders);
}
