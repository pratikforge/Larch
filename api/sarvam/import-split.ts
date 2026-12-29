import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  ImportSplitResponseSchema,
  SampleIdRequestSchema,
  SupportedLanguageCodeSchema,
} from '../../src/contracts/schemas.js';
import type {
  ImportedSplitDay,
  ImportSplitResponse,
  SupportedLanguageCode,
} from '../../src/contracts/types.js';
import { sanitizeUserText, validateMagicBytes } from '../../src/lib/sanitizer.js';
import { SAMPLE_TRAINER_SPLIT } from '../../src/lib/seedData.js';
import { BoundedLruCache, inferMuscleGroups } from '../../src/lib/workoutLogic.js';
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
  resolveUploadImageFormat,
  tryConsumeDailyLiveBudget,
  type SarvamFallbackReason,
} from './_shared.js';

const MAX_IMAGE_BYTES = Math.round(3.5 * 1024 * 1024);
const MAX_MULTIPART_BYTES = 4_194_304;
const DOC_AI_JOB_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
const POLL_INTERVALS_MS = [600, 1000, 1400, 1500] as const;
const serverCache = new BoundedLruCache<ImportSplitResponse>(24, 30 * 60_000);

function stripUrls(text: string): string {
  return text.replace(/(?:https?:\/\/\S+|www\.\S+)/gi, '').replace(/\s+/g, ' ').trim();
}

