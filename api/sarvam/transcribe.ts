import {
  SampleIdRequestSchema,
  SupportedLanguageCodeSchema,
  TranscribeResponseSchema,
} from '../../src/contracts/schemas.js';
import type { TranscribeResponse } from '../../src/contracts/types.js';
import {
  normalizeGymTranscript,
  sanitizeUserText,
  validateMagicBytes,
} from '../../src/lib/sanitizer.js';
import { SAMPLE_VOICE_CLIPS } from '../../src/lib/seedData.js';
import { BoundedLruCache } from '../../src/lib/workoutLogic.js';
import {
  checkOriginAndRateLimit,
  fetchWithTimeout,
  handleOptionsRequest,
  hashCacheKey,
  jsonResponse,
  mediaRateLimiter,
  readBoundedJson,
  readBoundedMultipart,
  readConfiguredSarvamApiKey,
  resolveUploadAudioFormat,
  tryConsumeDailyLiveBudget,
} from './_shared.js';

const MAX_AUDIO_BYTES = 3 * 1024 * 1024;
const MAX_MULTIPART_BYTES = 4_194_304;
const serverCache = new BoundedLruCache<TranscribeResponse>(32, 30 * 60_000);

const GYM_KEYTERMS = [
  'checkpoint',
  'incline dumbbell press',
  'lat pulldown',
  'barbell bench press',
  'romanian deadlift',
  'back squat',
  'sled push',
  'wall balls',
  'HYROX',
  'kilo',
  'sets',
  'reps',
];

export async function OPTIONS(request: Request): Promise<Response> {
  return handleOptionsRequest(request);
}

