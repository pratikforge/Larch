import { CheerRequestSchema, CheerResponseSchema } from '../../src/contracts/schemas.js';
import type {
  CheerRequest,
  CheerResponse,
  SupportedLanguageCode,
} from '../../src/contracts/types.js';
import { sanitizeUserText } from '../../src/lib/sanitizer.js';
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
  readConfiguredSarvamApiKey,
  tryConsumeDailyLiveBudget,
  type SarvamFallbackReason,
} from './_shared.js';

interface CheerResult {
  payload: CheerResponse;
  fallbackReason?: SarvamFallbackReason;
}

const serverCache = new BoundedLruCache<CheerResponse>(48, 60 * 60_000);
const inFlight = new Map<string, Promise<CheerResult>>();

const SPEAKER_BY_LANG: Record<SupportedLanguageCode, string> = {
  'en-IN': 'shubh',
  'hi-IN': 'shubh',
  'ta-IN': 'kavya',
  'te-IN': 'priya',
  'kn-IN': 'rahul',
  'ml-IN': 'kavya',
  'mr-IN': 'aditya',
  'bn-IN': 'ritu',
  'gu-IN': 'priya',
  'pa-IN': 'rahul',
  'od-IN': 'ritu',
};

function buildCheerCaption(req: CheerRequest, maxChars: number): string {
  const safeName = sanitizeUserText(req.userName, 30) || 'Friend';
  const safeEvent = req.eventName ? sanitizeUserText(req.eventName, 40) : '';
  const count = req.checkpointCount;
  const lang = req.languageCode as SupportedLanguageCode;

  let raw = '';
  switch (lang) {
    case 'hi-IN':
      raw =
        req.milestoneType === 'event_prep' && safeEvent
          ? `चेकपॉइंट ${count} पूरा हुआ, ${safeName}. ${safeEvent} की तरफ एक शांत, मजबूत कदम.`
          : req.milestoneType === 'pr'
            ? `चेकपॉइंट ${count} पर नया माइलस्टोन, ${safeName}. आपकी लगातार मेहनत रंग ला रही है.`
            : `चेकपॉइंट ${count} पूरा हुआ, ${safeName}. हर दिन आना ही असली जीत है.`;
      break;
    case 'ta-IN':
      raw =
        req.milestoneType === 'event_prep' && safeEvent
          ? `செக்பாயிண்ட் ${count} முடிந்தது, ${safeName}. ${safeEvent} நோக்கி ஒரு அமைதியான, உறுதியான அடி.`
          : req.milestoneType === 'pr'
            ? `செக்பாயிண்ட் ${count}-இல் புதிய மைல்கல், ${safeName}. உங்கள் தொடர்ச்சி பலன் தருகிறது.`
            : `செக்பாயிண்ட் ${count} முடிந்தது, ${safeName}. தவறாமல் வருவதே பெரிய வெற்றி.`;
      break;
    case 'te-IN':
      raw =
        req.milestoneType === 'event_prep' && safeEvent
          ? `చెక్‌పాయింట్ ${count} పూర్తయింది, ${safeName}. ${safeEvent} వైపు మరో ప్రశాంతమైన అడుగు.`
          : req.milestoneType === 'pr'
            ? `చెక్‌పాయింట్ ${count} లో కొత్త మైలురాయి, ${safeName}. మీ నిరంతర శ్రమ ఫలిస్తోంది.`
            : `చెక్‌పాయింట్ ${count} పూర్తయింది, ${safeName}. రోజూ రావడమే నిజమైన విజయం.`;
      break;
    case 'kn-IN':
      raw =
        req.milestoneType === 'event_prep' && safeEvent
          ? `ಚೆಕ್‌ಪಾಯಿಂಟ್ ${count} ಪೂರ್ಣಗೊಂಡಿದೆ, ${safeName}. ${safeEvent} ಕಡೆಗೆ ಒಂದು ಶಾಂತ, ದೃಢ ಹೆಜ್ಜೆ.`
          : req.milestoneType === 'pr'
            ? `ಚೆಕ್‌ಪಾಯಿಂಟ್ ${count} ರಲ್ಲಿ ಹೊಸ ಮೈಲಿಗಲ್ಲು, ${safeName}. ನಿಮ್ಮ ನಿರಂತರತೆ ಫಲ ನೀಡುತ್ತಿದೆ.`
            : `ಚೆಕ್‌ಪಾಯಿಂಟ್ ${count} ಪೂರ್ಣಗೊಂಡಿದೆ, ${safeName}. ನಿಯಮಿತವಾಗಿ ಬರುವುದೇ ಮುಖ್ಯ.`;
      break;
    case 'ml-IN':
      raw =
        req.milestoneType === 'event_prep' && safeEvent
          ? `ചെക്ക്‌പോയിന്റ് ${count} പൂർത്തിയായി, ${safeName}. ${safeEvent}-ലേക്കുള്ള ശാന്തമായ ഒരു ചുവടുവെപ്പ്.`
          : req.milestoneType === 'pr'
            ? `ചെക്ക്‌പോയിന്റ് ${count}-ൽ പുതിയ നാഴികക്കല്ല്, ${safeName}. നിങ്ങളുടെ സ്ഥിരത ഫലം നൽകുന്നു.`
            : `ചെക്ക്‌പോയിന്റ് ${count} പൂർത്തിയായി, ${safeName}. പതിവായി എത്തുന്നതാണ് ഏറ്റവും വലിയ നേട്ടം.`;
      break;
    case 'mr-IN':
      raw =
        req.milestoneType === 'event_prep' && safeEvent
          ? `चेकपॉईंट ${count} पूर्ण झाला, ${safeName}. ${safeEvent} कडे एक शांत, ठाम पाऊल.`
          : req.milestoneType === 'pr'
            ? `चेकपॉईंट ${count} वर नवा टप्पा, ${safeName}. तुमचे सातत्य फळ देत आहे.`
            : `चेकपॉईंट ${count} पूर्ण झाला, ${safeName}. नियमित येणे हेच खरे यश आहे.`;
      break;
    case 'bn-IN':
      raw =
        req.milestoneType === 'event_prep' && safeEvent
          ? `চেকপয়েন্ট ${count} সম্পূর্ণ হয়েছে, ${safeName}. ${safeEvent}-এর দিকে একটি শান্ত, দৃঢ় পদক্ষেপ।`
          : req.milestoneType === 'pr'
            ? `চেকপয়েন্ট ${count}-এ নতুন মাইলফলক, ${safeName}. আপনার ধারাবাহিকতা ফল দিচ্ছে।`
            : `চেকপয়েন্ট ${count} সম্পূর্ণ হয়েছে, ${safeName}. নিয়মিত আসাই আসল জয়।`;
      break;
    case 'gu-IN':
      raw =
        req.milestoneType === 'event_prep' && safeEvent
          ? `ચેકપોઇન્ટ ${count} પૂર્ણ થયું, ${safeName}. ${safeEvent} તરફ એક શાંત, મજબૂત પગલું.`
          : req.milestoneType === 'pr'
            ? `ચેકપોઇન્ટ ${count} પર નવો માઇલસ્ટોન, ${safeName}. તમારી નિયમિતતા રંગ લાવી રહી છે.`
            : `ચેકપોઇન્ટ ${count} પૂર્ણ થયું, ${safeName}. નિયમિત આવવું એ જ સાચી જીત છે.`;
      break;
    case 'pa-IN':
      raw =
        req.milestoneType === 'event_prep' && safeEvent
          ? `ਚੈੱਕਪੁਆਇੰਟ ${count} ਪੂਰਾ ਹੋਇਆ, ${safeName}. ${safeEvent} ਵੱਲ ਇੱਕ ਸ਼ਾਂਤ, ਮਜ਼ਬੂਤ ਕਦਮ।`
          : req.milestoneType === 'pr'
            ? `ਚੈੱਕਪੁਆਇੰਟ ${count} ਉੱਤੇ ਨਵਾਂ ਮੀਲ ਪੱਥਰ, ${safeName}. ਤੁਹਾਡੀ ਲਗਾਤਾਰ ਮਿਹਨਤ ਰੰਗ ਲਿਆ ਰਹੀ ਹੈ।`
            : `ਚੈੱਕਪੁਆਇੰਟ ${count} ਪੂਰਾ ਹੋਇਆ, ${safeName}. ਨਿਯਮਿਤ ਆਉਣਾ ਹੀ ਅਸਲੀ ਜਿੱਤ ਹੈ।`;
      break;
    case 'od-IN':
      raw =
        req.milestoneType === 'event_prep' && safeEvent
          ? `ଚେକ୍‌ପଏଣ୍ଟ ${count} ସମ୍ପୂର୍ଣ୍ଣ ହେଲା, ${safeName}. ${safeEvent} ଆଡ଼କୁ ଏକ ଶାନ୍ତ, ଦୃଢ଼ ପଦକ୍ଷେପ।`
          : req.milestoneType === 'pr'
            ? `ଚେକ୍‌ପଏଣ୍ଟ ${count} ରେ ନୂଆ ମାଇଲଖୁଣ୍ଟ, ${safeName}. ଆପଣଙ୍କ ନିୟମିତତା ଫଳ ଦେଉଛି।`
            : `ଚେକ୍‌ପଏଣ୍ଟ ${count} ସମ୍ପୂର୍ଣ୍ଣ ହେଲା, ${safeName}. ନିୟମିତ ଆସିବା ହିଁ ପ୍ରକୃତ ଜିତ।`;
      break;
    default:
      if (req.milestoneType === 'event_prep' && safeEvent) {
        raw = `Checkpoint ${count} locked in, ${safeName}. One calm, steady step closer to ${safeEvent}.`;
      } else if (req.milestoneType === 'pr') {
        raw = `New personal milestone on Checkpoint ${count}, ${safeName}. Quiet consistency is paying off.`;
      } else {
        raw = `Checkpoint ${count} locked in, ${safeName}. Showing up always counts.`;
      }
      break;
  }

  return raw.length > maxChars ? raw.slice(0, maxChars).trimEnd() : raw;
}

