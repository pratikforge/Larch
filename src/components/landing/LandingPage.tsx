import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  List,
  Share2,
  Users,
  X,
} from 'lucide-react';
import { LarchLogo } from '../common/LarchLogo';
import {
  DitheredFooter,
  DottedFaqAccordion,
  FlowButton,
  LetterSwapNav,
  ScrambleText,
  SmoothCursor,
  ThemeToggle,
  ThreeWorldShowcase,
  useProgressiveDisclosure,
  type WorldTabId,
} from '../fcore';
import Timeline from '../ui/timeline';

export interface LandingPageProps {
  onNavigate: (path: string) => void;
}

const GITHUB_URL = 'https://github.com/pratikforge/Larch';

const NAV_ITEMS = [
  { label: 'For You', href: '#for-you' },
  { label: 'Sharing', href: '#sharing' },
  { label: 'Club', href: '#club' },
  { label: 'Live Demo', href: '#demo' },
] as const;

const THREE_PILLARS: ReadonlyArray<{
  id: WorldTabId;
  title: string;
  description: string;
  gradientLight: string;
  Icon: React.FC<{ size?: number; strokeWidth?: number; className?: string }>;
  rows: readonly string[];
}> = [
  {
    id: 'for-you',
    title: 'For You',
    description:
      'Calm personal logging and tracking built for real gym floors. Every session becomes a permanent checkpoint along your own trail.',
    gradientLight:
      'linear-gradient(135deg, #F5E6C4 0%, #E7BA61 55%, #C8841E 100%)',
    Icon: Compass,
    rows: [
      'Scrollable Checkpoint Trail',
      'Hinglish Voice & Tap Set Logging',
      '3-Mode Anatomical Muscle Map',
      'On-Device Visual Progress Vault',
    ],
  },
  {
    id: 'sharing',
    title: 'Sharing',
    description:
      'Strava-inspired progress cards of today’s session rendered right on your device, with friend accompaniment tags and mutual leaderboards.',
    gradientLight:
      'linear-gradient(135deg, #F3D7C4 0%, #DF8D5B 55%, #B8522E 100%)',
    Icon: Share2,
    rows: [
      '9:16 Strava-Style Story Cards',
      'Tag Accompanying Friends (@Partner)',
      'Honest Mutual Friends Leaderboard',
      'HYROX & Event Prep Stamps',
    ],
  },
  {
    id: 'club',
    title: 'Club',
    description:
      'Follow real training partners like Strava and Hevy. Open their profiles, inspect the workout splits they shared, and adopt routines in one tap.',
    gradientLight:
      'linear-gradient(135deg, #DCE6D5 0%, #9BB48A 55%, #657F58 100%)',
    Icon: Users,
    rows: [
      'Followable Lifter Profiles',
      'Inspect & Adopt Workout Splits',
      'Mutual Friends Journey Feed',
      '1-Tap Translation in 10 Languages',
    ],
  },
];

