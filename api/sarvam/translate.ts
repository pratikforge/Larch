import {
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
  coalesceInFlight,
  fetchWithTimeout,
  handleOptionsRequest,
  hashCacheKey,
  jsonResponse,
  readBoundedJson,
  readConfiguredSarvamApiKey,
  textRateLimiter,
  tryConsumeDailyLiveBudget,
  type SarvamFallbackReason,
} from './_shared.js';

interface TranslateResult {
  payload: TranslateResponse;
  fallbackReason?: SarvamFallbackReason;
}

const serverCache = new BoundedLruCache<TranslateResponse>(64, 30 * 60_000);
const inFlight = new Map<string, Promise<TranslateResult>>();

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

async function detectSourceLanguage(
  input: string,
  apiKey: string,
  timeoutMs = 2_500,
): Promise<string | null> {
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
      timeoutMs,
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { language_code?: string };
    const code = sanitizeUserText(String(data.language_code ?? ''), 20);
    return /^[a-z]{2,3}-[A-Z]{2}$/.test(code) ? code : null;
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
  timeoutMs: number,
  requestSignal?: AbortSignal,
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
    timeoutMs,
    requestSignal,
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

  const cacheKey = hashCacheKey(
    'translate',
    req.sourceLanguageCode,
    req.targetLanguageCode,
    req.mode,
    cleanInput,
  );
  const cached = serverCache.get(cacheKey);
  if (cached) {
    return jsonResponse({ ...cached, cached: true }, 200, gate.origin, gate.rateHeaders);
  }

  // Zero-cost identity shortcut BEFORE consuming daily live budget
  if (req.sourceLanguageCode !== 'auto' && req.sourceLanguageCode === req.targetLanguageCode) {
    const identityPayload = TranslateResponseSchema.parse({
      translatedText: cleanInput,
      detectedSourceLanguage: req.sourceLanguageCode,
      targetLanguageCode: req.targetLanguageCode,
      modelUsed: 'mayura:v1',
      latencyMs: 1,
      cached: false,
      fallbackUsed: false,
    });
    serverCache.set(cacheKey, identityPayload);
    return jsonResponse(identityPayload, 200, gate.origin, gate.rateHeaders);
  }

  const result = await coalesceInFlight(inFlight, cacheKey, async (): Promise<TranslateResult> => {
    const startedAt = Date.now();
    const configuredApiKey = readConfiguredSarvamApiKey();
    let fallbackReason: SarvamFallbackReason = 'no_key';

    if (configuredApiKey) {
      const budget = tryConsumeDailyLiveBudget();
      if (budget.allowed) {
        fallbackReason = 'upstream_error';
        try {
          // Send 'auto' directly to mayura:v1 to skip an extra /text-lid RTT
          let modelUsed: 'mayura:v1' | 'sarvam-translate:v1' = 'mayura:v1';
          let translated: { translatedText: string; detectedSourceLanguage: string } | null = null;
          try {
            translated = await callSarvamTranslate(
              cleanInput,
              req.sourceLanguageCode,
              req.targetLanguageCode,
              'mayura:v1',
              req.mode,
              configuredApiKey,
              6_000,
            );
          } catch {
            translated = null;
          }

          if (!translated) {
            let backupSourceLang: string | null = req.sourceLanguageCode;
            if (backupSourceLang === 'auto') {
              backupSourceLang = await detectSourceLanguage(cleanInput, configuredApiKey, 2_500);
            }

            if (backupSourceLang) {
              if (backupSourceLang === req.targetLanguageCode) {
                translated = {
                  translatedText: cleanInput,
                  detectedSourceLanguage: backupSourceLang,
                };
              } else {
                modelUsed = 'sarvam-translate:v1';
                translated = await callSarvamTranslate(
                  cleanInput,
                  backupSourceLang,
                  req.targetLanguageCode,
                  'sarvam-translate:v1',
                  req.mode,
                  configuredApiKey,
                  5_000,
                );
              }
            }
          }

          if (translated) {
            const validated = TranslateResponseSchema.safeParse({
              translatedText: translated.translatedText,
              detectedSourceLanguage: translated.detectedSourceLanguage,
              targetLanguageCode: req.targetLanguageCode,
              modelUsed,
              latencyMs: Math.max(1, Date.now() - startedAt),
              cached: false,
              fallbackUsed: false,
            });
            if (validated.success) {
              serverCache.set(cacheKey, validated.data);
              return { payload: validated.data };
            }
          }
        } catch {
          // Fall back cleanly to deterministic offline translation
        }
      } else if (budget.reason) {
        fallbackReason = budget.reason;
      }
    }

    const fallbackPayload = buildOfflineTranslation(cleanInput, req, startedAt);
    if (!configuredApiKey) {
      serverCache.set(cacheKey, fallbackPayload);
    }
    return { payload: fallbackPayload, fallbackReason };
  });

  const extraHeaders = result.fallbackReason
    ? { ...gate.rateHeaders, 'X-Sarvam-Fallback-Reason': result.fallbackReason }
    : gate.rateHeaders;
  return jsonResponse(result.payload, 200, gate.origin, extraHeaders);
}
