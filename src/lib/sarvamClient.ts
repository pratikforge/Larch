import type {
  CheerRequest,
  CheerResponse,
  ContentStudioRequest,
  ContentStudioResponse,
  CoworkPlanRequest,
  CoworkPlanResponse,
  DictateNoteResponse,
  ImportSplitResponse,
  JourneyWrapRequest,
  JourneyWrapResponse,
  ParseWorkoutResponse,
  ReadinessRequest,
  ReadinessResponse,
  SupportedLanguageCode,
  TranscribeResponse,
  TranslateRequest,
  TranslateResponse,
  VoiceAgentRequest,
  VoiceAgentResponse,
} from '../contracts/types';
import { inferAudioFilename } from './audioEncoder';
import { resolveApiBaseUrl } from './nativeBridge';
import { sanitizeUserText } from './sanitizer';
import { recordSarvamCall } from './sarvamTelemetry';
import { SAMPLE_TRAINER_SPLIT, SAMPLE_VOICE_CLIPS } from './seedData';
import { lookupOfflineSeedTranslation } from './seedTranslations';
import { BoundedLruCache, parseWorkoutFallback } from './workoutLogic';

const readinessCache = new BoundedLruCache<ReadinessResponse>(32, 10 * 60_000);
const transcribeCache = new BoundedLruCache<TranscribeResponse>(32, 30 * 60_000);
const parseCache = new BoundedLruCache<ParseWorkoutResponse>(48, 30 * 60_000);
const splitCache = new BoundedLruCache<ImportSplitResponse>(16, 30 * 60_000);
const cheerCache = new BoundedLruCache<CheerResponse>(32, 60 * 60_000);
const translateCache = new BoundedLruCache<TranslateResponse>(64, 30 * 60_000);
const dictateCache = new BoundedLruCache<DictateNoteResponse>(32, 30 * 60_000);
const journeyWrapCache = new BoundedLruCache<JourneyWrapResponse>(24, 30 * 60_000);
const contentStudioCache = new BoundedLruCache<ContentStudioResponse>(24, 30 * 60_000);
const voiceAgentCache = new BoundedLruCache<VoiceAgentResponse>(32, 20 * 60_000);
const coworkCache = new BoundedLruCache<CoworkPlanResponse>(16, 30 * 60_000);

const inFlightControllers = new Map<string, AbortController>();

function beginAction(
  actionKey: string,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): {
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

  const handleExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', handleExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', handleExternalAbort);
      }
      if (inFlightControllers.get(actionKey) === controller) {
        inFlightControllers.delete(actionKey);
      }
    },
  };
}

const DAILY_CAP_MESSAGE =
  'Daily Sarvam AI live demo limit reached for today. Type your sets or try again tomorrow.';

function isDailyCapResponse(res: Response): boolean {
  return res.headers.get('X-Sarvam-Fallback-Reason')?.toLowerCase() === 'daily_cap';
}

async function parseSarvamErrorMessage(res: Response, fallbackMessage: string): Promise<string> {
  if (isDailyCapResponse(res)) {
    return DAILY_CAP_MESSAGE;
  }
  if (res.status === 429) {
    const retryAfterRaw = res.headers.get('Retry-After');
    const retryAfterSec = retryAfterRaw ? Number.parseInt(retryAfterRaw, 10) : Number.NaN;
    if (Number.isFinite(retryAfterSec) && retryAfterSec > 0) {
      return `Too many requests right now. Please wait ${retryAfterSec}s and try again.`;
    }
    return 'Too many requests right now. Please wait a moment and try again.';
  }
  try {
    const errPayload = (await res.json()) as { error?: string };
    if (typeof errPayload?.error === 'string' && errPayload.error.trim().length > 0) {
      return errPayload.error.trim();
    }
  } catch {
    // Use default message
  }
  return fallbackMessage;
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

function isTranscribeResponse(v: unknown): v is TranscribeResponse {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return typeof o.transcript === 'string' && o.transcript.length > 0 && typeof o.detectedLanguage === 'string';
}

function isParseWorkoutResponse(v: unknown): v is ParseWorkoutResponse {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return Array.isArray(o.exercises) && o.exercises.length > 0 && typeof o.relativeMilestoneHint === 'string';
}

function isImportSplitResponse(v: unknown): v is ImportSplitResponse {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return typeof o.splitTitle === 'string' && Array.isArray(o.days) && o.days.length > 0;
}

function isCheerResponse(v: unknown): v is CheerResponse {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return typeof o.audioBase64 === 'string' && typeof o.captionText === 'string';
}

function isTranslateResponse(v: unknown): v is TranslateResponse {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.translatedText === 'string' &&
    o.translatedText.length > 0 &&
    typeof o.detectedSourceLanguage === 'string' &&
    typeof o.targetLanguageCode === 'string' &&
    typeof o.modelUsed === 'string'
  );
}

