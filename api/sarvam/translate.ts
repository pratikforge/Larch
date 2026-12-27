import {
  SupportedLanguageCodeSchema,
  TranslateRequestSchema,
  TranslateResponseSchema,
} from '../../src/contracts/schemas.js';
import type {
  SupportedLanguageCode,
  TranslateRequest,
  TranslateResponse,
} from '../../src/contracts/types.js';
import { sanitizeUserText } from '../../src/lib/sanitizer.js';
import { lookupOfflineSeedTranslation } from '../../src/lib/seedTranslations.js';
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

const serverCache = new BoundedLruCache<TranslateResponse>(64, 30 * 60_000);

const LANGUAGE_LABELS: Record<SupportedLanguageCode, string> = {
  'en-IN': 'English',
  'hi-IN': 'Hindi',
  'ta-IN': 'Tamil',
  'te-IN': 'Telugu',
  'kn-IN': 'Kannada',
  'ml-IN': 'Malayalam',
  'mr-IN': 'Marathi',
  'bn-IN': 'Bengali',
  'gu-IN': 'Gujarati',
  'pa-IN': 'Punjabi',
  'od-IN': 'Odia',
};

function buildOfflineTranslation(
  input: string,
  req: TranslateRequest,
  startedAt: number,
): TranslateResponse {
  const detectedSource = req.sourceLanguageCode === 'auto' ? 'en-IN' : req.sourceLanguageCode;
  const seedHit = lookupOfflineSeedTranslation(input, req.targetLanguageCode);
  const translatedText =
    seedHit ??
    (req.targetLanguageCode === detectedSource
      ? input
      : `[${LANGUAGE_LABELS[req.targetLanguageCode]}] ${input}`.slice(0, 1200));

  return TranslateResponseSchema.parse({
    translatedText,
    detectedSourceLanguage: detectedSource,
    targetLanguageCode: req.targetLanguageCode,
    modelUsed: 'mayura:v1-offline',
    latencyMs: Math.max(1, Date.now() - startedAt),
    cached: false,
    fallbackUsed: true,
  });
}

async function detectLanguage(input: string, apiKey: string): Promise<string | null> {
  try {
    const res = await fetchWithTimeout(
      'https://api.sarvam.ai/text-lid',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-subscription-key': apiKey,
        },
        body: JSON.stringify({ input }),
      },
      3000,
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { language_code?: string };
    const parsed = SupportedLanguageCodeSchema.safeParse(data.language_code);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

async function callSarvamTranslate(
  input: string,
  sourceLanguageCode: string,
  targetLanguageCode: SupportedLanguageCode,
  model: 'mayura:v1' | 'sarvam-translate:v1',
  mode: TranslateRequest['mode'],
  apiKey: string,
): Promise<{ translatedText: string; detectedSourceLanguage: string } | null> {
  const res = await fetchWithTimeout(
    'https://api.sarvam.ai/translate',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': apiKey,
      },
      body: JSON.stringify({
        input,
        source_language_code: sourceLanguageCode,
        target_language_code: targetLanguageCode,
        model,
        mode: model === 'sarvam-translate:v1' ? 'formal' : (mode ?? 'modern-colloquial'),
      }),
    },
    10_000,
  );

  if (!res.ok) return null;
  const data = (await res.json()) as {
    translated_text?: string;
    source_language_code?: string;
  };
  const cleanTranslated = sanitizeUserText(String(data.translated_text ?? ''), 1200);
  if (!cleanTranslated) return null;

  const detectedSource =
    sanitizeUserText(String(data.source_language_code ?? ''), 20) ||
    (sourceLanguageCode === 'auto' ? 'en-IN' : sourceLanguageCode);

  return {
    translatedText: cleanTranslated,
    detectedSourceLanguage: detectedSource,
  };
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
    return jsonResponse(
      { error: bodyResult.error },
      bodyResult.status,
      gate.origin,
      gate.rateHeaders,
    );
  }

  const parsedInput = TranslateRequestSchema.safeParse(bodyResult.data);
  if (!parsedInput.success) {
    return jsonResponse(
      { error: 'Invalid translation request payload' },
      400,
      gate.origin,
      gate.rateHeaders,
    );
  }

  const req = parsedInput.data;
  const cleanInput = sanitizeUserText(req.input, 600);
  if (!cleanInput) {
    return jsonResponse(
      { error: 'Translation input is empty after sanitization' },
      400,
      gate.origin,
      gate.rateHeaders,
    );
  }

  const cacheKey = `${req.sourceLanguageCode}|${req.targetLanguageCode}|${req.mode}|${cleanInput}`;
  const cached = serverCache.get(cacheKey);
  if (cached) {
    return jsonResponse({ ...cached, cached: true }, 200, gate.origin, gate.rateHeaders);
  }

  const startedAt = Date.now();
  const apiKey = getSarvamApiKey();

  if (apiKey) {
    try {
      let resolvedSource: string = req.sourceLanguageCode;
      if (resolvedSource === 'auto') {
        const detected = await detectLanguage(cleanInput, apiKey);
        if (detected) {
          resolvedSource = detected;
        }
      }

      if (resolvedSource === req.targetLanguageCode) {
        const identityPayload = TranslateResponseSchema.parse({
          translatedText: cleanInput,
          detectedSourceLanguage: resolvedSource,
          targetLanguageCode: req.targetLanguageCode,
          modelUsed: 'mayura:v1',
          latencyMs: Math.max(1, Date.now() - startedAt),
          cached: false,
          fallbackUsed: false,
        });
        serverCache.set(cacheKey, identityPayload);
        return jsonResponse(identityPayload, 200, gate.origin, gate.rateHeaders);
      }

      let modelUsed: 'mayura:v1' | 'sarvam-translate:v1' = 'mayura:v1';
      let result = await callSarvamTranslate(
        cleanInput,
        resolvedSource,
        req.targetLanguageCode,
        'mayura:v1',
        req.mode,
        apiKey,
      );

      if (!result) {
        modelUsed = 'sarvam-translate:v1';
        result = await callSarvamTranslate(
          cleanInput,
          resolvedSource,
          req.targetLanguageCode,
          'sarvam-translate:v1',
          req.mode,
          apiKey,
        );
      }

      if (result) {
        const validated = TranslateResponseSchema.safeParse({
          translatedText: result.translatedText,
          detectedSourceLanguage: result.detectedSourceLanguage,
          targetLanguageCode: req.targetLanguageCode,
          modelUsed,
          latencyMs: Math.max(1, Date.now() - startedAt),
          cached: false,
          fallbackUsed: false,
        });
        if (validated.success) {
          serverCache.set(cacheKey, validated.data);
          return jsonResponse(validated.data, 200, gate.origin, gate.rateHeaders);
        }
      }
    } catch {
      // Fall back cleanly to deterministic offline translation
    }
  }

  const fallbackPayload = buildOfflineTranslation(cleanInput, req, startedAt);
  serverCache.set(cacheKey, fallbackPayload);
  return jsonResponse(fallbackPayload, 200, gate.origin, gate.rateHeaders);
}
