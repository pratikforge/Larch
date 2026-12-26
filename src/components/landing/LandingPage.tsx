import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Layers,
  List,
  Mic,
  Smartphone,
  X,
} from 'lucide-react';
import type {
  BodyDiagramGender,
  MuscleGroup,
  MuscleIntensityMap,
  MuscleMapMode,
} from '../../contracts/types';
import { LarchLogo } from '../common/LarchLogo';
import { MuscleHeatmap } from '../common/MuscleHeatmap';
import {
  DitheredFooter,
  DottedFaqAccordion,
  FlowButton,
  LetterSwapNav,
  MobileDemoLoopStage,
  ScrambleText,
  ScrollVelocityStrip,
  SmoothCursor,
  ThemeToggle,
  useProgressiveDisclosure,
  type ScrollVelocityItem,
} from '../fcore';
import Timeline from '../ui/timeline';

export interface LandingPageProps {
  onNavigate: (path: string) => void;
}

const GITHUB_URL = 'https://github.com/pratikforge/Larch';

const NAV_ITEMS = [
  { label: 'Features', href: '#features' },
  { label: 'Anatomy', href: '#anatomy' },
  { label: '11 Sarvam', href: '#sarvam' },
  { label: 'Demo', href: '#demo' },
  { label: 'Download', href: '#download' },
  { label: 'FAQ', href: '#faq' },
] as const;

const HERO_STATS = [
  { value: '1,326', label: 'Exercises offline' },
  { value: '11', label: 'Sarvam AI products' },
  { value: '10', label: 'Indian languages' },
  { value: '$0', label: 'Cloud photo cost' },
] as const;

const HERO_MUSCLE_INTENSITY: MuscleIntensityMap = {
  chest: 3,
  back: 2,
  shoulders: 2,
  biceps: 1,
  triceps: 3,
  quads: 2,
  hamstrings: 1,
  glutes: 1,
  calves: 1,
  core: 2,
};

const INTERACTIVE_MUSCLE_DATA: Record<
  MuscleMapMode,
  {
    label: string;
    intensity: MuscleIntensityMap;
    readout: Array<{ muscle: MuscleGroup; name: string; metric: string }>;
  }
> = {
  volume: {
    label: 'Sets (Volume)',
    intensity: {
      chest: 3,
      back: 3,
      shoulders: 2,
      biceps: 1,
      triceps: 2,
      quads: 3,
      hamstrings: 2,
      glutes: 2,
      calves: 1,
      core: 2,
    },
    readout: [
      { muscle: 'chest', name: 'Chest', metric: '12 sets' },
      { muscle: 'back', name: 'Back', metric: '14 sets' },
      { muscle: 'quads', name: 'Quads', metric: '11 sets' },
      { muscle: 'shoulders', name: 'Shoulders', metric: '8 sets' },
    ],
  },
  fatigue: {
    label: 'Fatigue (48h)',
    intensity: {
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
    },
    readout: [
      { muscle: 'chest', name: 'Chest', metric: '14h ago' },
      { muscle: 'triceps', name: 'Triceps', metric: '14h ago' },
      { muscle: 'back', name: 'Back', metric: 'Recovered' },
      { muscle: 'hamstrings', name: 'Hamstrings', metric: 'Fresh' },
    ],
  },
  strength: {
    label: 'Strength (1RM)',
    intensity: {
      chest: 2,
      back: 3,
      shoulders: 2,
      biceps: 2,
      triceps: 2,
      quads: 3,
      hamstrings: 3,
      glutes: 2,
      calves: 1,
      core: 1,
    },
    readout: [
      { muscle: 'quads', name: 'Back Squat', metric: '124 kg e1RM' },
      { muscle: 'back', name: 'Barbell Row', metric: '96 kg e1RM' },
      { muscle: 'chest', name: 'Bench Press', metric: '92 kg e1RM' },
      { muscle: 'hamstrings', name: 'RDL', metric: '118 kg e1RM' },
    ],
  },
};

