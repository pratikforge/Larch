const BLOCKED_PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const ALLOWED_STATIC_ORIGINS = new Set([
  'https://localhost',
  'capacitor://localhost',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

const IP_ADDRESS_PATTERN = /^[0-9a-fA-F:.]{3,45}$/;
const ALLOWED_VERCEL_EXACT_HOSTS = new Set([
  'larch-phi.vercel.app',
  'larch-pratikyadav2106-7977s-projects.vercel.app',
]);
const VERCEL_PROJECT_PREVIEW_HOST =
  /^larch(-git-[a-z0-9-]+)?-pratikyadav2106-7977s-projects\.vercel\.app$/i;

/**
 * Linear-time O(N) text sanitizer with zero backtracking regexes.
 * Strips script blocks, HTML tags, inline event handlers, dangerous URI schemes,
 * and ASCII control characters, then trims to maxLen.
 */
export function sanitizeUserText(input: string, maxLen = 200): string {
  if (typeof input !== 'string' || maxLen <= 0) {
    return '';
  }

  // Cap working buffer to keep worst-case linear work tiny on huge payloads
  const bounded = input.length > 32_768 ? input.slice(0, 32_768) : input;
  const lower = bounded.toLowerCase();

  // Pass 1: strip <script ...>...</script> blocks in O(N)
  const withoutScriptsParts: string[] = [];
  let cursor = 0;
  while (cursor < bounded.length) {
    const scriptStart = lower.indexOf('<script', cursor);
    if (scriptStart === -1) {
      withoutScriptsParts.push(bounded.slice(cursor));
      break;
    }
    if (scriptStart > cursor) {
      withoutScriptsParts.push(bounded.slice(cursor, scriptStart));
    }
    const scriptClose = lower.indexOf('</script', scriptStart + 7);
    if (scriptClose === -1) {
      // Unclosed <script> tag: drop remainder safely
      break;
    }
    const closeAngle = lower.indexOf('>', scriptClose + 8);
    if (closeAngle === -1) {
      break;
    }
    cursor = closeAngle + 1;
  }

  const withoutScripts = withoutScriptsParts.join('');

  // Pass 2: strip remaining HTML tags and control characters in a single linear pass
  const chars: string[] = [];
  let inTag = false;
  for (let i = 0; i < withoutScripts.length; i++) {
    const code = withoutScripts.charCodeAt(i);
    if (code === 60) {
      // '<'
      inTag = true;
      continue;
    }
    if (code === 62) {
      // '>'
      inTag = false;
      continue;
    }
    if (inTag) {
      continue;
    }
    if (code < 32 || code === 127) {
      chars.push(' ');
      continue;
    }
    chars.push(withoutScripts[i]);
  }

  let cleaned = chars.join('');

  // Pass 3: remove dangerous URI schemes, inline handler tokens, and residual angle brackets
  // in a bounded fixed-point loop to neutralize nested token smuggling
  for (let iter = 0; iter < 4; iter++) {
    const next = cleaned
      .replace(/javascript:/gi, '')
      .replace(/vbscript:/gi, '')
      .replace(/data:text\/html/gi, '')
      .replace(/\bon[a-z]{1,16}\s*=/gi, '')
      .replace(/[<>]/g, '');
    if (next === cleaned) {
      break;
    }
    cleaned = next;
  }

  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  return cleaned.length > maxLen ? cleaned.slice(0, maxLen).trimEnd() : cleaned;
}

/**
 * Deterministic post-ASR gym transcript normalizer.
 * Neutralizes known homophone mis-transcriptions (e.g. SARVAM-BUG-001) and
 * standardizes common strength/HYROX lift vocabulary.
 */
export function normalizeGymTranscript(input: string, maxLen = 800): string {
  const safe = sanitizeUserText(input, maxLen);
  if (!safe) return '';
  const normalized = safe
    .replace(/\bchink\s*point\b/gi, 'checkpoint')
    .replace(/\bhigh\s*rocks?\b/gi, 'HYROX')
    .replace(/\b(?:lat|let|late)\s+pull\s*downs?\b/gi, 'lat pulldown')
    .replace(/\bincline\s+dumb\s+bells?\b/gi, 'incline dumbbell')
    .replace(/\bdumb\s+bells?\b/gi, 'dumbbell')
    .replace(/\bdumbl(?:e|es)\b/gi, 'dumbbell')
    .replace(/\bdumbels?\b/gi, 'dumbbell')
    .replace(/\bdouble\s+press\b/gi, 'dumbbell press')
    .replace(/\bbar\s+bells?\b/gi, 'barbell')
    .replace(/\bbarbels?\b/gi, 'barbell')
    .replace(/\bdead\s+lifts?\b/gi, 'deadlift')
    .replace(/\bkilo\s+grams?\b/gi, 'kilograms')
    .replace(/\bk\.\s*g\.?s?\b/gi, 'kg')
    .replace(/\br\.?\s+i\.?\s+r\.?\b/gi, 'RIR')
    .replace(/\s+/g, ' ')
    .trim();
  return normalized.length > maxLen ? normalized.slice(0, maxLen).trimEnd() : normalized;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Prototype-pollution-safe deep merge for config/theme objects.
 */
export function safeMergeConfig<T extends Record<string, unknown>>(
  target: T,
  source: Record<string, unknown>,
): T {
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(target)) {
    if (BLOCKED_PROTO_KEYS.has(key)) continue;
    result[key] = target[key];
  }

  if (!source || typeof source !== 'object') {
    return result as T;
  }

  for (const key of Object.keys(source)) {
    if (BLOCKED_PROTO_KEYS.has(key)) continue;
    const srcVal = source[key];
    const tgtVal = result[key];
    if (isPlainObject(srcVal) && isPlainObject(tgtVal)) {
      result[key] = safeMergeConfig(tgtVal, srcVal);
    } else if (isPlainObject(srcVal)) {
      result[key] = safeMergeConfig({}, srcVal);
    } else if (srcVal !== undefined) {
      result[key] = srcVal;
    }
  }

  return result as T;
}

function matchesAscii(bytes: Uint8Array, offset: number, text: string): boolean {
  if (bytes.length < offset + text.length) return false;
  for (let i = 0; i < text.length; i++) {
    if (bytes[offset + i] !== text.charCodeAt(i)) return false;
  }
  return true;
}

/**
 * Verifies raw file magic bytes to block disguised SVG/HTML/executable uploads.
 */
export function validateMagicBytes(bytes: Uint8Array, kind: 'image' | 'audio'): boolean {
  if (!(bytes instanceof Uint8Array) || bytes.length < 3) {
    return false;
  }

  if (kind === 'image') {
    // PNG: 89 50 4E 47
    if (
      bytes.length >= 4 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    ) {
      return true;
    }
    // JPEG: FF D8 FF
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return true;
    }
    // WebP: RIFF....WEBP
    if (matchesAscii(bytes, 0, 'RIFF') && matchesAscii(bytes, 8, 'WEBP')) {
      return true;
    }
    return false;
  }

  // Audio formats
  // WAV: RIFF....WAVE
  if (matchesAscii(bytes, 0, 'RIFF') && matchesAscii(bytes, 8, 'WAVE')) {
    return true;
  }
  // WebM / Matroska: 1A 45 DF A3
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  ) {
    return true;
  }
  // OGG: OggS
  if (matchesAscii(bytes, 0, 'OggS')) {
    return true;
  }
  // MP4 / M4A: ....ftyp
  if (matchesAscii(bytes, 4, 'ftyp')) {
    return true;
  }
  // MP3: ID3 or frame sync FF FB / FF F3 / FF F2
  if (matchesAscii(bytes, 0, 'ID3')) {
    return true;
  }
  if (bytes[0] === 0xff && (bytes[1] === 0xfb || bytes[1] === 0xf3 || bytes[1] === 0xf2)) {
    return true;
  }

  return false;
}

