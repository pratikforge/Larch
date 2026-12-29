// Horizontal scroll-linked 11 Sarvam AI Products timeline with deterministic GSAP Scrub
// + unmistakable scroll/arrow/index controls and zero exposed API path strings.
'use client';

import {
  type CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';
import { LarchLogo } from '../common/LarchLogo';

export interface SarvamTimelineItem {
  id: string;
  order: number;
  code: string;
  name: string;
  capability: string;
  content: string;
  row: 'top' | 'bottom';
}

export interface TimelineProps {
  title?: string;
  periodLabel?: string;
  textColor?: string;
  mutedTextColor?: string;
  activeColor?: string;
  backgroundColor?: string;
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function subscribeToReducedMotion(callback: () => void) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {};
  const mediaQueryList = window.matchMedia(REDUCED_MOTION_QUERY);
  mediaQueryList.addEventListener('change', callback);
  return () => mediaQueryList.removeEventListener('change', callback);
}

function getReducedMotionSnapshot() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  );
}

export const SARVAM_TIMELINE_ITEMS: readonly SarvamTimelineItem[] = [
  {
    id: 'sarvam-105b',
    order: 1,
    code: '01',
    name: 'Sarvam 105B',
    capability: 'Voice Set Parsing',
    content: 'Natural Hinglish and regional speech parsed into editable sets, reps, and kg.',
    row: 'top',
  },
  {
    id: 'token-factory',
    order: 2,
    code: '02',
    name: 'Token Factory',
    capability: 'Weekly Journey Wrap',
    content: 'Calm weekly consistency wraps and pacing notes without vanity scores.',
    row: 'bottom',
  },
  {
    id: 'sarvam-prism',
    order: 3,
    code: '03',
    name: 'Sarvam Prism',
    capability: 'Readiness Triage',
    content: 'Weighs sleep, soreness, and 7-day volume into one steady readiness cue.',
    row: 'top',
  },
  {
    id: 'saaras-v4',
    order: 4,
    code: '04',
    name: 'Saaras v4',
    capability: '10-Language Speech',
    content: 'Hands-free gym-floor speech transcription across 10 Indian languages plus English.',
    row: 'bottom',
  },
  {
    id: 'sarvam-tts',
    order: 5,
    code: '05',
    name: 'Bulbul · Latest TTS',
    capability: 'Milestone Cheers',
    content: "Speaks warm post-checkpoint cheers in the lifter's own Indian language.",
    row: 'top',
  },
  {
    id: 'sarvam-dictate',
    order: 6,
    code: '06',
    name: 'Dictate',
    capability: 'Reflection Cleanup',
    content: 'Polishes quick spoken post-workout thoughts into crisp checkpoint notes.',
    row: 'bottom',
  },
  {
    id: 'sarvam-mayura',
    order: 7,
    code: '07',
    name: 'Mayura Translate',
    capability: '1-Tap Translation',
    content: 'Translates Mutual Friends Connect reflections across 10 Indian languages in one tap.',
    row: 'top',
  },
  {
    id: 'document-ai',
    order: 8,
    code: '08',
    name: 'Document AI',
    capability: 'Split Sheet OCR',
    content: 'Extracts structured workout routines directly from trainer sheets or PDFs.',
    row: 'bottom',
  },
  {
    id: 'sarvam-voice-agents',
    order: 9,
    code: '09',
    name: 'Voice Agents',
    capability: 'Spoken Gym Partner',
    content: 'Bilingual conversational check-ins with a calm voice training partner.',
    row: 'top',
  },
  {
    id: 'content-studio',
    order: 10,
    code: '10',
    name: 'Content Studio',
    capability: 'Milestone Dubbing',
    content: 'Dubs milestone recaps cleanly across target Indian languages.',
    row: 'bottom',
  },
  {
    id: 'sarvam-cowork',
    order: 11,
    code: '11',
    name: 'Sarvam Cowork',
    capability: 'Weekly Plan Agent',
    content: 'Managed agent that adapts next week around your rhythm and HYROX prep.',
    row: 'top',
  },
];

