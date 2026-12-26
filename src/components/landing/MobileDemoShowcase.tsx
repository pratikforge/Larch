import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { LarchLogo } from '../common/LarchLogo';

export interface LiveDemoPhoneProps {
  src: string;
  title: string;
  surface?: 'light' | 'dark';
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
  const [mounted, setMounted] = useState(false);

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
      { rootMargin: '260px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [mounted]);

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
          <div className="flex h-[28px] shrink-0 items-center justify-between bg-[var(--bg-canvas)] px-4 text-[10px] font-bold text-[var(--ink-muted)]">
            <span className="num-tabular">9:41</span>
            <span
              className="h-[15px] w-[68px] rounded-[8px] bg-[#000000]"
              aria-hidden="true"
            />
            <span>5G</span>
          </div>

          <div className="relative flex-1 overflow-hidden">
            {mounted ? (
              <iframe
                key={src}
                src={src}
                title={title}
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
                <LarchLogo size={44} showWordmark={false} />
                <button
                  type="button"
                  onClick={() => setMounted(true)}
                  className="rounded-full bg-[var(--brand-primary)] px-4 py-2 text-[12.5px] font-bold text-[var(--brand-primary-ink)] cursor-pointer"
                >
                  Load Live Demo
                </button>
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
  specs: ReadonlyArray<{ label: string; value: string }>;
  phoneSrc: string;
  phoneTitle: string;
  phoneSide?: 'left' | 'right';
  surface?: 'canvas' | 'subtle';
  tabs?: ReadonlyArray<{ id: string; label: string; src: string }>;
  ctaLabel: string;
  onLaunchDemo: () => void;
}

export const MobileDemoSection: React.FC<MobileDemoSectionProps> = ({
  id,
  eyebrow,
  headlineLines,
  body,
  specs,
  phoneSrc,
  phoneTitle,
  phoneSide = 'right',
  surface = 'canvas',
  tabs,
  ctaLabel,
  onLaunchDemo,
}) => {
  const [activeTabId, setActiveTabId] = useState(tabs?.[0]?.id ?? '');
  const resolvedSrc = tabs?.find((t) => t.id === activeTabId)?.src ?? phoneSrc;

  return (
    <section
      id={id}
      className={`scroll-mt-16 py-20 sm:py-28 ${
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
            className={`lg:col-span-6 ${
              phoneSide === 'left' ? 'lg:order-2' : 'lg:order-1'
            }`}
          >
            <p className="text-[12px] font-bold tracking-[0.12em] text-[var(--brand-primary)] uppercase">
              {eyebrow}
            </p>
            <h2 className="font-condensed mt-2.5 text-[54px] leading-[0.92] text-[var(--ink-primary)] sm:text-[72px]">
              {headlineLines[0]}
              <br />
              {headlineLines[1]}
            </h2>
            <p className="mt-5 max-w-md text-[15.5px] leading-[1.65] text-[var(--ink-muted)]">
              {body}
            </p>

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

            <dl className="mt-8 max-w-md">
              {specs.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-4 py-3.5 text-[13.5px]"
                  style={{ borderBottom: '1px solid var(--border-subtle)' }}
                >
                  <dt className="font-mono text-[12px] font-semibold text-[var(--ink-muted)]">
                    {row.label}
                  </dt>
                  <dd className="text-right font-bold text-[var(--ink-primary)]">{row.value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-8">
              <button
                type="button"
                onClick={onLaunchDemo}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--ink-primary)] px-6 text-[13.5px] font-bold text-[var(--bg-canvas)] transition-colors hover:bg-[var(--brand-primary)] hover:text-[var(--brand-primary-ink)] cursor-pointer"
              >
                <span>{ctaLabel}</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>

          {/* Live 19.5:9 Mobile Phone Column */}
          <div
            className={`lg:col-span-6 ${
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
