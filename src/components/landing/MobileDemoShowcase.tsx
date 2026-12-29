import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LarchLogo } from '../common/LarchLogo';
import { FlowButton } from '../fcore';

export interface LiveDemoPhoneProps {
  src: string;
  title: string;
  surface?: 'light' | 'dark';
}

function parseEmbedNavParams(src: string): {
  tab?: string;
  clubView?: string;
  statsView?: string;
} {
  try {
    const base = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
    const url = new URL(src, base);
    const tab = url.searchParams.get('tab') ?? undefined;
    const clubView = url.searchParams.get('clubView') ?? undefined;
    const statsView = url.searchParams.get('statsView') ?? undefined;
    return { tab, clubView, statsView };
  } catch {
    return {};
  }
}

/**
 * Reusable 19.5:9 live mobile replica frame scaled to fit cleanly inside one desktop window.
 * Lazy-mounts the embedded /demo iframe via IntersectionObserver so initial hero load stays instant.
 */
export const LiveDemoPhone: React.FC<LiveDemoPhoneProps> = ({
  src,
  title,
  surface = 'light',
}) => {
  const observerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [mounted, setMounted] = useState(false);
  const [initialSrc, setInitialSrc] = useState(src);
  const latestSrcRef = useRef(src);
  const iframeLoadedRef = useRef(false);

  latestSrcRef.current = src;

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
      { rootMargin: '120px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [mounted]);

  // Switch embedded tabs via postMessage (<16ms, zero React+Dexie iframe reboot)
  useEffect(() => {
    if (!mounted) {
      setInitialSrc(src);
      return;
    }
    if (typeof window === 'undefined' || !iframeLoadedRef.current) return;
    const nav = parseEmbedNavParams(src);
    if (!nav.tab) return;
    try {
      iframeRef.current?.contentWindow?.postMessage(
        {
          type: 'larch:navigate-embed',
          tab: nav.tab,
          clubView: nav.clubView,
          statsView: nav.statsView,
        },
        window.location.origin,
      );
    } catch {
      // Ignore cross-origin postMessage restrictions
    }
  }, [mounted, src]);

  const handleIframeLoad = () => {
    iframeLoadedRef.current = true;
    if (typeof window === 'undefined') return;
    if (latestSrcRef.current === initialSrc) return;
    const nav = parseEmbedNavParams(latestSrcRef.current);
    if (!nav.tab) return;
    try {
      iframeRef.current?.contentWindow?.postMessage(
        {
          type: 'larch:navigate-embed',
          tab: nav.tab,
          clubView: nav.clubView,
          statsView: nav.statsView,
        },
        window.location.origin,
      );
    } catch {
      // Ignore cross-origin postMessage restrictions
    }
  };

  const darkBezel = surface === 'dark';

  return (
    <div ref={observerRef} className="flex justify-center">
      <div
        className={`relative rounded-[44px] bg-[#141414] p-[8px] ${
          darkBezel
            ? 'ring-1 ring-white/18 shadow-[0_32px_80px_rgba(0,0,0,0.8)]'
            : 'ring-1 ring-black/15 shadow-[0_28px_72px_rgba(18,14,8,0.22)]'
        }`}
      >
        <div
          className="relative flex flex-col overflow-hidden rounded-[36px] bg-[var(--bg-canvas)]"
          style={{ width: '283px', height: '614px' }}
        >
          <div className="relative flex h-[28px] shrink-0 items-center justify-between bg-[var(--bg-canvas)] px-4 text-[10px] font-bold text-[var(--ink-muted)]">
            <span className="num-tabular">9:41</span>
            <span
              className="pointer-events-none absolute top-1/2 left-1/2 h-[15px] w-[68px] -translate-x-1/2 -translate-y-1/2 rounded-[8px] bg-[#000000]"
              aria-hidden="true"
            />
            <span>5G</span>
          </div>

          <div className="relative flex-1 overflow-hidden">
            {mounted ? (
              <iframe
                ref={iframeRef}
                src={initialSrc}
                title={title}
                loading="lazy"
                onLoad={handleIframeLoad}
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
                <LarchLogo size={44} showWordmark={false} />
                <FlowButton variant="primary" size="sm" onClick={() => setMounted(true)}>
                  Load Live Demo
                </FlowButton>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export interface MobileDemoSectionProps {
  id: string;
  eyebrow: string;
  headlineLines: [string, string];
  body: string;
  callout?: string;
  highlights?: ReadonlyArray<string>;
  phoneSrc: string;
  phoneTitle: string;
  phoneSide?: 'left' | 'right';
  surface?: 'canvas' | 'subtle';
  scrollAnimate?: boolean;
  tabs?: ReadonlyArray<{ id: string; label: string; src: string }>;
  ctaLabel: string;
  onLaunchDemo: () => void;
}

export const MobileDemoSection: React.FC<MobileDemoSectionProps> = ({
  id,
  eyebrow,
  headlineLines,
  body,
  callout,
  highlights = [],
  phoneSrc,
  phoneTitle,
  phoneSide = 'right',
  surface = 'canvas',
  scrollAnimate = false,
  tabs,
  ctaLabel,
  onLaunchDemo,
}) => {
  const [activeTabId, setActiveTabId] = useState(tabs?.[0]?.id ?? '');
  const resolvedSrc = tabs?.find((t) => t.id === activeTabId)?.src ?? phoneSrc;
  const sectionRef = useRef<HTMLElement | null>(null);
  const copyColRef = useRef<HTMLDivElement | null>(null);
  const phoneColRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (!scrollAnimate) return;
    if (typeof window === 'undefined' || navigator.userAgent.includes('jsdom')) return;
    if (window.innerWidth < 768) return;
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !sectionRef.current || !copyColRef.current || !phoneColRef.current) return;

    let cancelled = false;
    let ctx: { revert: () => void } | null = null;

    void Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(
      ([{ default: gsap }, { ScrollTrigger }]) => {
        if (cancelled || !sectionRef.current || !copyColRef.current || !phoneColRef.current) {
          return;
        }
        gsap.registerPlugin(ScrollTrigger);
        ctx = gsap.context(() => {
          gsap.fromTo(
            copyColRef.current,
            { y: 56, opacity: 0.2 },
            {
              y: 0,
              opacity: 1,
              ease: 'power2.out',
              scrollTrigger: {
                trigger: sectionRef.current,
                start: 'top 92%',
                end: 'top 32%',
                scrub: 0.65,
              },
            },
          );
          gsap.fromTo(
            phoneColRef.current,
            { y: 84, scale: 0.93, rotate: 2 },
            {
              y: 0,
              scale: 1,
              rotate: 0,
              ease: 'power2.out',
              scrollTrigger: {
                trigger: sectionRef.current,
                start: 'top 95%',
                end: 'top 25%',
                scrub: 0.75,
              },
            },
          );
        }, sectionRef);
      },
    );

    return () => {
      cancelled = true;
      ctx?.revert();
    };
  }, [scrollAnimate]);

  return (
    <section
      ref={sectionRef}
      id={id}
      className={`scroll-mt-16 overflow-x-clip py-20 sm:py-28 ${
        surface === 'subtle' ? 'bg-[var(--bg-surface)]' : 'bg-[var(--bg-canvas)]'
      }`}
      style={
        surface === 'subtle'
          ? {
              borderTop: '1px solid var(--border-subtle)',
              borderBottom: '1px solid var(--border-subtle)',
            }
          : undefined
      }
    >
      <div className="mx-auto w-[92%] max-w-[1220px]">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Editorial Copy Column */}
          <div
            ref={copyColRef}
            className={`lg:col-span-6 will-change-transform ${
              phoneSide === 'left' ? 'lg:order-2' : 'lg:order-1'
            }`}
          >
            <p className="text-[12px] font-bold tracking-[0.12em] text-[var(--brand-primary)] uppercase">
              {eyebrow}
            </p>
            <h2 className="font-condensed mt-2.5 text-[48px] leading-[1.02] text-[var(--ink-primary)] sm:text-[64px]">
              {headlineLines[0]}
              <br />
              {headlineLines[1]}
            </h2>
            <p className="mt-4 max-w-md text-[16px] leading-[1.55] font-medium text-[var(--ink-muted)]">
              {body}
            </p>

            {callout && (
              <p
                className="font-display mt-7 max-w-md border-l-2 border-[var(--brand-primary)] pl-4 text-[21px] leading-[1.28] font-extrabold tracking-[-0.02em] text-[var(--ink-primary)] sm:text-[24px]"
              >
                {callout}
              </p>
            )}

            {tabs && tabs.length > 1 && (
              <div
                role="tablist"
                aria-label={`${eyebrow} views`}
                className="mt-6 inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-1"
              >
                {tabs.map((tab) => {
                  const active = activeTabId === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTabId(tab.id)}
                      className="rounded-full px-4 py-1.5 text-[12.5px] font-bold transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--ink-primary)' : 'transparent',
                        color: active ? 'var(--bg-canvas)' : 'var(--ink-muted)',
                      }}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            )}

            {highlights.length > 0 && (
              <ul className="mt-6 max-w-md space-y-2.5">
                {highlights.map((point) => (
                  <li
                    key={point}
                    className="flex items-center gap-3 text-[15px] font-bold text-[var(--ink-primary)]"
                  >
                    <span
                      aria-hidden="true"
                      className="shrink-0 font-mono text-[15px] leading-none font-extrabold text-[var(--brand-primary)]"
                    >
                      -
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-8">
              <FlowButton variant="ink" onClick={onLaunchDemo}>
                {ctaLabel}
              </FlowButton>
            </div>
          </div>

          {/* Live 19.5:9 Mobile Phone Column */}
          <div
            ref={phoneColRef}
            className={`lg:col-span-6 will-change-transform ${
              phoneSide === 'left' ? 'lg:order-1' : 'lg:order-2'
            }`}
          >
            <LiveDemoPhone src={resolvedSrc} title={phoneTitle} surface="light" />
          </div>
        </div>
      </div>
    </section>
  );
};
