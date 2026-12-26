import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Cpu,
  Globe,
  HardDrive,
  Layers,
  List,
  Lock,
  Mic,
  Repeat,
  Smartphone,
  Sparkles,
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
  DemoCursorStage,
  DitheredFooter,
  DottedFaqAccordion,
  FlowButton,
  LetterSwapNav,
  ScrambleText,
  ScrollVelocityStrip,
  SmoothCursor,
  TestimonialCoverflow,
  useProgressiveDisclosure,
  type CoverflowSlideItem,
  type DemoStageSlide,
  type ScrollVelocityItem,
} from '../fcore';

export interface LandingPageProps {
  onNavigate: (path: string) => void;
}

const GITHUB_URL = 'https://github.com/pratikforge/Larch';

const NAV_ITEMS = [
  { label: 'Features', href: '#features' },
  { label: 'Demo', href: '#demo' },
  { label: 'Sarvam Stack', href: '#sarvam' },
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
    subtitle: string;
    intensity: MuscleIntensityMap;
    readout: Array<{ muscle: MuscleGroup; name: string; metric: string }>;
  }
> = {
  volume: {
    label: 'Sets (Volume)',
    subtitle: '7-day completed working sets across all 10 major groups.',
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
    subtitle: 'Recent recovery load so you know what is fresh today.',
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
      { muscle: 'chest', name: 'Chest', metric: 'High load (14h ago)' },
      { muscle: 'triceps', name: 'Triceps', metric: 'High load (14h ago)' },
      { muscle: 'back', name: 'Back', metric: 'Recovered (62h ago)' },
      { muscle: 'hamstrings', name: 'Hamstrings', metric: 'Fresh' },
    ],
  },
  strength: {
    label: 'Strength (1RM)',
    subtitle: 'Epley estimated 1RM progression relative to your baseline.',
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
      { muscle: 'quads', name: 'Back Squat', metric: '124 kg est. 1RM' },
      { muscle: 'back', name: 'Barbell Row', metric: '96 kg est. 1RM' },
      { muscle: 'chest', name: 'Bench Press', metric: '92 kg est. 1RM' },
      { muscle: 'hamstrings', name: 'RDL', metric: '118 kg est. 1RM' },
    ],
  },
};

const VELOCITY_ITEMS: readonly ScrollVelocityItem[] = [
  {
    id: 'rotation',
    indexLabel: '01',
    title: 'Fixed Week or A/B/C Rotation',
    body: 'Schedule by weekday or roll smoothly through Push/Pull/Legs without broken streaks when life happens.',
  },
  {
    id: 'themes',
    indexLabel: '02',
    title: 'Living Seasonal OTA Themes',
    body: 'Daylight palettes that shift with the seasons: Winter, Spring, Summer, Autumn, and Festive.',
  },
  {
    id: 'plates',
    indexLabel: '03',
    title: 'Barbell Plate Math',
    body: 'Instant per-side plate breakdown calibrated to your gym bar weight and available plates.',
  },
  {
    id: 'swap',
    indexLabel: '04',
    title: '1-Tap Machine Swap',
    body: 'Rack occupied? Swap any movement for a biomechanically matched alternative in one tap.',
  },
  {
    id: 'e1rm',
    indexLabel: '05',
    title: 'Estimated 1RM Curves',
    body: 'Clean Epley strength estimates over time without noisy charts or vanity scoring.',
  },
  {
    id: 'csv',
    indexLabel: '06',
    title: 'Strong & Hevy CSV Import',
    body: 'Bring years of existing workout history directly into your local Dexie vault.',
  },
  {
    id: 'languages',
    indexLabel: '07',
    title: '10 Indian Languages',
    body: 'Hindi, Tamil, Telugu, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi, and Odia plus English.',
  },
  {
    id: 'cowork',
    indexLabel: '08',
    title: 'Sarvam Cowork Coach',
    body: 'Adaptive weekly session suggestions grounded in your actual checkpoints and recovery.',
  },
  {
    id: 'privacy',
    indexLabel: '09',
    title: 'Private Weights Default',
    body: 'Share consistency with friends while keeping exact kg numbers private unless you opt in.',
  },
  {
    id: 'media',
    indexLabel: '10',
    title: '$0 Cloud Media',
    body: 'Progress photos stay in IndexedDB and 9:16 Story Cards render locally on HTML5 Canvas.',
  },
  {
    id: 'offline',
    indexLabel: '11',
    title: 'Offline-First IndexedDB',
    body: 'Zero loading spinners in basement gyms. Every set saves instantly to local storage.',
  },
  {
    id: 'calm',
    indexLabel: '12',
    title: 'No Calories or Timers',
    body: 'No food guilt, no screaming rest countdowns, and no streak-loss anxiety.',
  },
];