export async function POST(request: Request): Promise<Response> {
  const gate = checkOriginAndRateLimit(request, mediaRateLimiter);
  if (!gate.ok) {
    return gate.response;
  }

  const startedAt = Date.now();
  const contentType = request.headers.get('content-type') ?? '';

  // Path A: JSON sample request (zero credit burn)
  if (contentType.includes('application/json')) {
    const bodyResult = await readBoundedJson(request, 16_384);
    if (!bodyResult.ok) {
      return jsonResponse(
        { error: bodyResult.error },
        bodyResult.status,
        gate.origin,
        gate.rateHeaders,
      );
    }

    const parsedSample = SampleIdRequestSchema.safeParse(bodyResult.data);
    if (!parsedSample.success) {
      return jsonResponse({ error: 'Invalid sampleId parameter' }, 400, gate.origin, gate.rateHeaders);
    }

    const sample =
      SAMPLE_VOICE_CLIPS.find((clip) => clip.id === parsedSample.data.sampleId) ??
      SAMPLE_VOICE_CLIPS[0];

    const payload = TranscribeResponseSchema.parse({
      transcript: sample.transcript,
      detectedLanguage: sample.lang,
      latencyMs: Math.max(1, Date.now() - startedAt),
      cached: true,
      fallbackUsed: false,
    });
    return jsonResponse(payload, 200, gate.origin, gate.rateHeaders);
  }

  // Path B: Multipart audio upload
  if (!contentType.includes('multipart/form-data')) {
    return jsonResponse(
      { error: 'Expected multipart/form-data or JSON sampleId' },
      400,
      gate.origin,
      gate.rateHeaders,
    );
  }

  const multipart = await readBoundedMultipart(request, MAX_MULTIPART_BYTES);
  if (!multipart.ok) {
    return jsonResponse(
      { error: multipart.error },
      multipart.status,
      gate.origin,
      gate.rateHeaders,
    );
  }

  const formData = multipart.formData;
  const audioFile = formData.get('audio') ?? formData.get('file');
  if (!(audioFile instanceof Blob)) {
    return jsonResponse({ error: 'Missing audio file field' }, 400, gate.origin, gate.rateHeaders);
  }

  if (audioFile.size <= 0 || audioFile.size > MAX_AUDIO_BYTES) {
    return jsonResponse({ error: 'Audio file must be under 3 MB' }, 400, gate.origin, gate.rateHeaders);
  }

  const bytes = new Uint8Array(await audioFile.arrayBuffer());
  if (!validateMagicBytes(bytes, 'audio')) {
    return jsonResponse(
      { error: 'Unsupported or invalid audio file format' },
      400,
      gate.origin,
      gate.rateHeaders,
    );
  }

  const rawLangField = formData.get('languageCode');
  let langHint = 'unknown';
  if (typeof rawLangField === 'string' && rawLangField.trim().length > 0) {
    const trimmedLang = rawLangField.trim();
    if (trimmedLang === 'unknown') {
      langHint = 'unknown';
    } else {
      const parsedLang = SupportedLanguageCodeSchema.safeParse(trimmedLang);
      if (!parsedLang.success) {
        return jsonResponse(
          { error: 'Invalid languageCode parameter' },
          400,
          gate.origin,
          gate.rateHeaders,
        );
      }
      langHint = parsedLang.data;
    }
  }

  const fingerprint = hashCacheKey('transcribe', bytes, langHint);
  const cached = serverCache.get(fingerprint);
  if (cached) {
    return jsonResponse({ ...cached, cached: true }, 200, gate.origin, gate.rateHeaders);
  }

  const configuredApiKey = readConfiguredSarvamApiKey();
  if (configuredApiKey) {
    const budget = tryConsumeDailyLiveBudget();
    if (!budget.allowed) {
      return jsonResponse(
        {
          error: 'Daily live voice limit reached. Type your sets below.',
          code: 'DAILY_CAP_REACHED',
        },
        503,
        gate.origin,
        {
          ...gate.rateHeaders,
          'X-Sarvam-Fallback-Reason': budget.reason ?? 'daily_cap',
        },
      );
    }

    const { mimeType: detectedMime, ext } = resolveUploadAudioFormat(bytes, audioFile.type);

    const attempts: Array<{
      model: 'saaras:v4' | 'saaras:v3';
      includeKeyterms: boolean;
      timeoutMs: number;
    }> = [
      { model: 'saaras:v4', includeKeyterms: true, timeoutMs: 8_000 },
      { model: 'saaras:v3', includeKeyterms: false, timeoutMs: 6_000 },
    ];

    let sawValidEmptySpeech = false;

    for (const attempt of attempts) {
      try {
        const upstreamForm = new FormData();
        upstreamForm.append(
          'file',
          new Blob([new Uint8Array(bytes)], { type: detectedMime }),
          `workout.${ext}`,
        );
        upstreamForm.append('model', attempt.model);
        upstreamForm.append('mode', 'codemix');
        upstreamForm.append('language_code', langHint);
        if (attempt.includeKeyterms) {
          upstreamForm.append('keyterms', JSON.stringify(GYM_KEYTERMS));
        }

        const upstream = await fetchWithTimeout(
          'https://api.sarvam.ai/speech-to-text',
          {
            method: 'POST',
            headers: {
              'api-subscription-key': configuredApiKey,
            },
            body: upstreamForm,
          },
          attempt.timeoutMs,
          request.signal,
        );

        if (upstream.ok) {
          const data = (await upstream.json()) as {
            transcript?: string;
            language_code?: string;
          };
          const cleanText = normalizeGymTranscript(String(data.transcript ?? ''), 800);
          if (cleanText.length >= 2) {
            const payload = TranscribeResponseSchema.parse({
              transcript: cleanText,
              detectedLanguage:
                sanitizeUserText(
                  String(data.language_code ?? (langHint === 'unknown' ? 'en-IN' : langHint)),
                  20,
                ) || 'en-IN',
              latencyMs: Math.max(1, Date.now() - startedAt),
              cached: false,
              fallbackUsed: false,
            });
            serverCache.set(fingerprint, payload);
            return jsonResponse(payload, 200, gate.origin, gate.rateHeaders);
          }
          sawValidEmptySpeech = true;
          break;
        }
      } catch {
        // Try next model fallback cleanly
      }
    }

    if (sawValidEmptySpeech) {
      return jsonResponse(
        {
          error: 'No speech detected in that clip. Speak clearly closer to the mic or type your sets.',
          code: 'NO_SPEECH',
        },
        422,
        gate.origin,
        {
          ...gate.rateHeaders,
          'X-Sarvam-Fallback-Reason': 'upstream_error',
        },
      );
    }

    return jsonResponse(
      {
        error: 'Voice transcription service could not process that audio. Try again or type your sets.',
        code: 'UPSTREAM_STT_ERROR',
      },
      502,
      gate.origin,
      {
        ...gate.rateHeaders,
        'X-Sarvam-Fallback-Reason': 'upstream_error',
      },
    );
  }

  const fallbackClip = SAMPLE_VOICE_CLIPS[0];
  const fallbackPayload = TranscribeResponseSchema.parse({
    transcript: fallbackClip.transcript,
    detectedLanguage: fallbackClip.lang,
    latencyMs: Math.max(1, Date.now() - startedAt),
    cached: false,
    fallbackUsed: true,
  });
  return jsonResponse(fallbackPayload, 200, gate.origin, {
    ...gate.rateHeaders,
    'X-Sarvam-Fallback-Reason': 'no_key',
  });
}
