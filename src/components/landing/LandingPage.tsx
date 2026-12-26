import React, { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, List, X } from 'lucide-react';
import { LarchLogo } from '../common/LarchLogo';
import {
  DitheredFooter,
  LetterSwapNav,
  ScrambleText,
  SmoothCursor,
  ThemeToggle,
  useProgressiveDisclosure,
} from '../fcore';
import Timeline from '../ui/timeline';
import {
  ClubProfilesAndWeekSection,
  HyroxEventAndBibsSection,
  LivePhoneDarkStage,
  SplitFaqSection,
} from './HeatStyleLowerSections';
import {
  ClubSplitsStaircaseSection,
  FindYourRhythmSection,
  HowItWorksSection,
  MethodAccordionSection,
} from './HeatStyleSections';
import { FloatingScrollClock, KineticHeroTicker } from './KineticPrimitives';

export interface LandingPageProps {
  onNavigate: (path: string) => void;
}

const GITHUB_URL = 'https://github.com/pratikforge/Larch';

const NAV_ITEMS = [
  { label: 'For You', href: '#method' },
  { label: 'Sharing', href: '#sharing' },
  { label: 'Club', href: '#club' },
  { label: '11 Sarvam', href: '#sarvam' },
  { label: 'Live Demo', href: '#demo' },
] as const;

const HERO_PANELS = [
  {
    time: '06:15',
    caption: 'Warm-Up',
    image: '/images/editorial/turf-plates.jpg',
    alt: 'Training shoes poised on warm ochre gym turf beside iron plates',
  },
  {
    time: '06:30',
    caption: 'First Set',
    image: '/images/editorial/barbell-chalk.jpg',
    alt: 'Chalked hands gripping a matte black barbell in golden morning light',
  },
  {
    time: '06:55',
    caption: 'HYROX Engine',
    image: '/images/editorial/hyrox-sled.jpg',
    alt: 'Athlete driving a heavy matte black prowler sled across gym turf',
  },
  {
    time: '07:15',
    caption: 'Club Spot',
    image: '/images/editorial/kettlebell-portrait.jpg',
    alt: 'Athlete resting with a kettlebell in warm morning studio light',
  },
] as const;

