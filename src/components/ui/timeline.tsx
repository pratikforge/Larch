// Built using Hyperiux Vault pattern (https://vault.hyperiux.com), adapted for Larch's 11 Sarvam AI products
'use client';

import {
  type CSSProperties,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { LarchLogo } from '../common/LarchLogo';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger, SplitText);
}

function useGSAP(
  callback: () => void | (() => void),
  options?: {
    dependencies?: unknown[];
    scope?: { current: Element | null } | Element | null;
  },
) {
  const deps = options?.dependencies ?? [];
  const scope = options?.scope;
  const ctxRef = useRef<gsap.Context | null>(null);
  const cleanupRef = useRef<(() => void) | undefined>(undefined);

  useLayoutEffect(() => {
    const el =
      scope && typeof scope === 'object' && 'current' in scope
        ? scope.current
        : (scope as Element | null);
    ctxRef.current = gsap.context(() => {}, el ?? undefined);
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = undefined;
      ctxRef.current?.revert();
      ctxRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    if (!ctxRef.current) return;
    cleanupRef.current?.();
    const ret = ctxRef.current.add(callback);
    cleanupRef.current = typeof ret === 'function' ? ret : undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export type SarvamTimelineItem = {
  id: string;
  order: number;
  code: string;
  name: string;
  route: string;
  content: string;
};

type SplitTextInstance = InstanceType<typeof SplitText>;

export type TimelineProps = {
  title?: string;
  periodLabel?: string;
  textColor?: string;
  mutedTextColor?: string;
  activeColor?: string;
  backgroundColor?: string;
  duration?: number;
  scrollDuration?: number;
};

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

function getServerReducedMotionSnapshot() {
  return false;
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    getServerReducedMotionSnapshot,
  );
}

const topJourneyData: SarvamTimelineItem[] = [
  {
    id: 'sarvam-105b',
    order: 1,
    code: '01',
    name: 'Sarvam 105B',
    route: '/api/sarvam/parse-workout',
    content: 'Natural Hinglish and regional speech parsed into editable sets, reps, and kg.',
  },
  {
    id: 'sarvam-prism',
    order: 3,
    code: '03',
    name: 'Sarvam Prism',
    route: '/api/sarvam/readiness',
    content: 'Weighs sleep, soreness, and weekly volume into one calm readiness cue.',
  },
  {
    id: 'sarvam-tts',
    order: 5,
    code: '05',
    name: "Bulbul · Latest TTS",
    route: '/api/sarvam/cheer',
    content: "Speaks warm post-checkpoint cheers in the user's own Indian language.",
  },
  {
    id: 'sarvam-mayura',
    order: 7,
    code: '07',
    name: 'Mayura Translate',
    route: '/api/sarvam/translate',
    content: '1-tap translation of Mutual Friends Club notes across 10 Indian languages.',
  },
  {
    id: 'sarvam-voice-agents',
    order: 9,
    code: '09',
    name: 'Voice Agents',
    route: '/api/sarvam/voice-agent',
    content: 'Bilingual conversational check-ins with a calm voice training partner.',
  },
  {
    id: 'sarvam-cowork',
    order: 11,
    code: '11',
    name: 'Sarvam Cowork',
    route: '/api/sarvam/cowork-agent',
    content: 'Managed agent that adapts next week around your rhythm and HYROX prep.',
  },
];

const bottomJourneyData: SarvamTimelineItem[] = [
  {
    id: 'token-factory',
    order: 2,
    code: '02',
    name: 'Token Factory',
    route: '/api/sarvam/journey-wrap',
    content: 'Calm weekly consistency wraps and pacing insights without vanity scores.',
  },
  {
    id: 'saaras-v4',
    order: 4,
    code: '04',
    name: 'Saaras v4',
    route: '/api/sarvam/transcribe',
    content: 'Hands-free gym-floor speech transcription across 10 Indian languages + EN.',
  },
  {
    id: 'sarvam-dictate',
    order: 6,
    code: '06',
    name: 'Dictate',
    route: '/api/sarvam/dictate',
    content: 'Cleans quick spoken workout reflections into crisp human checkpoint notes.',
  },
  {
    id: 'document-ai',
    order: 8,
    code: '08',
    name: 'Document AI',
    route: '/api/sarvam/import-split',
    content: 'Extracts structured splits from trainer sheets, screenshots, or PDFs.',
  },
  {
    id: 'content-studio',
    order: 10,
    code: '10',
    name: 'Content Studio',
    route: '/api/sarvam/content-studio',
    content: 'Dubs milestone recaps and cheers cleanly across target regional languages.',
  },
];

const allJourneyItems: SarvamTimelineItem[] = [...topJourneyData, ...bottomJourneyData].sort(
  (a, b) => a.order - b.order,
);

export default function Timeline({
  title = '11 Sarvam AI Products',
  periodLabel = 'Server-Side · 01 to 11',
  textColor = 'var(--ink-primary)',
  mutedTextColor = 'var(--ink-muted)',
  activeColor = 'var(--brand-primary)',
  backgroundColor = 'var(--bg-canvas)',
  duration,
  scrollDuration = 1.15,
}: TimelineProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const wholeSliderRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const animationDuration = duration ?? scrollDuration;
  const normalizedDuration = Math.max(0.2, animationDuration);

  const sectionStyle: CSSProperties = {
    color: textColor,
    backgroundColor,
  };
  const activeStyle: CSSProperties = {
    backgroundColor: activeColor,
  };
  const mutedTextStyle: CSSProperties = {
    color: mutedTextColor,
  };

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section || !wholeSliderRef.current) return;
      if (typeof window === 'undefined' || navigator.userAgent.includes('jsdom')) return;

      const isMobile = window.innerWidth < 640;
      const slidePercent = isMobile ? -76 : -70;
      const lineWidth = isMobile ? '78%' : '98%';
      const lineStart = isMobile ? 'top 30%' : 'top 25%';
      const slideEnd = isMobile ? '86% 50%' : '94% bottom';
      const lineEnd = isMobile ? '84% 50%' : '94% bottom';

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: slideEnd,
          scrub: true,
        },
        defaults: { ease: 'none' },
      });

      tl.fromTo(wholeSliderRef.current, { xPercent: 0 }, { xPercent: slidePercent });

      if (reducedMotion) {
        gsap.set('.journey-line', { width: lineWidth });
        return;
      }

      gsap.to('.journey-line', {
        width: lineWidth,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: lineStart,
          end: lineEnd,
          scrub: true,
        },
      });
    },
    { dependencies: [reducedMotion], scope: sectionRef },
  );

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section) return;
      if (typeof window === 'undefined' || navigator.userAgent.includes('jsdom')) return;

      const items = allJourneyItems;

      if (reducedMotion) {
        items.forEach((item) => {
          gsap.set(`.jl-${item.id}`, { scaleY: 1 });
          gsap.set(`.jd-${item.id}`, { scale: 1 });
          gsap.set(`.title-${item.id}`, { opacity: 1, clearProps: 'transform' });
          gsap.set(`.route-${item.id}`, { opacity: 1, clearProps: 'transform' });
          gsap.set(`.description-${item.id}`, { opacity: 1, clearProps: 'transform' });
        });
        return;
      }

      items.forEach((item) => {
        gsap.set(`.jl-${item.id}`, { scaleY: 0, transformOrigin: 'bottom bottom' });
        gsap.set(`.jd-${item.id}`, { scale: 0 });
        gsap.set(`.title-${item.id}`, { opacity: 1 });
        gsap.set(`.route-${item.id}`, { opacity: 0, y: 16 });
        gsap.set(`.description-${item.id}`, { opacity: 1 });
      });

      const titleSplits: Partial<Record<string, SplitTextInstance>> = {};
      const descriptionSplits: Partial<Record<string, SplitTextInstance>> = {};

      try {
        items.forEach((item) => {
          titleSplits[item.id] = new SplitText(`.title-${item.id}`, {
            type: 'chars, words, lines',
            mask: 'lines',
          });
          descriptionSplits[item.id] = new SplitText(`.description-${item.id}`, {
            type: 'chars, words, lines',
            mask: 'lines',
          });
        });
      } catch {
        // Graceful fallback if layout metrics are unavailable
      }

      const createItemTimeline = (
        item: SarvamTimelineItem,
        startPos: number,
        endPos: number,
      ) => {
        const lineSelector = `.jl-${item.id}`;
        const dotSelector = `.jd-${item.id}`;
        const titleLines = titleSplits[item.id]?.lines || `.title-${item.id}`;
        const descriptionLines = descriptionSplits[item.id]?.lines || `.description-${item.id}`;

        const isTop = topJourneyData.some((topItem) => topItem.id === item.id);
        if (!isTop) {
          gsap.set(lineSelector, { transformOrigin: 'top top' });
        }

        const timeline = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: `${startPos}% 32%`,
            end: `${endPos}% 52%`,
            scrub: true,
          },
        });

        timeline
          .to(lineSelector, { scaleY: 1, duration: normalizedDuration * 0.4 })
          .to(dotSelector, { scale: 1, duration: normalizedDuration * 0.4 }, '<')
          .fromTo(
            titleLines,
            { y: 80 },
            {
              y: 0,
              delay: -0.7 * normalizedDuration,
              duration: normalizedDuration,
              stagger: 0.02,
              ease: 'power2.out',
            },
          )
          .to(
            `.route-${item.id}`,
            {
              opacity: 1,
              y: 0,
              duration: normalizedDuration * 0.65,
              ease: 'power2.out',
            },
            '<',
          )
          .fromTo(
            descriptionLines,
            { y: 80 },
            {
              y: 0,
              duration: normalizedDuration,
              stagger: 0.02,
              ease: 'power2.out',
            },
            '<',
          );

        return timeline;
      };

      const isMobile = window.innerWidth < 640;
      const positions: ReadonlyArray<readonly [number, number]> = items.map((_, index) => {
        const step = isMobile ? 6.2 : 6.8;
        const start = (isMobile ? 12 : 4) + index * step;
        return [start, start + (isMobile ? 10 : 16)] as const;
      });

      items.forEach((item, index) => {
        const [startPos, endPos] = positions[index];
        createItemTimeline(item, startPos, endPos);
      });

      const handleResize = () => {
        ScrollTrigger.refresh();
      };
      window.addEventListener('resize', handleResize);

      return () => {
        Object.values(titleSplits).forEach((split) => split?.revert?.());
        Object.values(descriptionSplits).forEach((split) => split?.revert?.());
        window.removeEventListener('resize', handleResize);
      };
    },
    { dependencies: [normalizedDuration, reducedMotion], scope: sectionRef },
  );

  return (
    <section
      ref={sectionRef}
      id="sarvam"
      aria-label="11 Sarvam AI products timeline"
      className="relative h-[265vw] w-full scroll-mt-16 max-[640px]:h-[460vh]"
      style={sectionStyle}
    >
      <div className="sticky top-0 flex h-screen w-full items-center overflow-hidden">
        <div
          ref={wholeSliderRef}
          className="flex h-[32vw] w-[355vw] items-center gap-[4vw] px-[5vw] max-[640px]:h-[76vh] max-[640px]:w-[1050vw] max-[640px]:px-[6vw]"
        >
          {/* Golden Larch Architectural Opener Panel (Zero external broken image URL) */}
          <div className="relative flex h-full w-[26vw] shrink-0 flex-col justify-between overflow-hidden rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-[2.2vw] shadow-[var(--shadow-card)] max-[640px]:h-[56vw] max-[640px]:w-[78vw] max-[640px]:p-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 -right-12 h-56 w-56 rounded-full opacity-25 blur-2xl"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            />
            <LarchLogo size={62} showWordmark={false} />
            <div>
              <p className="num-tabular font-display text-[3.4vw] leading-none font-extrabold text-[var(--brand-primary)] max-[640px]:text-[34px]">
                11 / 11
              </p>
              <p className="mt-2 font-display text-[1.45vw] leading-tight font-extrabold text-[var(--ink-primary)] max-[640px]:text-[18px]">
                Sarvam AI Stack
              </p>
              <p className="mt-1 text-[0.95vw] font-semibold text-[var(--ink-muted)] max-[640px]:text-[13px]">
                Server-side routes · Zod validated · Offline fallbacks
              </p>
            </div>
          </div>

          <div className="relative h-full w-full">
            {/* Horizontal Growing Golden Spine */}
            <div className="absolute top-[49%] left-0 flex h-fit w-full -translate-y-1/2 items-center">
              <div
                className="h-[0.75vw] w-[0.75vw] rounded-full max-[640px]:h-[2vw] max-[640px]:w-[2vw]"
                style={activeStyle}
              />
              <div className="journey-line h-[1.5px] w-[0%] rounded-full" style={activeStyle} />
              <div
                className="h-[0.75vw] w-[0.75vw] rounded-full max-[640px]:h-[2vw] max-[640px]:w-[2vw]"
                style={activeStyle}
              />
            </div>

            {/* Top Row (Odd 01, 03, 05, 07, 09, 11) */}
            <div className="flex h-1/2 w-full items-center justify-start gap-[0.5vw]">
              <div className="h-full w-[15%] shrink-0 pt-[1.5vw] max-[640px]:h-fit max-[640px]:pt-[4vw]">
                <h2 className="font-display w-[90%] text-[2.6vw] leading-[0.98] font-extrabold tracking-[-0.03em] max-[640px]:text-[7.5vw]">
                  {title}
                </h2>
              </div>

              <div className="flex h-full w-full gap-x-[10vw] max-[640px]:gap-x-[34vw]">
                {topJourneyData.map((item) => (
                  <div
                    key={`top-${item.id}`}
                    className="relative h-full w-[26vw] shrink-0 px-[2.4vw] max-[640px]:flex max-[640px]:w-[68vw] max-[640px]:flex-col max-[640px]:px-[6vw]"
                  >
                    <div className="absolute inset-0 left-0 h-full w-full">
                      <div
                        className={`relative aspect-square size-[0.9vw] -translate-x-1/2 rounded-full max-[640px]:size-[2.4vw] jd-${item.id}`}
                        style={activeStyle}
                      />
                      <div
                        className={`h-[94%] w-[1.5px] origin-bottom rounded-full jl-${item.id}`}
                        style={activeStyle}
                      />
                    </div>

                    <div className="mt-[-0.6vw] space-y-[0.7vw] max-[640px]:mt-[-1.5vw]">
                      <h4
                        className={`title-${item.id} font-display text-[1.9vw] leading-tight font-extrabold tracking-[-0.02em] max-[640px]:text-[5.5vw]`}
                      >
                        <span className="num-tabular mr-2 text-[var(--brand-primary)]">
                          {item.code}
                        </span>
                        {item.name}
                      </h4>
                      <code className={`route-${item.id} inline-block rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-[0.85vw] font-bold text-[var(--ink-muted)] max-[640px]:text-[3vw]`}>
                        {item.route}
                      </code>
                      <p
                        className={`description-${item.id} w-[92%] text-[1.15vw] leading-[1.3] font-medium max-[640px]:text-[4vw]`}
                        style={mutedTextStyle}
                      >
                        {item.content}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Row (Even 02, 04, 06, 08, 10) */}
            <div className="flex h-1/2 w-full items-center justify-start">
              <div className="h-full w-[19%] shrink-0 pt-[1.5vw] max-[640px]:pt-[4vw]">
                <p
                  className="text-[1.2vw] leading-none font-bold max-[640px]:text-[3.8vw]"
                  style={mutedTextStyle}
                >
                  {periodLabel}
                </p>
              </div>

              <div className="ml-[5vw] flex h-full w-full gap-x-[11vw] max-[640px]:ml-[6vw] max-[640px]:gap-x-[34vw]">
                {bottomJourneyData.map((item) => (
                  <div
                    key={`bottom-${item.id}`}
                    className="relative h-full w-[25vw] shrink-0 px-[2.4vw] max-[640px]:w-[68vw] max-[640px]:px-[6vw]"
                  >
                    <div className="absolute bottom-[-1%] left-0 h-full w-full">
                      <div
                        className={`h-[94%] w-[1.5px] origin-top rounded-full max-[640px]:h-full jl-${item.id}`}
                        style={activeStyle}
                      />
                      <div
                        className={`relative aspect-square size-[0.9vw] -translate-x-1/2 rounded-full max-[640px]:size-[2.4vw] jd-${item.id}`}
                        style={activeStyle}
                      />
                    </div>

                    <div className="flex h-full w-full flex-col justify-end space-y-[0.7vw]">
                      <h4
                        className={`title-${item.id} font-display text-[1.9vw] leading-tight font-extrabold tracking-[-0.02em] max-[640px]:text-[5.5vw]`}
                      >
                        <span className="num-tabular mr-2 text-[var(--brand-primary)]">
                          {item.code}
                        </span>
                        {item.name}
                      </h4>
                      <code className={`route-${item.id} inline-block w-fit rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-[0.85vw] font-bold text-[var(--ink-muted)] max-[640px]:text-[3vw]`}>
                        {item.route}
                      </code>
                      <p
                        className={`description-${item.id} w-[92%] text-[1.15vw] leading-[1.3] font-medium max-[640px]:text-[4vw]`}
                        style={mutedTextStyle}
                      >
                        {item.content}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
