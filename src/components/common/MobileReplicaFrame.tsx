import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, BatteryFull, Signal, Wifi } from 'lucide-react';
import { LarchLogo } from './LarchLogo';
import { ThemeToggle } from '../fcore/ThemeToggle';

export interface MobileReplicaFrameProps {
  mode: 'demo' | 'app';
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

const CHASSIS_W = 413;
const CHASSIS_H = 872;
const SCREEN_W = 393;
const SCREEN_H = 852;

export const MobileReplicaFrame: React.FC<MobileReplicaFrameProps> = ({
  mode,
  onNavigate,
  children,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );
  const [scale, setScale] = useState(0.88);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const syncViewport = () => setIsMobileViewport(mq.matches);
    syncViewport();
    mq.addEventListener('change', syncViewport);
    return () => mq.removeEventListener('change', syncViewport);
  }, []);

  useEffect(() => {
    if (isMobileViewport || typeof window === 'undefined') return;
    const el = stageRef.current;
    if (!el) return;

    const computeScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const availW = Math.max(240, rect.width - 24);
      const availH = Math.max(420, rect.height - 16);
      const next = Math.min(1, availH / CHASSIS_H, availW / CHASSIS_W);
      setScale(Math.max(0.45, Number(next.toFixed(4))));
    };

    computeScale();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(computeScale);
      ro.observe(el);
    }
    window.addEventListener('resize', computeScale);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', computeScale);
    };
  }, [isMobileViewport]);

  if (isMobileViewport) {
    return <>{children}</>;
  }

  const scaledW = Math.round(CHASSIS_W * scale);
  const scaledH = Math.round(CHASSIS_H * scale);

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-[var(--desktop-backdrop)] text-[var(--ink-primary)] transition-colors duration-200">
      {/* Minimal Unobtrusive Top Utility Bar (No Desktop App View or Sidebar) */}
      <header className="flex h-14 shrink-0 items-center justify-between px-5 sm:px-7">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13.5px] font-bold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface-alt)] cursor-pointer"
        >
          <ArrowLeft size={16} className="text-[var(--brand-primary)]" />
          <LarchLogo size={28} showWordmark={true} />
        </button>

        <p className="hidden text-[12px] font-bold tracking-[0.08em] text-[var(--ink-muted)] uppercase md:block">
          {mode === 'demo' ? 'Interactive Mobile Replica · 19.5:9' : 'Fresh Onboarding · 19.5:9'}
        </p>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate(mode === 'demo' ? '/app' : '/demo')}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 py-1.5 text-[12.5px] font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--brand-primary)] cursor-pointer"
          >
            {mode === 'demo' ? 'Start Fresh' : 'Seeded Demo'}
          </button>
          <ThemeToggle />
        </div>
      </header>

      {/* Full-Window Centered 19.5:9 Smartphone Replica Stage */}
      <div
        ref={stageRef}
        className="flex min-h-0 flex-1 items-center justify-center overflow-hidden px-4 pb-3"
      >
        <div
          className="relative shrink-0"
          style={{ width: `${scaledW}px`, height: `${scaledH}px` }}
        >
          <div
            aria-label="Larch mobile phone replica"
            className="relative rounded-[52px] bg-[#141414] p-[10px] ring-1 ring-white/15 shadow-[0_32px_84px_rgba(0,0,0,0.58)]"
            style={{
              width: `${CHASSIS_W}px`,
              height: `${CHASSIS_H}px`,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
          >
            {/* Subtle Physical Hardware Side Buttons */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-[154px] -left-[3px] h-11 w-[3px] rounded-l-sm bg-[#2a2a2a]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-[210px] -left-[3px] h-11 w-[3px] rounded-l-sm bg-[#2a2a2a]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-[178px] -right-[3px] h-16 w-[3px] rounded-r-sm bg-[#2a2a2a]"
            />

            {/* Exact 393 x 852 (19.5:9) Inner Mobile Viewport */}
            <div
              className="relative flex flex-col overflow-hidden rounded-[42px] bg-[var(--bg-canvas)]"
              style={{
                width: `${SCREEN_W}px`,
                height: `${SCREEN_H}px`,
              }}
            >
              {/* Authentic Mobile Status Bar + Dynamic Island */}
              <div className="flex h-[36px] shrink-0 items-center justify-between bg-[var(--bg-canvas)] px-6 text-[12px] font-bold text-[var(--ink-primary)] select-none">
                <span className="num-tabular tracking-tight">9:41</span>
                <span
                  aria-hidden="true"
                  className="h-[22px] w-[104px] rounded-[11px] bg-[#000000]"
                />
                <span className="inline-flex items-center gap-1.5 text-[var(--ink-primary)]">
                  <Signal size={13} strokeWidth={2.4} />
                  <Wifi size={13} strokeWidth={2.4} />
                  <BatteryFull size={15} strokeWidth={2.2} />
                </span>
              </div>

              {/* Real Mobile App Viewport (translateZ traps fixed sheets & atmosphere cleanly inside screen) */}
              <div
                className="larch-replica-screen relative min-h-0 flex-1 overflow-hidden"
                style={{ transform: 'translateZ(0)' }}
              >
                {children}
              </div>

              {/* Authentic Bottom Home Indicator */}
              <div className="flex h-[18px] shrink-0 items-center justify-center bg-[var(--bg-surface-alt)] select-none">
                <span
                  aria-hidden="true"
                  className="h-[4px] w-[124px] rounded-[2px] bg-[var(--ink-muted)]/35"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