const VELOCITY_ITEMS: readonly ScrollVelocityItem[] = [
  { id: 'rotation', indexLabel: '01', title: 'A/B/C Rotation', body: 'Missed weekdays never break your rhythm.' },
  { id: 'themes', indexLabel: '02', title: 'Golden Light & Dark', body: 'Warm daylight or pure black with amber gold.' },
  { id: 'plates', indexLabel: '03', title: 'Barbell Plate Math', body: 'Instant per-side plate breakdown.' },
  { id: 'swap', indexLabel: '04', title: '1-Tap Machine Swap', body: 'Biomechanically matched backup moves.' },
  { id: 'e1rm', indexLabel: '05', title: 'Estimated 1RM Curves', body: 'Clean Epley strength tracking.' },
  { id: 'csv', indexLabel: '06', title: 'Strong & Hevy Import', body: 'Client-side CSV import into Dexie.' },
  { id: 'languages', indexLabel: '07', title: '10 Indian Languages', body: 'Voice, notes, cheers, and UI localized.' },
  { id: 'cowork', indexLabel: '08', title: 'Sarvam Cowork', body: 'Adaptive weekly session planning.' },
  { id: 'privacy', indexLabel: '09', title: 'Private Weights', body: 'Exact kg stay private by default.' },
  { id: 'media', indexLabel: '10', title: '$0 Cloud Media', body: 'Photos stay on-device in IndexedDB.' },
  { id: 'offline', indexLabel: '11', title: 'Offline-First', body: 'Zero spinners in basement gyms.' },
  { id: 'calm', indexLabel: '12', title: 'No Calories or Timers', body: 'Train without guilt or buzzers.' },
];

const FAQ_ITEMS = [
  {
    q: 'Why no calories or workout timers?',
    a: 'Larch treats training as a lifelong craft. Log sets cleanly, rest when your breathing settles, and build permanent checkpoints without buzzer stress.',
  },
  {
    q: 'Are my photos uploaded?',
    a: 'Never. Every progress photo stays in your device IndexedDB vault, and 9:16 Story Cards render locally via HTML5 Canvas ($0 cloud media).',
  },
  {
    q: 'How do the 10 Indian languages work?',
    a: 'English plus Hindi, Tamil, Telugu, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi, and Odia across voice logging, translation, cheers, and coaching.',
  },
  {
    q: 'Can I import from Strong or Hevy?',
    a: 'Yes. Import Strong, Hevy, or FitNotes CSV files locally in Settings, or scan a trainer sheet with Sarvam Document AI.',
  },
  {
    q: 'What license does Larch use?',
    a: 'Clean-room MIT-attributed build using MIT ExerciseDB text data and MIT anatomical body paths. Zero AGPL code and zero proprietary media.',
  },
] as const;

