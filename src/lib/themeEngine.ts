import themesJson from '../../public/themes/themes.json';
import { DARK_GOLDEN_LARCH_TOKENS, readColorMode } from './colorMode';
import type {
  OtaThemeDefinition,
  OtaThemeManifest,
  SeasonThemeId,
} from '../contracts/types';

const REQUIRED_THEMES: readonly SeasonThemeId[] = [
  'winter_christmas',
  'spring',
  'summer',
  'autumn',
  'festive',
];

const REQUIRED_TOKEN_KEYS = [
  '--bg-canvas',
  '--bg-surface',
  '--bg-surface-alt',
  '--border-subtle',
  '--ink-primary',
  '--ink-muted',
  '--brand-primary',
  '--brand-primary-ink',
  '--brand-primary-soft',
  '--brand-accent',
  '--brand-accent-ink',
  '--brand-accent-soft',
  '--hold-wave-bg',
  '--path-track',
  '--cta-disabled-bg',
  '--cta-disabled-ink',
  '--desktop-backdrop',
] as const;

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

function isValidThemeManifest(raw: unknown): raw is OtaThemeManifest {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.schemaVersion !== 'string' || typeof obj.defaultThemeId !== 'string') return false;
  if (!REQUIRED_THEMES.includes(obj.defaultThemeId as SeasonThemeId)) return false;
  if (!obj.themes || typeof obj.themes !== 'object') return false;
  const themes = obj.themes as Record<string, unknown>;
  for (const id of REQUIRED_THEMES) {
    const def = themes[id];
    if (!def || typeof def !== 'object') return false;
    const tObj = def as Record<string, unknown>;
    if (typeof tObj.label !== 'string' || !tObj.tokens || typeof tObj.tokens !== 'object') {
      return false;
    }
    const tokens = tObj.tokens as Record<string, unknown>;
    for (const tokenKey of REQUIRED_TOKEN_KEYS) {
      const value = tokens[tokenKey];
      if (typeof value !== 'string' || !HEX_COLOR.test(value)) {
        return false;
      }
    }
  }
  return true;
}

export const DEFAULT_THEME_MANIFEST: OtaThemeManifest = themesJson as OtaThemeManifest;

const OTA_CACHE_KEY = 'larch_ota_theme_manifest_v1';
let memoryManifest: OtaThemeManifest | null = null;
let backgroundRefreshScheduled = false;

function isEmbedContext(explicitEmbed?: boolean): boolean {
  if (explicitEmbed) return true;
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('embed') === '1';
  } catch {
    return false;
  }
}

function resolveSafeOtaThemeUrl(): string {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const raw = env?.VITE_OTA_THEME_URL?.trim();
  if (!raw) return '/themes/themes.json';
  if (raw.startsWith('/') && !raw.startsWith('//')) {
    return raw;
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Reject non-https or malformed URLs
  }
  return '/themes/themes.json';
}

function readCachedManifest(): OtaThemeManifest | null {
  if (memoryManifest) return memoryManifest;
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(OTA_CACHE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (isValidThemeManifest(parsed)) {
      memoryManifest = parsed;
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function writeCachedManifest(manifest: OtaThemeManifest): void {
  memoryManifest = manifest;
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(OTA_CACHE_KEY, JSON.stringify(manifest));
  } catch {
    // Ignore storage quota or private-mode restrictions; memoryManifest retains it
  }
}

async function fetchOtaThemeManifestNetwork(url: string): Promise<OtaThemeManifest | null> {
  if (typeof fetch !== 'function') return null;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const raw: unknown = await response.json();
    if (!isValidThemeManifest(raw)) return null;
    writeCachedManifest(raw);
    return raw;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Resolves the OTA seasonal theme manifest with zero render-blocking network latency.
 * - Skips /themes/themes.json network fetch completely in ?embed=1 mode.
 * - Returns sessionStorage cache immediately when warm.
 * - Defers non-embed OTA refresh via requestIdleCallback and validates VITE_OTA_THEME_URL
 *   strictly to relative '/' paths or 'https:' URLs.
 */
export async function loadOtaThemeManifest(opts?: {
  isEmbed?: boolean;
}): Promise<OtaThemeManifest> {
  if (isEmbedContext(opts?.isEmbed)) {
    return DEFAULT_THEME_MANIFEST;
  }

  const cached = readCachedManifest();
  if (cached) {
    return cached;
  }

  if (typeof window !== 'undefined' && typeof fetch === 'function' && !backgroundRefreshScheduled) {
    backgroundRefreshScheduled = true;
    const url = resolveSafeOtaThemeUrl();
    const runRefresh = () => {
      void fetchOtaThemeManifestNetwork(url);
    };
    const ric = (
      window as unknown as {
        requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number;
      }
    ).requestIdleCallback;
    if (typeof ric === 'function') {
      ric(runRefresh, { timeout: 2500 });
    } else {
      window.setTimeout(runRefresh, 400);
    }
  }

  return DEFAULT_THEME_MANIFEST;
}

export function getThemeById(
  themeId: SeasonThemeId,
  manifest: OtaThemeManifest = DEFAULT_THEME_MANIFEST,
): OtaThemeDefinition {
  return manifest.themes[themeId] ?? manifest.themes[manifest.defaultThemeId];
}

export function applyThemeTokens(
  themeId: SeasonThemeId,
  manifest: OtaThemeManifest = DEFAULT_THEME_MANIFEST,
): OtaThemeDefinition {
  const theme = getThemeById(themeId, manifest);

  if (typeof document !== 'undefined' && document.documentElement) {
    const root = document.documentElement;
    const isDark = readColorMode() === 'dark';
    for (const tokenKey of REQUIRED_TOKEN_KEYS) {
      const tokenValue = isDark
        ? DARK_GOLDEN_LARCH_TOKENS[tokenKey] ?? theme.tokens[tokenKey]
        : theme.tokens[tokenKey];
      if (typeof tokenValue === 'string' && HEX_COLOR.test(tokenValue)) {
        root.style.setProperty(tokenKey, tokenValue);
      }
    }
    root.dataset.theme = theme.id;
  }

  return theme;
}
