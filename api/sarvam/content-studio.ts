import {
  ContentStudioRequestSchema,
  ContentStudioResponseSchema,
  SupportedLanguageCodeSchema,
} from '../../src/contracts/schemas.js';
import type {
  ContentStudioRequest,
  ContentStudioResponse,
  SupportedLanguageCode,
} from '../../src/contracts/types.js';
import { sanitizeUserText, validateMagicBytes } from '../../src/lib/sanitizer.js';
import { BoundedLruCache } from '../../src/lib/workoutLogic.js';
import {
  checkOriginAndRateLimit,
  coalesceInFlight,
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
  type SarvamFallbackReason,
} from './_shared.js';

interface ContentStudioResult {
  payload: ContentStudioResponse;
  fallbackReason?: SarvamFallbackReason;
}

const MAX_AUDIO_BYTES = 3 * 1024 * 1024;
const MAX_MULTIPART_BYTES = 4_194_304;
const serverCache = new BoundedLruCache<ContentStudioResponse>(32, 30 * 60_000);
const inFlightVoices = new Map<string, Promise<ContentStudioResult>>();

/**
 * Sarvam Dubbing API uses BCP-47 `or-IN` for Odia whereas TTS/STT/Translate use `od-IN`.
 */
export function toDubbingLanguageCode(code: SupportedLanguageCode): string {
  return code === 'od-IN' ? 'or-IN' : code;
}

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

  let req: ContentStudioRequest;
  let refAudioBytes: Uint8Array | null = null;
  let refAudioMime = 'audio/wav';
  let refAudioExt = 'wav';

  if (contentType.includes('multipart/form-data')) {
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
    const actionRaw = String(formData.get('action') ?? 'clone_cheer');
    if (actionRaw !== 'clone_cheer') {
      return jsonResponse(
        { error: 'Multipart uploads are only supported for clone_cheer' },
        400,
        gate.origin,
        gate.rateHeaders,
      );
    }

    const refFile = formData.get('refAudio');
    if (!(refFile instanceof Blob)) {
      return jsonResponse(
        { error: 'Missing refAudio file field' },
        400,
        gate.origin,
        gate.rateHeaders,
      );
    }

    if (refFile.size <= 0 || refFile.size > MAX_AUDIO_BYTES) {
      return jsonResponse(
        { error: 'Reference audio must be under 3 MB' },
        400,
        gate.origin,
        gate.rateHeaders,
      );
    }

    const bytes = new Uint8Array(await refFile.arrayBuffer());
    if (!validateMagicBytes(bytes, 'audio')) {
      return jsonResponse(
        { error: 'Unsupported or invalid reference audio format' },
        400,
        gate.origin,
        gate.rateHeaders,
      );
    }

    const resolvedAudio = resolveUploadAudioFormat(bytes, refFile.type);
    refAudioBytes = bytes;
    refAudioMime = resolvedAudio.mimeType;
    refAudioExt = resolvedAudio.ext;

    const rawLang = formData.get('languageCode') ?? formData.get('sourceLanguageCode') ?? 'en-IN';
    const parsedLang = SupportedLanguageCodeSchema.safeParse(
      typeof rawLang === 'string' ? rawLang : 'en-IN',
    );
    const sourceLanguageCode: SupportedLanguageCode = parsedLang.success
      ? parsedLang.data
      : 'en-IN';

    const rawText = formData.get('text');
    const cleanText =
      typeof rawText === 'string' ? sanitizeUserText(rawText, 220) : undefined;

    req = {
      action: 'clone_cheer',
      sourceLanguageCode,
      text: cleanText && cleanText.length >= 2 ? cleanText : undefined,
    };
  } else if (contentType.includes('application/json')) {
    const bodyResult = await readBoundedJson(request, 16_384);
    if (!bodyResult.ok) {
      return jsonResponse(
        { error: bodyResult.error },
        bodyResult.status,
        gate.origin,
        gate.rateHeaders,
      );
    }

    const parsedInput = ContentStudioRequestSchema.safeParse(bodyResult.data);
    if (!parsedInput.success) {
      return jsonResponse(
        { error: 'Invalid content studio request payload' },
        400,
        gate.origin,
        gate.rateHeaders,
      );
    }
    req = parsedInput.data;
  } else {
    return jsonResponse(
      { error: 'Expected application/json or multipart/form-data' },
      400,
      gate.origin,
      gate.rateHeaders,
    );
  }

  const sourceLang: SupportedLanguageCode = req.sourceLanguageCode ?? 'en-IN';
  const targetLangs: SupportedLanguageCode[] =
    req.targetLanguages && req.targetLanguages.length > 0
      ? req.targetLanguages
      : req.action === 'dub_recap'
        ? ['hi-IN', 'ta-IN']
        : [sourceLang];

  // Action 1: list_voices (cacheable and coalesced)
  if (req.action === 'list_voices') {
    const cacheKey = hashCacheKey('content-studio', 'list_voices', sourceLang);
    const cached = serverCache.get(cacheKey);
    if (cached) {
      return jsonResponse({ ...cached, cached: true }, 200, gate.origin, gate.rateHeaders);
    }

    const result = await coalesceInFlight(
      inFlightVoices,
      cacheKey,
      async (): Promise<ContentStudioResult> => {
        const configuredApiKey = readConfiguredSarvamApiKey();
        let fallbackReason: SarvamFallbackReason = 'no_key';

        if (configuredApiKey) {
          const budget = tryConsumeDailyLiveBudget();
          if (budget.allowed) {
            fallbackReason = 'upstream_error';
            try {
              const upstream = await fetchWithTimeout(
                'https://api.sarvam.ai/voices',
                {
                  method: 'GET',
                  headers: {
                    'api-subscription-key': configuredApiKey,
                  },
                },
                10_000,
              );
              if (upstream.ok) {
                const data = (await upstream.json()) as unknown;
                let voiceCount = 0;
                if (Array.isArray(data)) {
                  voiceCount = data.length;
                } else if (data && typeof data === 'object') {
                  const obj = data as Record<string, unknown>;
                  if (Array.isArray(obj.voices)) {
                    voiceCount = obj.voices.length;
                  } else if (Array.isArray(obj.data)) {
                    voiceCount = obj.data.length;
                  }
                }

                const payload = ContentStudioResponseSchema.parse({
                  action: 'list_voices',
                  status: 'ready',
                  voiceCount,
                  targetLanguages: [sourceLang],
                  note: `Loaded ${voiceCount} Sarvam Content Studio voice profiles.`,
                  latencyMs: Math.max(1, Date.now() - startedAt),
                  cached: false,
                  fallbackUsed: false,
                });
                serverCache.set(cacheKey, payload);
                return { payload };
              }
            } catch {
              // Fall back cleanly below
            }
          } else if (budget.reason) {
            fallbackReason = budget.reason;
          }
        }

        const fallback = ContentStudioResponseSchema.parse({
          action: 'list_voices',
          status: 'offline_preview',
          voiceCount: 6,
          targetLanguages: [sourceLang],
          note: 'Showing 6 built-in Larch partner voices in offline preview.',
          latencyMs: Math.max(1, Date.now() - startedAt),
          cached: false,
          fallbackUsed: true,
        });
        if (!configuredApiKey) {
          serverCache.set(cacheKey, fallback);
        }
        return { payload: fallback, fallbackReason };
      },
    );

    const extraHeaders = result.fallbackReason
      ? { ...gate.rateHeaders, 'X-Sarvam-Fallback-Reason': result.fallbackReason }
      : gate.rateHeaders;
    return jsonResponse(result.payload, 200, gate.origin, extraHeaders);
  }

  // Action 2: dub_recap (stateful job creation: never cached)
  if (req.action === 'dub_recap') {
    const configuredApiKey = readConfiguredSarvamApiKey();
    let fallbackReason: SarvamFallbackReason = 'no_key';

    if (configuredApiKey) {
      const budget = tryConsumeDailyLiveBudget();
      if (budget.allowed) {
        fallbackReason = 'upstream_error';
        try {
          const dubTargetLangs = targetLangs.map(toDubbingLanguageCode);
          const upstream = await fetchWithTimeout(
            'https://api.sarvam.ai/dubbing/jobs',
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'api-subscription-key': configuredApiKey,
              },
              body: JSON.stringify({
                src_lang: toDubbingLanguageCode(sourceLang),
                target_langs: dubTargetLangs,
                export_options: ['audio', 'srt'],
                voice_cloning: true,
                disable_watermark: true,
                num_speakers: 1,
                register: 'modern-colloquial',
                job_name: 'larch_checkpoint_recap',
              }),
            },
            12_000,
            request.signal,
          );
          if (upstream.ok) {
            const data = (await upstream.json()) as Record<string, unknown>;
            const inner =
              data.data && typeof data.data === 'object'
                ? (data.data as Record<string, unknown>)
                : data;
            const rawJobId = String(inner.job_id ?? data.job_id ?? data.id ?? '');
            const jobId = sanitizeUserText(rawJobId, 100) || undefined;
            const payload = ContentStudioResponseSchema.parse({
              action: 'dub_recap',
              status: 'upload_ready',
              jobId,
              targetLanguages: targetLangs,
              note: `Live Sarvam dubbing job initialized for ${targetLangs.join(', ')}. Ready for recap media upload.`,
              latencyMs: Math.max(1, Date.now() - startedAt),
              cached: false,
              fallbackUsed: false,
            });
            return jsonResponse(payload, 200, gate.origin, gate.rateHeaders);
          }
        } catch {
          // Fall back cleanly below
        }
      } else if (budget.reason) {
        fallbackReason = budget.reason;
      }
    }

    const fallback = ContentStudioResponseSchema.parse({
      action: 'dub_recap',
      status: 'offline_preview',
      jobId: 'local-dub-preview',
      targetLanguages: targetLangs,
      note: `Offline recap dubbing preview staged for ${targetLangs.join(', ')}.`,
      latencyMs: Math.max(1, Date.now() - startedAt),
      cached: false,
      fallbackUsed: true,
    });
    return jsonResponse(fallback, 200, gate.origin, {
      ...gate.rateHeaders,
      'X-Sarvam-Fallback-Reason': fallbackReason,
    });
  }

  // Action 3: clone_cheer
  const cheerText =
    sanitizeUserText(req.text ?? '', 220) ||
    'Checkpoint locked in. Quiet consistency is paying off today.';

  const cacheKey = hashCacheKey(
    'content-studio',
    'clone_cheer',
    sourceLang,
    req.voiceId ?? '',
    cheerText,
    refAudioBytes ?? 'none',
  );
  const cachedClone = serverCache.get(cacheKey);
  if (cachedClone) {
    return jsonResponse({ ...cachedClone, cached: true }, 200, gate.origin, gate.rateHeaders);
  }

  const configuredApiKey = readConfiguredSarvamApiKey();
  let fallbackReason: SarvamFallbackReason = 'no_key';
  let cloneFailureReason: 'no_key' | 'missing_input' | 'daily_cap' | 'upstream_error' = 'no_key';

  // Only consume daily budget when we actually have refAudioBytes or voiceId to send upstream
  if (configuredApiKey && (refAudioBytes || req.voiceId)) {
    const budget = tryConsumeDailyLiveBudget();
    if (budget.allowed) {
      fallbackReason = 'upstream_error';
      cloneFailureReason = 'upstream_error';
      try {
        const upstreamForm = new FormData();
        upstreamForm.append('text', cheerText);
        upstreamForm.append('language_code', sourceLang);

        if (req.voiceId) {
          upstreamForm.append('voice_id', req.voiceId);
        }
        if (refAudioBytes) {
          upstreamForm.append(
            'ref_audio',
            new Blob([new Uint8Array(refAudioBytes)], { type: refAudioMime }),
            `ref-cheer.${refAudioExt}`,
          );
        }

        const upstream = await fetchWithTimeout(
          'https://api.sarvam.ai/voices/clone',
          {
            method: 'POST',
            headers: {
              'api-subscription-key': configuredApiKey,
            },
            body: upstreamForm,
          },
          20_000,
          request.signal,
        );

        if (upstream.ok) {
          const data = (await upstream.json()) as {
            audio_base64?: string;
            audio?: string;
            audios?: string[];
          };
          const audioBase64 =
            typeof data.audio_base64 === 'string'
              ? data.audio_base64
              : typeof data.audio === 'string'
                ? data.audio
                : Array.isArray(data.audios) && typeof data.audios[0] === 'string'
                  ? data.audios[0]
                  : '';

          if (audioBase64.length > 0) {
            const payload = ContentStudioResponseSchema.parse({
              action: 'clone_cheer',
              status: 'synthesized',
              targetLanguages: [sourceLang],
              audioBase64,
              mimeType: 'audio/wav',
              note: 'Cloned cheer clip synthesized cleanly via Sarvam Content Studio.',
              latencyMs: Math.max(1, Date.now() - startedAt),
              cached: false,
              fallbackUsed: false,
            });
            serverCache.set(cacheKey, payload);
            return jsonResponse(payload, 200, gate.origin, gate.rateHeaders);
          }
        }
      } catch {
        // Fall back cleanly below
      }
    } else {
      const reason = budget.reason ?? 'daily_cap';
      fallbackReason = reason;
      cloneFailureReason = reason;
    }
  } else if (configuredApiKey) {
    fallbackReason = 'upstream_error';
    cloneFailureReason = 'missing_input';
  }

  let fallbackNote: string;
  switch (cloneFailureReason) {
    case 'no_key':
      fallbackNote = 'Offline preview mode: caption cheer ready without live voice cloning.';
      break;
    case 'missing_input':
      fallbackNote =
        'Provide a reference audio clip or voiceId to synthesize a custom cloned cheer.';
      break;
    case 'daily_cap':
      fallbackNote =
        'Daily live voice cloning limit reached. Caption cheer is ready in offline preview.';
      break;
    case 'upstream_error':
      fallbackNote =
        'Voice cloning service was temporarily unavailable. Caption cheer is ready below.';
      break;
  }

  const fallback = ContentStudioResponseSchema.parse({
    action: 'clone_cheer',
    status: 'fallback_caption',
    targetLanguages: [sourceLang],
    audioBase64: '',
    mimeType: 'audio/wav',
    note: fallbackNote,
    latencyMs: Math.max(1, Date.now() - startedAt),
    cached: false,
    fallbackUsed: true,
  });
  if (!configuredApiKey) {
    serverCache.set(cacheKey, fallback);
  }
  return jsonResponse(fallback, 200, gate.origin, {
    ...gate.rateHeaders,
    'X-Sarvam-Fallback-Reason': fallbackReason,
  });
}
