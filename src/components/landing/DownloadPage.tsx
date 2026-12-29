import React, { useEffect, useState } from 'react';
import { ArrowLeft, BatteryFull, Signal, Wifi } from 'lucide-react';
import { LarchLogo } from '../common/LarchLogo';
import { DitheredFooter, FlowButton, SmoothCursor, ThemeToggle } from '../fcore';
import { AndroidQrCode } from './AndroidQrCode';

export interface DownloadPageProps {
  onNavigate: (path: string) => void;
  onGoBack: () => void;
}

const GITHUB_URL = 'https://github.com/pratikforge/Larch';
const ANDROID_APK_HREF = '/downloads/Larch-v1.0.apk';
const ANDROID_APK_FILENAME = 'Larch-v1.1.3.apk';

const AndroidMark: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M17.523 15.341a1 1 0 1 1 0-2 1 1 0 0 1 0 2m-11.046 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2m11.405-6.02 1.997-3.46a.416.416 0 0 0-.152-.567.416.416 0 0 0-.568.152l-2.022 3.503C15.59 8.244 13.855 7.85 12 7.85s-3.59.394-5.137 1.099L4.84 5.446a.416.416 0 0 0-.568-.152.416.416 0 0 0-.152.567l1.997 3.46C2.688 11.186.343 14.658 0 18.761h24c-.344-4.103-2.688-7.575-6.118-9.44" />
  </svg>
);

const AppleMark: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.96 6.32c.68-.83 1.14-1.98 1.01-3.12-.98.04-2.17.65-2.87 1.47-.63.72-1.18 1.9-1.03 3.01 1.1.08 2.21-.55 2.89-1.36" />
  </svg>
);

