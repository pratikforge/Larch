import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { LarchLogo } from '../common/LarchLogo';
import {
  DitheredFooter,
  FlowButton,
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
  { label: 'Connect', href: '#club-demo' },
  { label: 'Download', href: '/download', route: '/download' },
] as const;

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const [navStage, setNavStage] = useState<'hero-top' | 'hero-mid' | 'content'>('hero-top');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useProgressiveDisclosure('/');

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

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
      className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)] selection:bg-[var(--brand-primary-soft)] selection:text-[var(--ink-primary)]"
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

          <div className="flex items-center gap-2 sm:gap-3 md:gap-5">
            <div className="hidden items-center md:flex">
              <LetterSwapNav items={NAV_ITEMS} onNavigate={onNavigate} onDark={overHero} />
            </div>

            <ThemeToggle onDark={overHero} />

            <FlowButton
              variant={overHero ? 'light' : 'ink'}
              size="sm"
              onClick={() => onNavigate('/demo')}
              className="!px-5 sm:!px-7"
            >
              <span className="sm:hidden">Demo</span>
              <span className="hidden sm:inline">Try Live Demo</span>
            </FlowButton>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full border transition-colors cursor-pointer md:hidden ${
                overHero
                  ? 'border-white/25 bg-black/35 text-[#FAF8F4] hover:border-[#F59E0B]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--ink-primary)] hover:border-[var(--brand-primary)]'
              }`}
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer (< md): gives 1-tap access to Download & sections */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/96 px-5 py-4 backdrop-blur-lg md:hidden"
          >
            <div className="mx-auto flex max-w-[1320px] flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const isDownload = 'route' in item;
                if (isDownload) {
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onNavigate(item.route);
                      }}
                      className="flex min-h-[44px] items-center justify-between rounded-xl px-3 text-left text-[15px] font-bold text-[var(--brand-primary)] transition-colors hover:bg-[var(--bg-surface-alt)] cursor-pointer"
                    >
                      <span>{item.label}</span>
                      <span className="font-mono text-[11px] uppercase opacity-80">APK</span>
                    </button>
                  );
                }
                return (
                  <a
                    key={item.label}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[44px] items-center rounded-xl px-3 text-[15px] font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface-alt)]"
                  >
                    {item.label}
                  </a>
                );
              })}
              <div
                className="mt-2 pt-3"
                style={{ borderTop: '1px solid var(--border-subtle)' }}
              >
                <FlowButton
                  variant="primary"
                  size="sm"
                  fullWidth
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate('/app');
                  }}
                >
                  Start Fresh
                </FlowButton>
              </div>
            </div>
          </nav>
        )}
      </header>

      <main>
        {/* 1. Single Full-Bleed Controlled-Motion Hero (extends cleanly beneath floating navbar) */}
        <section className="relative w-full overflow-hidden bg-[#0A0907]">
          <div className="relative flex min-h-[94vh] w-full items-center justify-center overflow-hidden pt-[70px]">
            <img
              src="/images/editorial/sprint-momentum.jpg"
              alt="Monochrome panning motion-blur photograph of an athlete sprinting smoothly across dark track lanes"
              fetchPriority="high"
              decoding="sync"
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
                text="Starts Are This Simple"
                className="font-condensed text-[52px] leading-[1.02] text-[#FAF8F4] drop-shadow-[0_12px_36px_rgba(0,0,0,0.72)] sm:text-[84px] lg:text-[112px]"
              />
              <p className="mt-5 max-w-md text-[17px] leading-[1.6] font-medium text-white/92 drop-shadow-[0_4px_18px_rgba(0,0,0,0.82)] sm:text-[20px]">
                Start messy. Start now.
                <span className="mt-2 block font-mono text-[13px] font-bold tracking-[0.22em] text-[#F59E0B] uppercase sm:text-[14px]">
                  Start · Log · Share
                </span>
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
                <FlowButton
                  variant="light"
                  onClick={() => onNavigate('/demo')}
                  className="shadow-lg"
                >
                  Try Live Demo
                </FlowButton>
                <FlowButton
                  variant="on-dark"
                  onClick={() => onNavigate('/app')}
                  className="backdrop-blur-md"
                >
                  Start Fresh
                </FlowButton>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Mobile Demo of "You" (Checkpoint Trail & Weekly Rhythm) with scroll transition */}
        <MobileDemoSection
          id="worlds"
          eyebrow="01 · For You"
          headlineLines={['Your Own', 'Gym Trail']}
          body="Every session stays on your path. Take a rest day whenever you need without breaking a streak."
          callout="Private visual vault. Your progress photos never leave your phone."
          phoneSrc="/demo?embed=1&tab=you"
          phoneTitle="Larch You checkpoint trail mobile demo"
          phoneSide="right"
          surface="canvas"
          scrollAnimate
          ctaLabel="Open You in Demo"
          onLaunchDemo={() => onNavigate('/demo?tab=you')}
        />

        {/* 3. THE METHOD Sticky-Left Accordion + Interactive Muscle Map & Story Preview */}
        <MethodAccordionSection />

        {/* 4A. Mobile Demo of Log & Plan Rotation */}
        <MobileDemoSection
          id="log-demo"
          eyebrow="02 · Log & Plan"
          headlineLines={['Log Between', 'Breaths']}
          body="Speak your sets out loud or tap them in. Works smoothly even in basement gyms with zero signal."
          highlights={[
            'Voice logging in 10 Indian languages + English',
            '1,326 exercises ready offline',
            'Instant barbell plate math & 1-tap swaps',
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

        {/* 4B. Mobile Demo of Stats & Muscle Map */}
        <MobileDemoSection
          id="stats-demo"
          eyebrow="03 · Progress"
          headlineLines={['See What', 'Grew']}
          body="Spot which muscles worked, what needs rest, and watch your strength climb at a glance."
          highlights={[
            'Visual body map for sets, recovery, and strength',
            'Male and female body views',
            'Private progress photos stored locally on your phone',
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

        {/* 6. Mobile Demo of Connect / Follow & Split Adoption */}
        <MobileDemoSection
          id="club-demo"
          eyebrow="04 · Connect"
          headlineLines={['Follow Real', 'Splits']}
          body="Follow friends who keep you consistent, browse their workout splits, and copy a routine straight into your plan."
          highlights={[
            'Follow real friends and training partners',
            'Copy any shared split into your plan in one tap',
            'Translate friend updates across 10 Indian languages',
          ]}
          phoneSrc="/demo?embed=1&tab=club&clubView=profiles"
          phoneTitle="Larch Connect follow profiles and split adoption mobile demo"
          phoneSide="left"
          surface="subtle"
          ctaLabel="Browse Connect Profiles"
          onLaunchDemo={() => onNavigate('/demo?tab=club&clubView=profiles')}
        />

        {/* 7. Dark Live 19.5:9 Phone Centerpiece: Mutual Friends Leaderboard */}
        <LivePhoneDarkStage onNavigate={onNavigate} />

        {/* 8. 11 Sarvam AI Products Horizontal Scroll Timeline (moved up directly into the stack slot) */}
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

        {/* 10. Event-Based Focus Prep + Share Your Checkpoint Bibs */}
        <HyroxEventAndBibsSection onNavigate={onNavigate} />

        {/* 11. QUESTIONS Sticky-Left FAQ */}
        <SplitFaqSection githubUrl={GITHUB_URL} />
      </main>

      {/* Sarvam-inspired Golden Larch Tapestry Footer */}
      <DitheredFooter githubUrl={GITHUB_URL} onNavigate={onNavigate} />
    </div>
  );
};
