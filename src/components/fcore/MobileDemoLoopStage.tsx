import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  Disc,
  Globe,
  HeartHandshake,
  Mic,
  Pause,
  Play,
  Plus,
  Repeat2,
  Users,
} from 'lucide-react';
import type { MuscleIntensityMap } from '../../contracts/types';
import { MuscleHeatmap } from '../common/MuscleHeatmap';

type SceneId = 'voice' | 'plates' | 'muscles' | 'club';

interface DemoBeat {
  scene: SceneId;
  target: SceneId | 'stage-action';
  clicking: boolean;
  revealed: boolean;
  durationMs: number;
}

const DEMO_TIMELINE: readonly DemoBeat[] = [
  { scene: 'voice', target: 'voice', clicking: false, revealed: false, durationMs: 650 },
  { scene: 'voice', target: 'voice', clicking: true, revealed: false, durationMs: 360 },
  { scene: 'voice', target: 'stage-action', clicking: false, revealed: false, durationMs: 680 },
  { scene: 'voice', target: 'stage-action', clicking: true, revealed: true, durationMs: 1750 },
  { scene: 'voice', target: 'plates', clicking: false, revealed: true, durationMs: 650 },
  { scene: 'plates', target: 'plates', clicking: true, revealed: false, durationMs: 360 },
  { scene: 'plates', target: 'stage-action', clicking: false, revealed: false, durationMs: 680 },
  { scene: 'plates', target: 'stage-action', clicking: true, revealed: true, durationMs: 1750 },
  { scene: 'plates', target: 'muscles', clicking: false, revealed: true, durationMs: 650 },
  { scene: 'muscles', target: 'muscles', clicking: true, revealed: false, durationMs: 360 },
  { scene: 'muscles', target: 'stage-action', clicking: false, revealed: false, durationMs: 680 },
  { scene: 'muscles', target: 'stage-action', clicking: true, revealed: true, durationMs: 1750 },
  { scene: 'muscles', target: 'club', clicking: false, revealed: true, durationMs: 650 },
  { scene: 'club', target: 'club', clicking: true, revealed: false, durationMs: 360 },
  { scene: 'club', target: 'stage-action', clicking: false, revealed: false, durationMs: 680 },
  { scene: 'club', target: 'stage-action', clicking: true, revealed: true, durationMs: 1750 },
];

const SCENES: ReadonlyArray<{
  id: SceneId;
  num: string;
  label: string;
  detail: string;
}> = [
  { id: 'voice', num: '01', label: 'Voice Log', detail: 'Speak Hinglish sets between rests' },
  { id: 'plates', num: '02', label: 'Plates & Swap', detail: 'Per-side barbell math + 1-tap machine swap' },
  { id: 'muscles', num: '03', label: '3-Mode Anatomy', detail: 'Sets, 48h fatigue, and 1RM heatmap' },
  { id: 'club', num: '04', label: '1-Tap Translate', detail: 'Mutual Friends notes in 10 Indian languages' },
];

const FATIGUE_MAP: MuscleIntensityMap = {
  chest: 3,
  back: 1,
  shoulders: 2,
  biceps: 0,
  triceps: 3,
  quads: 1,
  hamstrings: 0,
  glutes: 1,
  calves: 0,
  core: 2,
};

const VOLUME_MAP: MuscleIntensityMap = {
  chest: 2,
  back: 3,
  shoulders: 2,
  biceps: 1,
  triceps: 2,
  quads: 3,
  hamstrings: 2,
  glutes: 2,
  calves: 1,
  core: 2,
};