function isDictateNoteResponse(v: unknown): v is DictateNoteResponse {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.rawTranscript === 'string' &&
    typeof o.cleanNote === 'string' &&
    o.cleanNote.length > 0 &&
    typeof o.detectedLanguage === 'string' &&
    typeof o.modelUsed === 'string'
  );
}

function isJourneyWrapResponse(v: unknown): v is JourneyWrapResponse {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.headline === 'string' &&
    typeof o.summary === 'string' &&
    typeof o.pacingCue === 'string' &&
    typeof o.modelUsed === 'string'
  );
}

function isContentStudioResponse(v: unknown): v is ContentStudioResponse {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return (
    (o.action === 'list_voices' || o.action === 'dub_recap' || o.action === 'clone_cheer') &&
    typeof o.status === 'string' &&
    Array.isArray(o.targetLanguages) &&
    typeof o.note === 'string'
  );
}

function isVoiceAgentResponse(v: unknown): v is VoiceAgentResponse {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.userTranscript === 'string' &&
    typeof o.agentReplyText === 'string' &&
    o.agentReplyText.length > 0 &&
    typeof o.audioBase64 === 'string' &&
    typeof o.languageCode === 'string'
  );
}

function isCoworkPlanResponse(v: unknown): v is CoworkPlanResponse {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.coachHeadline === 'string' &&
    o.coachHeadline.length > 0 &&
    typeof o.encouragement === 'string' &&
    Array.isArray(o.sessions) &&
    o.sessions.length > 0 &&
    typeof o.agentId === 'string' &&
    typeof o.sessionId === 'string'
  );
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

export async function fetchReadiness(
  req: ReadinessRequest & { signal?: AbortSignal },
): Promise<ReadinessResponse> {
  const cacheKey = `${req.energy}|${req.soreness}|${req.sleep}|${req.sessionsThisWeek}`;
  const cached = readinessCache.get(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  const startedAt = performance.now();
  const { signal, cleanup } = beginAction('readiness', 6000, req.signal);
  try {
    const res = await fetch(apiUrl('/api/sarvam/readiness'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        energy: req.energy,
        soreness: req.soreness,
        sleep: req.sleep,
        sessionsThisWeek: req.sessionsThisWeek,
      }),
      signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: unknown = await res.json();
    if (!isReadinessResponse(data)) throw new Error('Invalid readiness payload');
    readinessCache.set(cacheKey, data);
    recordSarvamCall({
      product: 'sarvam-prism',
      route: '/api/sarvam/readiness',
      latencyMs: data.latencyMs,
      cached: data.cached,
      fallbackUsed: data.fallbackUsed,
    });
    return data;
  } catch {
    const fb = localReadinessFallback(req, startedAt);
    recordSarvamCall({
      product: 'sarvam-prism',
      route: '/api/sarvam/readiness',
      latencyMs: fb.latencyMs,
      cached: false,
      fallbackUsed: true,
    });
    return fb;
  } finally {
    cleanup();
  }
}

export async function transcribeAudio(input: {
  audioBlob?: Blob;
  sampleId?: string;
  languageCode?: string;
  existingExercises?: string[];
  signal?: AbortSignal;
}): Promise<TranscribeResponse> {
  const startedAt = performance.now();

  if (input.sampleId) {
    const cached = transcribeCache.get(`sample:${input.sampleId}`);
    if (cached) {
      return { ...cached, cached: true };
    }
  }

  const { signal, cleanup } = beginAction('transcribe', 18_000, input.signal);
  try {
    let response: Response;
    if (input.audioBlob) {
      const form = new FormData();
      form.append('audio', input.audioBlob, inferAudioFilename(input.audioBlob, 'voice-log'));
      if (input.languageCode) {
        form.append('languageCode', input.languageCode);
      }
      const cleanHints = (input.existingExercises ?? [])
        .map((name) => sanitizeUserText(name, 64))
        .filter((name) => name.length >= 2)
        .slice(0, 8);
      if (cleanHints.length > 0) {
        form.append('existingExercises', JSON.stringify(cleanHints));
      }
      response = await fetch(apiUrl('/api/sarvam/transcribe'), {
        method: 'POST',
        body: form,
        signal,
      });
    } else {
      response = await fetch(apiUrl('/api/sarvam/transcribe'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sampleId: input.sampleId ?? SAMPLE_VOICE_CLIPS[0].id }),
        signal,
      });
    }

    if (!response.ok) {
      const serverMessage = await parseSarvamErrorMessage(
        response,
        `Voice transcription failed (HTTP ${response.status}).`,
      );
      throw new Error(serverMessage);
    }
    if (input.audioBlob && isDailyCapResponse(response)) {
      throw new Error(DAILY_CAP_MESSAGE);
    }
    const data: unknown = await response.json();
    if (!isTranscribeResponse(data)) throw new Error('Invalid transcribe payload');
    if (input.sampleId) {
      transcribeCache.set(`sample:${input.sampleId}`, data);
    }
    recordSarvamCall({
      product: 'saaras',
      route: '/api/sarvam/transcribe',
      latencyMs: data.latencyMs,
      cached: data.cached,
      fallbackUsed: data.fallbackUsed,
      languageCode: data.detectedLanguage,
    });
    return data;
  } catch (err) {
    if (input.audioBlob) {
      recordSarvamCall({
        product: 'saaras',
        route: '/api/sarvam/transcribe',
        latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
        cached: false,
        fallbackUsed: false,
        languageCode: input.languageCode,
      });
      throw err instanceof Error
        ? err
        : new Error('Could not transcribe that audio clip. Please try again or type your sets.');
    }
    const sample =
      SAMPLE_VOICE_CLIPS.find((c) => c.id === input.sampleId) ?? SAMPLE_VOICE_CLIPS[0];
    const fb: TranscribeResponse = {
      transcript: sample.transcript,
      detectedLanguage: sample.lang,
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
      cached: false,
      fallbackUsed: true,
    };
    recordSarvamCall({
      product: 'saaras',
      route: '/api/sarvam/transcribe',
      latencyMs: fb.latencyMs,
      cached: false,
      fallbackUsed: true,
      languageCode: fb.detectedLanguage,
    });
    return fb;
  } finally {
    cleanup();
  }
}

