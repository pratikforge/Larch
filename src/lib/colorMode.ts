import { useEffect, useState } from 'react';

export type ColorMode = 'light' | 'dark';

const STORAGE_KEY = 'larch-color-mode';
const CUSTOM_EVENT = 'larch:color-mode-change';

export const DARK_GOLDEN_LARCH_TOKENS: Record<string, string> = {
  '--bg-canvas': '#0E0C09',
  '--bg-surface': '#171410',
  '--bg-surface-alt': '#201C16',
  '--border-subtle': '#332C22',
  '--ink-primary': '#F7F3EA',
  '--ink-muted': '#AEA493',
  '--brand-primary': '#E5A932',
  '--brand-primary-ink': '#181510',
  '--brand-primary-soft': '#2C2314',
  '--brand-accent': '#E87454',
  '--brand-accent-ink': '#181510',
  '--brand-accent-soft': '#311D18',
  '--hold-wave-bg': '#090806',
  '--path-track': '#383024',
  '--cta-disabled-bg': '#26211A',
  '--cta-disabled-ink': '#8A8070',
  '--desktop-backdrop': '#090806',
};

export function readColorMode(): ColorMode {
  if (typeof document !== 'undefined') {
    if (document.documentElement.dataset.colorMode === 'dark') return 'dark';
    if (document.documentElement.classList.contains('dark')) return 'dark';
  }
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'dark') return 'dark';
    } catch {
      // Ignore storage restrictions
    }
  }
  return 'light';
}

export function applyColorMode(mode: ColorMode): void {
  if (typeof document === 'undefined' || !document.documentElement) return;
  const root = document.documentElement;
  root.dataset.colorMode = mode;
  root.classList.toggle('dark', mode === 'dark');

  if (mode === 'dark') {
    for (const [k, v] of Object.entries(DARK_GOLDEN_LARCH_TOKENS)) {
      root.style.setProperty(k, v);
    }
  } else {
    for (const k of Object.keys(DARK_GOLDEN_LARCH_TOKENS)) {
      root.style.removeProperty(k);
    }
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Ignore storage restrictions
  }

  window.dispatchEvent(new CustomEvent<ColorMode>(CUSTOM_EVENT, { detail: mode }));
}

export function useColorMode(): [ColorMode, (next: ColorMode) => void, () => void] {
  const [mode, setModeState] = useState<ColorMode>(() => readColorMode());

  useEffect(() => {
    const initial = readColorMode();
    setModeState(initial);
    if (initial === 'dark') {
      applyColorMode('dark');
    }

    const onCustom = (ev: Event) => {
      const next = (ev as CustomEvent<ColorMode>).detail;
      if (next === 'light' || next === 'dark') {
        setModeState(next);
      }
    };

    const onStorage = (ev: StorageEvent) => {
      if (ev.key === STORAGE_KEY && (ev.newValue === 'light' || ev.newValue === 'dark')) {
        applyColorMode(ev.newValue);
        setModeState(ev.newValue);
      }
    };

    const onMessage = (ev: MessageEvent) => {
      if (
        ev.origin === window.location.origin &&
        ev.data &&
        typeof ev.data === 'object' &&
        ev.data.type === 'larch:color-mode' &&
        (ev.data.mode === 'light' || ev.data.mode === 'dark')
      ) {
        applyColorMode(ev.data.mode);
        setModeState(ev.data.mode);
      }
    };

    window.addEventListener(CUSTOM_EVENT, onCustom);
    window.addEventListener('storage', onStorage);
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener(CUSTOM_EVENT, onCustom);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('message', onMessage);
    };
  }, []);

  const setMode = (next: ColorMode) => {
    applyColorMode(next);
    setModeState(next);
    // Sync embedded /demo iframes immediately in real time
    if (typeof document !== 'undefined') {
      document.querySelectorAll('iframe').forEach((frame) => {
        try {
          frame.contentWindow?.postMessage(
            { type: 'larch:color-mode', mode: next },
            window.location.origin,
          );
        } catch {
          // Ignore cross-origin frames
        }
      });
    }
  };

  const toggle = () => setMode(mode === 'dark' ? 'light' : 'dark');
  return [mode, setMode, toggle];
}
