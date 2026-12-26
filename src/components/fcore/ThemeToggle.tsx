import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useColorMode } from '../../lib/colorMode';

export interface ThemeToggleProps {
  compact?: boolean;
  onDark?: boolean;
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  compact = false,
  onDark = false,
  className = '',
}) => {
  const [mode, setMode, toggle] = useColorMode();

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label={`Switch to ${mode === 'dark' ? 'light' : 'dark'} mode`}
        title={`Switch to ${mode === 'dark' ? 'light' : 'dark'} mode`}
        className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors cursor-pointer ${
          onDark
            ? 'border-white/20 bg-white/10 text-[#FAF8F4] backdrop-blur-md hover:border-[#F59E0B]'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--ink-primary)] hover:border-[var(--brand-primary)]'
        } ${className}`.trim()}
      >
        {mode === 'dark' ? (
          <Sun size={16} strokeWidth={2.2} className={onDark ? 'text-[#F59E0B]' : 'text-[var(--brand-primary)]'} />
        ) : (
          <Moon size={16} strokeWidth={2.2} className={onDark ? 'text-[#F59E0B]' : 'text-[var(--brand-primary)]'} />
        )}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Color mode"
      className={`inline-flex items-center rounded-full border p-0.5 transition-colors ${
        onDark
          ? 'border-white/20 bg-black/35 backdrop-blur-md'
          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
      } ${className}`.trim()}
    >
      <button
        type="button"
        onClick={() => setMode('light')}
        aria-pressed={mode === 'light'}
        aria-label="Light mode"
        className="inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[11.5px] font-bold transition-colors cursor-pointer"
        style={{
          backgroundColor:
            mode === 'light'
              ? onDark
                ? 'rgba(255,255,255,0.16)'
                : 'var(--bg-surface-alt)'
              : 'transparent',
          color:
            mode === 'light'
              ? onDark
                ? '#FAF8F4'
                : 'var(--brand-primary)'
              : onDark
                ? 'rgba(250,248,244,0.62)'
                : 'var(--ink-muted)',
          boxShadow: mode === 'light' && !onDark ? 'var(--shadow-card)' : 'none',
        }}
      >
        <Sun size={13} strokeWidth={2.3} />
        <span>Light</span>
      </button>
      <button
        type="button"
        onClick={() => setMode('dark')}
        aria-pressed={mode === 'dark'}
        aria-label="Dark mode"
        className="inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[11.5px] font-bold transition-colors cursor-pointer"
        style={{
          backgroundColor:
            mode === 'dark'
              ? onDark
                ? 'rgba(255,255,255,0.16)'
                : 'var(--bg-surface-alt)'
              : 'transparent',
          color:
            mode === 'dark'
              ? onDark
                ? '#F59E0B'
                : 'var(--brand-primary)'
              : onDark
                ? 'rgba(250,248,244,0.62)'
                : 'var(--ink-muted)',
          boxShadow: mode === 'dark' && !onDark ? 'var(--shadow-card)' : 'none',
        }}
      >
        <Moon size={13} strokeWidth={2.3} />
        <span>Dark</span>
      </button>
    </div>
  );
};
