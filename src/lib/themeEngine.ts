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

/**
 * Fetches OTA seasonal theme manifest with a strict 3s timeout and lightweight structural validation.
 * Falls back cleanly to the bundled DEFAULT_THEME_MANIFEST on error or offline mode.
 */
export async function loadOtaThemeManifest(): Promise<OtaThemeManifest> {
  if (typeof fetch !== 'function') {
    return DEFAULT_THEME_MANIFEST;
  }

  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const url = env?.VITE_OTA_THEME_URL?.trim() || '/themes/themes.json';
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      return DEFAULT_THEME_MANIFEST;
    }

    const raw: unknown = await response.json();
    return isValidThemeManifest(raw) ? raw : DEFAULT_THEME_MANIFEST;
  } catch {
    return DEFAULT_THEME_MANIFEST;
  } finally {
    clearTimeout(timeoutId);
  }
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