export async function parseWorkoutTranscript(input: {
  transcript: string;
  languageHint?: string;
  existingExercises?: string[];
  signal?: AbortSignal;
}): Promise<ParseWorkoutResponse> {
  const cleanTranscript = sanitizeUserText(input.transcript, 800);
  const rawLangHint = input.languageHint?.trim() ?? '';
  const safeLanguageHint = /^[a-z]{2,3}(?:-[A-Za-z]{2,4})?$/.test(rawLangHint)
    ? rawLangHint
    : 'en-IN';
  const safeExistingExercises = (input.existingExercises ?? [])
    .map((e) => sanitizeUserText(e, 80))
    .filter(Boolean)
    .slice(0, 25);
  const existingKey = safeExistingExercises.map((e) => e.toLowerCase()).join(',');
  const cacheKey = `${cleanTranscript.toLowerCase()}|${safeLanguageHint}|${existingKey}`;
  const cached = parseCache.get(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  const startedAt = performance.now();
  const { signal, cleanup } = beginAction('parse-workout', 12_000, input.signal);
  try {
    const res = await fetch(apiUrl('/api/sarvam/parse-workout'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transcript: cleanTranscript,
        languageHint: safeLanguageHint,
        ...(safeExistingExercises.length > 0 ? { existingExercises: safeExistingExercises } : {}),
      }),
      signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: unknown = await res.json();
    if (!isParseWorkoutResponse(data)) throw new Error('Invalid workout payload');
    parseCache.set(cacheKey, data);
    recordSarvamCall({
      product: 'sarvam-105b',
      route: '/api/sarvam/parse-workout',
      latencyMs: data.latencyMs,
      cached: data.cached,
      fallbackUsed: data.fallbackUsed,
      languageCode: input.languageHint,
    });
    return data;
  } catch {
    const fallback = parseWorkoutFallback(cleanTranscript);
    const fb: ParseWorkoutResponse = {
      ...fallback,
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
      cached: false,
      fallbackUsed: true,
    };
    recordSarvamCall({
      product: 'sarvam-105b',
      route: '/api/sarvam/parse-workout',
      latencyMs: fb.latencyMs,
      cached: false,
      fallbackUsed: true,
      languageCode: input.languageHint,
    });
    return fb;
  } finally {
    cleanup();
  }
}

export async function importTrainerSplit(input: {
  imageFile?: File;
  sampleId?: string;
  languageCode?: SupportedLanguageCode;
  signal?: AbortSignal;
}): Promise<ImportSplitResponse> {
  const startedAt = performance.now();
  const cacheKey = input.sampleId ? `sample:${input.sampleId}` : null;
  if (cacheKey) {
    const cached = splitCache.get(cacheKey);
    if (cached) {
      return { ...cached, cached: true };
    }
  }

  const { signal, cleanup } = beginAction('import-split', 25_000, input.signal);
  try {
    let res: Response;
    if (input.imageFile) {
      const form = new FormData();
      form.append('image', input.imageFile, input.imageFile.name || 'trainer-split.png');
      if (input.languageCode) {
        form.append('language', input.languageCode);
      }
      res = await fetch(apiUrl('/api/sarvam/import-split'), {
        method: 'POST',
        body: form,
        signal,
      });
    } else {
      res = await fetch(apiUrl('/api/sarvam/import-split'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sampleId: input.sampleId ?? 'default-trainer-split' }),
        signal,
      });
    }

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: unknown = await res.json();
    if (!isImportSplitResponse(data)) throw new Error('Invalid split payload');
    if (cacheKey) {
      splitCache.set(cacheKey, data);
    }
    recordSarvamCall({
      product: 'document-ai',
      route: '/api/sarvam/import-split',
      latencyMs: data.latencyMs,
      cached: data.cached,
      fallbackUsed: data.fallbackUsed,
      languageCode: input.languageCode,
    });
    return data;
  } catch (err) {
    if (
      (err instanceof Error && err.name === 'AbortError') ||
      (typeof DOMException !== 'undefined' && err instanceof DOMException && err.name === 'AbortError')
    ) {
      throw err;
    }
    const fb: ImportSplitResponse = {
      ...SAMPLE_TRAINER_SPLIT,
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
      cached: false,
      fallbackUsed: true,
    };
    recordSarvamCall({
      product: 'document-ai',
      route: '/api/sarvam/import-split',
      latencyMs: fb.latencyMs,
      cached: false,
      fallbackUsed: true,
      languageCode: input.languageCode,
    });
    return fb;
  } finally {
    cleanup();
  }
}