/**
 * Bounded sliding-window per-key rate limiter to prevent abuse and unbounded memory growth.
 */
export class SlidingWindowRateLimiter {
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly maxTrackedKeys: number;
  private readonly buckets = new Map<string, number[]>();

  constructor(maxRequests: number, windowMs: number, maxTrackedKeys = 2048) {
    this.maxRequests = Math.max(1, maxRequests);
    this.windowMs = Math.max(1000, windowMs);
    this.maxTrackedKeys = Math.max(64, maxTrackedKeys);
  }

  check(key: string): {
    allowed: boolean;
    limit: number;
    remaining: number;
    retryAfterSec: number;
  } {
    const now = Date.now();
    const cutoff = now - this.windowMs;
    const normalizedKey = key.trim().slice(0, 96) || 'local';

    let timestamps = this.buckets.get(normalizedKey);
    if (timestamps) {
      // Refresh recency in Map
      this.buckets.delete(normalizedKey);
      let firstValid = 0;
      while (firstValid < timestamps.length && timestamps[firstValid] <= cutoff) {
        firstValid++;
      }
      if (firstValid > 0) {
        timestamps = timestamps.slice(firstValid);
      }
    } else {
      timestamps = [];
      if (this.buckets.size >= this.maxTrackedKeys) {
        const oldestKey = this.buckets.keys().next().value;
        if (oldestKey !== undefined) {
          this.buckets.delete(oldestKey);
        }
      }
    }

    if (timestamps.length >= this.maxRequests) {
      this.buckets.set(normalizedKey, timestamps);
      const oldest = timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
      return {
        allowed: false,
        limit: this.maxRequests,
        remaining: 0,
        retryAfterSec,
      };
    }

    timestamps.push(now);
    this.buckets.set(normalizedKey, timestamps);
    return {
      allowed: true,
      limit: this.maxRequests,
      remaining: Math.max(0, this.maxRequests - timestamps.length),
      retryAfterSec: 0,
    };
  }

  allow(key: string): boolean {
    return this.check(key).allowed;
  }
}

/**
 * Strict CORS origin allowlist for local web dev, Capacitor WebView, and Larch Vercel deployments.
 */