export const MobileDemoLoopStage: React.FC = () => {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const phoneScreenRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [beatIndex, setBeatIndex] = useState(0);
  const [manualScene, setManualScene] = useState<SceneId | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number }>({ x: 145, y: 260 });

  useEffect(() => {
    const el = frameRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        setInView(entries.some((entry) => entry.isIntersecting));
      },
      { threshold: 0.15 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !inView || isPaused || manualScene !== null) return;

    const currentBeat = DEMO_TIMELINE[beatIndex];
    const timer = window.setTimeout(() => {
      setBeatIndex((prev) => (prev + 1) % DEMO_TIMELINE.length);
    }, currentBeat.durationMs);
    return () => window.clearTimeout(timer);
  }, [inView, isPaused, beatIndex, manualScene]);

  const beat = DEMO_TIMELINE[beatIndex];
  const activeScene = manualScene ?? beat.scene;
  const isRevealed = manualScene !== null ? true : beat.revealed;
  const isClicking = manualScene === null && beat.clicking;

  useEffect(() => {
    if (manualScene !== null) return;
    const measureTarget = () => {
      const screenEl = phoneScreenRef.current;
      if (!screenEl) return;
      const targetEl = screenEl.querySelector<HTMLElement>(
        `[data-phone-target="${beat.target}"]`,
      );
      if (!targetEl) return;
      const sRect = screenEl.getBoundingClientRect();
      const tRect = targetEl.getBoundingClientRect();
      if (sRect.width === 0 || tRect.width === 0) return;
      setCursorPos({
        x: Math.round(tRect.left - sRect.left + tRect.width * 0.55),
        y: Math.round(tRect.top - sRect.top + tRect.height * 0.55),
      });
    };
    const raf = window.requestAnimationFrame(measureTarget);
    return () => window.cancelAnimationFrame(raf);
  }, [beat.target, activeScene, manualScene]);

  return (
    <div
      ref={frameRef}
      className="grid items-center gap-10 rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-6 shadow-[var(--shadow-card)] sm:p-10 lg:grid-cols-12 lg:p-12"
    >
      {/* Left: Commanding Interactive Scene Rail */}
      <div className="space-y-4 lg:col-span-6">
        <div role="tablist" aria-label="Guided workflow preview" className="space-y-3">
          {SCENES.map((item) => {
            const active = activeScene === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setManualScene(item.id)}
                className="flex w-full items-start gap-4 rounded-[18px] border px-5 py-4 text-left transition-all cursor-pointer"
                style={{
                  backgroundColor: active
                    ? 'var(--brand-primary-soft)'
                    : 'var(--bg-surface)',
                  borderColor: active ? 'var(--brand-primary)' : 'var(--border-subtle)',
                }}
              >
                <span
                  className="num-tabular pt-0.5 font-display text-[15px] font-extrabold"
                  style={{ color: active ? 'var(--brand-primary)' : 'var(--ink-muted)' }}
                >
                  {item.num}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-[19px] leading-snug font-extrabold text-[var(--ink-primary)]">
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-[14px] font-medium text-[var(--ink-muted)]">
                    {item.detail}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={() => {
              if (manualScene !== null) {
                setManualScene(null);
                setIsPaused(false);
              } else {
                setIsPaused((prev) => !prev);
              }
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-[13px] font-bold text-[var(--ink-muted)] transition-colors hover:border-[var(--brand-primary)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            {isPaused || manualScene !== null ? <Play size={13} /> : <Pause size={13} />}
            <span>
              {manualScene !== null
                ? 'Resume guided loop'
                : isPaused
                  ? 'Loop paused'
                  : 'Auto-playing mobile clip'}
            </span>
          </button>
        </div>
      </div>

      {/* Right: Exact 19.5:9 Smartphone Showcase Frame */}
      <div className="flex justify-center lg:col-span-6">
        <div
          aria-label="Mobile interactive workflow clip"
          className="relative aspect-[9/19.5] w-[288px] rounded-[44px] bg-[#141414] p-[8px] ring-1 ring-white/15 shadow-[0_28px_68px_rgba(0,0,0,0.42)] sm:w-[306px]"
        >
          <div
            ref={phoneScreenRef}
            className="relative flex h-full w-full flex-col overflow-hidden rounded-[36px] bg-[var(--bg-canvas)]"
          >
            {/* Status Bar + Dynamic Island */}
            <div className="flex items-center justify-between px-4 pt-3 pb-2 text-[10.5px] font-bold text-[var(--ink-muted)]">
              <span className="num-tabular">9:41</span>
              <span className="h-[18px] w-[76px] rounded-[9px] bg-[#000000]" aria-hidden="true" />
              <span>5G</span>
            </div>

            {/* Coordinate-Bound Touch Pointer */}
            {manualScene === null && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-0 z-30 will-change-transform transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{
                  transform: `translate3d(${cursorPos.x - 10}px, ${cursorPos.y - 10}px, 0)`,
                }}
              >
                <div className="relative flex h-5 w-5 items-center justify-center">
                  {isClicking && (
                    <span className="fc-dcs-cursor-ripple !top-1/2 !left-1/2 !opacity-100 animate-ping" />
                  )}
                  <span
                    className={`h-4 w-4 rounded-full border-2 border-white shadow-md transition-transform duration-150 ${
                      isClicking ? 'scale-75' : 'scale-100'
                    }`}
                    style={{ backgroundColor: 'var(--brand-accent)' }}
                  />
                </div>
              </div>
            )}

            {/* Dynamic Phone Screen Body */}
            <div className="flex flex-1 flex-col justify-between px-4 pt-2.5 pb-3">
              {activeScene === 'voice' && (
                <div className="flex flex-1 flex-col gap-3.5">
                  <div className="flex items-baseline justify-between">
                    <span className="font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
                      Active Log
                    </span>
                    <span className="text-[11px] font-extrabold tracking-[0.06em] text-[var(--brand-primary)] uppercase">
                      Saaras · HI/EN
                    </span>
                  </div>

                  <button
                    type="button"
                    data-phone-target="stage-action"
                    onClick={() => setManualScene('voice')}
                    className="flex items-center gap-3 rounded-2xl p-3.5 text-left transition-all cursor-pointer"
                    style={{
                      backgroundColor: isRevealed
                        ? 'var(--brand-primary)'
                        : 'var(--bg-surface-alt)',
                      color: isRevealed ? 'var(--brand-primary-ink)' : 'var(--ink-primary)',
                    }}
                  >
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: isRevealed
                          ? 'rgba(0,0,0,0.16)'
                          : 'var(--brand-primary-soft)',
                        color: isRevealed ? 'var(--brand-primary-ink)' : 'var(--brand-primary)',
                      }}
                    >
                      <Mic size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-extrabold">
                        {isRevealed ? '"Bench 80 kg 3x8..."' : 'Tap to speak sets'}
                      </p>
                      <div className="mt-1.5 flex h-3.5 items-end gap-1">
                        {[35, 85, 55, 95, 65, 90, 45, 75].map((h, i) => (
                          <span
                            key={i}
                            className="w-1 rounded-xs transition-all duration-300"
                            style={{
                              height: `${isRevealed ? h : 25}%`,
                              backgroundColor: isRevealed
                                ? 'var(--brand-primary-ink)'
                                : 'var(--brand-primary)',
                              opacity: isRevealed ? 0.9 : 0.35,
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  </button>

                  <div className="space-y-2 rounded-2xl bg-[var(--bg-surface-alt)] p-3.5">
                    <p className="font-display text-[13.5px] font-extrabold text-[var(--ink-primary)]">
                      Barbell Bench Press
                    </p>
                    {[1, 2, 3].map((setNum) => (
                      <div
                        key={setNum}
                        className="num-tabular flex items-center justify-between rounded-xl px-3 py-2 text-[12px] font-bold transition-all duration-300"
                        style={{
                          backgroundColor: isRevealed
                            ? 'var(--set-checked-bg)'
                            : 'var(--bg-surface)',
                          color: isRevealed ? 'var(--set-checked-ink)' : 'var(--ink-muted)',
                        }}
                      >
                        <span>Set {setNum}</span>
                        <span>{isRevealed ? '80 kg x 8' : '--'}</span>
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[var(--brand-primary-ink)]">
                          {isRevealed && <Check size={10} strokeWidth={3} />}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeScene === 'plates' && (
                <div className="flex flex-1 flex-col gap-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
                      {isRevealed ? 'Incline DB Press' : 'Barbell Bench'}
                    </span>
                    <button
                      type="button"
                      data-phone-target="stage-action"
                      onClick={() => setManualScene('plates')}
                      className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-extrabold transition-colors cursor-pointer"
                      style={{
                        backgroundColor: isRevealed
                          ? 'var(--brand-primary)'
                          : 'var(--brand-primary-soft)',
                        color: isRevealed ? 'var(--brand-primary-ink)' : 'var(--brand-primary)',
                      }}
                    >
                      <Repeat2 size={12} />
                      <span>Swap</span>
                    </button>
                  </div>

                  <div className="rounded-2xl bg-[var(--bg-surface-alt)] p-4">
                    <div className="flex items-center justify-between text-[11.5px] font-bold text-[var(--ink-muted)]">
                      <span className="inline-flex items-center gap-1 text-[var(--ink-primary)]">
                        <Disc size={13} className="text-[var(--brand-primary)]" />
                        80 kg Plates
                      </span>
                      <span className="num-tabular text-[var(--brand-primary)]">20 + 10 / side</span>
                    </div>
                    <div className="mt-5 flex items-center justify-center gap-1">
                      <span className="h-2 w-8 rounded-l-sm bg-[var(--border-subtle)]" />
                      <span
                        className="flex h-16 w-4 items-center justify-center rounded-sm text-[9px] font-extrabold text-white transition-transform duration-300"
                        style={{
                          backgroundColor: '#EA580C',
                          transform: isRevealed ? 'translateX(0)' : 'translateX(-6px)',
                        }}
                      >
                        20
                      </span>
                      <span
                        className="flex h-12 w-3.5 items-center justify-center rounded-sm text-[9px] font-extrabold text-black transition-transform duration-300"
                        style={{
                          backgroundColor: '#F59E0B',
                          transform: isRevealed ? 'translateX(0)' : 'translateX(-10px)',
                        }}
                      >
                        10
                      </span>
                      <span className="h-2.5 w-14 bg-[var(--ink-muted)]/35" />
                      <span
                        className="flex h-12 w-3.5 items-center justify-center rounded-sm text-[9px] font-extrabold text-black transition-transform duration-300"
                        style={{
                          backgroundColor: '#F59E0B',
                          transform: isRevealed ? 'translateX(0)' : 'translateX(10px)',
                        }}
                      >
                        10
                      </span>
                      <span
                        className="flex h-16 w-4 items-center justify-center rounded-sm text-[9px] font-extrabold text-white transition-transform duration-300"
                        style={{
                          backgroundColor: '#EA580C',
                          transform: isRevealed ? 'translateX(0)' : 'translateX(6px)',
                        }}
                      >
                        20
                      </span>
                      <span className="h-2 w-8 rounded-r-sm bg-[var(--border-subtle)]" />
                    </div>
                  </div>

                  <div className="num-tabular flex items-center justify-between rounded-xl bg-[var(--brand-primary-soft)] px-3.5 py-2.5 text-[11.5px] font-extrabold text-[var(--brand-primary)]">
                    <span>PREV 77.5 x 8</span>
                    <span>+2.5 kg ready</span>
                  </div>
                </div>
              )}

              {activeScene === 'muscles' && (
                <div className="flex flex-1 flex-col items-center justify-between">
                  <div className="flex w-full items-center justify-between">
                    <span className="font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
                      MuscleMap
                    </span>
                    <button
                      type="button"
                      data-phone-target="stage-action"
                      onClick={() => setManualScene('muscles')}
                      className="rounded-md px-2.5 py-1 text-[11px] font-extrabold transition-colors cursor-pointer"
                      style={{
                        backgroundColor: isRevealed
                          ? 'var(--brand-accent)'
                          : 'var(--brand-primary-soft)',
                        color: isRevealed ? 'var(--brand-accent-ink)' : 'var(--brand-primary)',
                      }}
                    >
                      {isRevealed ? 'Fatigue (48h)' : 'Sets (Volume)'}
                    </button>
                  </div>

                  <div className="my-auto flex flex-col items-center">
                    <MuscleHeatmap
                      mode={isRevealed ? 'fatigue' : 'volume'}
                      intensity={isRevealed ? FATIGUE_MAP : VOLUME_MAP}
                      compact
                    />
                  </div>

                  <div className="grid w-full grid-cols-2 gap-2 text-center text-[11px] font-bold">
                    <div className="rounded-xl bg-[var(--bg-surface-alt)] py-2.5 text-[var(--ink-primary)]">
                      {isRevealed ? 'Chest · 14h' : 'Chest · 12 sets'}
                    </div>
                    <div className="rounded-xl bg-[var(--bg-surface-alt)] py-2.5 text-[var(--brand-primary)]">
                      {isRevealed ? 'Legs · Fresh' : 'Quads · 11 sets'}
                    </div>
                  </div>
                </div>
              )}

              {activeScene === 'club' && (
                <div className="flex flex-1 flex-col gap-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
                      Mutual Club
                    </span>
                    <button
                      type="button"
                      data-phone-target="stage-action"
                      onClick={() => setManualScene('club')}
                      className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-extrabold transition-colors cursor-pointer"
                      style={{
                        backgroundColor: isRevealed
                          ? 'var(--brand-primary)'
                          : 'var(--brand-primary-soft)',
                        color: isRevealed ? 'var(--brand-primary-ink)' : 'var(--brand-primary)',
                      }}
                    >
                      <Globe size={11} />
                      <span>{isRevealed ? 'हिन्दी' : 'Translate'}</span>
                    </button>
                  </div>

                  <div className="rounded-2xl bg-[var(--bg-surface-alt)] p-4">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[11px] font-extrabold text-[var(--brand-primary-ink)]">
                        AR
                      </span>
                      <div>
                        <p className="text-[12.5px] font-extrabold text-[var(--ink-primary)]">
                          Aarav · #18
                        </p>
                        <p className="text-[10.5px] font-semibold text-[var(--ink-muted)]">
                          Demo note · Private kg
                        </p>
                      </div>
                    </div>
                    <p className="mt-3 text-[13px] leading-[1.55] font-semibold text-[var(--ink-primary)]">
                      {isRevealed
                        ? '"75 kg sled push steady rakha. Tuesday ke baad legs heavy the, phir bhi show up kiya."'
                        : '"Kept sled push steady. Heavy legs after Tuesday, still showed up."'}
                    </p>
                    <div className="mt-3.5 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5 text-[11px] font-bold text-[var(--brand-primary)]">
                      <span className="inline-flex items-center gap-1">
                        <HeartHandshake size={13} />
                        {isRevealed ? '4 respect' : '3 respect'}
                      </span>
                      <span>Mayura AI</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Real Mobile Bottom Tab Bar inside the Phone */}
            <div className="grid grid-cols-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-2 pt-2 pb-1">
              {(
                [
                  { id: 'voice', label: 'Log', Icon: Mic },
                  { id: 'plates', label: 'Sets', Icon: Plus },
                  { id: 'muscles', label: 'Stats', Icon: BarChart3 },
                  { id: 'club', label: 'Club', Icon: Users },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = activeScene === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-phone-target={id}
                    onClick={() => setManualScene(id)}
                    className="flex flex-col items-center gap-0.5 py-1 text-[10px] font-extrabold cursor-pointer"
                    style={{
                      color: active ? 'var(--brand-primary)' : 'var(--ink-muted)',
                    }}
                  >
                    <Icon size={15} strokeWidth={active ? 2.5 : 2} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Home Indicator */}
            <div className="flex justify-center bg-[var(--bg-surface-alt)] pb-2">
              <span className="h-[4px] w-24 rounded-[2px] bg-[var(--ink-muted)]/35" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