function parseMarkdownToSplit(markdown: string, startedAt: number): ImportSplitResponse | null {
  const lines = markdown
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 200);

  let splitTitle = 'Imported Gym Split';
  const days: ImportedSplitDay[] = [];
  let currentDay: ImportedSplitDay | null = null;

  for (const rawLine of lines) {
    const line = sanitizeUserText(stripUrls(rawLine.replace(/^[#*\-\s|]+/, '')), 100);
    if (!line) continue;

    if (/^day\s*\d/i.test(line) || /^(upper|lower|push|pull|legs|full body|hyrox)/i.test(line)) {
      if (days.length < 7) {
        currentDay = {
          dayLabel: line.slice(0, 50),
          exercises: [],
        };
        days.push(currentDay);
      }
      continue;
    }

    const setsRepsMatch = /(\d{1,2})\s*[xX]\s*(\d{1,2}(?:-\d{1,2})?)/.exec(line);
    if (setsRepsMatch) {
      if (!currentDay) {
        currentDay = { dayLabel: 'Day 1 · Imported Session', exercises: [] };
        days.push(currentDay);
      }
      const exName = sanitizeUserText(
        stripUrls(
          line
            .slice(0, setsRepsMatch.index)
            .replace(/^\d+[.)]\s*/, '')
            .replace(/[:|,-]+$/, '')
            .trim(),
        ),
        80,
      );
      if (exName.length >= 2 && currentDay.exercises.length < 12) {
        currentDay.exercises.push({
          name: exName,
          targetSets: Math.max(1, Math.min(10, Number(setsRepsMatch[1]))),
          targetReps: setsRepsMatch[2].slice(0, 20),
          muscleGroups: inferMuscleGroups(exName),
        });
      }
    } else if (days.length === 0 && line.length >= 4 && line.length <= 60) {
      splitTitle = line;
    }
  }

  const validDays = days.filter((d) => d.exercises.length > 0);
  if (validDays.length === 0) {
    return null;
  }

  const parsed = ImportSplitResponseSchema.safeParse({
    splitTitle,
    days: validDays,
    latencyMs: Math.max(1, Date.now() - startedAt),
    cached: false,
    fallbackUsed: false,
  });

  return parsed.success ? parsed.data : null;
}

async function runSarvamDocParse(
  bytes: Uint8Array,
  mimeType: string,
  ext: string,
  language: SupportedLanguageCode,
  apiKey: string,
  deadlineMs: number,
  requestSignal?: AbortSignal,
): Promise<string | null> {
  const form = new FormData();
  form.append(
    'file',
    new Blob([new Uint8Array(bytes)], { type: mimeType }),
    `trainer-split.${ext}`,
  );
  form.append('language', language);
  form.append('output_format', 'md');

  const createRes = await fetchWithTimeout(
    'https://api.sarvam.ai/doc-ai/v1/job/parse',
    {
      method: 'POST',
      headers: {
        'api-subscription-key': apiKey,
      },
      body: form,
    },
    Math.min(10_000, Math.max(2000, deadlineMs - Date.now())),
    requestSignal,
  );

  if (!createRes.ok) {
    return null;
  }

  const created = (await createRes.json()) as Record<string, unknown>;
  if (typeof created.markdown === 'string' && created.markdown.length > 10) {
    return created.markdown;
  }
  if (typeof created.content === 'string' && created.content.length > 10) {
    return created.content;
  }

  const rawJobId = typeof created.job_id === 'string' ? created.job_id.trim() : '';
  if (!DOC_AI_JOB_ID_PATTERN.test(rawJobId)) {
    return null;
  }
  const jobId = rawJobId;

  let pollAttempt = 0;
  while (Date.now() < deadlineMs - 1500) {
    if (requestSignal?.aborted) {
      return null;
    }
    const waitMs =
      POLL_INTERVALS_MS[Math.min(pollAttempt, POLL_INTERVALS_MS.length - 1)];
    pollAttempt += 1;
    await new Promise((resolve) => setTimeout(resolve, waitMs));

    const pollTimeout = Math.min(4000, Math.max(1000, deadlineMs - Date.now()));
    const pollRes = await fetchWithTimeout(
      `https://api.sarvam.ai/doc-ai/v1/job/${encodeURIComponent(jobId)}/status`,
      {
        method: 'GET',
        headers: {
          'api-subscription-key': apiKey,
        },
      },
      pollTimeout,
      requestSignal,
    );
    if (!pollRes.ok) {
      return null;
    }
    const statusData = (await pollRes.json()) as Record<string, unknown>;
    const state = String(statusData.status ?? statusData.state ?? '').toLowerCase();
    if (state === 'completed' || state === 'succeeded' || state === 'done') {
      const inlineMd = statusData.markdown ?? statusData.output ?? statusData.content;
      if (typeof inlineMd === 'string' && inlineMd.length > 10) {
        return inlineMd;
      }
      const resultsTimeout = Math.min(4000, Math.max(1000, deadlineMs - Date.now()));
      const resultsRes = await fetchWithTimeout(
        `https://api.sarvam.ai/doc-ai/v1/job/${encodeURIComponent(jobId)}/results`,
        {
          method: 'GET',
          headers: {
            'api-subscription-key': apiKey,
          },
        },
        resultsTimeout,
        requestSignal,
      );
      if (resultsRes.ok) {
        const resData = (await resultsRes.json()) as Record<string, unknown>;
        const md = resData.markdown ?? resData.output ?? resData.content;
        if (typeof md === 'string' && md.length > 10) {
          return md;
        }
        if (Array.isArray(resData.documents)) {
          const blockTexts: string[] = [];
          for (const doc of resData.documents) {
            if (!doc || typeof doc !== 'object') continue;
            const pages = (doc as Record<string, unknown>).pages;
            if (!Array.isArray(pages)) continue;
            for (const page of pages) {
              if (!page || typeof page !== 'object') continue;
              const blocks = (page as Record<string, unknown>).blocks;
              if (!Array.isArray(blocks)) continue;
              const sorted = [...blocks].sort((a, b) => {
                const ao = Number((a as Record<string, unknown>)?.reading_order ?? 0);
                const bo = Number((b as Record<string, unknown>)?.reading_order ?? 0);
                return ao - bo;
              });
              for (const blk of sorted) {
                if (blk && typeof blk === 'object' && typeof (blk as Record<string, unknown>).text === 'string') {
                  blockTexts.push(String((blk as Record<string, unknown>).text));
                }
              }
            }
          }
          if (blockTexts.length > 0) {
            return blockTexts.join('\n');
          }
        }
        if (Array.isArray(resData.pages)) {
          return resData.pages
            .map((p) =>
              p && typeof p === 'object'
                ? String((p as Record<string, unknown>).markdown ?? (p as Record<string, unknown>).text ?? '')
                : '',
            )
            .join('\n');
        }
      }
      return null;
    }
    if (state === 'failed' || state === 'error') {
      return null;
    }
  }

  return null;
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
  let imageBytes: Uint8Array | null = null;
  let imageMime = 'image/png';
  let imageExt = 'png';
  let language: SupportedLanguageCode = 'en-IN';
  let cacheKey = '';
  let isUploadedImage = false;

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
    const file = formData.get('image') ?? formData.get('file');
    if (!(file instanceof Blob)) {
      return jsonResponse({ error: 'Missing image file field' }, 400, gate.origin, gate.rateHeaders);
    }
    if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      return jsonResponse({ error: 'Image must be under 3.5 MB' }, 400, gate.origin, gate.rateHeaders);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!validateMagicBytes(bytes, 'image')) {
      return jsonResponse(
        { error: 'Unsupported or invalid image format' },
        400,
        gate.origin,
        gate.rateHeaders,
      );
    }

    const rawLanguage = formData.get('language');
    const parsedLang = SupportedLanguageCodeSchema.safeParse(
      typeof rawLanguage === 'string' ? rawLanguage : 'en-IN',
    );
    language = parsedLang.success ? parsedLang.data : 'en-IN';

    const resolvedFmt = resolveUploadImageFormat(bytes, file.type);
    imageBytes = bytes;
    imageMime = resolvedFmt.mimeType;
    imageExt = resolvedFmt.ext;
    isUploadedImage = true;
    cacheKey = hashCacheKey('import-split-img', bytes, language);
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

    const parsedSample = SampleIdRequestSchema.safeParse(bodyResult.data);
    if (!parsedSample.success) {
      return jsonResponse({ error: 'Invalid sampleId parameter' }, 400, gate.origin, gate.rateHeaders);
    }

    cacheKey = hashCacheKey('import-split-sample', parsedSample.data.sampleId);
    const cachedSample = serverCache.get(cacheKey);
    if (cachedSample) {
      return jsonResponse({ ...cachedSample, cached: true }, 200, gate.origin, gate.rateHeaders);
    }

    try {
      const samplePath = join(process.cwd(), 'public', 'samples', 'sample-trainer-split.png');
      const buf = await readFile(samplePath);
      const bytes = new Uint8Array(buf);
      if (validateMagicBytes(bytes, 'image')) {
        const resolvedFmt = resolveUploadImageFormat(bytes, 'image/png');
        imageBytes = bytes;
        imageMime = resolvedFmt.mimeType;
        imageExt = resolvedFmt.ext;
      }
    } catch {
      // Sample asset missing on disk; use structured fallback below
    }
  } else {
    return jsonResponse(
      { error: 'Expected multipart/form-data or JSON sampleId' },
      400,
      gate.origin,
      gate.rateHeaders,
    );
  }

  const cached = serverCache.get(cacheKey);
  if (cached) {
    return jsonResponse({ ...cached, cached: true }, 200, gate.origin, gate.rateHeaders);
  }

  const configuredApiKey = readConfiguredSarvamApiKey();
  let fallbackReason: SarvamFallbackReason = 'no_key';

  if (configuredApiKey && imageBytes) {
    const budget = tryConsumeDailyLiveBudget();
    if (budget.allowed) {
      fallbackReason = 'upstream_error';
      try {
        const deadlineMs = startedAt + 22_000;
        const markdown = await runSarvamDocParse(
          imageBytes,
          imageMime,
          imageExt,
          language,
          configuredApiKey,
          deadlineMs,
          request.signal,
        );
        if (markdown) {
          const structured = parseMarkdownToSplit(markdown, startedAt);
          if (structured) {
            serverCache.set(cacheKey, structured);
            return jsonResponse(structured, 200, gate.origin, gate.rateHeaders);
          }
        }
      } catch {
        // Fall back cleanly to bundled sample split
      }
    } else if (budget.reason) {
      fallbackReason = budget.reason;
    }
  } else if (configuredApiKey) {
    fallbackReason = 'upstream_error';
  }

  const fallbackPayload = ImportSplitResponseSchema.parse({
    ...SAMPLE_TRAINER_SPLIT,
    latencyMs: Math.max(1, Date.now() - startedAt),
    cached: false,
    fallbackUsed: true,
  });
  if (!isUploadedImage && !configuredApiKey) {
    serverCache.set(cacheKey, fallbackPayload);
  }
  return jsonResponse(fallbackPayload, 200, gate.origin, {
    ...gate.rateHeaders,
    'X-Sarvam-Fallback-Reason': fallbackReason,
  });
}