export async function OPTIONS(request: Request): Promise<Response> {
  return handleOptionsRequest(request);
}

export async function POST(request: Request): Promise<Response> {
  const gate = checkOriginAndRateLimit(request, mediaRateLimiter);
  if (!gate.ok) {
    return gate.response;
  }

  const bodyResult = await readBoundedJson(request, 16_384);
  if (!bodyResult.ok) {
    return jsonResponse({ error: bodyResult.error }, bodyResult.status, gate.origin, gate.rateHeaders);
  }

  const parsedInput = CheerRequestSchema.safeParse(bodyResult.data);
  if (!parsedInput.success) {
    return jsonResponse(
      { error: 'Invalid cheer request payload' },
      400,
      gate.origin,
      gate.rateHeaders,
    );
  }

  const req = parsedInput.data;
  const maxCharsEnv =
    typeof process !== 'undefined' ? Number(process.env.SARVAM_MAX_TTS_CHARS || 180) : 180;
  const maxChars = Number.isFinite(maxCharsEnv) && maxCharsEnv >= 40 ? Math.min(220, maxCharsEnv) : 180;
  const captionText = buildCheerCaption(req, maxChars);

  const cacheKey = hashCacheKey('cheer', req.languageCode, captionText);
  const cached = serverCache.get(cacheKey);
  if (cached) {
    return jsonResponse({ ...cached, cached: true }, 200, gate.origin, gate.rateHeaders);
  }

  const result = await coalesceInFlight(inFlight, cacheKey, async (): Promise<CheerResult> => {
    const startedAt = Date.now();
    const configuredApiKey = readConfiguredSarvamApiKey();
    let fallbackReason: SarvamFallbackReason = 'no_key';

    if (configuredApiKey) {
      const budget = tryConsumeDailyLiveBudget();
      if (budget.allowed) {
        fallbackReason = 'upstream_error';
        try {
          const configuredTtsModel =
            (typeof process !== 'undefined' && process.env.SARVAM_TTS_MODEL?.trim()) || 'bulbul:v3';
          const configuredSpeaker =
            (typeof process !== 'undefined' && process.env.SARVAM_TTS_SPEAKER?.trim()) || '';
          const speaker = configuredSpeaker || SPEAKER_BY_LANG[req.languageCode] || 'shubh';

          const upstream = await fetchWithTimeout(
            'https://api.sarvam.ai/text-to-speech',
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'api-subscription-key': configuredApiKey,
              },
              body: JSON.stringify({
                text: captionText,
                target_language_code: req.languageCode,
                speaker,
                model: configuredTtsModel,
              }),
            },
            20_000,
          );

          if (upstream.ok) {
            const data = (await upstream.json()) as { audios?: string[] };
            const audioBase64 =
              Array.isArray(data.audios) && typeof data.audios[0] === 'string'
                ? data.audios[0]
                : '';

            if (audioBase64.length > 0) {
              const payload = CheerResponseSchema.parse({
                audioBase64,
                mimeType: 'audio/wav',
                captionText,
                latencyMs: Math.max(1, Date.now() - startedAt),
                cached: false,
                fallbackUsed: false,
              });
              serverCache.set(cacheKey, payload);
              return { payload };
            }
          }
        } catch {
          // Fall back cleanly to silent caption-only celebration
        }
      } else if (budget.reason) {
        fallbackReason = budget.reason;
      }
    }

    const fallbackPayload = CheerResponseSchema.parse({
      audioBase64: '',
      mimeType: 'audio/wav',
      captionText,
      latencyMs: Math.max(1, Date.now() - startedAt),
      cached: false,
      fallbackUsed: true,
    });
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