const TICKER_ITEMS = [
  'FOR YOU: CHECKPOINTS',
  'STRAVA-STYLE 9:16 SHARING',
  'FOLLOWABLE CLUB SPLITS',
  '10 INDIAN LANGUAGES',
  '11 SARVAM AI PRODUCTS',
  '$0 CLOUD PHOTO COST',
] as const;

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const [contentsOpen, setContentsOpen] = useState(false);

  useProgressiveDisclosure('/');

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

  return (
    <div
      id="top"
      className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)] transition-colors duration-200 selection:bg-[var(--brand-primary-soft)] selection:text-[var(--ink-primary)]"
    >
      <SmoothCursor />

      {/* Minimal Translucent Sticky Navbar */}
      <header
        className="sticky top-0 z-40 bg-[var(--bg-canvas)]/92 backdrop-blur-md"
        style={{ borderBottom: '1px solid var(--border-subtle)' }}
      >
        <div className="mx-auto flex h-[68px] w-[92%] max-w-[1260px] items-center justify-between gap-3">
          <a
            href="#top"
            className="inline-flex items-center focus-visible:outline-none"
            aria-label="Larch home"
          >
            <LarchLogo size={38} />
          </a>

          <div className="hidden items-center gap-5 md:flex">
            <LetterSwapNav items={NAV_ITEMS} />
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle className="hidden sm:inline-flex" />
            <ThemeToggle compact className="sm:hidden" />
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 py-2 text-[12.5px] font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--brand-primary)] lg:inline-flex"
            >
              GitHub
              <ArrowUpRight className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/demo')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--brand-primary)] px-4 text-[13px] font-bold text-[var(--brand-primary-ink)] transition-opacity hover:opacity-90 cursor-pointer"
            >
              <span>Try Live Demo</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* 1. 4-Column Split Photographic Curtain Hero (exact HEAT opening shot) */}
        <section className="relative w-full overflow-hidden bg-[#0A0907]">
          <div className="relative grid min-h-[78vh] grid-cols-2 md:grid-cols-4">
            {HERO_PANELS.map((panel) => (
              <div
                key={panel.time}
                className="relative min-h-[39vh] overflow-hidden border-r border-white/10 last:border-r-0 md:min-h-[78vh]"
              >
                <img
                  src={panel.image}
                  alt={panel.alt}
                  className="h-full w-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(8,7,5,0.28) 0%, rgba(8,7,5,0.46) 50%, rgba(8,7,5,0.82) 100%)',
                  }}
                />
                <div className="absolute bottom-4 left-4 z-10 flex items-center gap-2 text-[11px] font-bold tracking-wide text-white/80">
                  <span className="num-tabular font-mono text-[#F59E0B]">{panel.time}</span>
                  <span>{panel.caption}</span>
                </div>
              </div>
            ))}

            {/* Centered Massive Condensed Hero Overlay */}
            <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center px-4 text-center">
              <ScrambleText
                as="h1"
                text="STARTS ARE THIS SIMPLE"
                className="font-condensed text-[54px] leading-[0.94] tracking-[-0.01em] text-[#FAF8F4] drop-shadow-[0_12px_32px_rgba(0,0,0,0.65)] sm:text-[88px] lg:text-[118px]"
              />
              <p className="mt-4 max-w-md text-[15.5px] leading-[1.55] font-medium text-white/88 drop-shadow-[0_4px_16px_rgba(0,0,0,0.75)] sm:text-[17.5px]">
                Calm gym checkpoints for yourself, Strava-style progress cards to share, and real
                friends whose workout splits you can follow.
              </p>

              <div className="pointer-events-auto mt-7 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('/demo')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#FAF8F4] px-6 text-[13.5px] font-bold text-[#141210] shadow-lg transition-colors hover:bg-[#F59E0B] cursor-pointer"
                >
                  <span>Try Live Demo</span>
                  <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/app')}
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-white/35 bg-[#0A0907]/55 px-6 text-[13.5px] font-bold text-[#FAF8F4] backdrop-blur-md transition-colors hover:border-[#F59E0B] hover:text-[#F59E0B] cursor-pointer"
                >
                  Start Fresh
                </button>
              </div>
            </div>
          </div>

          {/* 2. Continuous Bold Black Kinetic Ticker with Golden Slashes */}
          <KineticHeroTicker items={TICKER_ITEMS} />
        </section>

        {/* 3. Two Worlds Split Photographic Stage (exact HEAT "Two Places to Train") */}
        <section id="worlds" className="scroll-mt-20 py-16 sm:py-24">
          <div className="mx-auto w-[92%] max-w-[1260px]">
            <p className="mb-6 text-[16px] font-bold text-[var(--ink-primary)]">
              Three Parts. One Calm Habit.
            </p>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {/* Left Split Card: For You (Logging & Tracking) */}
              <div className="flex flex-col">
                <div className="group relative aspect-[4/3] overflow-hidden rounded-lg bg-[#141210]">
                  <img
                    src="/images/editorial/barbell-chalk.jpg"
                    alt="Chalked hands gripping a steel barbell for personal checkpoint logging"
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(10,9,7,0.12) 0%, rgba(10,9,7,0.38) 45%, rgba(10,9,7,0.88) 100%)',
                    }}
                  />
                  <div className="absolute right-6 bottom-6 left-6 text-[#FAF8F4]">
                    <p className="text-[12px] font-bold text-[#F59E0B]">
                      01 · For You · Logging &amp; Tracking
                    </p>
                    <h2 className="font-condensed mt-1.5 text-[42px] leading-[0.94] sm:text-[52px]">
                      SHOW UP BEFORE
                      <br />
                      THE NOISE DOES
                    </h2>
                    <button
                      type="button"
                      onClick={() => handleAnchorJump('method')}
                      className="mt-4 inline-flex min-h-[38px] items-center rounded-md bg-[#FAF8F4] px-4 text-[12.5px] font-bold text-[#141210] transition-colors hover:bg-[#F59E0B] cursor-pointer"
                    >
                      Explore For You
                    </button>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-3 gap-3 text-[12px]">
                  <div>
                    <dt className="font-semibold text-[var(--ink-muted)]">Trail</dt>
                    <dd className="mt-0.5 font-bold text-[var(--ink-primary)]">
                      Permanent checkpoints
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[var(--ink-muted)]">Logging</dt>
                    <dd className="mt-0.5 font-bold text-[var(--ink-primary)]">
                      Voice &amp; tap, 1,326 lifts
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[var(--ink-muted)]">Visual Vault</dt>
                    <dd className="mt-0.5 font-bold text-[var(--ink-primary)]">
                      Stored on-device only
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Right Split Card: Sharing & Club */}
              <div className="flex flex-col">
                <div className="group relative aspect-[4/3] overflow-hidden rounded-lg bg-[#141210]">
                  <img
                    src="/images/editorial/training-partners.jpg"
                    alt="Two lifting partners fist-bumping beside a squat rack"
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(10,9,7,0.12) 0%, rgba(10,9,7,0.38) 45%, rgba(10,9,7,0.88) 100%)',
                    }}
                  />
                  <div className="absolute right-6 bottom-6 left-6 text-[#FAF8F4]">
                    <p className="text-[12px] font-bold text-[#F59E0B]">
                      02 &amp; 03 · Sharing &amp; Club
                    </p>
                    <h2 className="font-condensed mt-1.5 text-[42px] leading-[0.94] sm:text-[52px]">
                      STRENGTH THAT
                      <br />
                      SHOWS UP TOGETHER
                    </h2>
                    <button
                      type="button"
                      onClick={() => handleAnchorJump('club')}
                      className="mt-4 inline-flex min-h-[38px] items-center rounded-md bg-[#FAF8F4] px-4 text-[12.5px] font-bold text-[#141210] transition-colors hover:bg-[#F59E0B] cursor-pointer"
                    >
                      Sharing &amp; Club
                    </button>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-3 gap-3 text-[12px]">
                  <div>
                    <dt className="font-semibold text-[var(--ink-muted)]">Story Cards</dt>
                    <dd className="mt-0.5 font-bold text-[var(--ink-primary)]">
                      9:16 Strava-style PNG
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[var(--ink-muted)]">Friends</dt>
                    <dd className="mt-0.5 font-bold text-[var(--ink-primary)]">
                      @Partner tag &amp; board
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[var(--ink-muted)]">Club Splits</dt>
                    <dd className="mt-0.5 font-bold text-[var(--ink-primary)]">
                      Follow &amp; adopt in 1 tap
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </section>

        {/* 4. THE METHOD Sticky-Left Accordion + Interactive Muscle Map & Story Preview */}
        <MethodAccordionSection />

        {/* 5. FIND YOUR RHYTHM Full-Bleed Dark Photo + Interactive Starting Split Finder */}
        <FindYourRhythmSection onLaunchDemo={() => onNavigate('/demo')} />

        {/* 6. FOLLOWABLE CLUB SPLITS Stepped Staircase Wipe Reveal Cards */}
        <ClubSplitsStaircaseSection onOpenDemo={() => onNavigate('/demo')} />

        {/* 7. HOW IT WORKS Odometer Rolling 01 02 03 04 */}
        <HowItWorksSection />

        {/* 8. HOLD IT IN YOUR HAND Dark Live 19.5:9 Phone Centerpiece + Rolling Telemetry */}
        <LivePhoneDarkStage onNavigate={onNavigate} />

        {/* 9. 11 Sarvam AI Products Horizontal Scroll Timeline */}
        <Timeline
          title="11 SARVAM AI PRODUCTS"
          periodLabel="Scroll down or use arrows · 01 to 11"
          activeColor="var(--brand-primary)"
          backgroundColor="var(--bg-canvas)"
          textColor="var(--ink-primary)"
          mutedTextColor="var(--ink-muted)"
        />

        {/* 10. FOLLOW REAL LIFTERS + THIS WEEK IN CLUB */}
        <ClubProfilesAndWeekSection onOpenDemo={() => onNavigate('/demo')} />

        {/* 11. HYROX MUMBAI PREP Countdown + Terracotta-Amber SHARE YOUR CHECKPOINT Bibs */}
        <HyroxEventAndBibsSection onNavigate={onNavigate} />

        {/* 12. QUESTIONS Sticky-Left FAQ */}
        <SplitFaqSection githubUrl={GITHUB_URL} />
      </main>

      {/* Sarvam-inspired Golden Larch Tapestry Footer */}
      <DitheredFooter githubUrl={GITHUB_URL} onNavigate={onNavigate} />

      {/* Floating Bottom-Right Live Chapter Clock (exact HEAT bottom-right scroll tracker, zero pill) */}
      <FloatingScrollClock />

      {/* Floating Bottom-Left Contents Drawer */}
      <div className="fixed bottom-5 left-5 z-40">
        {contentsOpen ? (
          <div
            role="dialog"
            aria-label="Page contents"
            className="w-[244px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-3.5 shadow-[var(--shadow-float)]"
          >
            <div className="flex items-center justify-between px-1.5 pb-2">
              <span className="font-mono text-[11px] font-bold tracking-[0.1em] text-[var(--ink-muted)] uppercase">
                Contents
              </span>
              <button
                type="button"
                onClick={() => setContentsOpen(false)}
                aria-label="Close contents"
                className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Section shortcuts" className="space-y-0.5 text-[13px] font-bold">
              {[
                { id: 'top', label: 'Hero' },
                { id: 'method', label: 'The Method' },
                { id: 'rhythm', label: 'Find Your Rhythm' },
                { id: 'splits', label: 'Followable Splits' },
                { id: 'demo', label: 'Live Mobile Demo' },
                { id: 'sarvam', label: '11 Sarvam AI Products' },
                { id: 'club', label: 'Club & This Week' },
                { id: 'sharing', label: 'Share Your Checkpoint' },
                { id: 'faq', label: 'Questions' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleAnchorJump(item.id)}
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface)] cursor-pointer"
                >
                  <span>{item.label}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setContentsOpen(false);
                  onNavigate('/demo');
                }}
                className="mt-1.5 flex w-full items-center justify-between rounded-md bg-[var(--brand-primary)] px-2.5 py-2 text-left text-[var(--brand-primary-ink)] cursor-pointer"
              >
                <span>Open Mobile Demo</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </nav>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setContentsOpen(true)}
            aria-label="Open page contents"
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]/95 px-4 py-2.5 text-[13px] font-bold text-[var(--ink-primary)] shadow-[var(--shadow-float)] backdrop-blur-md transition-transform hover:-translate-y-0.5 cursor-pointer"
          >
            <List className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
            <span>Contents</span>
          </button>
        )}
      </div>
    </div>
  );
};
