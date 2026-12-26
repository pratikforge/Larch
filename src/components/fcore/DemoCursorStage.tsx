import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface DemoStageSlide {
  id: string;
  tabLabel: string;
  eyebrow: string;
  headline: string;
  caption: string;
  content: React.ReactNode;
}

export interface DemoCursorStageProps {
  slides: readonly DemoStageSlide[];
  intervalMs?: number;
  windowLabel?: string;
}

export const DemoCursorStage: React.FC<DemoCursorStageProps> = ({
  slides,
  intervalMs = 3100,
  windowLabel = 'Larch Workspace',
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number; visible: boolean }>({
    x: 40,
    y: 72,
    visible: false,
  });
  const [clicking, setClicking] = useState(false);
  const pausedRef = useRef(false);

  const moveCursorToIndex = useCallback((idx: number) => {
    const stage = stageRef.current;
    const btn = tabRefs.current[idx];
    if (!stage || !btn) return;
    const stageRect = stage.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    if (btnRect.width <= 0) return;

    const x = btnRect.left - stageRect.left + btnRect.width * 0.52;
    const y = btnRect.top - stageRect.top + btnRect.height * 0.56;
    setCursorPos({ x, y, visible: true });
    setClicking(false);
    window.setTimeout(() => {
      setClicking(true);
    }, 340);
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || slides.length <= 1 || typeof window === 'undefined') return;
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    let timer: number | null = null;
    let current = 0;

    const start = () => {
      if (timer !== null) return;
      moveCursorToIndex(current);
      timer = window.setInterval(() => {
        if (pausedRef.current) return;
        current = (current + 1) % slides.length;
        setActiveIndex(current);
        moveCursorToIndex(current);
      }, intervalMs);
    };

    const stop = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) start();
          else stop();
        },
        { threshold: 0.25 },
      );
      io.observe(stage);
    } else {
      start();
    }

    return () => {
      stop();
      if (io) io.disconnect();
    };
  }, [intervalMs, moveCursorToIndex, slides.length]);

  const activeSlide = slides[activeIndex] ?? slides[0];

  return (
    <div
      ref={stageRef}
      className="fc-dcs-frame"
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
      }}
    >
      {/* Authentic macOS Chrome (zero fake URL bar per fCore checklist) */}
      <div className="fc-dcs-chrome">
        <div className="fc-dcs-dots" aria-hidden="true">
          <span className="fc-dcs-dot" style={{ backgroundColor: '#FF5F57' }} />
          <span className="fc-dcs-dot" style={{ backgroundColor: '#FEBC2E' }} />
          <span className="fc-dcs-dot" style={{ backgroundColor: '#28C840' }} />
        </div>
        <span className="text-[12px] font-bold tracking-[0.02em] text-[var(--ink-muted)]">
          {windowLabel}
        </span>
        <span className="w-10" aria-hidden="true" />
      </div>

      {/* Guided Coral-Terracotta Cursor */}
      {cursorPos.visible && (
        <div
          aria-hidden="true"
          className={`fc-dcs-cursor ${clicking ? 'is-clicking' : ''}`}
          style={{
            transform: `translate3d(${(cursorPos.x - 4).toFixed(1)}px, ${(cursorPos.y - 3).toFixed(
              1,
            )}px, 0)`,
          }}
        >
          <span className="fc-dcs-cursor-ripple" />
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path
              d="M4 3L19.5 11.5L12.5 13.8L10 20.5L4 3Z"
              fill="#B5382A"
              stroke="#FFFFFF"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}

      {/* Real Application Sidebar + Active Stage */}
      <div className="grid grid-cols-1 md:grid-cols-12">
        <div
          role="tablist"
          aria-label="Guided workflow preview"
          className="flex flex-row gap-1.5 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 md:col-span-4 md:flex-col md:border-r md:border-b-0 md:p-4"
        >
          {slides.map((slide, idx) => {
            const selected = idx === activeIndex;
            return (
              <button
                key={slide.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  pausedRef.current = true;
                  setActiveIndex(idx);
                  moveCursorToIndex(idx);
                }}
                className="flex min-h-[42px] shrink-0 items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-[13px] font-bold transition-colors cursor-pointer"
                style={{
                  backgroundColor: selected ? 'var(--brand-primary)' : 'transparent',
                  color: selected ? '#FFFFFF' : 'var(--ink-primary)',
                }}
              >
                <span>{slide.tabLabel}</span>
                <span
                  className="num-tabular text-[11px] font-extrabold opacity-75"
                  aria-hidden="true"
                >
                  0{idx + 1}
                </span>
              </button>
            );
          })}
        </div>

        <div className="p-5 sm:p-7 md:col-span-8">
          <p className="text-[11.5px] font-extrabold tracking-[0.06em] text-[var(--brand-primary)] uppercase">
            {activeSlide.eyebrow}
          </p>
          <h3 className="font-display mt-1 text-[21px] font-extrabold tracking-[-0.02em] text-[var(--ink-primary)] sm:text-[24px]">
            {activeSlide.headline}
          </h3>
          <p className="mt-1.5 text-[14px] leading-[1.6] text-[var(--ink-muted)]">
            {activeSlide.caption}
          </p>
          <div className="mt-5">{activeSlide.content}</div>
        </div>
      </div>
    </div>
  );
};