const FAQ_ITEMS = [
  {
    q: 'Why no calories, timers, or global stranger leaderboards?',
    a: 'Larch treats lifting as a lifelong craft. Log sets cleanly, rest when your breathing settles, and stay accountable with real friends who actually know your training.',
  },
  {
    q: 'How does Strava-style sharing work without uploading my photos?',
    a: 'Every 9:16 story card renders locally on your device via HTML5 Canvas. Your progress photos stay strictly in your device IndexedDB vault at $0 cloud media cost.',
  },
  {
    q: 'Can I follow friends and copy their workout split?',
    a: 'Yes. Open any lifter profile in the Club tab to inspect their checkpoints and shared workout split, then tap Add Split to My Plan to load it into your rotation.',
  },
  {
    q: 'How do the 10 Indian languages work across the app?',
    a: 'English plus Hindi, Tamil, Telugu, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi, and Odia power voice logging, club translations, cheers, and weekly coaching.',
  },
] as const;

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const [activeWorld, setActiveWorld] = useState<WorldTabId>('for-you');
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

  const handleSelectPillar = (pillar: WorldTabId) => {
    setActiveWorld(pillar);
    const el = document.getElementById('worlds');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div
      id="top"
      className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)] transition-colors duration-200 selection:bg-[var(--brand-primary-soft)] selection:text-[var(--ink-primary)]"
    >
      <SmoothCursor />

      {/* Minimal Translucent Navbar (sarvam.ai serene balance, zero pills) */}
      <header
        className="sticky top-0 z-40 bg-[var(--bg-canvas)]/90 backdrop-blur-md"
        style={{ borderBottom: '1px solid var(--border-subtle)' }}
      >
        <div className="mx-auto flex h-[72px] w-[92%] max-w-[1200px] items-center justify-between gap-3">
          <a
            href="#top"
            className="inline-flex items-center focus-visible:outline-none"
            aria-label="Larch home"
          >
            <LarchLogo size={40} />
          </a>

          <div className="hidden items-center gap-6 md:flex">
            <LetterSwapNav items={NAV_ITEMS} />
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle className="hidden sm:inline-flex" />
            <ThemeToggle compact className="sm:hidden" />
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 py-2 text-[13px] font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--brand-primary)] lg:inline-flex"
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
        {/* Hero: Centered Atmospheric Golden Larch Serenity (sarvam.ai poise) */}
        <section className="relative overflow-hidden pt-20 pb-24 sm:pt-28 sm:pb-32 lg:pt-32 lg:pb-36">
          {/* Top-Center Atmospheric Golden Dawn Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-[420px] max-w-[1100px] opacity-90 blur-[72px] dark:opacity-35"
            style={{
              background:
                'radial-gradient(62% 58% at 50% 18%, rgba(240, 154, 34, 0.34) 0%, rgba(235, 198, 128, 0.24) 48%, rgba(252, 250, 246, 0) 100%)',
            }}
          />

          <div className="relative mx-auto flex w-[90%] max-w-[920px] flex-col items-center text-center">
            {/* Symmetrical Golden Larch Crest */}
            <div className="flex items-center gap-4">
              <span
                aria-hidden="true"
                className="h-px w-12 sm:w-16"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, var(--brand-primary) 100%)',
                  opacity: 0.45,
                }}
              />
              <LarchLogo size={58} showWordmark={false} />
              <span
                aria-hidden="true"
                className="h-px w-12 sm:w-16"
                style={{
                  background:
                    'linear-gradient(270deg, transparent 0%, var(--brand-primary) 100%)',
                  opacity: 0.45,
                }}
              />
            </div>

            {/* Hairline-Framed Quiet Eyebrow (exact sarvam.ai double-hairline rhythm, zero capsule) */}
            <div className="mt-7 inline-flex flex-col items-center">
              <span
                aria-hidden="true"
                className="h-px w-52"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, var(--brand-primary) 50%, transparent 100%)',
                  opacity: 0.4,
                }}
              />
              <p className="py-2 text-[12px] font-bold tracking-[0.16em] text-[var(--brand-primary)] uppercase">
                For You · Sharing · Club
              </p>
              <span
                aria-hidden="true"
                className="h-px w-52"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, var(--brand-primary) 50%, transparent 100%)',
                  opacity: 0.4,
                }}
              />
            </div>

            {/* Editorial Serif Hero Headline */}
            <ScrambleText
              as="h1"
              text="Starts are this simple."
              className="font-serif-editorial mt-7 max-w-4xl text-[46px] leading-[1.04] font-normal tracking-[-0.025em] text-[var(--ink-primary)] sm:text-[64px] lg:text-[74px]"
            />

            <p className="mt-6 max-w-xl text-[17.5px] leading-[1.68] font-normal text-[var(--ink-muted)] sm:text-[19.5px]">
              A calm gym companion for personal checkpoints, Strava-style progress cards, and a
              club of real friends whose splits you can follow.
            </p>

            <div className="mt-10 flex flex-wrap items-center justify-center gap-3.5">
              <FlowButton variant="primary" onClick={() => onNavigate('/demo')}>
                Try Live Demo
              </FlowButton>
              <FlowButton variant="outline" onClick={() => onNavigate('/app')}>
                Start Fresh
              </FlowButton>
            </div>

            {/* Quiet Monochrome Proof Whisper at Fold Bottom */}
            <div className="mt-20 flex flex-col items-center gap-3 sm:mt-24">
              <p className="font-mono text-[11px] tracking-[0.18em] text-[var(--ink-muted)] uppercase">
                Built for Real Gyms · Powered by Sarvam AI
              </p>
              <p className="text-[13.5px] font-medium tracking-[0.02em] text-[var(--ink-muted)]">
                Offline-first &nbsp;·&nbsp; 10 Indian languages &nbsp;·&nbsp; 11 Sarvam AI products &nbsp;·&nbsp; $0 cloud photo uploads
              </p>
            </div>
          </div>
        </section>

        {/* Section 2: Interactive 3-World Product Showcase (sarvam.ai tabbed frame) */}
        <section id="worlds" className="scroll-mt-20 py-20 sm:py-28 lg:py-36">
          <div className="mx-auto w-[90%] max-w-[1180px]">
            <div className="mx-auto mb-12 max-w-2xl text-center" data-fc-reveal>
              <h2 className="font-serif-editorial text-[36px] leading-[1.12] font-normal tracking-[-0.025em] text-[var(--ink-primary)] sm:text-[48px]">
                Three worlds. One calm rhythm.
              </h2>
              <p className="mt-4 text-[16.5px] leading-[1.65] text-[var(--ink-muted)]">
                Track quietly for yourself, share today&apos;s checkpoint with friends, and follow
                splits built by real lifters.
              </p>
            </div>

            <div data-fc-reveal>
              <ThreeWorldShowcase activeTab={activeWorld} onSelectTab={setActiveWorld} />
            </div>
          </div>
        </section>

        {/* Section 3: The Three Pillars (exact sarvam.ai open 3-column architectural cadence) */}
        <section id="pillars" className="scroll-mt-20 py-20 sm:py-28 lg:py-36">
          <div className="mx-auto w-[90%] max-w-[1180px]">
            <div className="mx-auto max-w-2xl text-center" data-fc-reveal>
              <h2 className="font-serif-editorial text-[36px] leading-[1.12] font-normal tracking-[-0.025em] text-[var(--ink-primary)] sm:text-[48px]">
                Built for the whole rhythm of training.
              </h2>
            </div>

            <div className="mt-14 grid grid-cols-1 gap-12 md:grid-cols-3 md:gap-10 lg:gap-14">
              {THREE_PILLARS.map((pillar) => {
                const Icon = pillar.Icon;
                return (
                  <article
                    key={pillar.id}
                    id={pillar.id}
                    data-fc-reveal
                    className="flex scroll-mt-24 flex-col"
                  >
                    {/* Soft Luminous Gradient Art Header (mirrors sarvam.ai's 3-pillar banners) */}
                    <button
                      type="button"
                      onClick={() => handleSelectPillar(pillar.id)}
                      aria-label={`Explore ${pillar.title}`}
                      className="group relative flex h-[176px] w-full items-center justify-center overflow-hidden rounded-2xl transition-transform duration-300 hover:-translate-y-0.5 cursor-pointer"
                      style={{ background: pillar.gradientLight }}
                    >
                      {/* Delicate Concentric Geometric Watermark */}
                      <svg
                        viewBox="0 0 360 180"
                        className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
                        fill="none"
                        aria-hidden="true"
                      >
                        <circle cx="180" cy="90" r="64" stroke="#FFFFFF" strokeWidth="1" />
                        <circle cx="180" cy="90" r="106" stroke="#FFFFFF" strokeWidth="0.9" />
                        <circle cx="180" cy="90" r="148" stroke="#FFFFFF" strokeWidth="0.7" />
                        <line x1="0" y1="90" x2="360" y2="90" stroke="#FFFFFF" strokeWidth="0.6" />
                      </svg>
                      <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-white/22 text-white backdrop-blur-xs transition-transform duration-300 group-hover:scale-105">
                        <Icon size={28} strokeWidth={1.8} />
                      </span>
                    </button>

                    <h3 className="font-display mt-7 text-[22px] leading-[1.3] font-bold tracking-[-0.02em] text-[var(--ink-primary)]">
                      {pillar.title}
                    </h3>
                    <p className="mt-2.5 text-[15px] leading-[1.65] text-[var(--ink-muted)]">
                      {pillar.description}
                    </p>

                    <ul className="mt-7 flex flex-col">
                      {pillar.rows.map((row) => (
                        <li
                          key={row}
                          style={{ borderBottom: '1px solid var(--border-subtle)' }}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectPillar(pillar.id)}
                            className="group flex w-full items-center justify-between py-3.5 text-left text-[14.5px] font-medium text-[var(--ink-primary)] transition-colors hover:text-[var(--brand-primary)] cursor-pointer"
                          >
                            <span>{row}</span>
                            <ArrowRight
                              size={15}
                              className="shrink-0 text-[var(--ink-muted)] transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[var(--brand-primary)]"
                              aria-hidden="true"
                            />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 4: Quiet Intelligence: 11 Sarvam AI Products Horizontal Timeline */}
        <Timeline
          title="Eleven Sarvam AI products, working quietly."
          periodLabel="Scroll down or use arrows · 01 to 11"
          activeColor="var(--brand-primary)"
          backgroundColor="var(--bg-canvas)"
          textColor="var(--ink-primary)"
          mutedTextColor="var(--ink-muted)"
        />

        {/* Section 5: Compact One-Window Exact 19.5:9 Interactive Live Mobile Replica */}
        <section id="demo" className="scroll-mt-16 py-24 sm:py-32">
          <div className="mx-auto w-[90%] max-w-[1160px]">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5" data-fc-reveal>
                <p className="font-mono text-[11.5px] tracking-[0.14em] text-[var(--brand-primary)] uppercase">
                  Live Mobile Experience
                </p>
                <h2 className="font-serif-editorial mt-3 text-[36px] leading-[1.1] font-normal tracking-[-0.025em] text-[var(--ink-primary)] sm:text-[48px]">
                  Hold it in your hand.
                </h2>
                <p className="mt-4 text-[16px] leading-[1.68] text-[var(--ink-muted)]">
                  The real Larch mobile app running live inside a 19.5:9 frame. Explore your trail,
                  generate a 9:16 story card, or follow a friend&apos;s split in Club.
                </p>

                <ol
                  className="mt-8 space-y-3.5 pt-6 text-[14.5px] font-medium text-[var(--ink-primary)]"
                  style={{ borderTop: '1px solid var(--border-subtle)' }}
                >
                  <li className="flex items-center gap-3.5">
                    <span className="num-tabular font-mono text-[12px] font-bold text-[var(--brand-primary)]">
                      01
                    </span>
                    <span>For You: tap Today&apos;s checkpoint or inspect Stats</span>
                  </li>
                  <li className="flex items-center gap-3.5">
                    <span className="num-tabular font-mono text-[12px] font-bold text-[var(--brand-primary)]">
                      02
                    </span>
                    <span>Sharing: preview a 9:16 story card or mutual board</span>
                  </li>
                  <li className="flex items-center gap-3.5">
                    <span className="num-tabular font-mono text-[12px] font-bold text-[var(--brand-primary)]">
                      03
                    </span>
                    <span>Club: open Profiles to view and adopt shared splits</span>
                  </li>
                </ol>

                <div className="mt-9 flex flex-wrap items-center gap-3.5">
                  <FlowButton variant="primary" onClick={() => onNavigate('/demo')}>
                    Open Mobile Replica
                  </FlowButton>
                  <FlowButton variant="outline" size="sm" onClick={() => onNavigate('/app')}>
                    Start Fresh (/app)
                  </FlowButton>
                </div>
              </div>

              {/* Exact 19.5:9 Phone (Fits 100% Inside One 900px Window) */}
              <div ref={demoObserverRef} className="flex justify-center lg:col-span-7">
                <div className="relative rounded-[44px] bg-[#141414] p-[8px] ring-1 ring-white/15 shadow-[0_28px_68px_rgba(0,0,0,0.42)]">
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

        {/* Section 6: Straight Answers FAQ */}
        <section id="faq" data-fc-reveal className="scroll-mt-20 py-20 sm:py-28">
          <div className="mx-auto w-[90%] max-w-[920px]">
            <h2 className="font-serif-editorial text-center text-[36px] leading-[1.12] font-normal tracking-[-0.025em] text-[var(--ink-primary)] sm:text-[44px]">
              Straight answers.
            </h2>

            <div className="mt-10">
              <DottedFaqAccordion
                items={FAQ_ITEMS}
                defaultOpenIndex={0}
                supportNote={
                  <>
                    Inspect every route, test, and MIT attribution on{' '}
                    <a
                      href={GITHUB_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-[var(--brand-primary)] underline underline-offset-4"
                    >
                      GitHub
                    </a>
                    .
                  </>
                }
              />
            </div>
          </div>
        </section>

        {/* Section 7: Pre-Footer Aspirational Dusk Card (sarvam.ai FinalCtaSection silhouette) */}
        <section className="pt-8 pb-16 sm:pt-12 sm:pb-24">
          <div className="mx-auto w-[90%] max-w-[1160px]">
            <div className="rounded-[28px] border border-[var(--border-subtle)] p-1.5">
              <div
                className="relative flex min-h-[400px] flex-col items-center justify-center overflow-hidden rounded-[22px] px-6 py-16 text-center text-white sm:min-h-[430px] sm:py-20"
                style={{
                  background:
                    'linear-gradient(180deg, #110F0B 0%, #24190A 54%, #9A6408 124%)',
                }}
              >
                {/* Translucent Wireframe Orbital Arcs rising from bottom edge */}
                <svg
                  viewBox="0 0 900 420"
                  className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto h-[320px] w-full max-w-[880px] opacity-25"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle cx="450" cy="420" r="190" stroke="#FDE68A" strokeWidth="1" />
                  <circle cx="450" cy="420" r="275" stroke="#FDE68A" strokeWidth="0.9" />
                  <circle cx="450" cy="420" r="360" stroke="#FDE68A" strokeWidth="0.8" />
                  <ellipse cx="450" cy="420" rx="140" ry="360" stroke="#FDE68A" strokeWidth="0.7" />
                  <ellipse cx="450" cy="420" rx="260" ry="360" stroke="#FDE68A" strokeWidth="0.7" />
                </svg>

                <h2 className="font-serif-editorial relative z-10 max-w-2xl text-[36px] leading-[1.12] font-normal tracking-[-0.02em] text-[#FAF8F4] sm:text-[48px]">
                  We grow through every season.
                </h2>

                <div className="relative z-10 my-8">
                  <LarchLogo size={46} showWordmark={false} />
                </div>

                <div className="relative z-10 flex flex-wrap items-center justify-center gap-3.5">
                  <FlowButton variant="primary" onClick={() => onNavigate('/demo')}>
                    Try Live Demo
                  </FlowButton>
                  <FlowButton variant="on-dark" onClick={() => onNavigate('/app')}>
                    Start Fresh
                  </FlowButton>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Sarvam.ai-Faithful Footer + Monumental Himalayan Larch Tapestry Masked Wordmark */}
      <DitheredFooter githubUrl={GITHUB_URL} onNavigate={onNavigate} />

      {/* Floating Bottom-Left Contents Drawer */}
      <div className="fixed bottom-5 left-5 z-40">
        {contentsOpen ? (
          <div
            role="dialog"
            aria-label="Page contents"
            className="w-[244px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-3.5 shadow-[var(--shadow-float)]"
          >
            <div className="flex items-center justify-between px-1.5 pb-2">
              <span className="font-mono text-[11px] font-bold tracking-[0.1em] text-[var(--ink-muted)] uppercase">
                Contents
              </span>
              <button
                type="button"
                onClick={() => setContentsOpen(false)}
                aria-label="Close contents"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Section shortcuts" className="space-y-0.5 text-[13px] font-bold">
              {[
                { id: 'top', label: 'Overview' },
                { id: 'worlds', label: 'Three Worlds' },
                { id: 'for-you', label: 'For You · Sharing · Club' },
                { id: 'sarvam', label: '11 Sarvam AI Products' },
                { id: 'demo', label: 'Live Mobile Demo' },
                { id: 'faq', label: 'Straight Answers' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleAnchorJump(item.id)}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-surface)] cursor-pointer"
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
                className="mt-1.5 flex w-full items-center justify-between rounded-lg bg-[var(--brand-primary)] px-2.5 py-2 text-left text-[var(--brand-primary-ink)] cursor-pointer"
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