const SECTION_DIVIDER: React.CSSProperties = {
  borderTop: '1px solid var(--border-subtle)',
};

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const [mapMode, setMapMode] = useState<MuscleMapMode>('volume');
  const [mapGender, setMapGender] = useState<BodyDiagramGender>('male');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'all'>('all');
  const [contentsOpen, setContentsOpen] = useState(false);
  const [demoMounted, setDemoMounted] = useState(false);

  const demoObserverRef = useRef<HTMLDivElement | null>(null);

  useProgressiveDisclosure('/');

  useEffect(() => {
    const el = demoObserverRef.current;
    if (!el || demoMounted) return;
    if (typeof IntersectionObserver === 'undefined') {
      setDemoMounted(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setDemoMounted(true);
          observer.disconnect();
        }
      },
      { rootMargin: '260px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [demoMounted]);

  useEffect(() => {
    if (!contentsOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setContentsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [contentsOpen]);

  const handleAnchorJump = (id: string) => {
    setContentsOpen(false);
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const activeMapSpec = INTERACTIVE_MUSCLE_DATA[mapMode];

  return (
    <div
      id="top"
      className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)] transition-colors duration-200 selection:bg-[var(--brand-primary-soft)] selection:text-[var(--ink-primary)]"
    >
      <SmoothCursor />

      {/* Sticky Translucent Navbar */}
      <header
        className="sticky top-0 z-40 bg-[var(--bg-canvas)]/92 backdrop-blur-md"
        style={{ borderBottom: '1px solid var(--border-subtle)' }}
      >
        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <a
            href="#top"
            className="inline-flex items-center focus-visible:outline-none"
            aria-label="Larch home"
          >
            <LarchLogo size={42} />
          </a>

          <div className="hidden items-center gap-5 md:flex">
            <LetterSwapNav items={NAV_ITEMS} />
            <ThemeToggle />
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle compact className="md:hidden" />
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 py-2 text-[13px] font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--brand-primary)] lg:inline-flex"
            >
              GitHub
              <ArrowUpRight className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
            </a>
            <FlowButton variant="primary" size="sm" onClick={() => onNavigate('/demo')}>
              Try Live Demo
            </FlowButton>
          </div>
        </div>
      </header>

      <main>
        {/* Hero: Commanding Scale + 4-Stat Proof Rail + Exact 19.5:9 Mobile Preview */}
        <section className="mx-auto max-w-6xl px-4 pt-12 pb-20 sm:px-6 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-7">
              <ScrambleText
                as="h1"
                text="Your own gym journey. Zero noise. Zero guilt."
                className="font-display text-[42px] leading-[1.02] font-extrabold tracking-[-0.038em] text-[var(--ink-primary)] sm:text-[58px] lg:text-[66px]"
              />
              <p className="mt-6 max-w-xl text-[18px] leading-[1.58] text-[var(--ink-muted)] sm:text-[20px]">
                Offline-first gym checkpoints, 1,326 exercises, and 11 Sarvam AI tools across 10
                Indian languages.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-4">
                <FlowButton variant="primary" onClick={() => onNavigate('/demo')}>
                  Try the live demo
                </FlowButton>
                <FlowButton variant="outline" onClick={() => onNavigate('/app')}>
                  Start fresh onboarding
                </FlowButton>
              </div>

              <dl
                className="mt-12 grid grid-cols-2 gap-6 pt-7 sm:grid-cols-4"
                style={{ borderTop: '1px solid var(--border-subtle)' }}
              >
                {HERO_STATS.map((stat) => (
                  <div key={stat.label}>
                    <dt className="text-[12.5px] font-bold text-[var(--ink-muted)]">
                      {stat.label}
                    </dt>
                    <dd className="num-tabular font-display mt-1 text-[28px] leading-none font-extrabold text-[var(--brand-primary)] sm:text-[32px]">
                      {stat.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Exact 19.5:9 Hero Smartphone Preview */}
            <div className="flex justify-center lg:col-span-5 lg:justify-end">
              <div
                aria-label="Larch mobile preview"
                className="aspect-[9/19.5] w-[286px] rounded-[44px] bg-[#141414] p-[8px] ring-1 ring-white/15 shadow-[0_28px_68px_rgba(0,0,0,0.4)] sm:w-[302px]"
              >
                <div className="flex h-full w-full flex-col justify-between overflow-hidden rounded-[36px] bg-[var(--bg-canvas)] px-3.5 pt-3 pb-2.5">
                  <div className="flex items-center justify-between px-1.5 text-[10.5px] font-bold text-[var(--ink-muted)]">
                    <span className="num-tabular">9:41</span>
                    <span className="h-[18px] w-[74px] rounded-[9px] bg-[#000000]" aria-hidden="true" />
                    <span>5G</span>
                  </div>

                  <div className="rounded-2xl bg-[var(--bg-surface-alt)] p-3.5 shadow-[var(--shadow-card)]">
                    <div className="flex items-baseline justify-between">
                      <p className="font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
                        14 Checkpoints
                      </p>
                      <span className="num-tabular text-[11px] font-extrabold text-[var(--brand-primary)]">
                        3 / 4 wk
                      </span>
                    </div>

                    <div className="mt-3 space-y-2">
                      <div className="flex items-center gap-2.5 rounded-xl bg-[var(--bg-surface)] px-3 py-2">
                        <span className="num-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[10px] font-extrabold text-[var(--brand-primary-ink)]">
                          12
                        </span>
                        <p className="truncate text-[12px] font-bold text-[var(--ink-primary)]">
                          Pull &amp; Sled Power
                        </p>
                      </div>
                      <div className="ml-3 flex items-center gap-2.5 rounded-xl bg-[var(--bg-surface)] px-3 py-2">
                        <span className="num-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[10px] font-extrabold text-[var(--brand-primary-ink)]">
                          13
                        </span>
                        <p className="truncate text-[12px] font-bold text-[var(--ink-primary)]">
                          HYROX Tempo
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5 rounded-xl bg-[var(--brand-primary-soft)] px-3 py-2.5">
                        <span className="num-tabular relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand-accent)] text-[10px] font-extrabold text-[var(--brand-accent-ink)]">
                          <span
                            className="larch-today-halo absolute inset-0 h-6 w-6 rounded-full bg-[var(--brand-accent)]"
                            aria-hidden="true"
                          />
                          <span className="relative">14</span>
                        </span>
                        <p className="truncate text-[12px] font-extrabold text-[var(--ink-primary)]">
                          Today: Upper Push
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--bg-surface-alt)] px-3.5 py-3 shadow-[var(--shadow-card)]">
                    <div>
                      <p className="text-[10px] font-bold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
                        7-Day Load
                      </p>
                      <p className="font-display mt-0.5 text-[13.5px] font-extrabold text-[var(--ink-primary)]">
                        Chest · Back · Quads
                      </p>
                    </div>
                    <MuscleHeatmap intensity={HERO_MUSCLE_INTENSITY} compact />
                  </div>

                  <div className="flex items-center gap-2.5 rounded-2xl bg-[var(--hold-wave-bg)] px-3.5 py-2.5 text-[#FAFAFA]">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F59E0B] text-black">
                      <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <p className="truncate text-[11.5px] font-bold">
                      &ldquo;Bench 80 kg 3x8...&rdquo;
                    </p>
                  </div>

                  <div className="flex justify-center pt-0.5">
                    <span className="h-[4px] w-24 rounded-[2px] bg-[var(--ink-muted)]/35" aria-hidden="true" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* #features: Mobile-First Interactive Loop */}
        <section
          id="features"
          style={SECTION_DIVIDER}
          className="scroll-mt-20 py-20 sm:py-24 lg:py-32"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-10 max-w-2xl" data-fc-reveal>
              <p className="text-[12px] font-extrabold tracking-[0.14em] text-[var(--brand-primary)] uppercase">
                Guided Mobile Workflow
              </p>
              <h2 className="font-display mt-2 text-[34px] leading-[1.08] font-extrabold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[46px]">
                Built for the gym floor.
              </h2>
            </div>

            <div data-fc-reveal>
              <MobileDemoLoopStage />
            </div>
          </div>
        </section>

        {/* #anatomy: Full-Scale Interactive 3-Mode Anatomical Muscle Map */}
        <section
          id="anatomy"
          style={SECTION_DIVIDER}
          className="scroll-mt-20 py-20 sm:py-24 lg:py-32"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <article
              data-fc-reveal
              className="rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-7 shadow-[var(--shadow-card)] sm:p-10 lg:p-12"
            >
              <div className="grid items-center gap-10 lg:grid-cols-12">
                <div className="lg:col-span-6">
                  <p className="text-[12px] font-extrabold tracking-[0.14em] text-[var(--brand-primary)] uppercase">
                    Interactive Anatomy
                  </p>
                  <h2 className="font-display mt-2 text-[32px] leading-[1.08] font-extrabold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[42px]">
                    One muscle map. Three lenses.
                  </h2>

                  <div className="mt-7 flex flex-wrap gap-2.5" role="group" aria-label="Muscle map mode">
                    {(['volume', 'fatigue', 'strength'] as const).map((mode) => {
                      const active = mapMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => {
                            setMapMode(mode);
                            setSelectedMuscle('all');
                          }}
                          aria-pressed={active}
                          className="rounded-lg border px-4 py-2.5 text-[13.5px] font-bold transition-colors cursor-pointer"
                          style={{
                            backgroundColor: active
                              ? 'var(--brand-primary)'
                              : 'var(--bg-surface)',
                            borderColor: active
                              ? 'var(--brand-primary)'
                              : 'var(--border-subtle)',
                            color: active ? 'var(--brand-primary-ink)' : 'var(--ink-primary)',
                          }}
                        >
                          {INTERACTIVE_MUSCLE_DATA[mode].label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3.5 flex items-center gap-2.5" role="group" aria-label="Body diagram geometry">
                    {(['male', 'female'] as const).map((g) => {
                      const active = mapGender === g;
                      return (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setMapGender(g)}
                          aria-pressed={active}
                          className="rounded-md border px-3.5 py-1.5 text-[12.5px] font-bold capitalize transition-colors cursor-pointer"
                          style={{
                            backgroundColor: active
                              ? 'var(--ink-primary)'
                              : 'var(--bg-surface)',
                            borderColor: active
                              ? 'var(--ink-primary)'
                              : 'var(--border-subtle)',
                            color: active ? 'var(--bg-canvas)' : 'var(--ink-muted)',
                          }}
                        >
                          {g}
                        </button>
                      );
                    })}
                    {selectedMuscle !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setSelectedMuscle('all')}
                        className="ml-2 text-[12.5px] font-bold text-[var(--brand-accent)] underline underline-offset-4 cursor-pointer"
                      >
                        Reset ({selectedMuscle})
                      </button>
                    )}
                  </div>

                  <div className="mt-7 grid grid-cols-2 gap-3.5">
                    {activeMapSpec.readout.map((item) => {
                      const highlighted = selectedMuscle === item.muscle;
                      return (
                        <button
                          key={item.name}
                          type="button"
                          onClick={() =>
                            setSelectedMuscle((prev) =>
                              prev === item.muscle ? 'all' : item.muscle,
                            )
                          }
                          className="rounded-xl px-4 py-4 text-left transition-colors cursor-pointer"
                          style={{
                            backgroundColor: highlighted
                              ? 'var(--brand-primary-soft)'
                              : 'var(--bg-surface)',
                            border: `1px solid ${
                              highlighted ? 'var(--brand-primary)' : 'var(--border-subtle)'
                            }`,
                          }}
                        >
                          <p className="text-[12.5px] font-bold text-[var(--ink-muted)]">
                            {item.name}
                          </p>
                          <p className="num-tabular font-display mt-1 text-[20px] font-extrabold text-[var(--ink-primary)]">
                            {item.metric}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col items-center justify-center rounded-2xl bg-[var(--bg-surface)] px-6 py-10 lg:col-span-6">
                  <MuscleHeatmap
                    intensity={activeMapSpec.intensity}
                    mode={mapMode}
                    gender={mapGender}
                    size="lg"
                    selectedMuscle={selectedMuscle}
                    onSelectMuscle={(muscle) =>
                      setSelectedMuscle((prev) => (prev === muscle ? 'all' : muscle))
                    }
                  />
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* ScrollVelocity Kinetic Capabilities Strip */}
        <section
          style={SECTION_DIVIDER}
          className="py-20 sm:py-24 lg:py-28"
          data-fc-reveal
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <p className="text-[12px] font-extrabold tracking-[0.14em] text-[var(--brand-primary)] uppercase">
              Every Detail Considered
            </p>
            <h2 className="font-display mt-2 text-[32px] leading-[1.08] font-extrabold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[42px]">
              And the rest of it.
            </h2>
          </div>
          <div className="mt-8">
            <ScrollVelocityStrip items={VELOCITY_ITEMS} ariaLabel="Larch crafted capabilities" />
          </div>
        </section>

        {/* #sarvam: Horizontal Scroll-Linked 11 Sarvam AI Products Timeline */}
        <Timeline
          title="11 Sarvam AI Products"
          periodLabel="Scroll down or use arrows · 01 to 11"
          activeColor="var(--brand-primary)"
          backgroundColor="var(--bg-canvas)"
          textColor="var(--ink-primary)"
          mutedTextColor="var(--ink-muted)"
        />

        {/* #demo: Compact One-Window Exact 19.5:9 Live Interactive Mobile Replica */}
        <section
          id="demo"
          style={SECTION_DIVIDER}
          className="scroll-mt-16 py-20 sm:py-24 lg:py-28"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid items-center gap-10 rounded-[30px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-7 shadow-[var(--shadow-card)] sm:p-10 lg:grid-cols-12 lg:p-12">
              <div className="lg:col-span-5">
                <p className="text-[12px] font-extrabold tracking-[0.14em] text-[var(--brand-primary)] uppercase">
                  Interactive Sandbox
                </p>
                <h2 className="font-display mt-2 text-[34px] leading-[1.08] font-extrabold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[44px]">
                  Try it right here.
                </h2>
                <p className="mt-4 text-[16px] leading-[1.6] text-[var(--ink-muted)]">
                  The real Larch mobile app running live inside a 19.5:9 phone frame.
                </p>

                <ol
                  className="mt-7 space-y-3 pt-6 text-[14.5px] font-bold text-[var(--ink-primary)]"
                  style={{ borderTop: '1px solid var(--border-subtle)' }}
                >
                  <li className="flex items-center gap-3">
                    <span className="num-tabular font-display text-[14px] font-extrabold text-[var(--brand-primary)]">
                      01
                    </span>
                    <span>Tap Today&apos;s Checkpoint or browse Plan rotation</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="num-tabular font-display text-[14px] font-extrabold text-[var(--brand-primary)]">
                      02
                    </span>
                    <span>Log sets, calculate plates, or swap a busy machine</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="num-tabular font-display text-[14px] font-extrabold text-[var(--brand-primary)]">
                      03
                    </span>
                    <span>Switch Stats across Sets, Fatigue, and 1RM</span>
                  </li>
                </ol>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <FlowButton variant="primary" onClick={() => onNavigate('/demo')}>
                    Open mobile replica
                  </FlowButton>
                  <FlowButton variant="outline" size="sm" onClick={() => onNavigate('/app')}>
                    Start fresh (/app)
                  </FlowButton>
                </div>
              </div>

              {/* Compact Exact 19.5:9 Phone (Fits 100% inside ONE 900px Window) */}
              <div ref={demoObserverRef} className="flex justify-center lg:col-span-7">
                <div className="relative rounded-[44px] bg-[#141414] p-[8px] ring-1 ring-white/15 shadow-[0_28px_68px_rgba(0,0,0,0.46)]">
                  <div
                    className="relative flex flex-col overflow-hidden rounded-[36px] bg-[var(--bg-canvas)]"
                    style={{ width: '283px', height: '614px' }}
                  >
                    <div className="flex h-[28px] shrink-0 items-center justify-between bg-[var(--bg-canvas)] px-4 text-[10px] font-bold text-[var(--ink-muted)]">
                      <span className="num-tabular">9:41</span>
                      <span className="h-[15px] w-[68px] rounded-[8px] bg-[#000000]" aria-hidden="true" />
                      <span>5G</span>
                    </div>

                    <div className="relative flex-1 overflow-hidden">
                      {demoMounted ? (
                        <iframe
                          src="/demo?embed=1"
                          title="Larch interactive demo"
                          loading="lazy"
                          className="block border-0 bg-[var(--bg-canvas)]"
                          style={{
                            width: '393px',
                            height: '814px',
                            transform: 'scale(0.7201)',
                            transformOrigin: 'top left',
                          }}
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-4 px-6 text-center">
                          <LarchLogo size={52} showWordmark={false} />
                          <FlowButton
                            variant="primary"
                            size="sm"
                            onClick={() => setDemoMounted(true)}
                          >
                            Load live demo
                          </FlowButton>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* #download: Two Clean Ways to Run Larch */}
        <section
          id="download"
          data-fc-reveal
          style={SECTION_DIVIDER}
          className="scroll-mt-20 py-20 sm:py-24 lg:py-32"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <p className="text-[12px] font-extrabold tracking-[0.14em] text-[var(--brand-primary)] uppercase">
              Zero Lock-In
            </p>
            <h2 className="font-display mt-2 text-[32px] leading-[1.08] font-extrabold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[42px]">
              One app, two ways to run it.
            </h2>

            <div className="mt-10 grid items-stretch gap-6 md:grid-cols-2">
              <div className="flex flex-col rounded-[26px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-8 shadow-[var(--shadow-card)] sm:p-10">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]">
                  <Layers className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="font-display mt-5 text-[24px] font-extrabold text-[var(--ink-primary)]">
                  Web App &amp; PWA
                </h3>
                <p className="mt-2 text-[15.5px] leading-[1.6] text-[var(--ink-muted)]">
                  Installable offline app for iPhone, Android, and desktop browsers.
                </p>
                <dl
                  className="mt-6 space-y-2.5 pt-5 text-[13.5px]"
                  style={{ borderTop: '1px solid var(--border-subtle)' }}
                >
                  <div className="flex justify-between">
                    <dt className="font-semibold text-[var(--ink-muted)]">Storage</dt>
                    <dd className="font-bold text-[var(--ink-primary)]">Local IndexedDB (Dexie)</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="font-semibold text-[var(--ink-muted)]">Media Cost</dt>
                    <dd className="font-bold text-[var(--brand-primary)]">$0 Cloud Uploads</dd>
                  </div>
                </dl>
                <div className="mt-auto pt-8">
                  <FlowButton variant="primary" fullWidth onClick={() => onNavigate('/demo')}>
                    Open Mobile Demo
                  </FlowButton>
                </div>
              </div>

              <div className="flex flex-col rounded-[26px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-8 shadow-[var(--shadow-card)] sm:p-10">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--brand-accent-soft)] text-[var(--brand-accent)]">
                  <Smartphone className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="font-display mt-5 text-[24px] font-extrabold text-[var(--ink-primary)]">
                  Native Android APK
                </h3>
                <p className="mt-2 text-[15.5px] leading-[1.6] text-[var(--ink-muted)]">
                  Capacitor native build with Haptics and native Story Share.
                </p>
                <dl
                  className="mt-6 space-y-2.5 pt-5 text-[13.5px]"
                  style={{ borderTop: '1px solid var(--border-subtle)' }}
                >
                  <div className="flex justify-between">
                    <dt className="font-semibold text-[var(--ink-muted)]">Package Footprint</dt>
                    <dd className="num-tabular font-bold text-[var(--ink-primary)]">5.65 MB</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="font-semibold text-[var(--ink-muted)]">Ad &amp; Tracking SDKs</dt>
                    <dd className="font-bold text-[var(--brand-primary)]">Zero</dd>
                  </div>
                </dl>
                <div className="mt-auto pt-8">
                  <FlowButton
                    variant="outline"
                    fullWidth
                    href={GITHUB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View Build on GitHub
                  </FlowButton>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* #faq: Dotted-Divider FAQ Accordion */}
        <section
          id="faq"
          data-fc-reveal
          style={SECTION_DIVIDER}
          className="scroll-mt-20 py-20 sm:py-24 lg:py-32"
        >
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <p className="text-center text-[12px] font-extrabold tracking-[0.14em] text-[var(--brand-primary)] uppercase">
              Questions
            </p>
            <h2 className="mt-2 text-center font-display text-[32px] leading-[1.08] font-extrabold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[42px]">
              Straight answers.
            </h2>

            <div className="mt-10">
              <DottedFaqAccordion
                items={FAQ_ITEMS}
                defaultOpenIndex={0}
                supportNote={
                  <>
                    Questions about architecture?{' '}
                    <a
                      href={GITHUB_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-[var(--brand-primary)] underline underline-offset-4"
                    >
                      Inspect Larch on GitHub
                    </a>
                    .
                  </>
                }
              />
            </div>
          </div>
        </section>
      </main>

      <DitheredFooter githubUrl={GITHUB_URL} onNavigate={onNavigate} />

      {/* Floating Bottom-Left Contents Drawer */}
      <div className="fixed bottom-5 left-5 z-40">
        {contentsOpen && (
          <div
            role="dialog"
            aria-label="Page contents"
            className="larch-sheet-enter mb-2.5 w-60 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-3 shadow-[var(--shadow-float)]"
          >
            <div className="mb-2 flex items-center justify-between px-2">
              <span className="text-[11px] font-bold tracking-[0.07em] text-[var(--ink-muted)] uppercase">
                Jump to section
              </span>
              <button
                type="button"
                onClick={() => setContentsOpen(false)}
                aria-label="Close contents menu"
                className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-0.5 text-[13.5px] font-semibold">
              {[
                { label: 'Features', id: 'features' },
                { label: 'Anatomy', id: 'anatomy' },
                { label: '11 Sarvam AI', id: 'sarvam' },
                { label: 'Live Demo', id: 'demo' },
                { label: 'Download', id: 'download' },
                { label: 'FAQ', id: 'faq' },
              ].map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleAnchorJump(link.id)}
                  className="block w-full rounded-lg px-2.5 py-2 text-left text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface)] cursor-pointer"
                >
                  {link.label}
                </button>
              ))}
            </div>
            <div className="my-2 border-t border-dotted border-[var(--border-subtle)]" />
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  setContentsOpen(false);
                  onNavigate('/demo');
                }}
                className="flex w-full items-center justify-between rounded-lg bg-[var(--brand-primary-soft)] px-2.5 py-2 text-left text-[13px] font-bold text-[var(--brand-primary)] cursor-pointer"
              >
                <span>Open Mobile Demo</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setContentsOpen(false);
                  onNavigate('/app');
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] font-bold text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                <span>Start Fresh (/app)</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setContentsOpen((prev) => !prev)}
          aria-expanded={contentsOpen}
          className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]/95 px-4 py-2.5 text-[13px] font-bold text-[var(--ink-primary)] shadow-[var(--shadow-float)] backdrop-blur-sm transition-colors hover:border-[var(--brand-primary)] cursor-pointer"
        >
          <List className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
          Contents
        </button>
      </div>
    </div>
  );
};

export default LandingPage;
