import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  variant?: 'sheet' | 'center' | 'full';
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

let openModalCount = 0;
let savedBodyOverflow: string | null = null;

export const ModalShell: React.FC<ModalShellProps> = ({
  title,
  subtitle,
  onClose,
  children,
  variant = 'sheet',
}) => {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();

    if (typeof document !== 'undefined' && document.body) {
      if (openModalCount === 0) {
        savedBodyOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
      }
      openModalCount += 1;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        ).filter((el) => el.offsetParent !== null || el === document.activeElement);

        if (focusables.length === 0) {
          event.preventDefault();
          dialogRef.current.focus();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (event.shiftKey) {
          if (
            !active ||
            active === first ||
            active === dialogRef.current ||
            !dialogRef.current.contains(active)
          ) {
            event.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !dialogRef.current.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (typeof document !== 'undefined' && document.body) {
        openModalCount = Math.max(0, openModalCount - 1);
        if (openModalCount === 0) {
          document.body.style.overflow = savedBodyOverflow ?? '';
          savedBodyOverflow = null;
        }
      }
      previouslyFocused?.focus?.();
    };
  }, []);

  const alignmentClass =
    variant === 'center'
      ? 'items-center justify-center p-3'
      : variant === 'full'
        ? 'items-stretch justify-center p-0'
        : 'items-end justify-center p-0 sm:p-2';

  const containerClass =
    variant === 'center'
      ? 'w-full max-w-[420px] max-h-[86dvh] rounded-[24px]'
      : variant === 'full'
        ? 'w-full h-full max-h-[100dvh] rounded-none'
        : 'w-full max-w-[520px] max-h-[90dvh] rounded-t-[24px] sm:rounded-[24px]';

  return (
    <div
      className={`fixed inset-0 z-50 flex ${alignmentClass}`}
      style={{ backgroundColor: 'rgba(26, 25, 24, 0.36)', backdropFilter: 'blur(4px)' }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`larch-sheet-enter flex flex-col overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] outline-none ${containerClass}`}
        style={{ boxShadow: 'var(--shadow-float)' }}
      >
        {/* Dedicated non-overlapping header row */}
        <header className="flex min-h-[56px] shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 py-2.5">
          <div className="min-w-0 flex-1">
            <h2
              id={titleId}
              className="truncate font-display text-[17px] leading-snug font-bold tracking-[-0.02em] text-[var(--ink-primary)]"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="truncate text-[12px] font-semibold text-[var(--ink-muted)]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="larch-flow-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
          >
            <X size={20} strokeWidth={2.2} />
          </button>
        </header>

        {/* Scrollable body content */}
        <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>
      </div>
    </div>
  );
};