export async function fetchPartnerCheer(
  req: CheerRequest & { signal?: AbortSignal },
): Promise<CheerResponse> {
  const cacheKey = `${req.userName}|${req.checkpointCount}|${req.milestoneType}|${req.eventName ?? ''}|${req.languageCode}`;
  const cached = cheerCache.get(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  const startedAt = performance.now();
  const { signal, cleanup } = beginAction('cheer', 32_000, req.signal);
  try {
    const res = await fetch(apiUrl('/api/sarvam/cheer'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userName: req.userName,
        checkpointCount: req.checkpointCount,
        milestoneType: req.milestoneType,
        eventName: req.eventName,
        languageCode: req.languageCode,
      }),
      signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: unknown = await res.json();
    if (!isCheerResponse(data)) throw new Error('Invalid cheer payload');
    cheerCache.set(cacheKey, data);
    recordSarvamCall({
      product: 'bulbul',
      route: '/api/sarvam/cheer',
      latencyMs: data.latencyMs,
      cached: data.cached,
      fallbackUsed: data.fallbackUsed,
      languageCode: req.languageCode,
    });
    return data;
  } catch {
    const safeName = sanitizeUserText(req.userName, 30) || 'Friend';
    const captionText = req.eventName
      ? `Checkpoint ${req.checkpointCount} locked in, ${safeName}. One calm step closer to ${sanitizeUserText(req.eventName, 40)}.`
      : `Checkpoint ${req.checkpointCount} locked in, ${safeName}. Showing up always counts.`;
    const fb: CheerResponse = {
      audioBase64: '',
      mimeType: 'audio/wav',
      captionText,
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
      cached: false,
      fallbackUsed: true,
    };
    recordSarvamCall({
      product: 'bulbul',
      route: '/api/sarvam/cheer',
      latencyMs: fb.latencyMs,
      cached: false,
      fallbackUsed: true,
      languageCode: req.languageCode,
    });
    return fb;
  } finally {
    cleanup();
  }
}

export async function translateText(
  req: TranslateRequest & { signal?: AbortSignal },
): Promise<TranslateResponse> {
  const cleanInput = sanitizeUserText(req.input, 600);
  const mode = req.mode ?? 'modern-colloquial';
  const cacheKey = `${req.sourceLanguageCode}|${req.targetLanguageCode}|${mode}|${cleanInput}`;
  const cached = translateCache.get(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  const startedAt = performance.now();
  const { signal, cleanup } = beginAction(`translate:${cacheKey}`, 15_000, req.signal);
  try {
    const res = await fetch(apiUrl('/api/sarvam/translate'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: cleanInput,
        sourceLanguageCode: req.sourceLanguageCode,
        targetLanguageCode: req.targetLanguageCode,
        mode,
      }),
      signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: unknown = await res.json();
    if (!isTranslateResponse(data)) throw new Error('Invalid translate payload');
    translateCache.set(cacheKey, data);
    recordSarvamCall({
      product: 'mayura-translate',
      route: '/api/sarvam/translate',
      latencyMs: data.latencyMs,
      cached: data.cached,
      fallbackUsed: data.fallbackUsed,
      languageCode: req.targetLanguageCode,
    });
    return data;
  } catch {
    const detectedSource = req.sourceLanguageCode === 'auto' ? 'en-IN' : req.sourceLanguageCode;
    const seedHit = lookupOfflineSeedTranslation(cleanInput, req.targetLanguageCode);
    const fb: TranslateResponse = {
      translatedText:
        seedHit ??
        (req.targetLanguageCode === detectedSource
          ? cleanInput
          : `[${req.targetLanguageCode}] ${cleanInput}`),
      detectedSourceLanguage: detectedSource,
      targetLanguageCode: req.targetLanguageCode,
      modelUsed: 'mayura:v1-offline',
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
      cached: false,
      fallbackUsed: true,
    };
    recordSarvamCall({
      product: 'mayura-translate',
      route: '/api/sarvam/translate',
      latencyMs: fb.latencyMs,
      cached: false,
      fallbackUsed: true,
      languageCode: req.targetLanguageCode,
    });
    return fb;
  } finally {
    cleanup();
  }
}

function localCleanFillers(raw: string): string {
  const sanitized = sanitizeUserText(raw, 800);
  const cleaned = sanitized
    .replace(/\b(?:um+|uh+|erm+|hmm+|you know|basically|actually)\b[,.]?\s*/gi, ' ')
    .replace(/(?:^|,\s*)\blike\b[,.]?\s*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const base = cleaned || sanitized;
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : '';
}

export async function dictateGymNote(input: {
  audioBlob?: Blob;
  rawText?: string;
  sampleId?: string;
  languageCode: SupportedLanguageCode;
  signal?: AbortSignal;
}): Promise<DictateNoteResponse> {
  const startedAt = performance.now();
  const cacheKey = !input.audioBlob
    ? `${input.languageCode}|${input.sampleId ?? ''}|${(input.rawText ?? '').trim().toLowerCase()}`
    : null;
  if (cacheKey) {
    const cached = dictateCache.get(cacheKey);
    if (cached) {
      return { ...cached, cached: true };
    }
  }

  const { signal, cleanup } = beginAction('dictate', 18_000, input.signal);
  try {
    let res: Response;
    if (input.audioBlob) {
      const form = new FormData();
      form.append('audio', input.audioBlob, inferAudioFilename(input.audioBlob, 'dictate-note'));
      form.append('languageCode', input.languageCode);
      res = await fetch(apiUrl('/api/sarvam/dictate'), {
        method: 'POST',
        body: form,
        signal,
      });
    } else {
      res = await fetch(apiUrl('/api/sarvam/dictate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText: input.rawText ? sanitizeUserText(input.rawText, 600) : undefined,
          sampleId: input.sampleId,
          languageCode: input.languageCode,
        }),
        signal,
      });
    }

    if (!res.ok) {
      const serverMessage = await parseSarvamErrorMessage(
        res,
        `Dictation failed (HTTP ${res.status}).`,
      );
      throw new Error(serverMessage);
    }
    if (input.audioBlob && isDailyCapResponse(res)) {
      throw new Error(DAILY_CAP_MESSAGE);
    }
    const data: unknown = await res.json();
    if (!isDictateNoteResponse(data)) throw new Error('Invalid dictate payload');
    if (cacheKey) {
      dictateCache.set(cacheKey, data);
    }
    recordSarvamCall({
      product: 'dictate',
      route: '/api/sarvam/dictate',
      latencyMs: data.latencyMs,
      cached: data.cached,
      fallbackUsed: data.fallbackUsed,
      languageCode: input.languageCode,
    });
    return data;
  } catch (err) {
    if (input.audioBlob) {
      recordSarvamCall({
        product: 'dictate',
        route: '/api/sarvam/dictate',
        latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
        cached: false,
        fallbackUsed: false,
        languageCode: input.languageCode,
      });
      throw err instanceof Error
        ? err
        : new Error('Could not transcribe your reflection note. Please try again.');
    }
    const sample =
      SAMPLE_VOICE_CLIPS.find((c) => c.id === input.sampleId) ?? SAMPLE_VOICE_CLIPS[0];
    const rawTranscript = sanitizeUserText(input.rawText ?? sample.transcript, 800);
    const fb: DictateNoteResponse = {
      rawTranscript,
      cleanNote: localCleanFillers(rawTranscript) || rawTranscript,
      detectedLanguage: input.languageCode,
      modelUsed: 'dictate-v1-local-clean',
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
      cached: false,
      fallbackUsed: true,
    };
    recordSarvamCall({
      product: 'dictate',
      route: '/api/sarvam/dictate',
      latencyMs: fb.latencyMs,
      cached: false,
      fallbackUsed: true,
      languageCode: input.languageCode,
    });
    return fb;
  } finally {
    cleanup();
  }
}

export async function fetchJourneyWrap(
  req: JourneyWrapRequest & { signal?: AbortSignal },
): Promise<JourneyWrapResponse> {
  const cacheKey = [
    req.userName,
    req.totalCheckpoints,
    req.weeklyDone,
    req.weeklyRhythm,
    req.topMuscles.join(','),
    req.eventPrepName ?? '',
    req.daysOut ?? '',
    req.languageCode,
  ].join('|');
  const cached = journeyWrapCache.get(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  const startedAt = performance.now();
  const { signal, cleanup } = beginAction('journey-wrap', 17_000, req.signal);
  try {
    const res = await fetch(apiUrl('/api/sarvam/journey-wrap'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userName: req.userName,
        totalCheckpoints: req.totalCheckpoints,
        weeklyDone: req.weeklyDone,
        weeklyRhythm: req.weeklyRhythm,
        topMuscles: req.topMuscles,
        eventPrepName: req.eventPrepName,
        daysOut: req.daysOut,
        languageCode: req.languageCode,
      }),
      signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: unknown = await res.json();
    if (!isJourneyWrapResponse(data)) throw new Error('Invalid journey wrap payload');
    journeyWrapCache.set(cacheKey, data);
    recordSarvamCall({
      product: 'token-factory',
      route: '/api/sarvam/journey-wrap',
      latencyMs: data.latencyMs,
      cached: data.cached,
      fallbackUsed: data.fallbackUsed,
      languageCode: req.languageCode,
    });
    return data;
  } catch {
    const safeName = sanitizeUserText(req.userName, 30) || 'Friend';
    const focus = req.topMuscles.length > 0 ? req.topMuscles.slice(0, 3).join(', ') : 'full-body work';
    const fb: JourneyWrapResponse = {
      headline: `${safeName}, ${req.totalCheckpoints} steady checkpoints logged`,
      summary: `You completed ${req.weeklyDone} of ${req.weeklyRhythm} planned sessions this week with steady focus across ${focus}.`,
      pacingCue: 'Keep your next session calm and controlled. Showing up on rhythm counts most.',
      modelUsed: 'gemma4-offline',
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
      cached: false,
      fallbackUsed: true,
    };
    recordSarvamCall({
      product: 'token-factory',
      route: '/api/sarvam/journey-wrap',
      latencyMs: fb.latencyMs,
      cached: false,
      fallbackUsed: true,
      languageCode: req.languageCode,
    });
    return fb;
  } finally {
    cleanup();
  }
}

export async function runContentStudio(
  input: ContentStudioRequest & { refAudioBlob?: Blob; signal?: AbortSignal },
): Promise<ContentStudioResponse> {
  const startedAt = performance.now();
  const sourceLang = input.sourceLanguageCode ?? 'en-IN';
  const targetLangs =
    input.targetLanguages && input.targetLanguages.length > 0
      ? input.targetLanguages
      : input.action === 'dub_recap'
        ? (['hi-IN', 'ta-IN'] as SupportedLanguageCode[])
        : [sourceLang];

  const cacheKey = !input.refAudioBlob
    ? `${input.action}|${sourceLang}|${targetLangs.join(',')}|${input.voiceId ?? ''}|${input.text ?? ''}`
    : null;
  if (cacheKey) {
    const cached = contentStudioCache.get(cacheKey);
    if (cached) {
      return { ...cached, cached: true };
    }
  }

  const { signal, cleanup } = beginAction(
    `content-studio:${input.action}`,
    24_000,
    input.signal,
  );
  let surfaceLiveError: Error | null = null;
  try {
    let res: Response;
    if (input.refAudioBlob && input.action === 'clone_cheer') {
      const form = new FormData();
      form.append('action', 'clone_cheer');
      form.append('refAudio', input.refAudioBlob, inferAudioFilename(input.refAudioBlob, 'ref-cheer'));
      form.append('languageCode', sourceLang);
      if (input.text) {
        form.append('text', sanitizeUserText(input.text, 220));
      }
      res = await fetch(apiUrl('/api/sarvam/content-studio'), {
        method: 'POST',
        body: form,
        signal,
      });
    } else {
      res = await fetch(apiUrl('/api/sarvam/content-studio'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: input.action,
          sourceLanguageCode: sourceLang,
          targetLanguages: input.targetLanguages,
          text: input.text ? sanitizeUserText(input.text, 220) : undefined,
          voiceId: input.voiceId,
        }),
        signal,
      });
    }

    if (!res.ok) {
      if (input.refAudioBlob && (res.status === 429 || isDailyCapResponse(res))) {
        surfaceLiveError = new Error(
          await parseSarvamErrorMessage(res, `Content Studio failed (HTTP ${res.status}).`),
        );
        throw surfaceLiveError;
      }
      throw new Error(`HTTP ${res.status}`);
    }
    if (input.refAudioBlob && isDailyCapResponse(res)) {
      surfaceLiveError = new Error(DAILY_CAP_MESSAGE);
      throw surfaceLiveError;
    }
    const data: unknown = await res.json();
    if (!isContentStudioResponse(data)) throw new Error('Invalid content studio payload');
    if (cacheKey) {
      contentStudioCache.set(cacheKey, data);
    }
    recordSarvamCall({
      product: 'content-studio',
      route: '/api/sarvam/content-studio',
      latencyMs: data.latencyMs,
      cached: data.cached,
      fallbackUsed: data.fallbackUsed,
      languageCode: sourceLang,
    });
    return data;
  } catch (err) {
    if (surfaceLiveError) {
      recordSarvamCall({
        product: 'content-studio',
        route: '/api/sarvam/content-studio',
        latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
        cached: false,
        fallbackUsed: false,
        languageCode: sourceLang,
      });
      throw err;
    }
    const fb: ContentStudioResponse = {
      action: input.action,
      status: 'offline_preview',
      jobId: input.action === 'dub_recap' ? 'local-dub-preview' : undefined,
      voiceCount: input.action === 'list_voices' ? 6 : undefined,
      targetLanguages: targetLangs,
      audioBase64: input.action === 'clone_cheer' ? '' : undefined,
      mimeType: input.action === 'clone_cheer' ? 'audio/wav' : undefined,
      note: 'Offline Content Studio preview active.',
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
      cached: false,
      fallbackUsed: true,
    };
    recordSarvamCall({
      product: 'content-studio',
      route: '/api/sarvam/content-studio',
      latencyMs: fb.latencyMs,
      cached: false,
      fallbackUsed: true,
      languageCode: sourceLang,
    });
    return fb;
  } finally {
    cleanup();
  }
}