const SARVAM_STACK = [
  {
    product: 'Sarvam 105B',
    route: '/api/sarvam/parse-workout',
    role: 'Converts natural voice or text into structured exercises, muscle groups, sets, reps, and kg.',
  },
  {
    product: 'Token Factory',
    route: '/api/sarvam/journey-wrap',
    role: 'Generates calm weekly journey wraps and pacing cues from recent checkpoint history.',
  },
  {
    product: 'Sarvam Prism',
    route: '/api/sarvam/readiness',
    role: 'Weighs sleep, energy, soreness, and weekly load into a clear push, steady, or go-easy signal.',
  },
  {
    product: 'Saaras',
    route: '/api/sarvam/transcribe',
    role: 'Transcribes hands-free gym-floor voice logs across English and 10 Indian languages.',
  },
  {
    product: "Bulbul / Sarvam's latest TTS model",
    route: '/api/sarvam/cheer',
    role: 'Speaks warm, concise checkpoint cheers in the user language after finishing a session.',
  },
  {
    product: 'Dictate',
    route: '/api/sarvam/dictate',
    role: 'Turns quick post-workout reflections into tidy human notes without filler words.',
  },
  {
    product: 'Mayura / Sarvam Translate',
    route: '/api/sarvam/translate',
    role: 'Provides 1-tap translation of Mutual Friends Club notes across 10 Indian languages.',
  },
  {
    product: 'Document AI',
    route: '/api/sarvam/import-split',
    role: 'Extracts structured weekly routines from PDF plans, screenshots, or coach notes.',
  },
  {
    product: 'Voice Agents',
    route: '/api/sarvam/voice-agent',
    role: 'Runs bilingual conversational check-ins with a calm voice training partner.',
  },
  {
    product: 'Content Studio',
    route: '/api/sarvam/content-studio',
    role: 'Dubs session recaps and voice cheers across target Indian languages on demand.',
  },
  {
    product: 'Cowork',
    route: '/api/sarvam/cowork-agent',
    role: 'Builds realistic next-week sessions aligned to your weekly rhythm and event prep.',
  },
] as const;

const FAQ_ITEMS = [
  {
    q: 'Why no calories or workout timers?',
    a: 'Most gym apps turn training into a stressful stopwatch and calorie ledger. Larch treats the gym as a lifelong craft: log your sets cleanly, rest when your breathing settles, and build permanent checkpoints without guilt.',
  },
  {
    q: 'Are my photos uploaded?',
    a: 'No. Every progress photo is compressed and stored strictly inside your browser or device IndexedDB vault. Story Cards render locally via HTML5 Canvas, so Larch incurs $0 cloud media storage and never uploads your body photos.',
  },
  {
    q: 'How do the 10 Indian languages work?',
    a: 'Larch supports English alongside Hindi, Tamil, Telugu, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi, and Odia. Voice logging (Saaras), translations (Mayura), cheers (Bulbul), and coach notes all route server-side through Sarvam AI APIs.',
  },
  {
    q: 'Can I import from Strong or Hevy?',
    a: 'Yes. Open Settings in Larch to import Strong or Hevy CSV exports directly into your local Dexie database, or use Sarvam Document AI to extract a weekly split from a PDF or coach sheet.',
  },
  {
    q: 'What license does Larch use?',
    a: 'Larch is a clean-room MIT-attributed build pairing MIT ExerciseDB text data and MIT anatomical body paths with open web and Capacitor native standards. Zero AGPL code and zero proprietary exercise media.',
  },
] as const;

const CLUB_REFLECTIONS_BY_LANG: Record<'en' | 'hi' | 'ta', readonly CoverflowSlideItem[]> = {
  en: [
    {
      id: 'club-meera',
      initials: 'MR',
      name: 'Meera · Checkpoint #22',
      role: 'Self-logged · Mutual Friends',
      badge: 'Upper Pull · Steady',
      footerMeta: 'Mayura · English',
      quote:
        'Kept rows crisp and swapped cable pulldowns in one tap when the stack was busy. Still made my 3rd day this week.',
    },
    {
      id: 'club-arjun',
      initials: 'AR',
      name: 'Arjun · Checkpoint #18',
      role: 'Self-logged · Mutual Friends',
      badge: 'HYROX Prep · 42d out',
      footerMeta: 'Mayura · English',
      quote:
        'Kept the sled push steady at 75 kg. Legs felt heavy after Tuesday, glad I showed up anyway.',
    },
    {
      id: 'club-dev',
      initials: 'DK',
      name: 'Dev · Checkpoint #11',
      role: 'Self-logged · Mutual Friends',
      badge: 'Lower Power · PR',
      footerMeta: 'Mayura · English',
      quote:
        'Dictated all five sets in Hinglish between rests. Zero timer stress, weights stayed private, showed up on schedule.',
    },
  ],
  hi: [
    {
      id: 'club-meera',
      initials: 'MR',
      name: 'Meera · Checkpoint #22',
      role: 'Self-logged · Mutual Friends',
      badge: 'Upper Pull · Steady',
      footerMeta: 'Mayura · Hindi',
      quote:
        'Cable machine busy thi toh 1-tap swap kiya aur rows clean rakhe. Is hafte ka 3rd session complete hua.',
    },
    {
      id: 'club-arjun',
      initials: 'AR',
      name: 'Arjun · Checkpoint #18',
      role: 'Self-logged · Mutual Friends',
      badge: 'HYROX Prep · 42d out',
      footerMeta: 'Mayura · Hindi',
      quote:
        '75 kg par sled push steady rakha. Tuesday ke baad legs heavy the, phir bhi gym aakar acha laga.',
    },
    {
      id: 'club-dev',
      initials: 'DK',
      name: 'Dev · Checkpoint #11',
      role: 'Self-logged · Mutual Friends',
      badge: 'Lower Power · PR',
      footerMeta: 'Mayura · Hindi',
      quote:
        'Set ke beech Hinglish mein bol kar log kiya. Koi timer pressure nahi, weights private rahe.',
    },
  ],
  ta: [
    {
      id: 'club-meera',
      initials: 'MR',
      name: 'Meera · Checkpoint #22',
      role: 'Self-logged · Mutual Friends',
      badge: 'Upper Pull · Steady',
      footerMeta: 'Mayura · Tamil',
      quote:
        'Cable machine busy-aga irundhadhal oru tap-il swap seithen. Indha varathil 3-vadhu session mudindhadhu.',
    },
    {
      id: 'club-arjun',
      initials: 'AR',
      name: 'Arjun · Checkpoint #18',
      role: 'Self-logged · Mutual Friends',
      badge: 'HYROX Prep · 42d out',
      footerMeta: 'Mayura · Tamil',
      quote:
        '75 kg sled push-ai nithanamaga seithen. Sevvai piragu kalgal kanamaga irundhana, aanalum vandhadhu magizhchi.',
    },
    {
      id: 'club-dev',
      initials: 'DK',
      name: 'Dev · Checkpoint #11',
      role: 'Self-logged · Mutual Friends',
      badge: 'Lower Power · PR',
      footerMeta: 'Mayura · Tamil',
      quote:
        'Kural moolam set-galai pathivu seithen. Timer azhutham illai, edai thagavalgal thanipattadhaga ullana.',
    },
  ],
};

