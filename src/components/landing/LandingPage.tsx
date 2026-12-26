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
  TestimonialCoverflow,
  ThemeToggle,
  useProgressiveDisclosure,
  type CoverflowSlideItem,
  type ScrollVelocityItem,
} from '../fcore';
import Timeline from '../ui/timeline';

export interface LandingPageProps {
  onNavigate: (path: string) => void;
}

const GITHUB_URL = 'https://github.com/pratikforge/Larch';

const NAV_ITEMS = [
  { label: 'Features', href: '#features' },
  { label: '11 Sarvam', href: '#sarvam' },
  { label: 'Demo', href: '#demo' },
  { label: 'Download', href: '#download' },
  { label: 'FAQ', href: '#faq' },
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
  { id: 'themes', indexLabel: '02', title: 'Seasonal Themes', body: 'Golden Larch light and obsidian dark modes.' },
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

const CLUB_REFLECTIONS_BY_LANG: Record<'en' | 'hi' | 'ta', readonly CoverflowSlideItem[]> = {
  en: [
    {
      id: 'club-meera',
      initials: 'MR',
      name: 'Meera · #22',
      role: 'Self-logged · Mutual Friends',
      badge: 'Upper Pull',
      footerMeta: 'English',
      quote: 'Swapped cable pulldowns in one tap when the stack was busy. Still hit day 3 this week.',
    },
    {
      id: 'club-arjun',
      initials: 'AR',
      name: 'Arjun · #18',
      role: 'Self-logged · Mutual Friends',
      badge: 'HYROX Prep · 42d',
      footerMeta: 'English',
      quote: 'Kept the sled push steady at 75 kg. Heavy legs after Tuesday, glad I showed up anyway.',
    },
    {
      id: 'club-dev',
      initials: 'DK',
      name: 'Dev · #11',
      role: 'Self-logged · Mutual Friends',
      badge: 'Lower Power',
      footerMeta: 'English',
      quote: 'Dictated all five sets in Hinglish between rests. Zero timer stress, weights stayed private.',
    },
  ],
  hi: [
    {
      id: 'club-meera',
      initials: 'MR',
      name: 'Meera · #22',
      role: 'Self-logged · Mutual Friends',
      badge: 'Upper Pull',
      footerMeta: 'Hindi',
      quote: 'Cable machine busy thi toh 1-tap swap kiya aur rows clean rakhe. 3rd session complete.',
    },
    {
      id: 'club-arjun',
      initials: 'AR',
      name: 'Arjun · #18',
      role: 'Self-logged · Mutual Friends',
      badge: 'HYROX Prep · 42d',
      footerMeta: 'Hindi',
      quote: '75 kg par sled push steady rakha. Tuesday ke baad legs heavy the, phir bhi show up kiya.',
    },
    {
      id: 'club-dev',
      initials: 'DK',
      name: 'Dev · #11',
      role: 'Self-logged · Mutual Friends',
      badge: 'Lower Power',
      footerMeta: 'Hindi',
      quote: 'Set ke beech Hinglish mein bol kar log kiya. Koi timer pressure nahi, weights private.',
    },
  ],
  ta: [
    {
      id: 'club-meera',
      initials: 'MR',
      name: 'Meera · #22',
      role: 'Self-logged · Mutual Friends',
      badge: 'Upper Pull',
      footerMeta: 'Tamil',
      quote: 'Cable machine busy-aga irundhadhal oru tap-il swap seithen. 3-vadhu session mudindhadhu.',
    },
    {
      id: 'club-arjun',
      initials: 'AR',
      name: 'Arjun · #18',
      role: 'Self-logged · Mutual Friends',
      badge: 'HYROX Prep · 42d',
      footerMeta: 'Tamil',
      quote: '75 kg sled push-ai nithanamaga seithen. Sevvai piragu kalgal kanamaga irundhana.',
    },
    {
      id: 'club-dev',
      initials: 'DK',
      name: 'Dev · #11',
      role: 'Self-logged · Mutual Friends',
      badge: 'Lower Power',
      footerMeta: 'Tamil',
      quote: 'Kural moolam set-galai pathivu seithen. Timer azhutham illai, edai thanipattadhu.',
    },
  ],
};

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const [mapMode, setMapMode] = useState<MuscleMapMode>('volume');
  const [mapGender, setMapGender] = useState<BodyDiagramGender>('male');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'all'>('all');
  const [clubLang, setClubLang] = useState<'en' | 'hi' | 'ta'>('en');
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

      {/* Sticky Translucent Navbar: Big Transparent Golden Logo + LetterSwapNav + Central Dark Toggle + FlowButton */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <a
            href="#top"
            className="inline-flex items-center focus-visible:outline-none"
            aria-label="Larch home"
          >
            <LarchLogo size={40} />
          </a>

          <div className="hidden items-center gap-5 md:flex">
            <LetterSwapNav items={NAV_ITEMS} />
            <ThemeToggle />
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle compact className="md:hidden" />
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 py-2 text-[12.5px] font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--brand-primary)] lg:inline-flex"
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
        {/* Hero: Tight Copy + Exact 19.5:9 Smartphone Preview */}
        <section className="mx-auto max-w-6xl px-4 pt-10 pb-14 sm:px-6 sm:pt-14 lg:pt-16 lg:pb-20">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-7">
              <ScrambleText
                as="h1"
                text="Your own gym journey. Zero noise. Zero guilt."
                className="font-display text-[38px] leading-[1.05] font-extrabold tracking-[-0.035em] text-[var(--ink-primary)] sm:text-[52px] lg:text-[58px]"
              />
              <p className="mt-4 max-w-lg text-[16.5px] leading-[1.58] text-[var(--ink-muted)] sm:text-[17.5px]">
                Offline-first checkpoints, 1,326 exercises, and 11 Sarvam AI tools across 10 Indian
                languages.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <FlowButton variant="primary" onClick={() => onNavigate('/demo')}>
                  Try the live demo
                </FlowButton>
                <FlowButton variant="outline" onClick={() => onNavigate('/app')}>
                  Start fresh onboarding
                </FlowButton>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] font-semibold text-[var(--ink-muted)]">
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[var(--brand-primary)] underline underline-offset-4"
                >
                  Open-source MIT
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <span>Local IndexedDB · $0 cloud media · Android 5.65 MB</span>
              </div>
            </div>

            {/* Exact 19.5:9 Hero Smartphone Preview */}
            <div className="flex justify-center lg:col-span-5 lg:justify-end">
              <div
                aria-label="Larch mobile preview"
                className="aspect-[9/19.5] w-[262px] rounded-[42px] bg-[#1C1812] p-[7px] shadow-[0_24px_60px_rgba(24,21,16,0.22)] sm:w-[274px]"
              >
                <div className="flex h-full w-full flex-col justify-between overflow-hidden rounded-[35px] bg-[var(--bg-canvas)] px-3 pt-2.5 pb-2">
                  <div className="flex items-center justify-between px-1.5 text-[10.5px] font-bold text-[var(--ink-muted)]">
                    <span className="num-tabular">9:41</span>
                    <span className="h-[17px] w-[72px] rounded-full bg-[#0E0C09]" aria-hidden="true" />
                    <span>Gold</span>
                  </div>

                  <div className="rounded-2xl bg-[var(--bg-surface-alt)] p-3 shadow-[var(--shadow-card)]">
                    <div className="flex items-center justify-between">
                      <p className="font-display text-[15px] font-extrabold text-[var(--ink-primary)]">
                        14 Checkpoints
                      </p>
                      <span className="rounded-full bg-[var(--brand-primary-soft)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--brand-primary)]">
                        3 / 4 wk
                      </span>
                    </div>

                    <div className="mt-2.5 space-y-1.5">
                      <div className="flex items-center gap-2.5 rounded-xl bg-[var(--bg-surface)] px-2.5 py-1.5">
                        <span className="num-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[10px] font-extrabold text-[var(--brand-primary-ink)]">
                          12
                        </span>
                        <p className="truncate text-[11.5px] font-bold text-[var(--ink-primary)]">
                          Pull &amp; Sled Power
                        </p>
                      </div>
                      <div className="ml-3 flex items-center gap-2.5 rounded-xl bg-[var(--bg-surface)] px-2.5 py-1.5">
                        <span className="num-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[10px] font-extrabold text-[var(--brand-primary-ink)]">
                          13
                        </span>
                        <p className="truncate text-[11.5px] font-bold text-[var(--ink-primary)]">
                          HYROX Tempo
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5 rounded-xl bg-[var(--brand-primary-soft)] px-2.5 py-2">
                        <span className="num-tabular relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand-accent)] text-[10px] font-extrabold text-white">
                          <span
                            className="larch-today-halo absolute inset-0 rounded-full bg-[var(--brand-accent)]"
                            aria-hidden="true"
                          />
                          <span className="relative">14</span>
                        </span>
                        <p className="truncate text-[11.5px] font-extrabold text-[var(--ink-primary)]">
                          Today: Upper Push
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--bg-surface-alt)] px-3 py-2.5 shadow-[var(--shadow-card)]">
                    <div>
                      <p className="text-[10px] font-bold tracking-[0.05em] text-[var(--ink-muted)] uppercase">
                        7-Day Load
                      </p>
                      <p className="font-display text-[12.5px] font-extrabold text-[var(--ink-primary)]">
                        Chest · Back · Quads
                      </p>
                    </div>
                    <MuscleHeatmap intensity={HERO_MUSCLE_INTENSITY} compact />
                  </div>

                  <div className="flex items-center gap-2 rounded-2xl bg-[var(--hold-wave-bg)] px-3 py-2 text-[#F7F3EA]">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E5A932] text-[#181510]">
                      <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <p className="truncate text-[11px] font-bold">
                      &ldquo;Bench 80 kg 3x8...&rdquo;
                    </p>
                  </div>

                  <div className="flex justify-center pt-0.5">
                    <span className="h-1 w-20 rounded-full bg-[var(--ink-muted)]/35" aria-hidden="true" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* #features: Mobile-First Interactive Loop + 3-Mode MuscleMap + 3D Club Coverflow */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-10 sm:px-6 lg:py-14">
          <h2
            data-fc-reveal
            className="font-display text-[28px] leading-[1.12] font-extrabold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[36px]"
          >
            Built for the gym floor.
          </h2>

          <div className="mt-7 space-y-10">
            {/* Streamly-Inspired 19.5:9 Mobile Demo Loop */}
            <div data-fc-reveal>
              <MobileDemoLoopStage />
            </div>

            {/* Interactive 3-Mode Anatomical Muscle Map */}
            <article
              data-fc-reveal
              className="rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-6 shadow-[var(--shadow-card)] sm:p-8"
            >
              <div className="grid items-center gap-8 lg:grid-cols-12">
                <div className="lg:col-span-6">
                  <h3 className="font-display text-[23px] font-extrabold tracking-[-0.025em] text-[var(--ink-primary)] sm:text-[27px]">
                    An anatomical muscle map that reads three ways
                  </h3>

                  <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Muscle map mode">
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
                          className="rounded-full px-4 py-2 text-[13px] font-bold transition-colors cursor-pointer"
                          style={{
                            backgroundColor: active
                              ? 'var(--brand-primary)'
                              : 'var(--bg-surface)',
                            color: active ? 'var(--brand-primary-ink)' : 'var(--ink-primary)',
                          }}
                        >
                          {INTERACTIVE_MUSCLE_DATA[mode].label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 flex items-center gap-2" role="group" aria-label="Body diagram geometry">
                    {(['male', 'female'] as const).map((g) => {
                      const active = mapGender === g;
                      return (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setMapGender(g)}
                          aria-pressed={active}
                          className="rounded-full px-3.5 py-1 text-[12px] font-bold capitalize transition-colors cursor-pointer"
                          style={{
                            backgroundColor: active
                              ? 'var(--ink-primary)'
                              : 'var(--bg-surface)',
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
                        className="ml-1 text-[12px] font-bold text-[var(--brand-accent)] underline cursor-pointer"
                      >
                        Reset ({selectedMuscle})
                      </button>
                    )}
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-2.5">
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
                          className="rounded-xl px-3.5 py-2.5 text-left transition-colors cursor-pointer"
                          style={{
                            backgroundColor: highlighted
                              ? 'var(--brand-primary-soft)'
                              : 'var(--bg-surface)',
                            outline: highlighted ? '1.5px solid var(--brand-primary)' : 'none',
                          }}
                        >
                          <p className="text-[11.5px] font-bold text-[var(--ink-muted)]">
                            {item.name}
                          </p>
                          <p className="num-tabular font-display text-[14.5px] font-extrabold text-[var(--ink-primary)]">
                            {item.metric}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col items-center justify-center rounded-2xl bg-[var(--bg-surface)] px-6 py-7 lg:col-span-6">
                  <MuscleHeatmap
                    intensity={activeMapSpec.intensity}
                    mode={mapMode}
                    gender={mapGender}
                    selectedMuscle={selectedMuscle}
                    onSelectMuscle={(muscle) =>
                      setSelectedMuscle((prev) => (prev === muscle ? 'all' : muscle))
                    }
                  />
                </div>
              </div>
            </article>

            {/* 3D Mutual Friends Coverflow */}
            <article
              data-fc-reveal
              className="rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-card)] sm:p-8"
            >
              <TestimonialCoverflow
                items={CLUB_REFLECTIONS_BY_LANG[clubLang]}
                defaultIndex={1}
                heading="Mutual Friends Club, translated in 1 tap"
                headerRight={
                  <div
                    className="flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-1"
                    role="group"
                    aria-label="Translate club reflections"
                  >
                    {(
                      [
                        { code: 'en', label: 'English' },
                        { code: 'hi', label: 'Hindi' },
                        { code: 'ta', label: 'Tamil' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => setClubLang(opt.code)}
                        aria-pressed={clubLang === opt.code}
                        className="rounded-full px-3 py-1 text-[12px] font-bold transition-colors cursor-pointer"
                        style={{
                          backgroundColor:
                            clubLang === opt.code ? 'var(--brand-primary)' : 'transparent',
                          color:
                            clubLang === opt.code
                              ? 'var(--brand-primary-ink)'
                              : 'var(--ink-muted)',
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                }
              />
            </article>
          </div>
        </section>

        {/* ScrollVelocity Kinetic Strip */}
        <section className="py-8 lg:py-12" data-fc-reveal>
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="font-display text-[24px] font-extrabold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[30px]">
              And the rest of it.
            </h2>
          </div>
          <div className="mt-4">
            <ScrollVelocityStrip items={VELOCITY_ITEMS} ariaLabel="Larch crafted capabilities" />
          </div>
        </section>

        {/* #sarvam: Hyperiux GSAP Horizontal Pinned Timeline for ALL 11 Sarvam AI Products */}
        <Timeline
          title="11 Sarvam AI Products"
          periodLabel="01 to 11 · Server-Side"
          activeColor="var(--brand-primary)"
          backgroundColor="var(--bg-canvas)"
          textColor="var(--ink-primary)"
          mutedTextColor="var(--ink-muted)"
          duration={1.2}
        />

        {/* #demo: Compact One-Window Exact 19.5:9 Live Interactive Phone */}
        <section id="demo" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-10 sm:px-6 lg:py-14">
          <div className="grid items-center gap-8 rounded-[30px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-6 shadow-[var(--shadow-card)] sm:p-9 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 className="font-display text-[30px] leading-[1.1] font-extrabold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[38px]">
                Try it right here.
              </h2>
              <p className="mt-3 text-[15px] leading-[1.6] text-[var(--ink-muted)]">
                Real Larch web app running live inside a 19.5:9 phone frame.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <FlowButton variant="primary" onClick={() => onNavigate('/demo')}>
                  Open full-screen demo
                </FlowButton>
                <FlowButton variant="outline" size="sm" onClick={() => onNavigate('/app')}>
                  Start fresh (/app)
                </FlowButton>
              </div>
            </div>

            {/* Compact 299px x 630px Exact 19.5:9 Phone (Fits 100% in ONE 900px Window!) */}
            <div ref={demoObserverRef} className="flex justify-center lg:col-span-7">
              <div className="relative rounded-[42px] bg-[#1C1812] p-[8px] shadow-[0_24px_60px_rgba(24,21,16,0.26)]">
                <div
                  className="relative flex flex-col overflow-hidden rounded-[34px] bg-[var(--bg-canvas)]"
                  style={{ width: '283px', height: '614px' }}
                >
                  {/* Dedicated Status Bar + Dynamic Island (zero overlap with inner app header) */}
                  <div className="flex h-[28px] shrink-0 items-center justify-between bg-[var(--bg-canvas)] px-4 text-[10px] font-bold text-[var(--ink-muted)]">
                    <span className="num-tabular">9:41</span>
                    <span className="h-[15px] w-[68px] rounded-full bg-[#0E0C09]" aria-hidden="true" />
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
                        <LarchLogo size={48} showWordmark={false} />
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
        </section>

        {/* #download: Two Clean Ways to Run Larch */}
        <section
          id="download"
          data-fc-reveal
          className="mx-auto max-w-6xl scroll-mt-20 px-4 py-10 sm:px-6 lg:py-14"
        >
          <h2 className="font-display text-[26px] font-extrabold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[34px]">
            One app, two ways to run it.
          </h2>

          <div className="mt-7 grid items-stretch gap-5 md:grid-cols-2">
            <div className="flex flex-col rounded-[26px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-6 shadow-[var(--shadow-card)]">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]">
                <Layers className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display mt-4 text-[20px] font-extrabold text-[var(--ink-primary)]">
                Web App &amp; PWA
              </h3>
              <p className="mt-2 flex-1 text-[14.5px] leading-[1.55] text-[var(--ink-muted)]">
                Installable offline app for iPhone, Mac, Desktop, and Android.
              </p>
              <div className="mt-auto pt-6">
                <FlowButton variant="primary" fullWidth onClick={() => onNavigate('/demo')}>
                  Open Live Demo
                </FlowButton>
              </div>
            </div>

            <div className="flex flex-col rounded-[26px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-6 shadow-[var(--shadow-card)]">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--brand-accent-soft)] text-[var(--brand-accent)]">
                <Smartphone className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display mt-4 text-[20px] font-extrabold text-[var(--ink-primary)]">
                Native Android APK (5.65 MB)
              </h3>
              <p className="mt-2 flex-1 text-[14.5px] leading-[1.55] text-[var(--ink-muted)]">
                Capacitor native build with Haptics and native Story Share. Zero ad SDKs.
              </p>
              <div className="mt-auto pt-6">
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
        </section>

        {/* #faq: Dotted-Divider FAQ Accordion */}
        <section
          id="faq"
          data-fc-reveal
          className="mx-auto max-w-4xl scroll-mt-20 px-4 py-10 sm:px-6 lg:py-14"
        >
          <h2 className="text-center font-display text-[26px] font-extrabold tracking-[-0.03em] text-[var(--ink-primary)] sm:text-[34px]">
            Straight answers.
          </h2>

          <div className="mt-7">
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
        </section>
      </main>

      <DitheredFooter githubUrl={GITHUB_URL} onNavigate={onNavigate} />

      {/* Floating Bottom-Left Contents Pill Drawer */}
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
                className="rounded-full p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-0.5 text-[13.5px] font-semibold">
              {[
                { label: 'Features', id: 'features' },
                { label: '11 Sarvam AI', id: 'sarvam' },
                { label: 'Live Demo', id: 'demo' },
                { label: 'Download', id: 'download' },
                { label: 'FAQ', id: 'faq' },
              ].map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleAnchorJump(link.id)}
                  className="block w-full rounded-xl px-2.5 py-2 text-left text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface)] cursor-pointer"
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
                className="flex w-full items-center justify-between rounded-xl bg-[var(--brand-primary-soft)] px-2.5 py-2 text-left text-[13px] font-bold text-[var(--brand-primary)] cursor-pointer"
              >
                <span>Open Full Demo (/demo)</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setContentsOpen(false);
                  onNavigate('/app');
                }}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-[13px] font-bold text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] cursor-pointer"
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
          className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]/95 px-4 py-2.5 text-[13px] font-bold text-[var(--ink-primary)] shadow-[var(--shadow-float)] backdrop-blur-sm transition-colors hover:border-[var(--brand-primary)] cursor-pointer"
        >
          <List className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
          Contents
        </button>
      </div>
    </div>
  );
};

export default LandingPage;