export const DownloadPage: React.FC<DownloadPageProps> = ({ onNavigate, onGoBack }) => {
  const [mountPreview, setMountPreview] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    const mount = () => {
      if (!cancelled) setMountPreview(true);
    };

    const ric = (
      window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      }
    ).requestIdleCallback;
    const cic = (
      window as unknown as {
        cancelIdleCallback?: (id: number) => void;
      }
    ).cancelIdleCallback;

    let idleId: number | null = null;
    let timerId: number | null = null;
    if (typeof ric === 'function') {
      idleId = ric(mount, { timeout: 600 });
    } else {
      timerId = window.setTimeout(mount, 400);
    }

    let mq: MediaQueryList | null = null;
    const sync = () => {
      if (mq) setIsMobile(mq.matches);
    };
    if (typeof window.matchMedia === 'function') {
      mq = window.matchMedia('(max-width: 639px)');
      sync();
      mq.addEventListener('change', sync);
    }

    return () => {
      cancelled = true;
      if (idleId !== null && typeof cic === 'function') {
        cic(idleId);
      }
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
      if (mq) {
        mq.removeEventListener('change', sync);
      }
    };
  }, []);

  const phoneW = isMobile ? 286 : 324;
  const phoneH = isMobile ? 392 : 496;
  const iframeScale = isMobile ? 0.6819 : 0.7786;

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--ink-primary)] selection:bg-[var(--brand-primary-soft)] selection:text-[var(--ink-primary)]">
      <SmoothCursor />

      {/* Minimal Top Bar */}
      <header
        className="sticky top-0 z-40 bg-[var(--bg-canvas)]/92 backdrop-blur-md"
        style={{ borderBottom: '1px solid var(--border-subtle)' }}
      >
        <div className="mx-auto flex h-[70px] w-[92%] max-w-[1220px] items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onGoBack}
              aria-label="Back to previous page"
              className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 text-[13px] font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--brand-primary)] cursor-pointer"
            >
              <ArrowLeft size={15} className="text-[var(--brand-primary)]" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              aria-label="Larch home"
              className="hidden items-center cursor-pointer sm:inline-flex"
            >
              <LarchLogo size={30} />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <FlowButton variant="ink" size="sm" onClick={() => onNavigate('/demo')}>
              Try Live Demo
            </FlowButton>
          </div>
        </div>
      </header>

      <main className="mx-auto flex min-h-[calc(100dvh-70px)] w-[92%] max-w-[1160px] items-center py-14 sm:py-20">
        <section className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Left Column: Clean Title + Subtitle + QR Cards + Side-by-Side fCore FlowButtons */}
          <div className="lg:col-span-5">
            <h1 className="font-display text-[50px] leading-[1.03] font-bold tracking-[-0.035em] text-[var(--ink-primary)] sm:text-[62px]">
              Download
              <br />
              Larch
              <br />
              for mobile
            </h1>

            <p className="mt-5 max-w-[390px] text-[15.5px] leading-[1.6] font-medium text-[var(--ink-muted)]">
              Log by voice or tap between sets, inspect your muscle map, and share workouts with
              real friends.
            </p>

            {/* Side-by-Side QR Cards & fCore FlowButtons */}
            <div
              aria-label="Download options"
              className="mt-10 grid max-w-[392px] grid-cols-2 gap-5"
            >
              {/* Android Column (Scannable APK QR + Direct Browser Download FlowButton) */}
              <div className="flex flex-col gap-3.5">
                <a
                  href={ANDROID_APK_HREF}
                  download={ANDROID_APK_FILENAME}
                  aria-label="Scan or click QR code to download Larch Android APK"
                  className="block aspect-square w-full overflow-hidden rounded-[22px] bg-white p-3.5 shadow-[0_8px_28px_rgba(0,0,0,0.12)] ring-1 ring-black/8 transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <AndroidQrCode />
                </a>

                <FlowButton
                  href={ANDROID_APK_HREF}
                  download={ANDROID_APK_FILENAME}
                  variant="ink"
                  size="sm"
                  fullWidth
                  ariaLabel="Download for Android"
                >
                  <AndroidMark className="h-4 w-4 shrink-0" />
                  <span>Android</span>
                </FlowButton>
              </div>

              {/* iOS Column (Clickable Coming Soon Tile + Live Demo FlowButton) */}
              <div className="flex flex-col gap-3.5">
                <a
                  href="/demo"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/demo');
                  }}
                  aria-label="iOS coming soon - open live demo"
                  className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4 text-center shadow-[0_8px_28px_rgba(0,0,0,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--brand-primary)]"
                >
                  <AppleMark className="h-10 w-10 text-[var(--ink-primary)]" />
                  <span className="font-mono text-[11px] font-bold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                    iOS · Coming soon
                  </span>
                  <span className="text-[12.5px] font-bold text-[var(--brand-primary)]">
                    Try Demo &rarr;
                  </span>
                </a>

                <div className="flex flex-col items-center">
                  <FlowButton
                    href="/demo"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/demo');
                    }}
                    variant="outline"
                    size="sm"
                    fullWidth
                    ariaLabel="iOS coming soon - try demo"
                  >
                    <AppleMark className="h-4 w-4 shrink-0" />
                    <span>Try Demo</span>
                  </FlowButton>
                  <span className="mt-2 font-mono text-[11px] font-semibold tracking-[0.06em] text-[var(--ink-muted)]">
                    Coming soon - Try demo
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Warm Golden Larch Atmospheric Showcase Card with Rising Phone Preview */}
          <div className="lg:col-span-7">
            <div className="relative flex h-[440px] w-full items-end justify-center overflow-hidden rounded-[28px] bg-[#1A1308] px-4 shadow-[0_24px_64px_rgba(0,0,0,0.22)] sm:h-[550px] sm:px-6 lg:h-[580px]">
              {/* Soft Painterly Golden Larch Backdrop */}
              <img
                src="/images/larch-footer-tapestry.jpg"
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full scale-115 object-cover object-center blur-[6px] saturate-125"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(155deg, rgba(251, 191, 36, 0.34) 0%, rgba(245, 158, 11, 0.2) 45%, rgba(24, 16, 6, 0.42) 100%)',
                }}
              />

              {/* Non-Interactive Cropped Rising Smartphone Showcase (pinned flush to card bottom) */}
              <div
                aria-hidden="true"
                className="pointer-events-none relative z-10 shrink-0 rounded-t-[44px] bg-[#141414] p-[9px] pb-0 ring-1 ring-white/18 shadow-[0_-16px_64px_rgba(0,0,0,0.45)] select-none sm:rounded-t-[48px]"
                style={{ width: `${phoneW}px`, height: `${phoneH}px` }}
              >
                <div className="relative h-full w-full overflow-hidden rounded-t-[35px] bg-[var(--bg-canvas)] sm:rounded-t-[39px]">
                  {/* Phone Status Bar + Dynamic Island */}
                  <div className="relative flex h-[32px] items-center justify-between bg-[var(--bg-canvas)] px-5 text-[11px] font-bold text-[var(--ink-primary)] select-none sm:h-[34px]">
                    <span className="num-tabular">9:41</span>
                    <span
                      className="pointer-events-none absolute top-1/2 left-1/2 h-[15px] w-[70px] -translate-x-1/2 -translate-y-1/2 rounded-[8px] bg-[#000000] sm:h-[16px] sm:w-[76px]"
                      aria-hidden="true"
                    />
                    <span className="inline-flex items-center gap-1.5">
                      <Signal size={12} strokeWidth={2.4} />
                      <Wifi size={12} strokeWidth={2.4} />
                      <BatteryFull size={14} strokeWidth={2.2} />
                    </span>
                  </div>

                  {/* Decorative Static Preview of Larch Mobile Screen (clicks & scroll disabled) */}
                  <div
                    className="relative w-full overflow-hidden"
                    style={{ height: `${phoneH - 41}px` }}
                  >
                    {mountPreview && (
                      <iframe
                        src="/demo?embed=1&tab=you"
                        title="Larch mobile app preview"
                        loading="lazy"
                        tabIndex={-1}
                        aria-hidden="true"
                        className="pointer-events-none block border-0 bg-[var(--bg-canvas)]"
                        style={{
                          width: '393px',
                          height: '780px',
                          transform: `scale(${iframeScale})`,
                          transformOrigin: 'top left',
                        }}
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <DitheredFooter githubUrl={GITHUB_URL} onNavigate={onNavigate} />
    </div>
  );
};
