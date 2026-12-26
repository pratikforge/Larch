import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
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
  MethodAccordionSection,
} from './HeatStyleSections';
import { MobileDemoSection } from './MobileDemoShowcase';

export interface LandingPageProps {
  onNavigate: (path: string) => void;
}

const GITHUB_URL = 'https://github.com/pratikforge/Larch';

const NAV_ITEMS = [
  { label: 'For You', href: '#worlds' },
  { label: 'Sharing', href: '#sharing' },
  { label: 'Club', href: '#club-demo' },
  { label: '11 Sarvam', href: '#sarvam' },
] as const;

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const [navStage, setNavStage] = useState<'hero-top' | 'hero-mid' | 'content'>('hero-top');

  useProgressiveDisclosure('/');

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const heroCutoff = Math.max(240, window.innerHeight * 0.74);
      if (y <= 32) {
        setNavStage('hero-top');
      } else if (y < heroCutoff) {
        setNavStage('hero-mid');
      } else {
        setNavStage('content');
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const overHero = navStage !== 'content';

  return (
    <div
      id="top"
      className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)] transition-colors duration-200 selection:bg-[var(--brand-primary-soft)] selection:text-[var(--ink-primary)]"
    >
      <SmoothCursor />

      {/* Forma-style Floating Transparent Minimal Navbar (far-left brand, far-right quiet nav + CTA) */}
      <header
        className={`fixed top-0 right-0 left-0 z-40 transition-all duration-300 ${
          navStage === 'hero-top'
            ? 'bg-transparent'
            : navStage === 'hero-mid'
              ? 'bg-[#0A0907]/72 backdrop-blur-md'
              : 'bg-[var(--bg-canvas)]/92 backdrop-blur-md'
        }`}
        style={{
          borderBottom:
            navStage === 'hero-top'
              ? '1px solid transparent'
              : navStage === 'hero-mid'
                ? '1px solid rgba(255,255,255,0.08)'
                : '1px solid var(--border-subtle)',
        }}
      >
        <div className="mx-auto flex h-[70px] w-[92%] max-w-[1320px] items-center justify-between gap-4">
          <a
            href="#top"
            className="inline-flex items-center focus-visible:outline-none"
            aria-label="Larch home"
          >
            <LarchLogo size={34} inverted={overHero} />
          </a>

          <div className="flex items-center gap-3 md:gap-5">
            <div className="hidden items-center md:flex">
              <LetterSwapNav items={NAV_ITEMS} onDark={overHero} />
            </div>

            <ThemeToggle onDark={overHero} />

            <button
              type="button"
              onClick={() => onNavigate('/demo')}
              className={`inline-flex min-h-[38px] items-center gap-2 rounded-full px-5 text-[13px] font-bold transition-colors cursor-pointer ${
                overHero
                  ? 'bg-[#FAF8F4] text-[#141210] hover:bg-[#F59E0B]'
                  : 'bg-[var(--ink-primary)] text-[var(--bg-canvas)] hover:bg-[var(--brand-primary)] hover:text-[var(--brand-primary-ink)]'
              }`}
            >
              <span>Try Live Demo</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* 1. Single Full-Bleed Controlled-Motion Hero (extends cleanly beneath floating navbar) */}
        <section className="relative w-full overflow-hidden bg-[#0A0907]">
          <div className="relative flex min-h-[94vh] w-full items-center justify-center overflow-hidden pt-[70px]">
            <img
              src="/images/editorial/sprint-momentum.jpg"
              alt="Monochrome panning motion-blur photograph of an athlete sprinting smoothly across dark track lanes"
              className="absolute inset-0 h-full w-full object-cover object-[center_42%]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(8,7,5,0.62) 0%, rgba(8,7,5,0.74) 68%, rgba(8,7,5,0.88) 100%)',
              }}
            />

            {/* Centered Massive Condensed Hero Overlay */}
            <div className="relative z-20 flex flex-col items-center justify-center px-6 py-20 text-center">
              <ScrambleText
                as="h1"
                text="STARTS ARE THIS SIMPLE"
                className="font-condensed text-[54px] leading-[0.94] tracking-[-0.01em] text-[#FAF8F4] drop-shadow-[0_12px_36px_rgba(0,0,0,0.72)] sm:text-[88px] lg:text-[120px]"
              />
              <p className="mt-5 max-w-md text-[17px] leading-[1.6] font-medium text-white/92 drop-shadow-[0_4px_18px_rgba(0,0,0,0.82)] sm:text-[20px]">
                Start messy. Start now.
                <span className="mt-2 block font-mono text-[13px] font-bold tracking-[0.22em] text-[#F59E0B] uppercase sm:text-[14px]">
                  Start · Log · Share
                </span>
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('/demo')}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#FAF8F4] px-7 text-[13.5px] font-bold text-[#141210] shadow-lg transition-colors hover:bg-[#F59E0B] cursor-pointer"
                >
                  <span>Try Live Demo</span>
                  <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/app')}
                  className="inline-flex min-h-[46px] items-center rounded-full border border-white/35 bg-[#0A0907]/55 px-7 text-[13.5px] font-bold text-[#FAF8F4] backdrop-blur-md transition-colors hover:border-[#F59E0B] hover:text-[#F59E0B] cursor-pointer"
                >
                  Start Fresh
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Mobile Demo of "You" (Checkpoint Trail & Weekly Rhythm) */}
        <MobileDemoSection
          id="worlds"
          eyebrow="01 · You · Checkpoint Trail"
          headlineLines={['YOUR OWN', 'GYM TRAIL']}
          body="Every finished workout becomes a permanent checkpoint along your scrollable trail. Tap any past node for an instant quick preview or tap Today to begin, with zero broken streaks."
          specs={[
            { label: 'Mental Model', value: 'Permanent checkpoints' },
            { label: 'Weekly Rhythm', value: '2 to 5 days / wk' },
            { label: 'Visual Vault', value: 'On-device only' },
          ]}
          phoneSrc="/demo?embed=1&tab=you"
          phoneTitle="Larch You checkpoint trail mobile demo"
          phoneSide="right"
          surface="canvas"
          ctaLabel="Open You in Full Demo"
          onLaunchDemo={() => onNavigate('/demo?tab=you')}
        />

        {/* 3. THE METHOD Sticky-Left Accordion + Interactive Muscle Map & Story Preview */}
        <MethodAccordionSection />

        {/* 4A. Mobile Demo of Log & Plan Rotation */}
        <MobileDemoSection
          id="log-demo"
          eyebrow="02 · Log · Voice & Tap"
          headlineLines={['LOG BETWEEN', 'BREATHS']}
          body="Speak Hinglish sets between rests or tap clean barbell plate math, set tags, and 1-tap machine swaps across 1,326 offline exercises. Switch to Plan to adjust your A/B/C rotation."
          specs={[
            { label: 'Voice Input', value: '10 Indian languages + English' },
            { label: 'Offline Library', value: '1,326 exercises' },
            { label: 'Barbell Math', value: 'Plate calc & 1-tap swaps' },
          ]}
          phoneSrc="/demo?embed=1&tab=log"
          phoneTitle="Larch active workout logger mobile demo"
          phoneSide="left"
          surface="subtle"
          tabs={[
            { id: 'log', label: 'Active Log', src: '/demo?embed=1&tab=log' },
            { id: 'plan', label: 'Plan A/B/C', src: '/demo?embed=1&tab=plan' },
          ]}
          ctaLabel="Try Active Logger"
          onLaunchDemo={() => onNavigate('/demo?tab=log')}
        />

        {/* 4B. Mobile Demo of Stats & 3-Mode Muscle Map */}
        <MobileDemoSection
          id="stats-demo"
          eyebrow="03 · Stats · Body & 1RM"
          headlineLines={['SEE WHAT', 'GREW']}
          body="Switch seamlessly between weekly set volume, 48-hour recovery fatigue, and Epley 1RM across male and female anatomy, alongside your consistency heatmap and private on-device photo vault."
          specs={[
            { label: 'Anatomy Views', value: 'Sets · 48h Fatigue · 1RM' },
            { label: 'Geometry', value: 'Male & Female silhouette' },
            { label: 'Photo Vault', value: 'Local IndexedDB only' },
          ]}
          phoneSrc="/demo?embed=1&tab=stats&statsView=muscles"
          phoneTitle="Larch stats and 3-mode muscle map mobile demo"
          phoneSide="right"
          surface="canvas"
          ctaLabel="Inspect Stats in Demo"
          onLaunchDemo={() => onNavigate('/demo?tab=stats&statsView=muscles')}
        />

        {/* 5. FOLLOWABLE CLUB SPLITS Stepped Staircase Wipe Reveal Cards */}
        <ClubSplitsStaircaseSection onOpenDemo={() => onNavigate('/demo?tab=club&clubView=profiles')} />

        {/* 6. Mobile Demo of Club / Follow & 1-Tap Split Adoption */}
        <MobileDemoSection
          id="club-demo"
          eyebrow="04 · Club · Follow & Adopt"
          headlineLines={['FOLLOW REAL', 'SPLITS']}
          body="Browse real training profiles inside Club, follow friends who keep you consistent, inspect the exact day-by-day workout split they shared, and adopt it into your Plan in one tap."
          specs={[
            { label: 'Profiles', value: 'Follow & inspect consistency' },
            { label: 'Shared Splits', value: '1-tap Add Split to My Plan' },
            { label: 'Translation', value: '10 Indian languages' },
          ]}
          phoneSrc="/demo?embed=1&tab=club&clubView=profiles"
          phoneTitle="Larch Club follow profiles and split adoption mobile demo"
          phoneSide="left"
          surface="subtle"
          ctaLabel="Browse Club Profiles"
          onLaunchDemo={() => onNavigate('/demo?tab=club&clubView=profiles')}
        />

        {/* 7. Dark Live 19.5:9 Phone Centerpiece: Mutual Friends Leaderboard + Rolling Telemetry */}
        <LivePhoneDarkStage onNavigate={onNavigate} />

        {/* 8. 11 Sarvam AI Products Horizontal Scroll Timeline */}
        <Timeline
          title="11 SARVAM AI PRODUCTS"
          periodLabel="Scroll down or use arrows · 01 to 11"
          activeColor="var(--brand-primary)"
          backgroundColor="var(--bg-canvas)"
          textColor="var(--ink-primary)"
          mutedTextColor="var(--ink-muted)"
        />

        {/* 9. FOLLOW REAL LIFTERS 3-Card Portrait Showcase */}
        <ClubProfilesAndWeekSection onOpenDemo={() => onNavigate('/demo?tab=club&clubView=profiles')} />

        {/* 10. HYROX MUMBAI PREP Countdown + Terracotta-Amber SHARE YOUR CHECKPOINT Bibs */}
        <HyroxEventAndBibsSection onNavigate={onNavigate} />

        {/* 11. QUESTIONS Sticky-Left FAQ */}
        <SplitFaqSection githubUrl={GITHUB_URL} />
      </main>

      {/* Sarvam-inspired Golden Larch Tapestry Footer */}
      <DitheredFooter githubUrl={GITHUB_URL} onNavigate={onNavigate} />
    </div>
  );
};
