import React, { useEffect, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { FlowButton } from '../fcore';
import { OdometerNumber } from './KineticPrimitives';
import { LiveDemoPhone } from './MobileDemoShowcase';

function useReducedMotionPref(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  return reduced;
}

function useInViewport(ref: React.RefObject<Element | null>): boolean {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        setVisible(entries.some((e) => e.isIntersecting));
      },
      { threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return visible;
}

/* ============================================================================
   1. LivePhoneDarkStage (Dark Centerpiece: Mutual Friends Leaderboard)
   ============================================================================ */
export interface LivePhoneDarkStageProps {
  onNavigate: (path: string) => void;
}

const PHONE_HIGHLIGHTS = [
  { id: '01', text: 'Mutual friends leaderboard only' },
  { id: '02', text: 'Tag the friend who lifted beside you' },
  { id: '03', text: 'Post on your favourite platforms' },
  { id: '04', text: 'Zero stranger rankings or noise' },
] as const;

export const LivePhoneDarkStage: React.FC<LivePhoneDarkStageProps> = ({ onNavigate }) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const isVisible = useInViewport(sectionRef);
  const reducedMotion = useReducedMotionPref();
  const [activeHighlight, setActiveHighlight] = useState(0);

  useEffect(() => {
    if (!isVisible || reducedMotion) return;
    const id = window.setInterval(() => {
      setActiveHighlight((prev) => (prev + 1) % PHONE_HIGHLIGHTS.length);
    }, 2600);
    return () => window.clearInterval(id);
  }, [isVisible, reducedMotion]);

  return (
    <section ref={sectionRef} id="demo" className="scroll-mt-14 bg-[#000000] py-20 text-[#FAFAFA] sm:py-28">
      <div className="mx-auto w-[92%] max-w-[1260px]">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* Left Dramatic Condensed Headline */}
          <div className="lg:col-span-4">
            <h2 className="font-condensed text-[50px] leading-[1.02] text-[#FAFAFA] sm:text-[66px]">
              Friends Who
              <br />
              Show Up
            </h2>
            <p className="mt-4 max-w-xs text-[15.5px] leading-[1.6] text-white/75">
              A private board strictly for friends who train with you. Cheer real consistency with
              zero stranger noise.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <FlowButton
                variant="primary"
                onClick={() => onNavigate('/demo?tab=club&clubView=board')}
              >
                Open Friends Board
              </FlowButton>
              <FlowButton variant="on-dark" onClick={() => onNavigate('/app')}>
                Start Fresh
              </FlowButton>
            </div>
          </div>

          {/* Center: Exact Compact 19.5:9 Live Mobile Phone Opened to Mutual Friends Leaderboard */}
          <div className="lg:col-span-4">
            <LiveDemoPhone
              src="/demo?embed=1&tab=club&clubView=board"
              title="Larch mutual friends leaderboard mobile demo"
              surface="dark"
            />
          </div>

          {/* Right: Kinetic Tabular Readout + Animated Cadence Highlights */}
          <div className="lg:col-span-4">
            <div className="border-b border-white/14 pb-6">
              <p className="font-mono text-[11px] font-bold tracking-[0.18em] text-[#F59E0B] uppercase">
                Live Consistency Cadence
              </p>
              <div className="mt-2 flex items-baseline gap-3">
                <OdometerNumber
                  value="14"
                  className="font-condensed text-[104px] leading-none text-[#FAFAFA] sm:text-[132px]"
                />
                <span className="font-condensed text-[34px] text-[#F59E0B]">
                  Sessions
                </span>
              </div>
              <div className="mt-4 h-[2px] w-full overflow-hidden bg-white/12">
                <div
                  className="h-full bg-[#F59E0B] transition-all duration-700 ease-out"
                  style={{
                    width: `${Math.round(((activeHighlight + 1) / PHONE_HIGHLIGHTS.length) * 100)}%`,
                  }}
                />
              </div>
            </div>

            <ul className="mt-6 space-y-2.5">
              {PHONE_HIGHLIGHTS.map((item, idx) => {
                const isActive = idx === activeHighlight;
                return (
                  <li
                    key={item.id}
                    onMouseEnter={() => setActiveHighlight(idx)}
                    className="group flex items-center gap-3.5 rounded-lg px-3 py-2.5 transition-all duration-400"
                    style={{
                      backgroundColor: isActive ? 'rgba(245, 158, 11, 0.11)' : 'transparent',
                      transform: isActive ? 'translateX(6px)' : 'translateX(0px)',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="font-mono text-[16px] leading-none font-extrabold transition-colors duration-300"
                      style={{ color: isActive ? '#F59E0B' : 'rgba(245, 158, 11, 0.45)' }}
                    >
                      -
                    </span>
                    <span
                      className="text-[15.5px] font-bold transition-colors duration-300"
                      style={{ color: isActive ? '#FFFFFF' : 'rgba(255, 255, 255, 0.58)' }}
                    >
                      {item.text}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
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
    image: '/images/editorial/runner-twilight.jpg',
    alt: 'Silhouette of a female runner in mid-stride along a waterfront at dusk',
    exercises: ['Lat Pulldown 4x10', 'Back Squat 4x6', 'Sled Push 4x15m', 'Wall Balls 3x20'],
  },
  {
    id: 'kabir',
    name: 'Kabir Malhotra',
    handle: '@kabir.m · Bengaluru',
    split: 'Clean Push / Pull / Legs',
    rhythm: '22 checkpoints · 4d/wk',
    image: '/images/editorial/grit-portrait.jpg',
    alt: 'Intimate monochrome low-key portrait of an athlete emerging from shadow after a hard effort',
    exercises: ['Barbell Bench 4x6', 'Lat Pulldown 4x8', 'Back Squat 4x6', 'Hamstring Curl 3x12'],
  },
  {
    id: 'rohan',
    name: 'Rohan Deshmukh',
    handle: '@rohan.d · Pune',
    split: 'Athletic Upper / Lower',
    rhythm: '16 checkpoints · 4d/wk',
    image: '/images/editorial/stairs-spotlight.jpg',
    alt: 'Athlete driving up dark concrete stairs beneath a single shaft of overhead light',
    exercises: ['Bench Press 4x6', 'Seated Cable Row 4x10', 'Sled Push 4x15m', 'RDL 3x8'],
  },
];

export interface ClubProfilesAndWeekSectionProps {
  onOpenDemo: () => void;
}

export const ClubProfilesAndWeekSection: React.FC<ClubProfilesAndWeekSectionProps> = ({
  onOpenDemo,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <section id="club" className="scroll-mt-16 py-20 sm:py-28">
      <div className="mx-auto w-[92%] max-w-[1260px]">
        {/* Followable Club Lifters */}
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <h2 className="font-condensed text-[48px] leading-[1.02] text-[var(--ink-primary)] sm:text-[64px]">
            Follow Real
            <br />
            Lifters
          </h2>
          <p className="max-w-sm text-[16px] leading-[1.55] font-medium text-[var(--ink-muted)]">
            Follow your favourites and their journey.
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
                  decoding="async"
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
                      <div className="mt-3">
                        <FlowButton variant="primary" size="sm" fullWidth onClick={onOpenDemo}>
                          Adopt Split in Connect
                        </FlowButton>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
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
      body: 'Your weights stay private unless you choose to highlight a personal best.',
    },
    {
      title: 'Photos stay on your phone',
      body: 'Every progress photo stays strictly on your device and is never uploaded.',
    },
    {
      title: 'Zero stranger noise',
      body: 'No global leaderboards. Just real accountability with friends who train.',
    },
  ],
  sharing: [
    {
      title: 'Ready-to-post story cards',
      body: 'Export crisp workout cards straight from your phone to Instagram, WhatsApp, or X.',
    },
    {
      title: 'Tag @Partner',
      body: 'Stamp the friend who lifted beside you right onto your session and card.',
    },
    {
      title: 'Event focus countdowns',
      body: 'Count down to race day or a personal goal with custom prep routines.',
    },
  ],
  club: [
    {
      title: 'Follow your favourites',
      body: 'Follow friends and training partners without noisy algorithmic feeds.',
    },
    {
      title: 'Copy shared splits',
      body: 'Open any shared routine and add it to your own plan in one tap.',
    },
    {
      title: '10 Indian languages',
      body: 'Read updates and hear milestone cheers in your own language.',
    },
  ],
} as const;

const HyroxCountdown: React.FC = React.memo(() => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const isVisible = useInViewport(hostRef);
  const reducedMotion = useReducedMotionPref();
  const [secondsTick, setSecondsTick] = useState(41);

  useEffect(() => {
    if (!isVisible || reducedMotion) return;
    const id = window.setInterval(() => {
      setSecondsTick((prev) => (prev <= 1 ? 59 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isVisible, reducedMotion]);

  return (
    <div ref={hostRef} className="num-tabular mt-6 grid max-w-md grid-cols-4 gap-4">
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
  );
});
HyroxCountdown.displayName = 'HyroxCountdown';

export const HyroxEventAndBibsSection: React.FC<HyroxEventAndBibsSectionProps> = ({
  onNavigate,
}) => {
  const [bibTab, setBibTab] = useState<'privacy' | 'sharing' | 'club'>('sharing');

  return (
    <>
      {/* Full-Bleed HYROX Event Countdown Banner (exact HEAT "THE MONTHLY TIME TRIAL") */}
      <section id="hyrox" className="relative scroll-mt-16 overflow-hidden py-24 sm:py-32">
        <img
          src="/images/editorial/partners-dawn.jpg"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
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
              Custom Countdown · Focus Mode
            </p>
            <h2 className="font-condensed mt-2 text-[48px] leading-[1.02] sm:text-[66px]">
              Event-Based
              <br />
              Focus Prep
            </h2>

            {/* Isolated Live Countdown Strip (pauses off-screen / reduced motion) */}
            <HyroxCountdown />

            <p className="mt-6 text-[16.5px] leading-[1.55] font-medium text-white/85">
              Create your customised focus routines.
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

            <div className="mt-7">
              <FlowButton variant="light" onClick={() => onNavigate('/demo')}>
                Try Event Prep in Demo
              </FlowButton>
            </div>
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
            <h2 className="font-condensed text-[48px] leading-[1.02] text-[#FAFAFA] sm:text-[68px]">
              Share Your Checkpoint
            </h2>
            <p className="mx-auto mt-3 max-w-md text-[15px] leading-[1.6] text-white/80">
              Offline-first and built to stay out of your way. Three connected worlds designed to
              keep your gym habit steady every week.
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
                  value="1,326"
                  className="font-condensed text-[72px] leading-none text-[#181510]"
                />
                <p className="mt-1 text-[12px] font-bold text-[#61584A]">offline-first exercises</p>
              </div>
              <div className="pt-4" style={{ borderTop: '1px solid #E5DCCB' }}>
                <div className="flex items-baseline justify-between">
                  <h3 className="font-condensed text-[26px] leading-none">For You</h3>
                  <span className="text-[11px] font-bold text-[#61584A]">Logging</span>
                </div>
                <ul className="mt-3 space-y-1.5 text-[13px] font-semibold text-[#61584A]">
                  <li>Scrollable checkpoint trail</li>
                  <li>1,326 exercises &amp; plate math</li>
                  <li>On-device private photo vault</li>
                </ul>
                <div className="mt-6">
                  <FlowButton
                    variant="dark-solid"
                    size="sm"
                    fullWidth
                    onClick={() => onNavigate('/demo')}
                  >
                    Explore For You
                  </FlowButton>
                </div>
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
                <p className="mt-1 text-[12px] font-bold text-[#9A6408]">ready to post anywhere</p>
              </div>
              <div className="pt-4" style={{ borderTop: '1px solid #E5DCCB' }}>
                <div className="flex items-baseline justify-between">
                  <h3 className="font-condensed text-[28px] leading-none">Sharing</h3>
                  <span className="text-[11px] font-bold text-[#9A6408]">Story Cards</span>
                </div>
                <ul className="mt-3 space-y-1.5 text-[13.5px] font-semibold text-[#61584A]">
                  <li>Post on your favourite platforms</li>
                  <li>Tag friends training beside you</li>
                  <li>Mutual friends leaderboard only</li>
                </ul>
                <div className="mt-6">
                  <FlowButton
                    variant="primary"
                    size="sm"
                    fullWidth
                    onClick={() => onNavigate('/demo')}
                  >
                    Open Live Demo
                  </FlowButton>
                </div>
              </div>
            </div>

            {/* Bib 3: Connect */}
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
                  <h3 className="font-condensed text-[26px] leading-none">Connect</h3>
                  <span className="text-[11px] font-bold text-[#61584A]">Splits &amp; Profiles</span>
                </div>
                <ul className="mt-3 space-y-1.5 text-[13px] font-semibold text-[#61584A]">
                  <li>Follow friends &amp; training partners</li>
                  <li>Inspect &amp; adopt shared splits</li>
                  <li>1-tap Mayura reflection translate</li>
                </ul>
                <div className="mt-6">
                  <FlowButton
                    variant="dark-solid"
                    size="sm"
                    fullWidth
                    onClick={() => onNavigate('/demo?tab=club')}
                  >
                    Explore Connect
                  </FlowButton>
                </div>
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
                  { id: 'club', label: 'Connect & Splits' },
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
   4. SplitFaqSection (HEAT "QUESTIONS" sticky-left accordion)
   ============================================================================ */
const FAQ_ROWS = [
  {
    q: 'Why no calories, workout timers, or GPS pins?',
    a: 'Real lifting means waiting for a rack, spotting a friend, and training at your own pace. Larch tracks your sets and progress without buzzers or location tracking.',
  },
  {
    q: 'Are my progress photos ever uploaded?',
    a: 'Never. Every progress photo stays strictly on your own phone, and workout story cards are created right on your device.',
  },
  {
    q: 'Can I follow friends and copy their workout split?',
    a: 'Yes. Open Connect inside the app to follow friends, view their shared routine, and add it to your own plan in one tap.',
  },
  {
    q: 'How do the 10 Indian languages work?',
    a: 'Speak your sets naturally in Hindi, Tamil, Telugu, Kannada, Marathi, and 5 more Indian languages, translate friend notes in one tap, and hear cheers in your own language.',
  },
  {
    q: 'Can I bring my old workout history?',
    a: 'Yes. Open Settings inside Larch to import your workout CSV file locally, or scan a paper routine sheet straight into your plan.',
  },
] as const;

export interface SplitFaqSectionProps {
  githubUrl: string;
}

export const SplitFaqSection: React.FC<SplitFaqSectionProps> = ({ githubUrl }) => {
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <section id="faq" className="scroll-mt-20 py-24 sm:py-32">
      <div className="mx-auto w-[92%] max-w-[1260px]">
        <div className="grid items-start gap-10 lg:grid-cols-12">
          <div className="lg:sticky lg:top-28 lg:col-span-4">
            <h2 className="font-condensed text-[48px] leading-[1.02] text-[var(--ink-primary)] sm:text-[62px]">
              Questions
            </h2>
            <p className="mt-4 max-w-xs text-[14.5px] leading-[1.6] text-[var(--ink-muted)]">
              Clean-room architecture with private on-device photos and zero algorithmic noise.
            </p>
            <div className="mt-6">
              <FlowButton
                href={githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                variant="ink"
                size="sm"
              >
                Inspect on GitHub
              </FlowButton>
            </div>
          </div>

          <div className="lg:col-span-8">
            {FAQ_ROWS.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <div key={item.q} className="larch-accordion-row">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? -1 : idx)}
                    aria-expanded={open}
                    className="group flex w-full items-center justify-between gap-4 py-6 text-left text-[17px] font-bold text-[var(--ink-primary)] transition-colors hover:text-[var(--brand-primary)] cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <span
                      aria-hidden="true"
                      data-open={open ? 'true' : 'false'}
                      className="larch-accordion-icon text-[var(--ink-muted)] transition-colors group-hover:text-[var(--brand-primary)]"
                    />
                  </button>
                  <div
                    data-open={open ? 'true' : 'false'}
                    aria-hidden={!open}
                    className="larch-accordion-panel"
                  >
                    <div className="larch-accordion-inner">
                      <p className="pb-6 pr-8 text-[14.5px] leading-[1.68] text-[var(--ink-muted)]">
                        {item.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