export async function converseWithVoiceAgent(
  input: VoiceAgentRequest & { audioBlob?: Blob; signal?: AbortSignal },
): Promise<VoiceAgentResponse> {
  const startedAt = performance.now();
  const cleanMsg = sanitizeUserText(input.userMessage, 400);
  const cacheKey = !input.audioBlob
    ? `${input.languageCode}|${input.userName}|${input.checkpointCount}|${input.speakReply !== false ? '1' : '0'}|${cleanMsg.toLowerCase()}|${input.history?.length ?? 0}`
    : null;
  if (cacheKey) {
    const cached = voiceAgentCache.get(cacheKey);
    if (cached) {
      return { ...cached, cached: true };
    }
  }

  const { signal, cleanup } = beginAction('voice-agent', 30_000, input.signal);
  let surfaceLiveError: Error | null = null;
  try {
    let res: Response;
    if (input.audioBlob) {
      const form = new FormData();
      form.append('audio', input.audioBlob, inferAudioFilename(input.audioBlob, 'voice-partner'));
      form.append('languageCode', input.languageCode);
      form.append('userName', sanitizeUserText(input.userName, 30) || 'Friend');
      form.append('checkpointCount', String(input.checkpointCount));
      form.append('speakReply', input.speakReply === false ? 'false' : 'true');
      if (input.history && input.history.length > 0) {
        form.append('historyJson', JSON.stringify(input.history.slice(-8)));
      }
      res = await fetch(apiUrl('/api/sarvam/voice-agent'), {
        method: 'POST',
        body: form,
        signal,
      });
    } else {
      res = await fetch(apiUrl('/api/sarvam/voice-agent'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userMessage: cleanMsg,
          languageCode: input.languageCode,
          userName: sanitizeUserText(input.userName, 30) || 'Friend',
          checkpointCount: input.checkpointCount,
          history: input.history?.slice(-8),
          speakReply: input.speakReply ?? true,
        }),
        signal,
      });
    }

    if (!res.ok) {
      if (input.audioBlob && (res.status === 429 || res.status === 422 || isDailyCapResponse(res))) {
        surfaceLiveError = new Error(
          await parseSarvamErrorMessage(res, `Voice partner failed (HTTP ${res.status}).`),
        );
        throw surfaceLiveError;
      }
      throw new Error(`HTTP ${res.status}`);
    }
    if (input.audioBlob && isDailyCapResponse(res)) {
      surfaceLiveError = new Error(DAILY_CAP_MESSAGE);
      throw surfaceLiveError;
    }
    const data: unknown = await res.json();
    if (!isVoiceAgentResponse(data)) throw new Error('Invalid voice agent payload');
    if (cacheKey) {
      voiceAgentCache.set(cacheKey, data);
    }
    recordSarvamCall({
      product: 'voice-agents',
      route: '/api/sarvam/voice-agent',
      latencyMs: data.latencyMs,
      cached: data.cached,
      fallbackUsed: data.fallbackUsed,
      languageCode: input.languageCode,
    });
    return data;
  } catch (err) {
    if (surfaceLiveError) {
      recordSarvamCall({
        product: 'voice-agents',
        route: '/api/sarvam/voice-agent',
        latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
        cached: false,
        fallbackUsed: false,
        languageCode: input.languageCode,
      });
      throw err;
    }
    const safeName = sanitizeUserText(input.userName, 30) || 'Friend';
    const fb: VoiceAgentResponse = {
      userTranscript: cleanMsg || 'How should I pace my workout today?',
      agentReplyText: `${safeName}, ${input.checkpointCount} checkpoints in and your rhythm is solid. Keep today's sets calm and steady.`,
      audioBase64: '',
      mimeType: 'audio/wav',
      languageCode: input.languageCode,
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
      cached: false,
      fallbackUsed: true,
    };
    recordSarvamCall({
      product: 'voice-agents',
      route: '/api/sarvam/voice-agent',
      latencyMs: fb.latencyMs,
      cached: false,
      fallbackUsed: true,
      languageCode: input.languageCode,
    });
    return fb;
  } finally {
    cleanup();
  }
}

