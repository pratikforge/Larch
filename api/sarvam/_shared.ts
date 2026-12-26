import {
  extractClientIp,
  isAllowedOrigin,
  SlidingWindowRateLimiter,
} from '../../src/lib/sanitizer.js';

export const textRateLimiter = new SlidingWindowRateLimiter(20, 60_000);
export const mediaRateLimiter = new SlidingWindowRateLimiter(8, 60_000);
export const coworkRateLimiter = new SlidingWindowRateLimiter(4, 60_000);

export function buildCorsHeaders(origin: string | null): Headers {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  });

  if (origin && isAllowedOrigin(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Content-Type');
  }

  return headers;
}

export function handleOptionsRequest(request: Request): Response {
  const origin = request.headers.get('origin');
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

export async function readBoundedJson(
  request: Request,
  maxBytes = 16_384,
): Promise<{ ok: true; data: unknown } | { ok: false; status: 400 | 413; error: string }> {
  if (isBodyTooLarge(request, maxBytes)) {
    return { ok: false, status: 413, error: 'Request payload too large' };
  }

  let rawText = '';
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
      rawText = new TextDecoder().decode(combined);
    } else {
      rawText = await request.text();
      if (new TextEncoder().encode(rawText).byteLength > maxBytes) {
        return { ok: false, status: 413, error: 'Request payload too large' };
      }
    }
  } catch {
    return { ok: false, status: 400, error: 'Unable to read request body' };
  }

  try {
    const data: unknown = JSON.parse(rawText);
    return { ok: true, data };
  } catch {
    return { ok: false, status: 400, error: 'Invalid JSON request body' };
  }
}

export function getSarvamApiKey(): string | null {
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

export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}
