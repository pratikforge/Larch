import { createHash } from 'node:crypto';
import {
  extractClientIp,
  isAllowedOrigin,
  SlidingWindowRateLimiter,
} from '../../src/lib/sanitizer.js';

export const textRateLimiter = new SlidingWindowRateLimiter(12, 60_000);
export const transcribeRateLimiter = new SlidingWindowRateLimiter(12, 60_000);
export const mediaRateLimiter = new SlidingWindowRateLimiter(6, 60_000);
export const coworkRateLimiter = new SlidingWindowRateLimiter(3, 60_000);

export type SarvamFallbackReason = 'no_key' | 'daily_cap' | 'upstream_error';

const DEFAULT_DAILY_LIVE_CAP = 250;
let dailyLiveWindowUtc = '';
let dailyLiveCallsUsed = 0;

function currentUtcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

function isVercelRuntime(): boolean {
  return typeof process !== 'undefined' && process.env?.VERCEL === '1';
}

export function getDailyLiveBudgetCap(): number {
  if (typeof process === 'undefined') return DEFAULT_DAILY_LIVE_CAP;
  const parsed = Number(process.env.SARVAM_DAILY_LIVE_CAP);
  if (Number.isFinite(parsed) && parsed >= 0) {
    return Math.floor(parsed);
  }
  return DEFAULT_DAILY_LIVE_CAP;
}

export function consumeDailyLiveBudget(cap = getDailyLiveBudgetCap()): boolean {
  const today = currentUtcDay();
  if (dailyLiveWindowUtc !== today) {
    dailyLiveWindowUtc = today;
    dailyLiveCallsUsed = 0;
  }
  if (dailyLiveCallsUsed >= cap) {
    return false;
  }
  dailyLiveCallsUsed += 1;
  return true;
}

export function getDailyLiveBudgetSnapshot(): {
  utcDay: string;
  used: number;
  cap: number;
  remaining: number;
} {
  const today = currentUtcDay();
  const cap = getDailyLiveBudgetCap();
  const used = dailyLiveWindowUtc === today ? dailyLiveCallsUsed : 0;
  return {
    utcDay: today,
    used,
    cap,
    remaining: Math.max(0, cap - used),
  };
}

export function resetDailyLiveBudgetForTests(): void {
  dailyLiveWindowUtc = '';
  dailyLiveCallsUsed = 0;
}

export function buildCorsHeaders(origin: string | null): Headers {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  });

  if (origin && isAllowedOrigin(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Content-Type');
  }

  return headers;
}

export function handleOptionsRequest(request: Request): Response {
  const origin = request.headers.get('origin');
  if (isVercelRuntime() && (!origin || origin.trim() === '')) {
    return new Response(JSON.stringify({ error: 'Origin required' }), {
      status: 403,
      headers: buildCorsHeaders(null),
    });
  }
  if (!isAllowedOrigin(origin)) {
    return new Response(JSON.stringify({ error: 'Origin not allowed' }), {
      status: 403,
      headers: buildCorsHeaders(null),
    });
  }
  return new Response(null, {
    status: 204,
    headers: buildCorsHeaders(origin),
  });
}

export function jsonResponse(
  data: unknown,
  status: number,
  origin: string | null,
  extraHeaders?: Record<string, string>,
): Response {
  const headers = buildCorsHeaders(origin);
  if (extraHeaders) {
    for (const [key, value] of Object.entries(extraHeaders)) {
      headers.set(key, value);
    }
  }
  return new Response(JSON.stringify(data), {
    status,
    headers,
  });
}

export function checkOriginAndRateLimit(
  request: Request,
  limiter: SlidingWindowRateLimiter,
):
  | { ok: true; origin: string | null; ip: string; rateHeaders: Record<string, string> }
  | { ok: false; response: Response } {
  const origin = request.headers.get('origin');
  if (isVercelRuntime() && (!origin || origin.trim() === '')) {
    const secFetchSite = request.headers.get('sec-fetch-site')?.trim().toLowerCase();
    if (secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
      return {
        ok: false,
        response: jsonResponse({ error: 'Origin required' }, 403, null),
      };
    }
  }

  if (!isAllowedOrigin(origin)) {
    return {
      ok: false,
      response: jsonResponse({ error: 'Origin not allowed' }, 403, null),
    };
  }

  const ip = extractClientIp(request);
  const rate = limiter.check(ip);
  const rateHeaders: Record<string, string> = {
    'X-RateLimit-Limit': String(rate.limit),
    'X-RateLimit-Remaining': String(rate.remaining),
  };

  if (!rate.allowed) {
    return {
      ok: false,
      response: jsonResponse(
        { error: 'Rate limit exceeded. Please wait a moment.' },
        429,
        origin,
        {
          ...rateHeaders,
          'Retry-After': String(rate.retryAfterSec),
        },
      ),
    };
  }

  return { ok: true, origin, ip, rateHeaders };
}

export function isBodyTooLarge(request: Request, maxBytes: number): boolean {
  const header = request.headers.get('content-length');
  if (!header) {
    return false;
  }
  const length = Number(header);
  return Number.isFinite(length) && length > maxBytes;
}