export function isAllowedOrigin(origin: string | null): boolean {
  if (origin === null || origin === '') {
    return true;
  }

  if (origin.trim().toLowerCase() === 'null') {
    return false;
  }

  if (ALLOWED_STATIC_ORIGINS.has(origin)) {
    return true;
  }

  const envVercelUrl = typeof process !== 'undefined' ? process.env?.VERCEL_URL?.trim() : undefined;
  if (envVercelUrl && origin === `https://${envVercelUrl}`) {
    return true;
  }

  const envProdUrl =
    typeof process !== 'undefined' ? process.env?.VERCEL_PROJECT_PRODUCTION_URL?.trim() : undefined;
  if (envProdUrl && origin === `https://${envProdUrl}`) {
    return true;
  }

  const envAllowed = typeof process !== 'undefined' ? process.env?.ALLOWED_ORIGIN : undefined;
  if (envAllowed) {
    const allowedList = envAllowed
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (allowedList.includes(origin)) {
      return true;
    }
  }

  try {
    const parsed = new URL(origin);
    if (
      parsed.protocol === 'https:' &&
      (ALLOWED_VERCEL_EXACT_HOSTS.has(parsed.hostname.toLowerCase()) ||
        VERCEL_PROJECT_PREVIEW_HOST.test(parsed.hostname))
    ) {
      return true;
    }
  } catch {
    return false;
  }

  return false;
}

/**
 * Normalizes IPv6 client addresses to their /64 network prefix so rotating SLAAC/privacy
 * interface identifiers within one subnet share a single rate-limit bucket.
 * Preserves IPv4 addresses and unwraps IPv4-mapped IPv6 forms (dotted, expanded, and hex).
 */
export function normalizeClientIp(rawIp: string): string {
  const trimmed = rawIp.trim().toLowerCase();
  if (!trimmed.includes(':')) {
    return trimmed;
  }

  const withoutZone = trimmed.split('%')[0];
  const parts = withoutZone.split('::');
  if (parts.length > 2) {
    return withoutZone;
  }

  const expandSegmentList = (segmentStr: string, allowIpv4Tail: boolean): number[] | null => {
    if (!segmentStr) return [];
    const segs = segmentStr.split(':');
    const out: number[] = [];
    for (let i = 0; i < segs.length; i += 1) {
      const seg = segs[i];
      if (seg.includes('.')) {
        if (!allowIpv4Tail || i !== segs.length - 1) {
          return null;
        }
        const rawOctets = seg.split('.');
        if (rawOctets.length !== 4 || rawOctets.some((o) => !/^\d{1,3}$/.test(o))) {
          return null;
        }
        const octets = rawOctets.map((o) => Number(o));
        if (octets.some((o) => o < 0 || o > 255)) {
          return null;
        }
        out.push((octets[0] << 8) | octets[1]);
        out.push((octets[2] << 8) | octets[3]);
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(seg)) {
          return null;
        }
        out.push(parseInt(seg, 16));
      }
    }
    return out;
  };

  const left = expandSegmentList(parts[0], parts.length === 1);
  const right = parts.length === 2 ? expandSegmentList(parts[1], true) : [];
  if (!left || !right) {
    return withoutZone;
  }

  const totalGroups = left.length + right.length;
  if (parts.length === 1 && totalGroups !== 8) {
    return withoutZone;
  }
  if (parts.length === 2 && totalGroups >= 8) {
    return withoutZone;
  }

  const fillCount = 8 - totalGroups;
  const fullGroups = [...left, ...Array<number>(fillCount).fill(0), ...right];

  if (
    fullGroups[0] === 0 &&
    fullGroups[1] === 0 &&
    fullGroups[2] === 0 &&
    fullGroups[3] === 0 &&
    fullGroups[4] === 0 &&
    fullGroups[5] === 0xffff
  ) {
    const hi = fullGroups[6];
    const lo = fullGroups[7];
    return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
  }

  return `${fullGroups
    .slice(0, 4)
    .map((group) => group.toString(16))
    .join(':')}::/64`;
}

/**
 * Extracts a clean client IP identifier from incoming request headers.
 * On Vercel (process.env.VERCEL === '1'), trusts ONLY x-vercel-forwarded-for to prevent
 * header spoofing; locally falls back to x-real-ip and x-forwarded-for.
 */
export function extractClientIp(request: Request): string {
  const vercelForwarded = request.headers.get('x-vercel-forwarded-for');
  if (vercelForwarded) {
    const tokens = vercelForwarded
      .split(',')
      .map((part) => part.trim())
      .filter((part) => IP_ADDRESS_PATTERN.test(part));
    if (tokens.length > 0) {
      return normalizeClientIp(tokens[tokens.length - 1]);
    }
  }

  if (typeof process !== 'undefined' && process.env?.VERCEL === '1') {
    return 'unknown';
  }

  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp && IP_ADDRESS_PATTERN.test(realIp)) {
    return normalizeClientIp(realIp);
  }

  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const tokens = forwarded
      .split(',')
      .map((part) => part.trim())
      .filter((part) => IP_ADDRESS_PATTERN.test(part));
    if (tokens.length > 0) {
      return normalizeClientIp(tokens[tokens.length - 1]);
    }
  }

  return 'local';
}
