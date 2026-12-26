import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useColorMode } from '../../lib/colorMode';

export interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ compact = false, className = '' }) => {
  const [mode, setMode, toggle] = useColorMode();

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label={`Switch to ${mode === 'dark' ? 'light' : 'dark'} mode`}
        title={`Switch to ${mode === 'dark' ? 'light' : 'dark'} mode`}
        className={`inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--ink-primary)] transition-colors hover:border-[var(--brand-primary)] cursor-pointer ${className}`.trim()}
      >
        {mode === 'dark' ? (
          <Sun size={16} strokeWidth={2.2} className="text-[var(--brand-primary)]" />
        ) : (
          <Moon size={16} strokeWidth={2.2} className="text-[var(--brand-primary)]" />
        )}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Color mode"
      className={`inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 ${className}`.trim()}
    >
      <button
        type="button"
        onClick={() => setMode('light')}
        aria-pressed={mode === 'light'}
        aria-label="Light mode"
        className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-bold transition-colors cursor-pointer"
        style={{
          backgroundColor: mode === 'light' ? 'var(--bg-surface-alt)' : 'transparent',
          color: mode === 'light' ? 'var(--brand-primary)' : 'var(--ink-muted)',
          boxShadow: mode === 'light' ? 'var(--shadow-card)' : 'none',
        }}
      >
        <Sun size={14} strokeWidth={2.3} />
        <span>Light</span>
      </button>
      <button
        type="button"
        onClick={() => setMode('dark')}
        aria-pressed={mode === 'dark'}
        aria-label="Dark mode"
        className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-bold transition-colors cursor-pointer"
        style={{
          backgroundColor: mode === 'dark' ? 'var(--bg-surface-alt)' : 'transparent',
          color: mode === 'dark' ? 'var(--brand-primary)' : 'var(--ink-muted)',
          boxShadow: mode === 'dark' ? 'var(--shadow-card)' : 'none',
        }}
      >
        <Moon size={14} strokeWidth={2.3} />
        <span>Dark</span>
      </button>
    </div>
  );
};