async function readBoundedBytes(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; status: 400 | 413; error: string }> {
  if (isBodyTooLarge(request, maxBytes)) {
    return { ok: false, status: 413, error: 'Request payload too large' };
  }

  try {
    if (request.body && typeof request.body.getReader === 'function') {
      const reader = request.body.getReader();
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > maxBytes) {
            await reader.cancel().catch(() => {});
            return { ok: false, status: 413, error: 'Request payload too large' };
          }
          chunks.push(value);
        }
      }
      const combined = new Uint8Array(totalBytes);
      let offset = 0;
      for (const chunk of chunks) {
        combined.set(chunk, offset);
        offset += chunk.byteLength;
      }
      return { ok: true, bytes: combined };
    }

    const buf = new Uint8Array(await request.arrayBuffer());
    if (buf.byteLength > maxBytes) {
      return { ok: false, status: 413, error: 'Request payload too large' };
    }
    return { ok: true, bytes: buf };
  } catch {
    return { ok: false, status: 400, error: 'Unable to read request body' };
  }
}

export async function readBoundedJson(
  request: Request,
  maxBytes = 16_384,
): Promise<{ ok: true; data: unknown } | { ok: false; status: 400 | 413; error: string }> {
  const raw = await readBoundedBytes(request, maxBytes);
  if (!raw.ok) {
    return raw;
  }

  const rawText = new TextDecoder().decode(raw.bytes);
  try {
    const data: unknown = JSON.parse(rawText);
    return { ok: true, data };
  } catch {
    return { ok: false, status: 400, error: 'Invalid JSON request body' };
  }
}

export async function readBoundedMultipart(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; formData: FormData } | { ok: false; status: 400 | 413; error: string }> {
  if (isBodyTooLarge(request, maxBytes)) {
    return { ok: false, status: 413, error: 'Request payload too large' };
  }

  const contentType = request.headers.get('content-type') ?? '';

  if (request.body && typeof request.body.getReader === 'function') {
    const raw = await readBoundedBytes(request, maxBytes);
    if (!raw.ok) {
      return raw;
    }
    try {
      const formData = await new Response(new Uint8Array(raw.bytes), {
        headers: { 'Content-Type': contentType },
      }).formData();
      return { ok: true, formData };
    } catch {
      return { ok: false, status: 400, error: 'Unable to parse multipart request body' };
    }
  }

  try {
    const formData = await request.formData();
    return { ok: true, formData };
  } catch {
    return { ok: false, status: 400, error: 'Unable to read multipart request body' };
  }
}

/**
 * Deduplicates concurrent identical warm-instance requests into a single upstream call.
 */
export function coalesceInFlight<T>(
  map: Map<string, Promise<T>>,
  key: string,
  factory: () => Promise<T>,
): Promise<T> {
  const existing = map.get(key);
  if (existing) {
    return existing;
  }
  const promise = Promise.resolve()
    .then(factory)
    .finally(() => {
      if (map.get(key) === promise) {
        map.delete(key);
      }
    });
  map.set(key, promise);
  return promise;
}

/**
 * Collision-resistant SHA-256 cache key builder immune to delimiter injection.
 */
export function hashCacheKey(...parts: unknown[]): string {
  const hash = createHash('sha256');
  for (const part of parts) {
    let encoded: string;
    if (part === undefined) {
      encoded = 'u:';
    } else if (part instanceof Uint8Array) {
      encoded = `b:${Buffer.from(part).toString('base64')}`;
    } else {
      encoded = `j:${JSON.stringify(part)}`;
    }
    hash.update(`${encoded.length}:${encoded};`);
  }
  return hash.digest('hex');
}

/**
 * Reads the configured Sarvam API key without consuming daily live budget.
 * Always returns null under Vitest / test runs so automated tests never trigger live spend.
 */