export default function Timeline({
  title = '11 Sarvam AI Products',
  periodLabel = 'Scroll down or use arrows · 01 to 11',
  textColor = 'var(--ink-primary)',
  mutedTextColor = 'var(--ink-muted)',
  activeColor = 'var(--brand-primary)',
  backgroundColor = 'var(--bg-canvas)',
}: TimelineProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const mobileRailRef = useRef<HTMLDivElement>(null);
  const scrollTriggerRef = useRef<{ start: number; end: number } | null>(null);

  const reducedMotion = usePrefersReducedMotion();
  const [progress, setProgress] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isDesktop, setIsDesktop] = useState(true);
  const [gsapFailed, setGsapFailed] = useState(false);
  const useGsapDesktop = isDesktop && !reducedMotion && !gsapFailed;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (typeof window === 'undefined' || navigator.userAgent.includes('jsdom')) return;
    if (!useGsapDesktop) {
      if (track) track.style.transform = '';
      scrollTriggerRef.current = null;
      return;
    }
    if (!section || !viewport || !track) return;

    let cancelled = false;
    let ctx: { revert: () => void } | null = null;
    let onResize: (() => void) | null = null;

    void Promise.all([import('gsap'), import('gsap/ScrollTrigger')])
      .then(([{ default: gsap }, { ScrollTrigger }]) => {
        if (cancelled || !sectionRef.current || !viewportRef.current || !trackRef.current) {
          return;
        }
        gsap.registerPlugin(ScrollTrigger);
        ctx = gsap.context(() => {
          const getTravelDistance = () => {
            const overflow = track.scrollWidth - viewport.clientWidth;
            return Math.max(0, overflow + 48);
          };

          const tween = gsap.to(track, {
            x: () => -getTravelDistance(),
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: 'top top',
              end: 'bottom bottom',
              scrub: 0.45,
              invalidateOnRefresh: true,
              onUpdate: (self) => {
                const p = Math.max(0, Math.min(1, self.progress));
                setProgress(p);
                const idx = Math.min(
                  SARVAM_TIMELINE_ITEMS.length - 1,
                  Math.round(p * (SARVAM_TIMELINE_ITEMS.length - 1)),
                );
                setActiveIndex(idx);
              },
            },
          });

          scrollTriggerRef.current = tween.scrollTrigger ?? null;
        }, sectionRef);

        onResize = () => ScrollTrigger.refresh();
        window.addEventListener('resize', onResize);
      })
      .catch(() => {
        if (!cancelled) {
          scrollTriggerRef.current = null;
          setGsapFailed(true);
        }
      });

    return () => {
      cancelled = true;
      if (onResize) {
        window.removeEventListener('resize', onResize);
      }
      scrollTriggerRef.current = null;
      ctx?.revert();
    };
  }, [useGsapDesktop]);

  const jumpToIndex = useCallback(
    (targetIdx: number) => {
      const clamped = Math.max(0, Math.min(SARVAM_TIMELINE_ITEMS.length - 1, targetIdx));
      setActiveIndex(clamped);
      const frac = clamped / (SARVAM_TIMELINE_ITEMS.length - 1);
      setProgress(frac);

      if (typeof window === 'undefined') return;

      if (useGsapDesktop && scrollTriggerRef.current) {
        const st = scrollTriggerRef.current;
        const targetY = st.start + frac * (st.end - st.start);
        window.scrollTo({ top: targetY, behavior: 'smooth' });
        return;
      }

      const rail = mobileRailRef.current;
      if (rail) {
        const card = rail.querySelector<HTMLElement>(`[data-timeline-idx="${clamped}"]`);
        card?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    },
    [useGsapDesktop],
  );

  const sectionStyle: CSSProperties = {
    color: textColor,
    backgroundColor,
    borderTop: '1px solid var(--border-subtle)',
  };
  const activeItem = SARVAM_TIMELINE_ITEMS[activeIndex] ?? SARVAM_TIMELINE_ITEMS[0];

  return (
    <section
      ref={sectionRef}
      id="sarvam"
      aria-label="11 Sarvam AI products timeline"
      className={`relative w-full scroll-mt-16 ${
        useGsapDesktop ? 'h-[260vh]' : 'py-20 sm:py-24'
      }`}
      style={sectionStyle}
    >
      <div
        className={
          useGsapDesktop
            ? 'sticky top-0 flex h-screen w-full flex-col justify-between overflow-hidden pt-[84px] pb-5'
            : 'mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 sm:px-6'
        }
      >
        {/* Top Control Bar */}
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-end justify-between gap-5 px-4 sm:px-6">
          <div>
            <p className="text-[11.5px] font-bold tracking-[0.14em] text-[var(--brand-primary)] uppercase">
              {periodLabel}
            </p>
            <h2 className="font-condensed mt-2 text-[42px] leading-[0.96] text-[var(--ink-primary)] sm:text-[56px]">
              {title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="text-right">
              <p className="num-tabular font-display text-[22px] leading-none font-extrabold text-[var(--brand-primary)]">
                {String(activeIndex + 1).padStart(2, '0')}
                <span className="text-[15px] text-[var(--ink-muted)]"> / 11</span>
              </p>
              <p className="mt-1 text-[13px] font-bold text-[var(--ink-primary)]">
                {activeItem.name}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => jumpToIndex(activeIndex - 1)}
                disabled={activeIndex === 0}
                aria-label="Previous Sarvam product"
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--ink-primary)] transition-colors hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)] disabled:opacity-35 cursor-pointer"
              >
                <ArrowLeft size={17} />
              </button>
              <button
                type="button"
                onClick={() => jumpToIndex(activeIndex + 1)}
                disabled={activeIndex === SARVAM_TIMELINE_ITEMS.length - 1}
                aria-label="Next Sarvam product"
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--ink-primary)] transition-colors hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)] disabled:opacity-35 cursor-pointer"
              >
                <ArrowRight size={17} />
              </button>
            </div>
          </div>
        </div>

        {/* Desktop Pinned Horizontal Spine + Alternating Upper/Lower Milestone Cards */}
        {useGsapDesktop ? (
          <div ref={viewportRef} className="relative flex w-full flex-1 items-center overflow-hidden">
            <div
              ref={trackRef}
              className="flex h-[410px] w-max items-center gap-10 pr-24 pl-[max(2rem,calc((100vw-72rem)/2+1.5rem))] will-change-transform"
            >
              {/* Opener Architectural Summary Block with subtle Golden Larch scenery tapestry */}
              <div className="relative flex h-[356px] w-[300px] shrink-0 flex-col justify-between overflow-hidden rounded-[24px] border border-[var(--border-subtle)] bg-[#0E0B07] p-7 text-[#FAF8F4] shadow-[var(--shadow-card)]">
                <img
                  src="/images/larch-footer-tapestry.jpg"
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  decoding="async"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-35 saturate-110"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(10,8,5,0.58) 0%, rgba(10,8,5,0.72) 56%, rgba(10,8,5,0.92) 100%)',
                  }}
                />
                <div className="relative z-10">
                  <LarchLogo size={64} showWordmark={false} inverted />
                </div>
                <div className="relative z-10">
                  <p className="num-tabular font-display text-[52px] leading-none font-extrabold text-[#F59E0B]">
                    11 / 11
                  </p>
                  <p className="font-display mt-3 text-[21px] leading-tight font-extrabold text-[#FAF8F4]">
                    Quiet AI, Built In
                  </p>
                  <p className="mt-2 text-[14px] leading-[1.55] font-medium text-white/75">
                    Voice logging, 10 Indian languages, translations, and smart weekly planning.
                  </p>
                </div>
                <p
                  className="relative z-10 flex items-center gap-2 pt-3 text-[12px] font-extrabold tracking-[0.06em] text-[#F59E0B] uppercase"
                  style={{ borderTop: '1px solid rgba(255,255,255,0.14)' }}
                >
                  <ArrowDown size={14} />
                  <span>Scroll down to glide</span>
                  <ArrowRight size={14} />
                </p>
              </div>

              {/* Horizontal Track with Continuous Amber Spine & Alternating Top/Bottom Nodes */}
              <div className="relative flex h-[396px] items-center">
                <div
                  aria-hidden="true"
                  className="absolute top-1/2 right-0 left-0 h-[2px] -translate-y-1/2 bg-[var(--border-subtle)]"
                />
                <div
                  aria-hidden="true"
                  className="absolute top-1/2 left-0 h-[2.5px] -translate-y-1/2 transition-[width] duration-150"
                  style={{
                    width: `${Math.max(8, Math.round(progress * 100))}%`,
                    backgroundColor: activeColor,
                  }}
                />

                <div className="relative flex h-full items-center gap-8 pl-4">
                  {SARVAM_TIMELINE_ITEMS.map((item, idx) => {
                    const isReached = idx <= activeIndex + 2;
                    const isCurrent = idx === activeIndex;
                    const isTop = item.row === 'top';

                    return (
                      <article
                        key={item.id}
                        data-timeline-idx={idx}
                        onClick={() => jumpToIndex(idx)}
                        className="relative flex h-full w-[310px] shrink-0 flex-col justify-between cursor-pointer"
                      >
                        <div className="flex h-[180px] flex-col justify-end pb-4">
                          {isTop && (
                            <div
                              className="rounded-[20px] p-5 transition-all duration-300"
                              style={{
                                backgroundColor: isCurrent
                                  ? 'var(--brand-primary-soft)'
                                  : 'var(--bg-surface-alt)',
                                border: `1px solid ${
                                  isCurrent ? 'var(--brand-primary)' : 'var(--border-subtle)'
                                }`,
                                opacity: isReached ? 1 : 0.72,
                                transform: isReached ? 'translateY(0)' : 'translateY(8px)',
                              }}
                            >
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="num-tabular font-display text-[22px] font-extrabold text-[var(--brand-primary)]">
                                  {item.code}
                                </span>
                                <span className="text-[11px] font-extrabold tracking-[0.09em] text-[var(--ink-muted)] uppercase">
                                  {item.capability}
                                </span>
                              </div>
                              <h3 className="font-display mt-2 text-[21px] leading-tight font-extrabold tracking-[-0.02em] text-[var(--ink-primary)]">
                                {item.name}
                              </h3>
                              <p
                                className="mt-2 text-[14px] leading-[1.5] font-medium"
                                style={{ color: mutedTextColor }}
                              >
                                {item.content}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="relative flex h-[38px] items-center">
                          <div
                            aria-hidden="true"
                            className="absolute left-7 w-[2px]"
                            style={{
                              height: '20px',
                              top: isTop ? '0px' : '18px',
                              backgroundColor: isReached ? activeColor : 'var(--border-subtle)',
                            }}
                          />
                          <span
                            aria-hidden="true"
                            className="relative z-10 ml-[21px] h-3.5 w-3.5 rounded-full transition-transform duration-200"
                            style={{
                              backgroundColor: isCurrent
                                ? activeColor
                                : isReached
                                  ? 'var(--bg-canvas)'
                                  : 'var(--bg-surface)',
                              border: `2px solid ${isReached ? activeColor : 'var(--border-subtle)'}`,
                              transform: isCurrent ? 'scale(1.25)' : 'scale(1)',
                            }}
                          />
                        </div>

                        <div className="flex h-[180px] flex-col justify-start pt-4">
                          {!isTop && (
                            <div
                              className="rounded-[20px] p-5 transition-all duration-300"
                              style={{
                                backgroundColor: isCurrent
                                  ? 'var(--brand-primary-soft)'
                                  : 'var(--bg-surface-alt)',
                                border: `1px solid ${
                                  isCurrent ? 'var(--brand-primary)' : 'var(--border-subtle)'
                                }`,
                                opacity: isReached ? 1 : 0.72,
                                transform: isReached ? 'translateY(0)' : 'translateY(-8px)',
                              }}
                            >
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="num-tabular font-display text-[22px] font-extrabold text-[var(--brand-primary)]">
                                  {item.code}
                                </span>
                                <span className="text-[11px] font-extrabold tracking-[0.09em] text-[var(--ink-muted)] uppercase">
                                  {item.capability}
                                </span>
                              </div>
                              <h3 className="font-display mt-2 text-[21px] leading-tight font-extrabold tracking-[-0.02em] text-[var(--ink-primary)]">
                                {item.name}
                              </h3>
                              <p
                                className="mt-2 text-[14px] leading-[1.5] font-medium"
                                style={{ color: mutedTextColor }}
                              >
                                {item.content}
                              </p>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div
            ref={mobileRailRef}
            className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4"
          >
            {/* Opener Card with Golden Larch Scenery Tapestry (shown in reduced-motion / mobile too) */}
            <div className="relative flex w-[290px] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-[20px] border border-[var(--border-subtle)] bg-[#0E0B07] p-6 text-[#FAF8F4] shadow-[var(--shadow-card)]">
              <img
                src="/images/larch-footer-tapestry.jpg"
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-35 saturate-110"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(10,8,5,0.58) 0%, rgba(10,8,5,0.72) 56%, rgba(10,8,5,0.92) 100%)',
                }}
              />
              <div className="relative z-10">
                <LarchLogo size={48} showWordmark={false} inverted />
              </div>
              <div className="relative z-10 mt-5">
                <p className="num-tabular font-display text-[42px] leading-none font-extrabold text-[#F59E0B]">
                  11 / 11
                </p>
                <p className="font-display mt-2 text-[19px] leading-tight font-extrabold text-[#FAF8F4]">
                  Quiet AI, Built In
                </p>
                <p className="mt-1.5 text-[13.5px] leading-[1.5] font-medium text-white/75">
                  Voice logging, 10 Indian languages, translations, and smart weekly planning.
                </p>
              </div>
            </div>

            {SARVAM_TIMELINE_ITEMS.map((item, idx) => (
              <article
                key={item.id}
                data-timeline-idx={idx}
                className="w-[290px] shrink-0 snap-start rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-5 shadow-[var(--shadow-card)]"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="num-tabular font-display text-[20px] font-extrabold text-[var(--brand-primary)]">
                    {item.code}
                  </span>
                  <span className="text-[11px] font-extrabold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                    {item.capability}
                  </span>
                </div>
                <h3 className="font-display mt-2 text-[20px] font-extrabold text-[var(--ink-primary)]">
                  {item.name}
                </h3>
                <p className="mt-2 text-[14px] leading-[1.5] text-[var(--ink-muted)]">
                  {item.content}
                </p>
              </article>
            ))}
          </div>
        )}

        {/* Bottom Progress Rail + Clickable 01..11 Index Selector */}
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <div className="h-[3px] w-full overflow-hidden bg-[var(--border-subtle)]">
            <div
              className="h-full transition-[width] duration-150"
              style={{
                width: `${Math.max(9, Math.round(((activeIndex + 1) / SARVAM_TIMELINE_ITEMS.length) * 100))}%`,
                backgroundColor: activeColor,
              }}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Jump to Sarvam product">
              {SARVAM_TIMELINE_ITEMS.map((item, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => jumpToIndex(idx)}
                    aria-current={active ? 'step' : undefined}
                    className="num-tabular rounded-md px-2.5 py-1 text-[12px] font-extrabold transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? activeColor : 'var(--bg-surface)',
                      color: active ? 'var(--brand-primary-ink)' : 'var(--ink-muted)',
                    }}
                  >
                    {item.code}
                  </button>
                );
              })}
            </div>
            <p className="text-[12px] font-bold text-[var(--ink-muted)]">
              Scroll vertically or select 01 to 11
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
