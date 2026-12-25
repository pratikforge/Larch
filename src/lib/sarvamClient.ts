import type {
  ParseWorkoutResponse,
  ReadinessRequest,
  ReadinessResponse,
} from '../contracts/types';
import { resolveApiBaseUrl } from './nativeBridge';
import { sanitizeUserText } from './sanitizer';
import { BoundedLruCache, parseWorkoutFallback } from './workoutLogic';

const readinessCache = new BoundedLruCache<ReadinessResponse>(32, 10 * 60_000);
const parseCache = new BoundedLruCache<ParseWorkoutResponse>(48, 30 * 60_000);

const inFlightControllers = new Map<string, AbortController>();

function beginAction(actionKey: string, timeoutMs: number): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const previous = inFlightControllers.get(actionKey);
  if (previous) {
    previous.abort();
  }
  const controller = new AbortController();
  inFlightControllers.set(actionKey, controller);
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      if (inFlightControllers.get(actionKey) === controller) {
        inFlightControllers.delete(actionKey);
      }
    },
  };
}

function apiUrl(path: string): string {
  const base = resolveApiBaseUrl();
  return base ? `${base}${path}` : path;
}

function isReadinessResponse(v: unknown): v is ReadinessResponse {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return (
    (o.decision === 'push' || o.decision === 'steady' || o.decision === 'go_easy') &&
    typeof o.confidence === 'number' &&
    typeof o.partnerNote === 'string' &&
    typeof o.latencyMs === 'number'
  );
}

function isParseWorkoutResponse(v: unknown): v is ParseWorkoutResponse {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return Array.isArray(o.exercises) && o.exercises.length > 0 && typeof o.relativeMilestoneHint === 'string';
}

function localReadinessFallback(req: ReadinessRequest, startedAt: number): ReadinessResponse {
  let decision: ReadinessResponse['decision'] = 'steady';
  let partnerNote = 'Let us keep sets crisp and steady today.';

  if (req.energy === 'low' || req.soreness === 'sore' || (req.sleep === 'short' && req.sessionsThisWeek >= 4)) {
    decision = 'go_easy';
    partnerNote = 'Recovery matters today. Trim a set, move cleanly, and bank the checkpoint.';
  } else if (req.energy === 'high' && req.soreness === 'fresh' && req.sleep === 'good') {
    decision = 'push';
    partnerNote = 'Fresh legs and solid sleep. Great day to nudge your top working set.';
  }

  return {
    decision,
    confidence: 0.82,
    partnerNote,
    latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
    cached: false,
    fallbackUsed: true,
  };
}

export async function fetchReadiness(req: ReadinessRequest): Promise<ReadinessResponse> {
  const cacheKey = `${req.energy}|${req.soreness}|${req.sleep}|${req.sessionsThisWeek}`;
  const cached = readinessCache.get(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  const startedAt = performance.now();
  const { signal, cleanup } = beginAction('readiness', 6000);
  try {
    const res = await fetch(apiUrl('/api/sarvam/readiness'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
      signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: unknown = await res.json();
    if (!isReadinessResponse(data)) throw new Error('Invalid readiness payload');
    readinessCache.set(cacheKey, data);
    return data;
  } catch {
    return localReadinessFallback(req, startedAt);
  } finally {
    cleanup();
  }
}

export async function parseWorkoutTranscript(input: {
  transcript: string;
  languageHint?: string;
  existingExercises?: string[];
}): Promise<ParseWorkoutResponse> {
  const cleanTranscript = sanitizeUserText(input.transcript, 800);
  const cacheKey = `${cleanTranscript.toLowerCase()}|${input.languageHint ?? ''}`;
  const cached = parseCache.get(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  const startedAt = performance.now();
  const { signal, cleanup } = beginAction('parse-workout', 12_000);
  try {
    const res = await fetch(apiUrl('/api/sarvam/parse-workout'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transcript: cleanTranscript,
        languageHint: input.languageHint,
        existingExercises: input.existingExercises,
      }),
      signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: unknown = await res.json();
    if (!isParseWorkoutResponse(data)) throw new Error('Invalid workout payload');
    parseCache.set(cacheKey, data);
    return data;
  } catch {
    const fallback = parseWorkoutFallback(cleanTranscript);
    return {
      ...fallback,
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
      cached: false,
      fallbackUsed: true,
    };
  } finally {
    cleanup();
  }
}
