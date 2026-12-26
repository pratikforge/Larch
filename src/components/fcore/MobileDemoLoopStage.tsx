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
  tag: string;
}> = [
  { id: 'voice', num: '01', label: 'Voice Log', tag: 'Saaras + 105B' },
  { id: 'plates', num: '02', label: 'Plates & Swap', tag: '1,326 Exercises' },
  { id: 'muscles', num: '03', label: '3-Mode Anatomy', tag: 'Sets · Fatigue · 1RM' },
  { id: 'club', num: '04', label: '1-Tap Translate', tag: 'Mayura · 10 Languages' },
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
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number }>({ x: 136, y: 240 });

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
    <div ref={frameRef} className="grid items-center gap-8 py-2 lg:grid-cols-12">
      {/* Left: Crisp Scene Switcher (Zero verbose AI copy) */}
      <div className="space-y-3 lg:col-span-5">
        <div role="tablist" aria-label="Guided workflow preview" className="space-y-2">
          {SCENES.map((item) => {
            const active = activeScene === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setManualScene(item.id)}
                className="flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-left transition-all cursor-pointer"
                style={{
                  backgroundColor: active
                    ? 'var(--brand-primary-soft)'
                    : 'var(--bg-surface-alt)',
                  borderColor: active ? 'var(--brand-primary)' : 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="num-tabular text-[12px] font-extrabold"
                    style={{ color: active ? 'var(--brand-primary)' : 'var(--ink-muted)' }}
                  >
                    {item.num}
                  </span>
                  <span className="font-display text-[15.5px] font-extrabold text-[var(--ink-primary)]">
                    {item.label}
                  </span>
                </div>
                <span className="text-[11.5px] font-bold text-[var(--ink-muted)]">{item.tag}</span>
              </button>
            );
          })}
        </div>

        <div className="pt-1">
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
            className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-surface)] px-3.5 py-1.5 text-[12px] font-bold text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)] cursor-pointer"
          >
            {isPaused || manualScene !== null ? <Play size={12} /> : <Pause size={12} />}
            <span>
              {manualScene !== null
                ? 'Resume loop'
                : isPaused
                  ? 'Paused'
                  : 'Auto-playing mobile clip'}
            </span>
          </button>
        </div>
      </div>

      {/* Right: Exact 19.5:9 Smartphone Showcase Frame (flat internal surfaces, zero box-in-box) */}
      <div className="flex justify-center lg:col-span-7">
        <div
          aria-label="Mobile interactive workflow clip"
          className="relative aspect-[9/19.5] w-[268px] rounded-[42px] bg-[#1C1812] p-[7px] shadow-[0_24px_60px_rgba(24,21,16,0.24)] sm:w-[280px]"
        >
          <div
            ref={phoneScreenRef}
            className="relative flex h-full w-full flex-col overflow-hidden rounded-[35px] bg-[var(--bg-canvas)]"
          >
            {/* Status Bar + Dynamic Island */}
            <div className="flex items-center justify-between px-4 pt-2.5 pb-2 text-[10.5px] font-bold text-[var(--ink-muted)]">
              <span className="num-tabular">9:41</span>
              <span className="h-[18px] w-[74px] rounded-full bg-[#0E0C09]" aria-hidden="true" />
              <span>5G</span>
            </div>

            {/* Streamly-style Coordinate-Bound Touch Pointer */}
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
            <div className="flex flex-1 flex-col justify-between px-3.5 pt-2 pb-2">
              {activeScene === 'voice' && (
                <div className="flex flex-1 flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-[15px] font-extrabold text-[var(--ink-primary)]">
                      Active Log
                    </span>
                    <span className="rounded-full bg-[var(--brand-primary-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--brand-primary)]">
                      Saaras · HI/EN
                    </span>
                  </div>

                  <button
                    type="button"
                    data-phone-target="stage-action"
                    onClick={() => setManualScene('voice')}
                    className="flex items-center gap-3 rounded-2xl p-3 text-left transition-all cursor-pointer"
                    style={{
                      backgroundColor: isRevealed
                        ? 'var(--brand-primary)'
                        : 'var(--bg-surface-alt)',
                      color: isRevealed ? 'var(--brand-primary-ink)' : 'var(--ink-primary)',
                    }}
                  >
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: isRevealed
                          ? 'rgba(255,255,255,0.22)'
                          : 'var(--brand-primary-soft)',
                        color: isRevealed ? 'var(--brand-primary-ink)' : 'var(--brand-primary)',
                      }}
                    >
                      <Mic size={17} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11.5px] font-extrabold">
                        {isRevealed ? '"Bench 80 kg 3x8..."' : 'Tap to speak sets'}
                      </p>
                      <div className="mt-1.5 flex h-3 items-end gap-1">
                        {[35, 85, 55, 95, 65, 90, 45, 75].map((h, i) => (
                          <span
                            key={i}
                            className="w-1 rounded-full transition-all duration-300"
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

                  <div className="space-y-1.5 rounded-2xl bg-[var(--bg-surface-alt)] p-3">
                    <p className="font-display text-[13px] font-extrabold text-[var(--ink-primary)]">
                      Barbell Bench Press
                    </p>
                    {[1, 2, 3].map((setNum) => (
                      <div
                        key={setNum}
                        className="num-tabular flex items-center justify-between rounded-xl px-2.5 py-2 text-[11.5px] font-bold transition-all duration-300"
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
                <div className="flex flex-1 flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-[15px] font-extrabold text-[var(--ink-primary)]">
                      {isRevealed ? 'Incline DB Press' : 'Barbell Bench'}
                    </span>
                    <button
                      type="button"
                      data-phone-target="stage-action"
                      onClick={() => setManualScene('plates')}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold transition-colors cursor-pointer"
                      style={{
                        backgroundColor: isRevealed
                          ? 'var(--brand-primary)'
                          : 'var(--brand-primary-soft)',
                        color: isRevealed ? 'var(--brand-primary-ink)' : 'var(--brand-primary)',
                      }}
                    >
                      <Repeat2 size={11} />
                      <span>Swap</span>
                    </button>
                  </div>

                  <div className="rounded-2xl bg-[var(--bg-surface-alt)] p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-[var(--ink-muted)]">
                      <span className="inline-flex items-center gap-1 text-[var(--ink-primary)]">
                        <Disc size={12} className="text-[var(--brand-primary)]" />
                        80 kg Plates
                      </span>
                      <span className="num-tabular text-[var(--brand-primary)]">20 + 10 / side</span>
                    </div>
                    <div className="mt-4 flex items-center justify-center gap-1">
                      <span className="h-2 w-8 rounded-l-full bg-[var(--border-subtle)]" />
                      <span
                        className="flex h-16 w-4 items-center justify-center rounded-sm text-[9px] font-extrabold text-white transition-transform duration-300"
                        style={{
                          backgroundColor: '#B84227',
                          transform: isRevealed ? 'translateX(0)' : 'translateX(-6px)',
                        }}
                      >
                        20
                      </span>
                      <span
                        className="flex h-12 w-3.5 items-center justify-center rounded-sm text-[9px] font-extrabold text-white transition-transform duration-300"
                        style={{
                          backgroundColor: '#9A6408',
                          transform: isRevealed ? 'translateX(0)' : 'translateX(-10px)',
                        }}
                      >
                        10
                      </span>
                      <span className="h-2.5 w-14 bg-[var(--ink-muted)]/35" />
                      <span
                        className="flex h-12 w-3.5 items-center justify-center rounded-sm text-[9px] font-extrabold text-white transition-transform duration-300"
                        style={{
                          backgroundColor: '#9A6408',
                          transform: isRevealed ? 'translateX(0)' : 'translateX(10px)',
                        }}
                      >
                        10
                      </span>
                      <span
                        className="flex h-16 w-4 items-center justify-center rounded-sm text-[9px] font-extrabold text-white transition-transform duration-300"
                        style={{
                          backgroundColor: '#B84227',
                          transform: isRevealed ? 'translateX(0)' : 'translateX(6px)',
                        }}
                      >
                        20
                      </span>
                      <span className="h-2 w-8 rounded-r-full bg-[var(--border-subtle)]" />
                    </div>
                  </div>

                  <div className="num-tabular flex items-center justify-between rounded-2xl bg-[var(--brand-primary-soft)] px-3 py-2.5 text-[11px] font-extrabold text-[var(--brand-primary)]">
                    <span>PREV 77.5 x 8</span>
                    <span>+2.5 kg ready</span>
                  </div>
                </div>
              )}

              {activeScene === 'muscles' && (
                <div className="flex flex-1 flex-col items-center justify-between">
                  <div className="flex w-full items-center justify-between">
                    <span className="font-display text-[15px] font-extrabold text-[var(--ink-primary)]">
                      MuscleMap
                    </span>
                    <button
                      type="button"
                      data-phone-target="stage-action"
                      onClick={() => setManualScene('muscles')}
                      className="rounded-full px-2.5 py-1 text-[10.5px] font-extrabold transition-colors cursor-pointer"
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

                  <div className="grid w-full grid-cols-2 gap-1.5 text-center text-[10.5px] font-bold">
                    <div className="rounded-xl bg-[var(--bg-surface-alt)] py-2 text-[var(--ink-primary)]">
                      {isRevealed ? 'Chest · 14h' : 'Chest · 12 sets'}
                    </div>
                    <div className="rounded-xl bg-[var(--bg-surface-alt)] py-2 text-[var(--brand-primary)]">
                      {isRevealed ? 'Legs · Fresh' : 'Quads · 11 sets'}
                    </div>
                  </div>
                </div>
              )}

              {activeScene === 'club' && (
                <div className="flex flex-1 flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-[15px] font-extrabold text-[var(--ink-primary)]">
                      Mutual Club
                    </span>
                    <button
                      type="button"
                      data-phone-target="stage-action"
                      onClick={() => setManualScene('club')}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold transition-colors cursor-pointer"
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

                  <div className="rounded-2xl bg-[var(--bg-surface-alt)] p-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[11px] font-extrabold text-[var(--brand-primary-ink)]">
                        AR
                      </span>
                      <div>
                        <p className="text-[12px] font-extrabold text-[var(--ink-primary)]">
                          Arjun · #18
                        </p>
                        <p className="text-[10px] font-semibold text-[var(--ink-muted)]">
                          Self-logged · Private kg
                        </p>
                      </div>
                    </div>
                    <p className="mt-3 text-[12.5px] leading-[1.55] font-semibold text-[var(--ink-primary)]">
                      {isRevealed
                        ? '"75 kg sled push steady rakha. Tuesday ke baad legs heavy the, phir bhi show up kiya."'
                        : '"Kept sled push steady. Heavy legs after Tuesday, still showed up."'}
                    </p>
                    <div className="mt-3 flex items-center justify-between text-[11px] font-bold text-[var(--brand-primary)]">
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
            <div className="grid grid-cols-4 bg-[var(--bg-surface-alt)] px-2 pt-2 pb-1">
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
                    className="flex flex-col items-center gap-0.5 py-1 text-[9.5px] font-extrabold cursor-pointer"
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
            <div className="flex justify-center bg-[var(--bg-surface-alt)] pb-1.5">
              <span className="h-1 w-24 rounded-full bg-[var(--ink-muted)]/35" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
