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
  FindYourRhythmSection,
  HowItWorksSection,
  MethodAccordionSection,
} from './HeatStyleSections';
import { KineticHeroTicker } from './KineticPrimitives';

export interface LandingPageProps {
  onNavigate: (path: string) => void;
}

const GITHUB_URL = 'https://github.com/pratikforge/Larch';

const NAV_ITEMS = [
  { label: 'For You', href: '#method' },
  { label: 'Sharing', href: '#sharing' },
  { label: 'Club', href: '#club' },
  { label: '11 Sarvam', href: '#sarvam' },
] as const;

const TICKER_ITEMS = [
  'FOR YOU: CHECKPOINTS',
  'STRAVA-STYLE 9:16 SHARING',
  'FOLLOWABLE CLUB SPLITS',
  '10 INDIAN LANGUAGES',
  '11 SARVAM AI PRODUCTS',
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

  const handleAnchorJump = (id: string) => {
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

            <ThemeToggle onDark={overHero} className="hidden sm:inline-flex" />
            <ThemeToggle compact onDark={overHero} className="sm:hidden" />

            <button
              type="button"
              onClick={() => onNavigate('/demo')}
              className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-4 text-[13px] font-bold transition-colors cursor-pointer ${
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
          <div className="relative flex min-h-[90vh] w-full items-center justify-center overflow-hidden pt-[70px]">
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
              <p className="mt-5 max-w-md text-[15.5px] leading-[1.55] font-medium text-white/90 drop-shadow-[0_4px_18px_rgba(0,0,0,0.82)] sm:text-[18px]">
                Calm gym checkpoints for yourself, Strava-style progress cards to share, and real
                friends whose workout splits you can follow.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('/demo')}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#FAF8F4] px-6 text-[13.5px] font-bold text-[#141210] shadow-lg transition-colors hover:bg-[#F59E0B] cursor-pointer"
                >
                  <span>Try Live Demo</span>
                  <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/app')}
                  className="inline-flex min-h-[46px] items-center rounded-lg border border-white/35 bg-[#0A0907]/55 px-6 text-[13.5px] font-bold text-[#FAF8F4] backdrop-blur-md transition-colors hover:border-[#F59E0B] hover:text-[#F59E0B] cursor-pointer"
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
                    src="/images/editorial/iron-chalk.jpg"
                    alt="Sculptural iron weight suspended in a haze of white chalk dust against deep black shadow"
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
                    src="/images/editorial/partners-dawn.jpg"
                    alt="Two athletes silhouetted side by side against an amber sunrise reflected over calm water"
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
    </div>
  );
};