export async function fetchCoworkWeeklyPlan(
  req: CoworkPlanRequest & { signal?: AbortSignal },
): Promise<CoworkPlanResponse> {
  const cacheKey = [
    req.userName,
    req.totalCheckpoints,
    req.weeklyDone,
    req.weeklyRhythm,
    req.topMuscles.join(','),
    req.eventPrepName ?? '',
    req.daysOut ?? '',
    req.languageCode,
  ].join('|');
  const cached = coworkCache.get(cacheKey);
  if (cached) {
    const hit = { ...cached, cached: true };
    recordSarvamCall({
      product: 'cowork',
      route: '/api/sarvam/cowork-agent',
      latencyMs: 1,
      cached: true,
      fallbackUsed: hit.fallbackUsed,
      languageCode: req.languageCode,
    });
    return hit;
  }

  const startedAt = performance.now();
  const { signal, cleanup } = beginAction('cowork-agent', 30_000, req.signal);
  try {
    const res = await fetch(apiUrl('/api/sarvam/cowork-agent'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userName: req.userName,
        totalCheckpoints: req.totalCheckpoints,
        weeklyDone: req.weeklyDone,
        weeklyRhythm: req.weeklyRhythm,
        topMuscles: req.topMuscles,
        eventPrepName: req.eventPrepName,
        daysOut: req.daysOut,
        languageCode: req.languageCode,
      }),
      signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: unknown = await res.json();
    if (!isCoworkPlanResponse(data)) throw new Error('Invalid Cowork payload');
    coworkCache.set(cacheKey, data);
    recordSarvamCall({
      product: 'cowork',
      route: '/api/sarvam/cowork-agent',
      latencyMs: data.latencyMs,
      cached: data.cached,
      fallbackUsed: data.fallbackUsed,
      languageCode: req.languageCode,
    });
    return data;
  } catch {
    const safeName = sanitizeUserText(req.userName, 30) || 'Friend';
    const fb: CoworkPlanResponse = {
      coachHeadline: `${safeName}, 3 balanced sessions for next week`,
      encouragement: `${req.totalCheckpoints} checkpoints logged so far. Keep showing up calmly at your own pace.`,
      sessions: [
        {
          dayLabel: 'Session 1',
          focus: 'Pull & Posture Balance',
          exercises: [
            { name: 'Chest-Supported Dumbbell Row', sets: 3, reps: '8-10', muscleGroups: ['back', 'biceps'] },
            { name: 'Lat Pulldown', sets: 3, reps: '10', muscleGroups: ['back', 'biceps'] },
            { name: 'Face Pull', sets: 3, reps: '12-15', muscleGroups: ['shoulders', 'back'] },
          ],
        },
        {
          dayLabel: 'Session 2',
          focus: req.eventPrepName ? `${sanitizeUserText(req.eventPrepName, 40)} Base` : 'Lower Body & Core',
          exercises: [
            { name: 'Romanian Deadlift', sets: 3, reps: '8', muscleGroups: ['hamstrings', 'glutes', 'back'] },
            { name: 'Walking Dumbbell Lunges', sets: 3, reps: '12 each', muscleGroups: ['quads', 'glutes'] },
            { name: 'Dead Bug Core Hold', sets: 3, reps: '10 each', muscleGroups: ['core'] },
          ],
        },
        {
          dayLabel: 'Session 3',
          focus: 'Full-Body Rhythm Check-In',
          exercises: [
            { name: 'Goblet Squat', sets: 3, reps: '10', muscleGroups: ['quads', 'glutes', 'core'] },
            { name: 'Farmer Carry', sets: 3, reps: '40m', muscleGroups: ['core', 'shoulders', 'back'] },
            { name: 'Dumbbell Push Press', sets: 3, reps: '8', muscleGroups: ['shoulders', 'triceps'] },
          ],
        },
      ],
      agentId: 'local-cowork-preview',
      sessionId: 'local-session',
      modelUsed: 'sarvam-cowork-offline',
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
      cached: false,
      fallbackUsed: true,
    };
    recordSarvamCall({
      product: 'cowork',
      route: '/api/sarvam/cowork-agent',
      latencyMs: fb.latencyMs,
      cached: false,
      fallbackUsed: true,
      languageCode: req.languageCode,
    });
    return fb;
  } finally {
    cleanup();
  }
}
