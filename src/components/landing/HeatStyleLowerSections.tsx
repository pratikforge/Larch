import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Minus, Plus, X } from 'lucide-react';
import { LarchLogo } from '../common/LarchLogo';
import { OdometerNumber } from './KineticPrimitives';

/* ============================================================================
   1. LivePhoneDarkStage (exact HEAT "RUN YOUR 40" black centerpiece)
   ============================================================================ */
export interface LivePhoneDarkStageProps {
  onNavigate: (path: string) => void;
}

const PHONE_SPLITS = [
  { label: 'For You', detail: 'Scrollable checkpoint trail' },
  { label: 'Active Log', detail: '1,326 exercises · plate math' },
  { label: 'Sharing', detail: '9:16 Strava-style PNG ($0)' },
  { label: 'Club', detail: 'Follow profiles · adopt splits' },
] as const;

export const LivePhoneDarkStage: React.FC<LivePhoneDarkStageProps> = ({ onNavigate }) => {
  const observerRef = useRef<HTMLDivElement | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const el = observerRef.current;
    if (!el || mounted) return;
    if (typeof IntersectionObserver === 'undefined') {
      setMounted(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setMounted(true);
          observer.disconnect();
        }
      },
      { rootMargin: '260px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [mounted]);

  return (
    <section id="demo" className="scroll-mt-14 bg-[#000000] py-20 text-[#FAFAFA] sm:py-28">
      <div className="mx-auto w-[92%] max-w-[1260px]">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* Left Dramatic Condensed Headline */}
          <div className="lg:col-span-4">
            <h2 className="font-condensed text-[58px] leading-[0.92] text-[#FAFAFA] sm:text-[74px]">
              HOLD IT
              <br />
              IN YOUR HAND
            </h2>
            <p className="mt-5 max-w-xs text-[15px] leading-[1.65] text-white/70">
              Every Larch checkpoint starts right here: tap Today&apos;s node, speak a set in
              Hinglish, preview a 9:16 story card, or follow a friend&apos;s split in Club.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/demo')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#F59E0B] px-5 text-[13.5px] font-bold text-[#000000] transition-colors hover:bg-[#FBBF24] cursor-pointer"
              >
                <span>Open Full Mobile Replica</span>
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/app')}
                className="inline-flex min-h-[44px] items-center rounded-lg border border-white/22 px-4 text-[13.5px] font-bold text-[#FAFAFA] transition-colors hover:border-[#F59E0B] hover:text-[#F59E0B] cursor-pointer"
              >
                Start Fresh
              </button>
            </div>
          </div>

          {/* Center: Exact Compact 19.5:9 Live Mobile Phone (Fits 100% Inside One Window) */}
          <div ref={observerRef} className="flex justify-center lg:col-span-4">
            <div className="relative rounded-[44px] bg-[#161616] p-[8px] ring-1 ring-white/18 shadow-[0_32px_80px_rgba(0,0,0,0.8)]">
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
                  {mounted ? (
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
                      <button
                        type="button"
                        onClick={() => setMounted(true)}
                        className="rounded-lg bg-[#F59E0B] px-4 py-2 text-[13px] font-bold text-black cursor-pointer"
                      >
                        Load Live Demo
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Giant Tabular Readout + 4 Hairline Split Rows */}
          <div className="lg:col-span-4">
            <div className="flex items-baseline gap-2">
              <OdometerNumber
                value="14"
                className="font-condensed text-[96px] leading-none text-[#FAFAFA] sm:text-[124px]"
              />
              <span className="font-condensed text-[38px] text-[#F59E0B]">CP</span>
            </div>

            <dl className="mt-6">
              {PHONE_SPLITS.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-4 py-3.5 text-[13.5px]"
                  style={{ borderBottom: '1px solid rgba(255,255,255,0.14)' }}
                >
                  <dt className="font-mono text-white/55">{row.label}</dt>
                  <dd className="text-right font-bold text-[#FAFAFA]">{row.detail}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {/* 5 Architectural Track Lines Leading Into Rolling Stack Telemetry (exact HEAT transition) */}
        <div aria-hidden="true" className="mt-20 space-y-2.5 opacity-35">
          {[100, 92, 84, 72, 60].map((w) => (
            <div key={w} className="h-px bg-white/45" style={{ width: `${w}%` }} />
          ))}
        </div>

        {/* Giant Rolling Architecture Counters (100% factual, zero fake reviews) */}
        <div className="mt-16 text-center">
          <div className="inline-flex items-baseline justify-center gap-3">
            <span className="inline-block h-2.5 w-10 bg-[#F59E0B] align-middle sm:h-3 sm:w-14" />
            <OdometerNumber
              value="11"
              className="font-condensed text-[92px] leading-none text-[#FAFAFA] sm:text-[148px]"
            />
          </div>
          <p className="font-condensed mt-2 text-[28px] tracking-[0.03em] text-[#FAFAFA] sm:text-[42px]">
            SARVAM AI PRODUCTS WORKING QUIETLY
          </p>
          <p className="mx-auto mt-3 max-w-lg text-[14.5px] leading-[1.6] text-white/65">
            Voice transcription, Hinglish set parsing, 1-tap Club translation, split sheet OCR,
            spoken milestone cheers, and adaptive Cowork planning with zero client-exposed API keys.
          </p>

          <dl
            className="mx-auto mt-14 grid max-w-4xl grid-cols-2 gap-8 pt-10 sm:grid-cols-4"
            style={{ borderTop: '1px solid rgba(255,255,255,0.12)' }}
          >
            <div>
              <dd className="font-condensed text-[44px] leading-none text-[#FAFAFA] sm:text-[54px]">
                <OdometerNumber value="10" />
              </dd>
              <dt className="mt-2 text-[12px] font-semibold text-white/55">Indian Languages</dt>
            </div>
            <div>
              <dd className="font-condensed text-[44px] leading-none text-[#FAFAFA] sm:text-[54px]">
                <OdometerNumber value="1326" />
              </dd>
              <dt className="mt-2 text-[12px] font-semibold text-white/55">Offline Exercises</dt>
            </div>
            <div>
              <dd className="font-condensed text-[44px] leading-none text-[#F59E0B] sm:text-[54px]">
                <OdometerNumber value="$0" />
              </dd>
              <dt className="mt-2 text-[12px] font-semibold text-white/55">Cloud Photo Cost</dt>
            </div>
            <div>
              <dd className="font-condensed text-[44px] leading-none text-[#FAFAFA] sm:text-[54px]">
                <OdometerNumber value="100%" />
              </dd>
              <dt className="mt-2 text-[12px] font-semibold text-white/55">Local-First Dexie</dt>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
   2. ClubProfilesAndWeekSection (HEAT "COACHED BY SPRINTERS" + "THIS WEEK")
   ============================================================================ */
interface LifterCard {
  id: string;
  name: string;
  handle: string;
  split: string;
  rhythm: string;
  image: string;
  alt: string;
  exercises: string[];
}

const LIFTER_CARDS: readonly LifterCard[] = [
  {
    id: 'meera',
    name: 'Meera Nair',
    handle: '@meera.n · Mumbai',
    split: 'HYROX & Strength 4-Day',
    rhythm: '19 checkpoints · 4d/wk',
    image: '/images/editorial/kettlebell-portrait.jpg',
    alt: 'Meera Nair resting calmly with a kettlebell in morning gym light',
    exercises: ['Lat Pulldown 4x10', 'Back Squat 4x6', 'Sled Push 4x15m', 'Wall Balls 3x20'],
  },
  {
    id: 'kabir',
    name: 'Kabir Malhotra',
    handle: '@kabir.m · Bengaluru',
    split: 'Clean Push / Pull / Legs',
    rhythm: '22 checkpoints · 4d/wk',
    image: '/images/editorial/barbell-chalk.jpg',
    alt: 'Kabir Malhotra gripping a chalked barbell before a compound set',
    exercises: ['Barbell Bench 4x6', 'Lat Pulldown 4x8', 'Back Squat 4x6', 'Hamstring Curl 3x12'],
  },
  {
    id: 'rohan',
    name: 'Rohan Deshmukh',
    handle: '@rohan.d · Pune',
    split: 'Athletic Upper / Lower',
    rhythm: '16 checkpoints · 4d/wk',
    image: '/images/editorial/hyrox-sled.jpg',
    alt: 'Rohan Deshmukh pushing a heavy black sled across gym turf',
    exercises: ['Bench Press 4x6', 'Seated Cable Row 4x10', 'Sled Push 4x15m', 'RDL 3x8'],
  },
];

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const WEEK_SESSIONS: ReadonlyArray<{
  day: (typeof WEEK_DAYS)[number];
  time: string;
  title: string;
  where: string;
  lifter: string;
  kind: 'friends' | 'splits';
  progressPct: number;
  statusLabel: string;
}> = [
  {
    day: 'Mon',
    time: '06:15',
    title: 'UPPER PULL & CORE',
    where: 'HYROX Mumbai Prep',
    lifter: 'Meera Nair',
    kind: 'friends',
    progressPct: 80,
    statusLabel: '4 of 5 respect',
  },
  {
    day: 'Mon',
    time: '06:45',
    title: 'LOWER STRENGTH & HINGE',
    where: 'Clean Push / Pull / Legs',
    lifter: 'Kabir Malhotra',
    kind: 'splits',
    progressPct: 100,
    statusLabel: 'Shared split live',
  },
  {
    day: 'Tue',
    time: '07:00',
    title: 'HYROX SLED & WALL BALLS',
    where: 'with @Aarav · Turf Block',
    lifter: 'Rohan Deshmukh',
    kind: 'friends',
    progressPct: 90,
    statusLabel: '5 friends cheered',
  },
  {
    day: 'Wed',
    time: '06:30',
    title: 'UPPER PUSH RESET',
    where: '3-Day Calm Full Body',
    lifter: 'Priya Subramanian',
    kind: 'splits',
    progressPct: 65,
    statusLabel: '3 of 3 wk rhythm',
  },
  {
    day: 'Thu',
    time: '18:30',
    title: 'PULL & FARMERS CARRIES',
    where: 'Hinglish voice logged',
    lifter: 'Dev Kulkarni',
    kind: 'splits',
    progressPct: 88,
    statusLabel: '27 checkpoints',
  },
  {
    day: 'Fri',
    time: '07:15',
    title: 'RUNNER HOME DUMBBELLS',
    where: 'Mumbai 10K · 28d out',
    lifter: 'Ananya Verma',
    kind: 'friends',
    progressPct: 75,
    statusLabel: '8 friends cheered',
  },
  {
    day: 'Sat',
    time: '08:00',
    title: 'HALF-RACE SIMULATION',
    where: 'with @Rohan · HYROX Prep',
    lifter: 'Aarav (Demo)',
    kind: 'friends',
    progressPct: 100,
    statusLabel: 'Checkpoint #14',
  },
];

export interface ClubProfilesAndWeekSectionProps {
  onOpenDemo: () => void;
}

export const ClubProfilesAndWeekSection: React.FC<ClubProfilesAndWeekSectionProps> = ({
  onOpenDemo,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<'all' | (typeof WEEK_DAYS)[number]>('all');
  const [kindFilter, setKindFilter] = useState<'all' | 'friends' | 'splits'>('all');

  const filteredSessions = WEEK_SESSIONS.filter((s) => {
    if (selectedDay !== 'all' && s.day !== selectedDay) return false;
    if (kindFilter !== 'all' && s.kind !== kindFilter) return false;
    return true;
  });

  return (
    <section id="club" className="scroll-mt-16 py-20 sm:py-28">
      <div className="mx-auto w-[92%] max-w-[1260px]">
        {/* Part A: Followable Club Lifters (exact HEAT "COACHED BY SPRINTERS") */}
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <h2 className="font-condensed text-[54px] leading-[0.92] text-[var(--ink-primary)] sm:text-[72px]">
            FOLLOW REAL
            <br />
            LIFTERS
          </h2>
          <p className="max-w-sm text-[15px] leading-[1.6] text-[var(--ink-muted)]">
            Like Strava and Hevy, every profile in Club shows real consistency and the workout
            split they chose to share. Tap + to inspect exercises.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {LIFTER_CARDS.map((card) => {
            const open = expandedId === card.id;
            return (
              <article
                key={card.id}
                className="group relative aspect-[3/4] overflow-hidden rounded-xl bg-[#111111]"
              >
                <img
                  src={card.image}
                  alt={card.alt}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.22) 48%, rgba(0,0,0,0.88) 100%)',
                  }}
                />

                {/* Circular 1:1 + Button (true circle) */}
                <button
                  type="button"
                  onClick={() => setExpandedId(open ? null : card.id)}
                  aria-expanded={open}
                  aria-label={`Inspect ${card.name}'s shared split`}
                  className="absolute top-4 right-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#111111] shadow-md transition-transform hover:scale-105 cursor-pointer"
                >
                  {open ? <X size={18} /> : <Plus size={18} />}
                </button>

                <div className="absolute right-5 bottom-5 left-5 z-10 text-[#FAFAFA]">
                  <p className="text-[12px] font-bold text-[#F59E0B]">{card.rhythm}</p>
                  <h3 className="font-condensed mt-1 text-[32px] leading-none">{card.name}</h3>
                  <p className="mt-1 text-[13px] font-medium text-white/75">
                    {card.handle} · {card.split}
                  </p>

                  {open && (
                    <div className="mt-4 rounded-lg border border-white/15 bg-[#0A0A0A]/92 p-3.5 backdrop-blur-md">
                      <p className="text-[11px] font-bold tracking-[0.08em] text-[#F59E0B] uppercase">
                        Shared Split Preview
                      </p>
                      <ul className="mt-2 space-y-1 text-[12.5px] font-semibold text-white/85">
                        {card.exercises.map((ex) => (
                          <li key={ex}>{ex}</li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        onClick={onOpenDemo}
                        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-md bg-[#F59E0B] py-2 text-[12px] font-bold text-[#000000] cursor-pointer"
                      >
                        <span>Adopt Split in Club</span>
                        <ArrowRight size={13} />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {/* Part B: THIS WEEK in Club (exact HEAT "THIS WEEK" interactive table) */}
        <div id="club-week" className="mt-24 scroll-mt-20">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <h2 className="font-condensed text-[54px] leading-[0.94] text-[var(--ink-primary)] sm:text-[72px]">
              THIS WEEK
            </h2>
            <div className="flex items-center gap-1.5" role="group" aria-label="Filter Club sessions">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'friends', label: 'Friends' },
                  { id: 'splits', label: 'Splits' },
                ] as const
              ).map((f) => {
                const active = kindFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setKindFilter(f.id)}
                    aria-pressed={active}
                    className="rounded-md border px-3.5 py-2 text-[12.5px] font-bold transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--ink-primary)' : 'transparent',
                      borderColor: active ? 'var(--ink-primary)' : 'var(--border-subtle)',
                      color: active ? 'var(--bg-canvas)' : 'var(--ink-muted)',
                    }}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Select weekday">
            <button
              type="button"
              onClick={() => setSelectedDay('all')}
              aria-pressed={selectedDay === 'all'}
              className="rounded-md border px-3.5 py-2 text-[12.5px] font-bold transition-colors cursor-pointer"
              style={{
                backgroundColor: selectedDay === 'all' ? 'var(--ink-primary)' : 'transparent',
                borderColor:
                  selectedDay === 'all' ? 'var(--ink-primary)' : 'var(--border-subtle)',
                color: selectedDay === 'all' ? 'var(--bg-canvas)' : 'var(--ink-muted)',
              }}
            >
              All Days
            </button>
            {WEEK_DAYS.map((day) => {
              const active = selectedDay === day;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  aria-pressed={active}
                  className="rounded-md border px-3.5 py-2 text-[12.5px] font-bold transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--ink-primary)' : 'transparent',
                    borderColor: active ? 'var(--ink-primary)' : 'var(--border-subtle)',
                    color: active ? 'var(--bg-canvas)' : 'var(--ink-muted)',
                  }}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="mt-8">
            {filteredSessions.map((row, idx) => (
              <div
                key={`${row.day}-${row.time}-${row.title}`}
                className="grid grid-cols-1 items-center gap-4 py-5 md:grid-cols-12"
                style={{
                  borderTop: '1px solid var(--border-subtle)',
                  borderBottom:
                    idx === filteredSessions.length - 1
                      ? '1px solid var(--border-subtle)'
                      : undefined,
                }}
              >
                <div className="flex items-baseline gap-4 md:col-span-4">
                  <span className="num-tabular font-condensed text-[28px] leading-none text-[var(--ink-primary)]">
                    {row.time}
                  </span>
                  <span className="font-condensed text-[24px] leading-none text-[var(--ink-primary)]">
                    {row.title}
                  </span>
                </div>

                <div className="md:col-span-3">
                  <p className="text-[11px] font-bold text-[var(--ink-muted)] uppercase">Session</p>
                  <p className="mt-0.5 text-[13.5px] font-bold text-[var(--ink-primary)]">
                    {row.where}
                  </p>
                </div>

                <div className="md:col-span-2">
                  <p className="text-[11px] font-bold text-[var(--ink-muted)] uppercase">Lifter</p>
                  <p className="mt-0.5 text-[13.5px] font-bold text-[var(--ink-primary)]">
                    {row.lifter}
                  </p>
                </div>

                <div className="md:col-span-2">
                  <p className="text-[12px] font-semibold text-[var(--ink-muted)]">
                    {row.statusLabel}
                  </p>
                  <div className="mt-1.5 h-[3px] w-full overflow-hidden bg-[var(--border-subtle)]">
                    <div
                      className="h-full bg-[var(--brand-primary)]"
                      style={{ width: `${row.progressPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex md:col-span-1 md:justify-end">
                  <button
                    type="button"
                    onClick={onOpenDemo}
                    className="rounded-md bg-[var(--ink-primary)] px-4 py-2 text-[12.5px] font-bold text-[var(--bg-canvas)] transition-opacity hover:opacity-85 cursor-pointer"
                  >
                    Open
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
   3. HyroxEventAndBibsSection (HEAT "MONTHLY TIME TRIAL" + "PIN ON A NUMBER")
   ============================================================================ */
export interface HyroxEventAndBibsSectionProps {
  onNavigate: (path: string) => void;
}

const BIB_INFO_TABS = {
  privacy: [
    {
      title: 'Private by default',
      body: 'Exact kg stay inside your personal vault unless you explicitly opt to show a PR.',
    },
    {
      title: 'On-device photos',
      body: 'Every progress photo stays in your browser IndexedDB. Never uploaded to any server.',
    },
    {
      title: 'Zero fake clout',
      body: 'No global stranger rankings. Accountability lives among mutual friends who actually train with you.',
    },
  ],
  sharing: [
    {
      title: '9:16 Story Cards',
      body: 'HTML5 Canvas renders a sharp 1080x1920 PNG right on your phone for Instagram and X.',
    },
    {
      title: 'Tag @Partner',
      body: 'Stamp the friend who lifted beside you right onto your checkpoint and Club reflection.',
    },
    {
      title: 'HYROX & Events',
      body: 'Track countdowns and flaunt event-prep milestones across your checkpoints and cards.',
    },
  ],
  club: [
    {
      title: 'Follow real lifters',
      body: 'Browse training profiles like Strava and Hevy without noisy algorithmic feeds.',
    },
    {
      title: 'Inspect shared splits',
      body: 'See day-by-day exercises a friend runs and tap Add Split to My Plan in one step.',
    },
    {
      title: '10 Indian languages',
      body: 'Translate reflections and hear warm milestone cheers across 10 Indian languages.',
    },
  ],
} as const;

export const HyroxEventAndBibsSection: React.FC<HyroxEventAndBibsSectionProps> = ({
  onNavigate,
}) => {
  const [bibTab, setBibTab] = useState<'privacy' | 'sharing' | 'club'>('sharing');
  const [secondsTick, setSecondsTick] = useState(41);

  useEffect(() => {
    const id = window.setInterval(() => {
      setSecondsTick((prev) => (prev <= 1 ? 59 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <>
      {/* Full-Bleed HYROX Event Countdown Banner (exact HEAT "THE MONTHLY TIME TRIAL") */}
      <section id="hyrox" className="relative scroll-mt-16 overflow-hidden py-24 sm:py-32">
        <img
          src="/images/editorial/training-partners.jpg"
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(10, 8, 5, 0.42) 0%, rgba(10, 8, 5, 0.84) 54%, rgba(10, 8, 5, 0.94) 100%)',
          }}
        />

        <div className="relative z-10 mx-auto w-[92%] max-w-[1260px]">
          <div className="ml-auto max-w-xl text-[#FAFAFA]">
            <p className="text-[12px] font-bold tracking-[0.12em] text-[#F59E0B] uppercase">
              Feb 5, 2027 · Event Prep Journey
            </p>
            <h2 className="font-condensed mt-2 text-[56px] leading-[0.92] sm:text-[74px]">
              HYROX MUMBAI
              <br />
              PREP TRACK
            </h2>

            {/* Live Countdown Strip */}
            <div className="num-tabular mt-6 grid max-w-md grid-cols-4 gap-4">
              {[
                { val: '41', unit: 'Days' },
                { val: '08', unit: 'Hours' },
                { val: '14', unit: 'Minutes' },
                { val: String(secondsTick).padStart(2, '0'), unit: 'Seconds' },
              ].map((c) => (
                <div key={c.unit}>
                  <p className="font-condensed text-[42px] leading-none text-[#FAFAFA] sm:text-[52px]">
                    {c.val}
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-white/60">{c.unit}</p>
                </div>
              ))}
            </div>

            <p className="mt-6 text-[15px] leading-[1.6] text-white/75">
              Turn solo prep weeks into flauntable checkpoints. Track race stations, log sled sets
              by voice, and stamp every milestone onto your 9:16 card.
            </p>

            <div className="mt-7">
              {[
                { block: 'BLOCK 1', meta: 'Sled Push & Engine', tag: '4 x 15m' },
                { block: 'BLOCK 2', meta: 'Farmers Carry & Grip', tag: '3 x 25m' },
                { block: 'BLOCK 3', meta: 'Sandbag Lunges & Wall Balls', tag: '16 reps' },
                { block: 'BLOCK 4', meta: 'Half-Race Simulation', tag: 'with @Rohan' },
              ].map((row) => (
                <div
                  key={row.block}
                  className="flex items-center justify-between gap-4 py-3 text-[13.5px]"
                  style={{ borderBottom: '1px solid rgba(255,255,255,0.16)' }}
                >
                  <div className="flex items-baseline gap-4">
                    <span className="font-condensed text-[20px] text-[#F59E0B]">{row.block}</span>
                    <span className="font-semibold text-white/85">{row.meta}</span>
                  </div>
                  <span className="num-tabular text-[12px] font-bold text-white/60">{row.tag}</span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('/demo')}
              className="mt-7 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#FAFAFA] px-5 text-[13.5px] font-bold text-[#111111] transition-colors hover:bg-[#F59E0B] cursor-pointer"
            >
              <span>Try Event Prep in Demo</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </section>

      {/* Terracotta-Amber Race Bib Cards Section (exact HEAT "PIN ON A NUMBER") */}
      <section
        id="sharing"
        className="scroll-mt-16 py-24 text-[#FAFAFA] sm:py-32"
        style={{
          background: 'linear-gradient(180deg, #7A2B18 0%, #592012 100%)',
        }}
      >
        <div className="mx-auto w-[92%] max-w-[1200px]">
          <div className="text-center">
            <h2 className="font-condensed text-[56px] leading-[0.94] text-[#FAFAFA] sm:text-[78px]">
              SHARE YOUR CHECKPOINT
            </h2>
            <p className="mx-auto mt-3 max-w-md text-[15px] leading-[1.6] text-white/80">
              Free, open source, and offline-first. Three connected worlds built to keep your gym
              habit steady at $0 cloud photo cost.
            </p>
          </div>

          {/* 3 Race-Bib Architectural Cards (center card elevated) */}
          <div className="mt-14 grid grid-cols-1 items-center gap-6 md:grid-cols-3">
            {/* Bib 1: For You */}
            <div className="flex flex-col rounded-xl bg-[#FAF8F4] p-6 text-[#181510] shadow-[0_24px_56px_rgba(0,0,0,0.28)] md:-rotate-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#61584A]">
                <span className="font-condensed text-[15px] text-[#181510]">LARCH</span>
                <span>Part 01</span>
              </div>
              <div className="my-6 text-center">
                <OdometerNumber
                  value="$0"
                  className="font-condensed text-[72px] leading-none text-[#181510]"
                />
                <p className="mt-1 text-[12px] font-bold text-[#61584A]">offline-first forever</p>
              </div>
              <div className="pt-4" style={{ borderTop: '1px solid #E5DCCB' }}>
                <div className="flex items-baseline justify-between">
                  <h3 className="font-condensed text-[28px] leading-none">FOR YOU</h3>
                  <span className="text-[11px] font-bold text-[#61584A]">Logging</span>
                </div>
                <ul className="mt-3 space-y-1.5 text-[13px] font-semibold text-[#61584A]">
                  <li>Scrollable checkpoint trail</li>
                  <li>1,326 exercises &amp; plate math</li>
                  <li>On-device private photo vault</li>
                </ul>
                <button
                  type="button"
                  onClick={() => onNavigate('/demo')}
                  className="mt-6 flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#181510] text-[13px] font-bold text-[#FAF8F4] transition-opacity hover:opacity-90 cursor-pointer"
                >
                  Explore For You
                </button>
              </div>
            </div>

            {/* Bib 2: Sharing (Elevated Center Focal Bib) */}
            <div className="flex flex-col rounded-xl bg-[#FFFFFF] p-7 text-[#181510] shadow-[0_32px_72px_rgba(0,0,0,0.42)] md:-translate-y-3">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#61584A]">
                <span className="font-condensed text-[15px] text-[#9A6408]">LARCH · SIGNATURE</span>
                <span>Part 02</span>
              </div>
              <div className="my-7 text-center">
                <OdometerNumber
                  value="9:16"
                  className="font-condensed text-[84px] leading-none text-[#181510]"
                />
                <p className="mt-1 text-[12px] font-bold text-[#9A6408]">Strava-style story PNG</p>
              </div>
              <div className="pt-4" style={{ borderTop: '1px solid #E5DCCB' }}>
                <div className="flex items-baseline justify-between">
                  <h3 className="font-condensed text-[30px] leading-none">SHARING</h3>
                  <span className="text-[11px] font-bold text-[#9A6408]">$0 Cloud Media</span>
                </div>
                <ul className="mt-3 space-y-1.5 text-[13.5px] font-semibold text-[#61584A]">
                  <li>Rendered locally on your device</li>
                  <li>Tag friends training beside you</li>
                  <li>Mutual friends leaderboard only</li>
                </ul>
                <button
                  type="button"
                  onClick={() => onNavigate('/demo')}
                  className="mt-6 flex min-h-[46px] w-full items-center justify-center rounded-lg bg-[#9A6408] text-[13.5px] font-bold text-white transition-colors hover:bg-[#7A4F06] cursor-pointer"
                >
                  Open Live Demo
                </button>
              </div>
            </div>

            {/* Bib 3: Club */}
            <div className="flex flex-col rounded-xl bg-[#FAF8F4] p-6 text-[#181510] shadow-[0_24px_56px_rgba(0,0,0,0.28)] md:rotate-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#61584A]">
                <span className="font-condensed text-[15px] text-[#181510]">LARCH</span>
                <span>Part 03</span>
              </div>
              <div className="my-6 text-center">
                <OdometerNumber
                  value="10"
                  className="font-condensed text-[72px] leading-none text-[#181510]"
                />
                <p className="mt-1 text-[12px] font-bold text-[#61584A]">Indian languages</p>
              </div>
              <div className="pt-4" style={{ borderTop: '1px solid #E5DCCB' }}>
                <div className="flex items-baseline justify-between">
                  <h3 className="font-condensed text-[28px] leading-none">CLUB</h3>
                  <span className="text-[11px] font-bold text-[#61584A]">Splits &amp; Profiles</span>
                </div>
                <ul className="mt-3 space-y-1.5 text-[13px] font-semibold text-[#61584A]">
                  <li>Follow friends like Strava &amp; Hevy</li>
                  <li>Inspect &amp; adopt shared splits</li>
                  <li>1-tap Mayura reflection translate</li>
                </ul>
                <button
                  type="button"
                  onClick={() => onNavigate('/demo')}
                  className="mt-6 flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#181510] text-[13px] font-bold text-[#FAF8F4] transition-opacity hover:opacity-90 cursor-pointer"
                >
                  Explore Club Splits
                </button>
              </div>
            </div>
          </div>

          {/* 3-Tab Bottom Architectural Strip (exact HEAT "What's Included / How It Works / Cancelling") */}
          <div className="mt-14 flex flex-col items-center">
            <div
              role="tablist"
              aria-label="How Larch works details"
              className="inline-flex flex-wrap justify-center gap-2"
            >
              {(
                [
                  { id: 'privacy', label: "What's Private" },
                  { id: 'sharing', label: 'How Sharing Works' },
                  { id: 'club', label: 'Club & Splits' },
                ] as const
              ).map((t) => {
                const active = bibTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setBibTab(t.id)}
                    className="rounded-md border px-4 py-2 text-[12.5px] font-bold transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? '#FAF8F4' : 'transparent',
                      borderColor: active ? '#FAF8F4' : 'rgba(255,255,255,0.28)',
                      color: active ? '#181510' : '#FAF8F4',
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            <div
              className="mt-10 grid w-full grid-cols-1 gap-8 pt-8 md:grid-cols-3"
              style={{ borderTop: '1px solid rgba(255,255,255,0.18)' }}
            >
              {BIB_INFO_TABS[bibTab].map((col) => (
                <div key={col.title}>
                  <h4 className="font-display text-[15px] font-bold text-[#FAF8F4]">
                    {col.title}
                  </h4>
                  <p className="mt-1.5 text-[13.5px] leading-[1.6] text-white/75">{col.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
};

/* ============================================================================
   4. SplitFaqAndKineticFooter (HEAT "QUESTIONS" + "SEE YOU AT THE LINE" + Kinetic LARCH)
   ============================================================================ */
const FAQ_ROWS = [
  {
    q: 'Why no calories, workout timers, or GPS gym pins?',
    a: 'Real lifting includes waiting for a rack, spotting a friend, and training in home or society gyms. Larch tracks sets and permanent checkpoints without buzzer stress or invasive location tracking.',
  },
  {
    q: 'Are my progress photos ever uploaded to a server?',
    a: 'Never. Every progress photo stays strictly in your own device IndexedDB vault, and 9:16 Story Cards render locally via HTML5 Canvas at $0 cloud media cost.',
  },
  {
    q: 'Can I follow friends and adopt their workout split?',
    a: 'Yes. Open Club -> Profiles inside the app to follow friends, inspect their day-by-day shared workout split, and tap Add Split to My Plan to load it immediately.',
  },
  {
    q: 'How do the 11 Sarvam AI products and 10 Indian languages work?',
    a: 'Voice transcription, Hinglish set parsing, readiness triage, 1-tap Club translation, trainer sheet OCR, spoken cheers, and adaptive Cowork weekly plans all run via validated server-side routes with offline fallbacks.',
  },
  {
    q: 'Can I import my old logs from Strong or Hevy?',
    a: 'Yes. Open Settings inside Larch to import Strong, Hevy, or FitNotes CSV files directly into local Dexie storage, or scan a paper split sheet with Document AI.',
  },
] as const;

export interface SplitFaqAndKineticFooterProps {
  githubUrl: string;
  onNavigate: (path: string) => void;
}

export const SplitFaqAndKineticFooter: React.FC<SplitFaqAndKineticFooterProps> = ({
  githubUrl,
  onNavigate,
}) => {
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <>
      {/* Split Sticky-Left FAQ (exact HEAT "QUESTIONS") */}
      <section id="faq" className="scroll-mt-20 py-24 sm:py-32">
        <div className="mx-auto w-[92%] max-w-[1260px]">
          <div className="grid items-start gap-10 lg:grid-cols-12">
            <div className="lg:sticky lg:top-28 lg:col-span-4">
              <h2 className="font-condensed text-[54px] leading-[0.94] text-[var(--ink-primary)] sm:text-[68px]">
                QUESTIONS
              </h2>
              <p className="mt-4 max-w-xs text-[14.5px] leading-[1.6] text-[var(--ink-muted)]">
                Clean-room MIT build with transparent architecture, zero ads, and zero cloud photo
                hosting.
              </p>
              <a
                href={githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--ink-primary)] px-4 text-[13px] font-bold text-[var(--bg-canvas)] transition-opacity hover:opacity-85"
              >
                <span>Inspect on GitHub</span>
                <ArrowUpRight size={14} />
              </a>
            </div>

            <div className="lg:col-span-8">
              {FAQ_ROWS.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div
                    key={item.q}
                    style={{
                      borderTop: '1px solid var(--border-subtle)',
                      borderBottom:
                        idx === FAQ_ROWS.length - 1 ? '1px solid var(--border-subtle)' : undefined,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(open ? -1 : idx)}
                      aria-expanded={open}
                      className="flex w-full items-center justify-between gap-4 py-6 text-left text-[17px] font-bold text-[var(--ink-primary)] transition-colors hover:text-[var(--brand-primary)] cursor-pointer"
                    >
                      <span>{item.q}</span>
                      <span className="shrink-0 text-[var(--ink-muted)]">
                        {open ? <Minus size={18} /> : <Plus size={18} />}
                      </span>
                    </button>
                    {open && (
                      <p className="pb-6 pr-8 text-[14.5px] leading-[1.68] text-[var(--ink-muted)]">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Full-Bleed Dark Stadium Lights Banner (exact HEAT "SEE YOU AT THE LINE") */}
      <section className="relative overflow-hidden bg-[#000000] py-28 text-center text-[#FAFAFA] sm:py-36">
        <img
          src="/images/editorial/golden-floor.jpg"
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.68) 70%, #000000 100%)',
          }}
        />
        <div className="relative z-10 mx-auto w-[92%] max-w-4xl">
          <h2 className="font-condensed text-[60px] leading-[0.94] text-[#FAFAFA] sm:text-[96px] lg:text-[112px]">
            SEE YOU ON THE FLOOR
          </h2>
          <p className="mt-4 text-[16px] font-medium text-white/75">
            First checkpoint takes 15 seconds. Bring your rhythm, we&apos;ll keep it calm.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/demo')}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#F59E0B] px-6 text-[14px] font-bold text-[#000000] transition-colors hover:bg-[#FBBF24] cursor-pointer"
            >
              <span>Try Live Demo</span>
              <ArrowRight size={15} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/app')}
              className="inline-flex min-h-[46px] items-center rounded-lg border border-white/25 px-6 text-[14px] font-bold text-[#FAFAFA] transition-colors hover:border-[#F59E0B] hover:text-[#F59E0B] cursor-pointer"
            >
              Start Fresh
            </button>
          </div>
        </div>
      </section>

      {/* Pure Black Kinetic Footer with Monumental Sweeping L A R C H Wordmark (exact HEAT close) */}
      <footer className="overflow-hidden bg-[#000000] pt-14 pb-8 text-[#FAFAFA]">
        <div className="mx-auto w-[92%] max-w-[1260px]">
          {/* Top Action Bar */}
          <div
            className="flex flex-col justify-between gap-6 pb-10 md:flex-row md:items-center"
            style={{ borderBottom: '1px solid rgba(255,255,255,0.12)' }}
          >
            <div>
              <h3 className="font-condensed text-[34px] leading-none text-[#FAFAFA] sm:text-[42px]">
                START YOUR OWN TRAIL
              </h3>
              <p className="mt-1.5 text-[13.5px] text-white/60">
                Offline-first checkpoints, 9:16 Strava-style cards, and followable Club splits.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('/demo')}
                className="inline-flex min-h-[42px] items-center rounded-lg bg-[#FAFAFA] px-5 text-[13px] font-bold text-[#000000] transition-colors hover:bg-[#F59E0B] cursor-pointer"
              >
                Open Mobile Demo
              </button>
              <a
                href={githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-white/20 px-4 text-[13px] font-bold text-[#FAFAFA] transition-colors hover:border-[#F59E0B] hover:text-[#F59E0B]"
              >
                <span>GitHub</span>
                <ArrowUpRight size={14} />
              </a>
            </div>
          </div>

          {/* 4-Column Quiet Utility Grid */}
          <div className="grid grid-cols-2 gap-8 py-10 text-[13.5px] sm:grid-cols-4">
            <div>
              <p className="text-[11px] font-bold tracking-[0.08em] text-white/45 uppercase">
                For You
              </p>
              <ul className="mt-3 space-y-2 text-white/80">
                <li>
                  <a href="#method" className="hover:text-[#F59E0B]">
                    Checkpoint Trail
                  </a>
                </li>
                <li>
                  <a href="#method" className="hover:text-[#F59E0B]">
                    3-Mode Muscle Map
                  </a>
                </li>
                <li>
                  <a href="#rhythm" className="hover:text-[#F59E0B]">
                    Find Your Rhythm
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-bold tracking-[0.08em] text-white/45 uppercase">
                Sharing
              </p>
              <ul className="mt-3 space-y-2 text-white/80">
                <li>
                  <a href="#sharing" className="hover:text-[#F59E0B]">
                    9:16 Story Cards
                  </a>
                </li>
                <li>
                  <a href="#hyrox" className="hover:text-[#F59E0B]">
                    HYROX Prep Track
                  </a>
                </li>
                <li>
                  <a href="#sharing" className="hover:text-[#F59E0B]">
                    Mutual Friends Board
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-bold tracking-[0.08em] text-white/45 uppercase">
                Club
              </p>
              <ul className="mt-3 space-y-2 text-white/80">
                <li>
                  <a href="#club" className="hover:text-[#F59E0B]">
                    Followable Profiles
                  </a>
                </li>
                <li>
                  <a href="#splits" className="hover:text-[#F59E0B]">
                    Shared Workout Splits
                  </a>
                </li>
                <li>
                  <a href="#club-week" className="hover:text-[#F59E0B]">
                    This Week Feed
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-bold tracking-[0.08em] text-white/45 uppercase">
                Built With
              </p>
              <ul className="mt-3 space-y-2 text-white/80">
                <li>
                  <a href="#sarvam" className="hover:text-[#F59E0B]">
                    11 Sarvam AI Products
                  </a>
                </li>
                <li>
                  <a
                    href={`${githubUrl}/blob/main/NOTICE.md`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#F59E0B]"
                  >
                    MIT Attributions
                  </a>
                </li>
                <li>
                  <a
                    href="https://x.com/pratik_buildz"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#F59E0B]"
                  >
                    Updates on X
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* Monumental Full-Width Kinetic L A R C H Letter Wave (exact HEAT sweeping wordmark) */}
          <div
            aria-hidden="true"
            className="flex w-full items-center justify-between py-2 select-none"
          >
            {['L', 'A', 'R', 'C', 'H'].map((letter, idx) => (
              <span
                key={letter}
                className="font-condensed larch-kinetic-letter block text-center leading-[0.84]"
                style={
                  {
                    fontSize: 'clamp(5.2rem, 23vw, 19.5rem)',
                    '--letter-delay': `${idx * 0.42}s`,
                  } as React.CSSProperties
                }
              >
                {letter}
              </span>
            ))}
          </div>

          {/* Bottom Legal Row */}
          <div
            className="mt-6 flex flex-wrap items-center justify-between gap-4 pt-5 text-[12px] text-white/45"
            style={{ borderTop: '1px solid rgba(255,255,255,0.1)' }}
          >
            <p>© 2026 Larch · Clean-room MIT build · Progress photos stay on your device</p>
            <div className="flex items-center gap-5">
              <a href="#faq" className="hover:text-white">
                Privacy
              </a>
              <a
                href={githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white"
              >
                GitHub
              </a>
              <a href="#top" className="hover:text-[#F59E0B]">
                Back to Top
              </a>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
};