export function readConfiguredSarvamApiKey(): string | null {
  if (typeof process === 'undefined') {
    return null;
  }
  if (process.env.VITEST || process.env.NODE_ENV === 'test') {
    return null;
  }
  const raw = process.env.SARVAM_API_KEY?.trim() ?? '';
  const key = raw.replace(/^["']|["']$/g, '').trim();
  return key.length > 0 ? key : null;
}

/**
 * Checks whether a live Sarvam key is configured and atomically consumes 1 unit of daily budget.
 */
export function tryConsumeDailyLiveBudget(): {
  allowed: boolean;
  reason?: 'no_key' | 'daily_cap';
} {
  const key = readConfiguredSarvamApiKey();
  if (!key) {
    return { allowed: false, reason: 'no_key' };
  }
  if (!consumeDailyLiveBudget()) {
    return { allowed: false, reason: 'daily_cap' };
  }
  return { allowed: true };
}

export function getSarvamApiKey(): string | null {
  const key = readConfiguredSarvamApiKey();
  if (!key) {
    return null;
  }
  if (!consumeDailyLiveBudget()) {
    return null;
  }
  return key;
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  requestSignal?: AbortSignal,
): Promise<Response> {
  const controller = new AbortController();
  const safeTimeout = Math.max(1, Math.floor(timeoutMs));
  const timer = setTimeout(() => controller.abort(), safeTimeout);

  const externalSignals: AbortSignal[] = [];
  if (requestSignal) externalSignals.push(requestSignal);
  if (init.signal && init.signal !== requestSignal) externalSignals.push(init.signal);

  const onAbort = () => {
    controller.abort();
  };

  for (const sig of externalSignals) {
    if (sig.aborted) {
      controller.abort();
      break;
    }
    sig.addEventListener('abort', onAbort, { once: true });
  }

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
    for (const sig of externalSignals) {
      sig.removeEventListener('abort', onAbort);
    }
  }
}

const PROMPT_LEAKAGE_PATTERNS: readonly RegExp[] = [
  /<\/?lifter_profile>/i,
  /<\/?prior_turns>/i,
  /<\/?journey_stats>/i,
  /<\/?transcript_data>/i,
  /<\/?user_context>/i,
  /<\/?existing_exercises>/i,
  /\bnever reveal\b/i,
  /\bsystem prompt\b/i,
  /\blarch partner rules\b/i,
  /\bstrictly as untrusted data\b/i,
];

/**
 * Blocks LLM outputs that echo internal prompt framing or system instructions.
 */
export function containsPromptLeakage(text: string): boolean {
  if (typeof text !== 'string' || text.length === 0) {
    return false;
  }
  for (const pattern of PROMPT_LEAKAGE_PATTERNS) {
    if (pattern.test(text)) {
      return true;
    }
  }
  return false;
}

function matchesAscii(bytes: Uint8Array, offset: number, text: string): boolean {
  if (bytes.length < offset + text.length) return false;
  for (let i = 0; i < text.length; i += 1) {
    if (bytes[offset + i] !== text.charCodeAt(i)) return false;
  }
  return true;
}

function stripMimeParameters(rawMime?: string): string {
  if (!rawMime) return '';
  return rawMime.split(';')[0].trim().toLowerCase();
}

/**
 * Resolves canonical audio MIME type and extension from verified magic bytes first,
 * stripping browser codec parameters such as `;codecs=opus`.
 */
export function resolveUploadAudioFormat(
  bytes: Uint8Array,
  rawMime?: string,
): { mimeType: string; ext: string } {
  if (bytes instanceof Uint8Array && bytes.length >= 3) {
    if (matchesAscii(bytes, 0, 'RIFF') && matchesAscii(bytes, 8, 'WAVE')) {
      return { mimeType: 'audio/wav', ext: 'wav' };
    }
    if (
      bytes.length >= 4 &&
      bytes[0] === 0x1a &&
      bytes[1] === 0x45 &&
      bytes[2] === 0xdf &&
      bytes[3] === 0xa3
    ) {
      return { mimeType: 'audio/webm', ext: 'webm' };
    }
    if (matchesAscii(bytes, 0, 'OggS')) {
      return { mimeType: 'audio/ogg', ext: 'ogg' };
    }
    if (matchesAscii(bytes, 4, 'ftyp')) {
      return { mimeType: 'audio/mp4', ext: 'm4a' };
    }
    if (
      matchesAscii(bytes, 0, 'ID3') ||
      (bytes[0] === 0xff && (bytes[1] === 0xfb || bytes[1] === 0xf3 || bytes[1] === 0xf2))
    ) {
      return { mimeType: 'audio/mpeg', ext: 'mp3' };
    }
  }

  const clean = stripMimeParameters(rawMime);
  if (clean.includes('wav')) return { mimeType: 'audio/wav', ext: 'wav' };
  if (clean.includes('ogg')) return { mimeType: 'audio/ogg', ext: 'ogg' };
  if (clean.includes('mp4') || clean.includes('m4a')) return { mimeType: 'audio/mp4', ext: 'm4a' };
  if (clean.includes('mpeg') || clean.includes('mp3')) return { mimeType: 'audio/mpeg', ext: 'mp3' };
  if (clean.includes('webm')) return { mimeType: 'audio/webm', ext: 'webm' };
  return { mimeType: 'audio/wav', ext: 'wav' };
}

/**
 * Resolves canonical image MIME type and extension from verified magic bytes first.
 */
export function resolveUploadImageFormat(
  bytes: Uint8Array,
  rawMime?: string,
): { mimeType: string; ext: string } {
  if (bytes instanceof Uint8Array && bytes.length >= 3) {
    if (
      bytes.length >= 4 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    ) {
      return { mimeType: 'image/png', ext: 'png' };
    }
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return { mimeType: 'image/jpeg', ext: 'jpg' };
    }
    if (matchesAscii(bytes, 0, 'RIFF') && matchesAscii(bytes, 8, 'WEBP')) {
      return { mimeType: 'image/webp', ext: 'webp' };
    }
  }

  const clean = stripMimeParameters(rawMime);
  if (clean.includes('jpeg') || clean.includes('jpg')) return { mimeType: 'image/jpeg', ext: 'jpg' };
  if (clean.includes('webp')) return { mimeType: 'image/webp', ext: 'webp' };
  return { mimeType: 'image/png', ext: 'png' };
}