const GUIDED_STAGE_SLIDES: readonly DemoStageSlide[] = [
  {
    id: 'voice-stack',
    tabLabel: 'Voice & 11 Sarvam AI',
    eyebrow: 'Voice & Language Intelligence',
    headline: 'Speak naturally between sets across 10 Indian languages',
    caption:
      'Saaras v4 transcribes gym-floor speech, Sarvam 105B parses structured sets, and Prism checks daily readiness server-side with offline fallbacks.',
    content: (
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-[var(--bg-canvas)] p-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]">
            <Mic className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="font-display mt-3 text-[14.5px] font-extrabold text-[var(--ink-primary)]">
            Log by voice
          </p>
          <p className="mt-1 text-[12.5px] leading-[1.5] text-[var(--ink-muted)]">
            Saaras + Sarvam 105B turn Hinglish or regional speech into editable sets.
          </p>
        </div>
        <div className="rounded-2xl bg-[var(--bg-canvas)] p-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--brand-accent-soft)] text-[var(--brand-accent)]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="font-display mt-3 text-[14.5px] font-extrabold text-[var(--ink-primary)]">
            Coached calmly
          </p>
          <p className="mt-1 text-[12.5px] leading-[1.5] text-[var(--ink-muted)]">
            Prism readiness, Cowork weekly plans, and bilingual Voice Agents.
          </p>
        </div>
        <div className="rounded-2xl bg-[var(--bg-canvas)] p-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]">
            <Globe className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="font-display mt-3 text-[14.5px] font-extrabold text-[var(--ink-primary)]">
            10 Indian languages
          </p>
          <p className="mt-1 text-[12.5px] leading-[1.5] text-[var(--ink-muted)]">
            Mayura translation, Bulbul TTS cheers, Document AI split import, Content Studio.
          </p>
        </div>
      </div>
    ),
  },
  {
    id: 'pro-logger',
    tabLabel: '1,326 Exercises & Plates',
    eyebrow: 'Gym-Floor Ergonomics',
    headline: 'Built for chalky hands and one-thumb logging',
    caption:
      'MIT ExerciseDB catalog + HYROX stations, instant barbell plate breakdown, 1-tap Machine Taken swaps, W/D/F tags, RIR, and linear load cues.',
    content: (
      <div className="rounded-2xl bg-[var(--bg-canvas)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
              Barbell Bench Press
            </p>
            <p className="text-[12px] font-semibold text-[var(--brand-primary)]">
              PREV 77.5 kg x 8 · +2.5 kg linear cue ready
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11.5px] font-bold text-[var(--ink-primary)] shadow-[var(--shadow-card)]">
            <Repeat className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
            Machine Taken?
          </span>
        </div>
        <div className="num-tabular mt-2.5 rounded-xl bg-[var(--brand-primary-soft)] px-3 py-2 text-[12px] font-bold text-[var(--set-checked-ink)]">
          80 kg total: 20 + 10 kg/side on 20 kg bar
        </div>
        <div className="num-tabular mt-3 divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl bg-white text-[12.5px]">
          <div className="grid grid-cols-12 items-center px-3 py-2">
            <span className="col-span-2 font-bold text-[var(--state-warning-ink)]">W</span>
            <span className="col-span-4 text-[var(--ink-muted)]">40 kg x 10</span>
            <span className="col-span-3 font-bold text-[var(--ink-primary)]">40 kg x 10</span>
            <span className="col-span-3 text-right text-[11px] font-bold text-[var(--ink-muted)]">
              Warm-up
            </span>
          </div>
          <div className="grid grid-cols-12 items-center bg-[var(--set-checked-bg)] px-3 py-2">
            <span className="col-span-2 font-bold text-[var(--state-success-ink)]">1</span>
            <span className="col-span-4 text-[var(--ink-muted)]">77.5 x 8</span>
            <span className="col-span-3 font-extrabold text-[var(--ink-primary)]">80 kg x 8</span>
            <span className="col-span-3 text-right text-[11px] font-bold text-[var(--state-success-ink)]">
              RIR 2 · Done
            </span>
          </div>
          <div className="grid grid-cols-12 items-center px-3 py-2">
            <span className="col-span-2 font-bold text-[var(--brand-accent)]">D</span>
            <span className="col-span-4 text-[var(--ink-muted)]">60 x 10</span>
            <span className="col-span-3 font-bold text-[var(--ink-primary)]">60 kg x 11</span>
            <span className="col-span-3 text-right text-[11px] font-bold text-[var(--brand-accent)]">
              Drop · Failure
            </span>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'local-vault',
    tabLabel: 'On-Device Photo Vault',
    eyebrow: 'Privacy & Continuity',
    headline: 'Permanent checkpoints & local Visual Vault ($0 cloud media)',
    caption:
      'Like the deciduous larch tree that rests through winter and returns in spring, your checkpoints never reset to zero when you take a recovery week.',
    content: (
      <div className="space-y-3">
        <div className="flex items-start gap-3 rounded-2xl bg-[var(--bg-canvas)] p-4">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
          <div>
            <p className="text-[14px] font-extrabold text-[var(--ink-primary)]">
              Stored only on your device. Never uploaded.
            </p>
            <p className="mt-1 text-[13px] leading-[1.5] text-[var(--ink-muted)]">
              Before/After progress photos stay inside IndexedDB. Export crisp 1080x1920 9:16 Story
              Cards locally via HTML5 Canvas.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-[var(--bg-surface)] px-4 py-3 text-[12.5px] font-bold text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-2 text-[var(--ink-primary)]">
            <HardDrive className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
            Local Story Studio · 1080x1920 PNG
          </span>
          <span className="num-tabular text-[var(--brand-primary)]">$0 server media</span>
        </div>
      </div>
    ),
  },
  {
    id: 'rotation-plan',
    tabLabel: 'A/B/C Rotation Plans',
    eyebrow: 'Flexible Scheduling',
    headline: 'Never punish a missed weekday again',
    caption:
      'Pick Fixed Week or guilt-free A -> B -> C Rotation with 4 built-in starter splits (PPL, Upper/Lower, Full Body, HYROX Engine) or Sarvam Cowork weekly coaching.',
    content: (
      <div className="grid grid-cols-3 gap-2.5">
        {[
          { code: 'A', name: 'Push Focus', detail: 'Bench · Incline · Delts', active: true },
          { code: 'B', name: 'Pull & Back', detail: 'Row · Pulldown · RDL', active: false },
          { code: 'C', name: 'Legs & HYROX', detail: 'Squat · Sled · Lunges', active: false },
        ].map((slot) => (
          <div
            key={slot.code}
            className="rounded-2xl border p-3.5"
            style={{
              backgroundColor: slot.active ? 'var(--brand-primary-soft)' : 'var(--bg-canvas)',
              borderColor: slot.active ? 'var(--brand-primary)' : 'var(--border-subtle)',
            }}
          >
            <span className="num-tabular inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[11.5px] font-extrabold text-white">
              {slot.code}
            </span>
            <p className="font-display mt-2.5 text-[14px] font-extrabold text-[var(--ink-primary)]">
              {slot.name}
            </p>
            <p className="mt-1 text-[11.5px] font-medium text-[var(--ink-muted)]">{slot.detail}</p>
          </div>
        ))}
      </div>
    ),
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const [mapMode, setMapMode] = useState<MuscleMapMode>('volume');
  const [mapGender, setMapGender] = useState<BodyDiagramGender>('male');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'all'>('all');
  const [clubLang, setClubLang] = useState<'en' | 'hi' | 'ta'>('en');
  const [contentsOpen, setContentsOpen] = useState(false);
  const [demoMounted, setDemoMounted] = useState(false);

  const demoObserverRef = useRef<HTMLDivElement | null>(null);

  // fCore Apple-style first-run-only downward scroll disclosure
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
      { rootMargin: '280px 0px' },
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
    <div id="top" className="min-h-dvh bg-[#FAF9F7] text-[#1A1918] selection:bg-[#E6F0EB] selection:text-[#1A1918]">
      {/* fCore SmoothCursor (desktop fine-pointer directional pointer, auto-hides over iframe/inputs) */}
      <SmoothCursor />

      {/* Sticky Daylight Translucent Navbar with fCore LetterSwapNav + FlowButton */}
      <header className="sticky top-0 z-40 border-b border-[#E3DFD8] bg-[#FAF9F7]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <a
            href="#top"
            className="inline-flex items-center rounded-lg focus-visible:outline-none"
            aria-label="Larch home"
          >
            <LarchLogo size={26} />
          </a>

          <LetterSwapNav items={NAV_ITEMS} className="hidden md:block" />

          <div className="flex items-center gap-2.5">
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1.5 rounded-full border border-[#E3DFD8] bg-white px-3.5 py-2 text-[12.5px] font-bold text-[#1A1918] transition-colors hover:border-[#2B5D47]/40 sm:inline-flex"
            >
              GitHub
              <ArrowUpRight className="h-3.5 w-3.5 text-[#5F5C58]" aria-hidden="true" />
            </a>
            <FlowButton variant="primary" size="sm" onClick={() => onNavigate('/demo')}>
              Try Live Demo
            </FlowButton>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section with fCore ScrambleText + FlowButtons */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:pb-24 lg:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-7">
              <ScrambleText
                as="h1"
                text="Your own gym journey. Zero noise. Zero guilt."
                className="font-display text-[40px] font-extrabold leading-[1.06] tracking-[-0.035em] text-[#1A1918] sm:text-[52px] lg:text-[58px]"
              />
              <p className="mt-5 max-w-xl text-[17px] leading-[1.6] text-[#5F5C58] sm:text-[18px]">
                A calm daylight gym habit companion powered by 11 Sarvam AI products across 10
                Indian languages. Offline-first, 1,326 exercises, on-device photo vault, $0 cloud
                media.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <FlowButton variant="primary" onClick={() => onNavigate('/demo')}>
                  Try the live demo
                </FlowButton>
                <FlowButton variant="outline" onClick={() => onNavigate('/app')}>
                  Start fresh onboarding
                </FlowButton>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13.5px] font-semibold text-[#5F5C58]">
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#2B5D47] underline decoration-[#2B5D47]/35 underline-offset-4 hover:decoration-[#2B5D47]"
                >
                  View source on GitHub
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <span>MIT-attributed · Local IndexedDB · Android APK 5.65 MB</span>
              </div>
            </div>

            {/* Hero Hardware Preview (Lightweight DOM, zero iframe) */}
            <div className="flex justify-center lg:col-span-5 lg:justify-end">
              <div
                aria-label="Larch app daylight preview"
                className="w-full max-w-[336px] rounded-[38px] border-[6px] border-[#1A1918] bg-[#FAF9F7] p-3.5 shadow-[0_24px_60px_rgba(26,25,24,0.12)]"
              >
                <div className="mb-3 flex items-center justify-between px-2 pt-0.5 text-[11px] font-bold text-[#5F5C58]">
                  <span className="num-tabular">9:41</span>
                  <span className="h-4 w-20 rounded-full bg-[#1A1918]" aria-hidden="true" />
                  <span>Winter</span>
                </div>

                <div className="rounded-2xl bg-white p-3.5 shadow-[var(--shadow-card)]">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#5F5C58]">
                        Your Trail · Week 6
                      </p>
                      <p className="font-display text-[16px] font-extrabold text-[#1A1918]">
                        14 Checkpoints
                      </p>
                    </div>
                    <span className="rounded-full bg-[#E6F0EB] px-2.5 py-1 text-[11px] font-bold text-[#2B5D47]">
                      3 / 4 this week
                    </span>
                  </div>

                  <div className="mt-3.5 space-y-2">
                    <div className="flex items-center gap-3 rounded-xl bg-[#FAF9F7] px-3 py-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#2B5D47] text-[11px] font-extrabold text-white num-tabular">
                        12
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-bold text-[#1A1918]">
                          Pull &amp; Sled Power
                        </p>
                        <p className="text-[11px] text-[#5F5C58]">Mon · 18 sets · PR on Row</p>
                      </div>
                    </div>

                    <div className="ml-4 flex items-center gap-3 rounded-xl bg-[#FAF9F7] px-3 py-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#2B5D47] text-[11px] font-extrabold text-white num-tabular">
                        13
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-bold text-[#1A1918]">
                          HYROX Tempo &amp; Core
                        </p>
                        <p className="text-[11px] text-[#5F5C58]">Wed · 14 sets · Steady pace</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 rounded-xl bg-[#E6F0EB]/75 px-3 py-2.5">
                      <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#B5382A] text-[11px] font-extrabold text-white num-tabular">
                        <span
                          className="larch-today-halo absolute inset-0 rounded-full bg-[#B5382A]"
                          aria-hidden="true"
                        />
                        <span className="relative">14</span>
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-extrabold text-[#1A1918]">
                          Today: Upper Push
                        </p>
                        <p className="text-[11px] font-semibold text-[#2B5D47]">
                          Prism readiness: Steady
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-3 rounded-2xl bg-white px-3.5 py-3 shadow-[var(--shadow-card)]">
                  <div>
                    <p className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#5F5C58]">
                      7-Day Load
                    </p>
                    <p className="font-display text-[13.5px] font-extrabold text-[#1A1918]">
                      Chest · Back · Quads
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5F5C58]">Balanced across 10 groups</p>
                  </div>
                  <MuscleHeatmap intensity={HERO_MUSCLE_INTENSITY} compact />
                </div>

                <div className="mt-2.5 flex items-center gap-2.5 rounded-2xl bg-[#1C2621] px-3.5 py-2.5 text-white">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2B5D47]">
                    <Mic className="h-4 w-4 text-white" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-bold">
                      &ldquo;Bench 60 kg 3x8, incline 22 kg...&rdquo;
                    </p>
                    <p className="text-[10.5px] text-white/70">Saaras v4 + Sarvam 105B · HI/EN</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* #features: fCore DemoCursorStage + Interactive 3-Mode MuscleMap + 3D Club Coverflow */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6 lg:py-16">
          <div className="max-w-2xl" data-fc-reveal>
            <h2 className="font-display text-[30px] font-extrabold leading-[1.12] tracking-[-0.03em] text-[#1A1918] sm:text-[38px]">
              Quiet tools engineered for the gym floor.
            </h2>
            <p className="mt-2.5 text-[16px] leading-[1.6] text-[#5F5C58]">
              Explore how Larch pairs hands-free Sarvam AI voice workflows with zero-guilt strength
              ergonomics and local privacy.
            </p>
          </div>

          <div className="mt-9 space-y-8">
            {/* Showcase 1: fCore DemoCursorStage (macOS Chrome + Guided Cursor) */}
            <div data-fc-reveal>
              <DemoCursorStage slides={GUIDED_STAGE_SLIDES} windowLabel="Larch · Guided Tour" />
            </div>

            {/* Showcase 2: Interactive 3-Mode Anatomical Muscle Map */}
            <article
              data-fc-reveal
              className="rounded-[28px] border border-[#E3DFD8] bg-white p-6 shadow-[var(--shadow-card)] sm:p-9"
            >
              <div className="grid items-center gap-8 lg:grid-cols-12">
                <div className="lg:col-span-6">
                  <h3 className="font-display text-[24px] font-extrabold tracking-[-0.025em] text-[#1A1918] sm:text-[28px]">
                    An anatomical muscle map that reads three ways
                  </h3>
                  <p className="mt-2.5 text-[15.5px] leading-[1.6] text-[#5F5C58]">
                    {activeMapSpec.subtitle} Switch modes or body geometry below, or tap any muscle
                    on the diagram to isolate it.
                  </p>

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
                          className={`rounded-full px-4 py-2 text-[13px] font-bold transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#2B5D47] text-white'
                              : 'bg-[#F2F0EC] text-[#1A1918] hover:bg-[#E6F0EB]'
                          }`}
                        >
                          {INTERACTIVE_MUSCLE_DATA[mode].label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 flex items-center gap-2" role="group" aria-label="Body diagram geometry">
                    <span className="text-[12px] font-bold uppercase tracking-[0.05em] text-[#5F5C58]">
                      Anatomy:
                    </span>
                    {(['male', 'female'] as const).map((g) => {
                      const active = mapGender === g;
                      return (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setMapGender(g)}
                          aria-pressed={active}
                          className={`rounded-full px-3.5 py-1 text-[12.5px] font-bold capitalize transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1A1918] text-white'
                              : 'bg-[#F2F0EC] text-[#5F5C58] hover:text-[#1A1918]'
                          }`}
                        >
                          {g}
                        </button>
                      );
                    })}
                    {selectedMuscle !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setSelectedMuscle('all')}
                        className="ml-1 text-[12px] font-bold text-[#B5382A] underline underline-offset-2 cursor-pointer"
                      >
                        Reset filter ({selectedMuscle})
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
                            setSelectedMuscle((prev) => (prev === item.muscle ? 'all' : item.muscle))
                          }
                          className={`rounded-xl px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                            highlighted
                              ? 'bg-[#E6F0EB] ring-1 ring-[#2B5D47]'
                              : 'bg-[#FAF9F7] hover:bg-[#F2F0EC]'
                          }`}
                        >
                          <p className="text-[12px] font-bold text-[#5F5C58]">{item.name}</p>
                          <p className="font-display text-[14.5px] font-extrabold text-[#1A1918] num-tabular">
                            {item.metric}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col items-center justify-center rounded-2xl bg-[#FAF9F7] px-6 py-8 lg:col-span-6">
                  <MuscleHeatmap
                    intensity={activeMapSpec.intensity}
                    mode={mapMode}
                    gender={mapGender}
                    selectedMuscle={selectedMuscle}
                    onSelectMuscle={(muscle) =>
                      setSelectedMuscle((prev) => (prev === muscle ? 'all' : muscle))
                    }
                  />
                  <p className="mt-4 text-[12px] font-semibold text-[#5F5C58]">
                    Tap any muscle group to highlight. Active mode: {activeMapSpec.label} ({mapGender})
                  </p>
                </div>
              </div>
            </article>

            {/* Showcase 3: fCore 3D TestimonialCoverflow for Mutual Friends Club & Mayura Translate */}
            <article
              data-fc-reveal
              className="rounded-[28px] border border-[#E3DFD8] bg-[#F2F0EC]/75 p-6 shadow-[var(--shadow-card)] sm:p-9"
            >
              <TestimonialCoverflow
                items={CLUB_REFLECTIONS_BY_LANG[clubLang]}
                defaultIndex={1}
                heading="Honest Mutual Friends Club, translated in 1 tap"
                subtitle="Zero global stranger leaderboards. Share self-logged checkpoints with real training friends and translate notes across 10 Indian languages via Mayura."
                headerRight={
                  <div
                    className="flex items-center gap-1 rounded-full border border-[#E3DFD8] bg-white p-1"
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
                        className={`rounded-full px-3 py-1.5 text-[12px] font-bold transition-colors cursor-pointer ${
                          clubLang === opt.code
                            ? 'bg-[#2B5D47] text-white'
                            : 'text-[#5F5C58] hover:text-[#1A1918]'
                        }`}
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

        {/* fCore ScrollVelocity Kinetic Showcase Strip ("And the rest of it") */}
        <section className="py-10 lg:py-14" data-fc-reveal>
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="font-display text-[26px] font-extrabold tracking-[-0.03em] text-[#1A1918] sm:text-[32px]">
              And the rest of it.
            </h2>
            <p className="mt-1.5 text-[14.5px] font-medium text-[#5F5C58]">
              Scroll momentum shifts the strip below. Hover any card to pause and read.
            </p>
          </div>
          <div className="mt-5">
            <ScrollVelocityStrip items={VELOCITY_ITEMS} ariaLabel="Larch crafted capabilities" />
          </div>
        </section>

        {/* #demo: "Try it right here." Live Embedded Interactive Demo */}
        <section
          id="demo"
          data-fc-defer-render="true"
          data-fc-reveal
          className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6 lg:py-16"
        >
          <div className="rounded-[32px] border border-[#E3DFD8] bg-white p-6 shadow-[var(--shadow-card)] sm:p-10">
            <div className="grid items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <h2 className="font-display text-[30px] font-extrabold leading-[1.12] tracking-[-0.03em] text-[#1A1918] sm:text-[38px]">
                  Try it right here.
                </h2>
                <p className="mt-3.5 text-[15.5px] leading-[1.6] text-[#5F5C58]">
                  Tap through the real Larch web app right inside this frame. Log a set, inspect the
                  3-mode muscle map, test voice parsing, or translate a club card.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <FlowButton variant="primary" onClick={() => onNavigate('/demo')}>
                    Open full-screen demo
                  </FlowButton>
                  <FlowButton variant="outline" size="sm" onClick={() => onNavigate('/app')}>
                    Start fresh (/app)
                  </FlowButton>
                </div>

                <p className="mt-5 rounded-2xl bg-[#FAF9F7] px-4 py-3 text-[13px] leading-[1.5] text-[#5F5C58]">
                  Seeded with 14 HYROX &amp; strength checkpoints locally in your browser. Reset
                  anytime in Settings.
                </p>
              </div>

              <div ref={demoObserverRef} className="flex justify-center lg:col-span-7">
                <div className="w-full max-w-[406px] rounded-[44px] border-[8px] border-[#1A1918] bg-[#FAF9F7] p-1 shadow-[0_24px_60px_rgba(26,25,24,0.14)]">
                  <div className="overflow-hidden rounded-[34px] bg-[#FAF9F7]">
                    {demoMounted ? (
                      <iframe
                        src="/demo?embed=1"
                        title="Larch interactive demo"
                        loading="lazy"
                        className="block h-[780px] w-full border-0 bg-[#FAF9F7]"
                      />
                    ) : (
                      <div className="flex h-[780px] w-full flex-col items-center justify-center gap-4 px-8 text-center">
                        <LarchLogo size={36} />
                        <p className="text-[14px] font-semibold text-[#5F5C58]">
                          Interactive demo loads automatically as you scroll into view.
                        </p>
                        <FlowButton
                          variant="primary"
                          size="sm"
                          onClick={() => setDemoMounted(true)}
                        >
                          Load interactive demo now
                        </FlowButton>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* #sarvam: All 11 Sarvam AI Products Matrix */}
        <section
          id="sarvam"
          data-fc-defer-render="true"
          data-fc-reveal
          className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6 lg:py-16"
        >
          <div className="max-w-2xl">
            <h2 className="font-display text-[28px] font-extrabold leading-[1.14] tracking-[-0.03em] text-[#1A1918] sm:text-[36px]">
              All 11 Sarvam AI products, wired server-side.
            </h2>
            <p className="mt-2.5 text-[15.5px] leading-[1.6] text-[#5F5C58]">
              Zero client-side API keys. Every Sarvam capability runs behind typed serverless routes
              with Zod validation and deterministic offline fallbacks.
            </p>
          </div>

          <div className="mt-8 overflow-hidden rounded-[24px] border border-[#E3DFD8] bg-white shadow-[var(--shadow-card)]">
            <div className="grid grid-cols-1 divide-y divide-[#E3DFD8] md:grid-cols-2 md:divide-y-0">
              {SARVAM_STACK.map((item, idx) => (
                <div
                  key={item.product}
                  className={`flex flex-col justify-between gap-1.5 p-5 ${
                    idx % 2 === 0 ? 'md:border-r md:border-[#E3DFD8]' : ''
                  } ${idx < SARVAM_STACK.length - 1 ? 'border-b border-[#E3DFD8]' : ''}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display inline-flex items-center gap-2 text-[15.5px] font-extrabold text-[#1A1918]">
                      <Cpu className="h-4 w-4 text-[#2B5D47]" aria-hidden="true" />
                      {item.product}
                    </span>
                    <code className="rounded-md bg-[#F2F0EC] px-2 py-0.5 text-[11.5px] font-semibold text-[#5F5C58]">
                      {item.route}
                    </code>
                  </div>
                  <p className="text-[13.5px] leading-[1.55] text-[#5F5C58]">{item.role}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* #download: Equal-Height Cards with fCore FlowButtons */}
        <section
          id="download"
          data-fc-defer-render="true"
          data-fc-reveal
          className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6 lg:py-16"
        >
          <div className="max-w-2xl">
            <h2 className="font-display text-[28px] font-extrabold leading-[1.14] tracking-[-0.03em] text-[#1A1918] sm:text-[36px]">
              One app, two ways to run it.
            </h2>
          </div>

          <div className="mt-8 grid items-stretch gap-6 md:grid-cols-2">
            <div className="flex flex-col rounded-[28px] border border-[#E3DFD8] bg-white p-7 shadow-[var(--shadow-card)]">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E6F0EB] text-[#2B5D47]">
                <Layers className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display mt-5 text-[22px] font-extrabold tracking-[-0.02em] text-[#1A1918]">
                Web App &amp; PWA (Mac, iPhone, Desktop, Android)
              </h3>
              <p className="mt-2.5 flex-1 text-[15px] leading-[1.6] text-[#5F5C58]">
                Instant full-bleed responsive app right in your browser. Installable to your home
                screen with an offline Dexie IndexedDB vault and zero account required.
              </p>
              <div className="mt-auto pt-7">
                <FlowButton variant="primary" fullWidth onClick={() => onNavigate('/demo')}>
                  Open Live Demo
                </FlowButton>
              </div>
            </div>

            <div className="flex flex-col rounded-[28px] border border-[#E3DFD8] bg-white p-7 shadow-[var(--shadow-card)]">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FAEAE8] text-[#B5382A]">
                <Smartphone className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display mt-5 text-[22px] font-extrabold tracking-[-0.02em] text-[#1A1918]">
                Native Android APK (5.65 MB)
              </h3>
              <p className="mt-2.5 flex-1 text-[15px] leading-[1.6] text-[#5F5C58]">
                Capacitor native Android build with tactile Haptics, native Share sheet for 9:16
                Story Cards, zero ad SDKs, and zero READ_CONTACTS permission.
              </p>
              <div className="mt-auto pt-7">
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

        {/* #faq: fCore Minimalist Dotted-Divider Single-Column FAQ Card */}
        <section
          id="faq"
          data-fc-defer-render="true"
          data-fc-reveal
          className="mx-auto max-w-4xl scroll-mt-20 px-4 py-12 sm:px-6 lg:py-16"
        >
          <div className="text-center">
            <h2 className="font-display text-[28px] font-extrabold tracking-[-0.03em] text-[#1A1918] sm:text-[36px]">
              Straight answers, no fine print.
            </h2>
            <p className="mx-auto mt-2.5 max-w-xl text-[16px] leading-[1.6] text-[#5F5C58]">
              Everything about Larch&apos;s local privacy, language stack, and data portability.
            </p>
          </div>

          <div className="mt-9">
            <DottedFaqAccordion
              items={FAQ_ITEMS}
              defaultOpenIndex={0}
              supportNote={
                <>
                  Still curious about how a route works?{' '}
                  <a
                    href={GITHUB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-[#2B5D47] underline underline-offset-4 hover:opacity-85"
                  >
                    Inspect the open-source repository on GitHub
                  </a>
                  .
                </>
              }
            />
          </div>
        </section>
      </main>

      {/* fCore DitheredFooter with Chamfered Columns + Stochastic SVG Dither Spotlight */}
      <DitheredFooter githubUrl={GITHUB_URL} onNavigate={onNavigate} />

      {/* Floating Bottom-Left Contents Pill Drawer */}
      <div className="fixed bottom-5 left-5 z-40">
        {contentsOpen && (
          <div
            role="dialog"
            aria-label="Page contents"
            className="larch-sheet-enter mb-2.5 w-60 rounded-2xl border border-[#E3DFD8] bg-white p-3 shadow-[var(--shadow-float)]"
          >
            <div className="mb-2 flex items-center justify-between px-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#5F5C58]">
                Jump to section
              </span>
              <button
                type="button"
                onClick={() => setContentsOpen(false)}
                aria-label="Close contents menu"
                className="rounded-full p-1 text-[#5F5C58] hover:bg-[#F2F0EC] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-0.5 text-[13.5px] font-semibold">
              {[
                { label: 'Features', id: 'features' },
                { label: 'Live Demo', id: 'demo' },
                { label: 'Sarvam Stack', id: 'sarvam' },
                { label: 'Download', id: 'download' },
                { label: 'FAQ', id: 'faq' },
              ].map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleAnchorJump(link.id)}
                  className="block w-full rounded-xl px-2.5 py-2 text-left text-[#1A1918] transition-colors hover:bg-[#FAF9F7] cursor-pointer"
                >
                  {link.label}
                </button>
              ))}
            </div>
            <div className="my-2 border-t border-dotted border-[#D5CFC6]" />
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  setContentsOpen(false);
                  onNavigate('/demo');
                }}
                className="flex w-full items-center justify-between rounded-xl bg-[#E6F0EB] px-2.5 py-2 text-left text-[13px] font-bold text-[#2B5D47] cursor-pointer"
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
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-[13px] font-bold text-[#5F5C58] hover:bg-[#FAF9F7] hover:text-[#1A1918] cursor-pointer"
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
          className="inline-flex items-center gap-2 rounded-full border border-[#D8D3CA] bg-white/95 px-4 py-2.5 text-[13px] font-bold text-[#1A1918] shadow-[var(--shadow-float)] backdrop-blur-sm transition-colors hover:border-[#2B5D47] cursor-pointer"
        >
          <List className="h-4 w-4 text-[#2B5D47]" aria-hidden="true" />
          Contents
        </button>
      </div>
    </div>
  );
};

export default LandingPage;
