import React from 'react';
import { Globe, ShieldCheck, Smartphone, Sparkles } from 'lucide-react';
import { LarchLogo } from '../common/LarchLogo';

export interface DitheredFooterProps {
  githubUrl: string;
  onNavigate: (path: string) => void;
}

const FOOTER_COLUMNS = [
  {
    heading: 'Product',
    links: [
      { label: 'For You', href: '#for-you' },
      { label: 'Sharing', href: '#sharing' },
      { label: 'Club & Splits', href: '#club' },
      { label: 'Live Demo', route: '/demo' },
      { label: 'Fresh Start', route: '/app' },
    ],
  },
  {
    heading: 'Experience',
    links: [
      { label: 'Checkpoint Trail', href: '#worlds' },
      { label: '9:16 Story Cards', href: '#sharing' },
      { label: '3-Mode Muscle Map', href: '#worlds' },
      { label: 'Followable Splits', href: '#club' },
      { label: 'Mutual Friends Board', href: '#sharing' },
    ],
  },
  {
    heading: 'Sarvam AI',
    links: [
      { label: 'Sarvam 105B', href: '#sarvam' },
      { label: 'Saaras Speech', href: '#sarvam' },
      { label: 'Sarvam Prism', href: '#sarvam' },
      { label: 'Mayura Translate', href: '#sarvam' },
      { label: 'Document AI', href: '#sarvam' },
      { label: 'Sarvam Cowork', href: '#sarvam' },
    ],
  },
  {
    heading: 'Community',
    links: [
      { label: 'Journey Feed', route: '/demo' },
      { label: 'Partner Tagging', href: '#sharing' },
      { label: 'HYROX Prep', href: '#sharing' },
      { label: '10 Indian Languages', href: '#sarvam' },
      { label: 'Questions & FAQ', href: '#faq' },
    ],
  },
  {
    heading: 'Open Source',
    links: [
      { label: 'GitHub Repo', external: true },
      { label: 'MIT Attributions', externalNotice: true },
      { label: 'On-Device Photos', href: '#faq' },
      { label: 'Private Weights', href: '#faq' },
    ],
  },
] as const;

export const DitheredFooter: React.FC<DitheredFooterProps> = ({ githubUrl, onNavigate }) => {
  return (
    <div className="relative bg-[var(--bg-surface-alt)]">
      {/* Architectural curved apron terminating the page body above the footer (exact sarvam.ai bridge) */}
      <div
        aria-hidden="true"
        className="relative z-10 -mb-4 h-12 w-full rounded-b-[32px] bg-[var(--bg-canvas)] md:h-20"
        style={{ borderBottom: '1px solid var(--border-subtle)' }}
      />

      <footer
        className="relative flex w-full flex-col items-center justify-between gap-8 overflow-hidden pt-10 md:gap-12 md:pt-14"
        style={{
          background:
            'linear-gradient(180deg, var(--bg-surface-alt) 0%, var(--bg-surface) 100%)',
          borderTop: '1px solid var(--border-subtle)',
        }}
      >
        {/* Top Content Grid (Left Brand/Trust/Legal + Right 5 Open Link Columns) */}
        <div className="relative z-10 mx-auto flex w-[90%] max-w-[1200px] flex-col items-start justify-between gap-8 md:flex-row lg:gap-16">
          {/* Left Column: Wordmark, Tagline, 2 Square Trust Tiles, Social Row, Sharp-Cornered Legal Box */}
          <div className="flex w-full shrink-0 flex-col gap-5 md:w-[196px]">
            <div className="flex flex-col gap-3">
              <LarchLogo size={32} />
              <p className="text-[12px] leading-none font-medium text-[var(--ink-muted)]">
                Your own gym journey
              </p>

              {/* Two 56x56 Quiet Trust Tiles (mirroring sarvam.ai's compliance tiles authentically) */}
              <div className="mt-0.5 flex items-center gap-2.5">
                <div className="flex h-14 w-14 flex-col items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-center">
                  <ShieldCheck size={16} className="text-[var(--brand-primary)]" aria-hidden="true" />
                  <span className="mt-1 text-[8.5px] font-bold tracking-[0.06em] text-[var(--ink-primary)] uppercase">
                    Local
                  </span>
                </div>
                <div className="flex h-14 w-14 flex-col items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-center">
                  <Sparkles size={16} className="text-[var(--brand-primary)]" aria-hidden="true" />
                  <span className="mt-1 text-[8.5px] font-bold tracking-[0.06em] text-[var(--ink-primary)] uppercase">
                    MIT Open
                  </span>
                </div>
              </div>
            </div>

            {/* Find us at */}
            <div className="flex flex-col gap-2">
              <p className="text-[11.5px] font-medium text-[var(--ink-muted)]">Find us at</p>
              <div className="flex items-center gap-3.5 text-[var(--ink-muted)]">
                <a
                  href={githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Larch GitHub Repository"
                  className="transition-colors hover:text-[var(--brand-primary)]"
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 .5C5.648.5.5 5.648.5 12c0 5.084 3.292 9.398 7.865 10.919.575.106.785-.25.785-.555 0-.273-.01-1-.015-1.963-3.199.695-3.874-1.542-3.874-1.542-.523-1.328-1.277-1.682-1.277-1.682-1.044-.713.079-.699.079-.699 1.154.081 1.761 1.185 1.761 1.185 1.026 1.757 2.692 1.25 3.347.956.104-.743.402-1.25.731-1.537-2.554-.29-5.239-1.277-5.239-5.684 0-1.255.448-2.281 1.184-3.085-.119-.291-.513-1.46.112-3.044 0 0 .966-.309 3.163 1.179a11.02 11.02 0 0 1 2.88-.387c.977.004 1.961.132 2.88.387 2.196-1.488 3.16-1.179 3.16-1.179.627 1.584.233 2.753.114 3.044.737.804 1.183 1.83 1.183 3.085 0 4.418-2.69 5.39-5.252 5.675.413.356.781 1.057.781 2.131 0 1.539-.014 2.78-.014 3.158 0 .308.208.667.791.554C20.212 21.394 23.5 17.082 23.5 12 23.5 5.648 18.352.5 12 .5z" />
                  </svg>
                </a>
                <a
                  href="https://x.com/pratik_buildz"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Larch updates on X"
                  className="transition-colors hover:text-[var(--brand-primary)]"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </a>
                <button
                  type="button"
                  onClick={() => onNavigate('/demo')}
                  aria-label="Open Larch live mobile demo"
                  className="transition-colors hover:text-[var(--brand-primary)] cursor-pointer"
                >
                  <Smartphone size={17} />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/app')}
                  aria-label="Open fresh Larch web app"
                  className="transition-colors hover:text-[var(--brand-primary)] cursor-pointer"
                >
                  <Globe size={17} />
                </button>
              </div>
            </div>

            {/* Sharp-Cornered Copyright & Privacy Identity Box (exact sarvam.ai geometry) */}
            <div className="w-full border border-[var(--border-subtle)] p-3 text-[11.5px] leading-[1.5] text-[var(--ink-muted)]">
              <p>© 2026 Larch. Clean-room MIT open-source build.</p>
              <p className="mt-2.5">
                Built with Sarvam AI across 10 Indian languages. Progress photos stay strictly on
                your own device.
              </p>
            </div>
          </div>

          {/* Right 5-Column Open Link Grid */}
          <div className="grid w-full min-w-0 flex-1 grid-cols-2 gap-4 sm:grid-cols-3 md:flex md:justify-between md:gap-6">
            {FOOTER_COLUMNS.map((col) => (
              <div
                key={col.heading}
                className="border border-[var(--border-subtle)] p-4 md:border-none md:p-0"
              >
                <h3 className="font-mono text-[11.5px] leading-[18px] font-normal tracking-[0.06em] text-[var(--ink-primary)] uppercase">
                  {col.heading}
                </h3>
                <ul className="mt-3 flex flex-col gap-2">
                  {col.links.map((link) => {
                    if ('route' in link) {
                      return (
                        <li key={link.label}>
                          <button
                            type="button"
                            onClick={() => onNavigate(link.route)}
                            className="block text-left text-[14.5px] leading-[22px] font-normal text-[var(--ink-muted)] transition-colors duration-200 hover:text-[var(--brand-primary)] cursor-pointer"
                          >
                            {link.label}
                          </button>
                        </li>
                      );
                    }
                    if ('external' in link) {
                      return (
                        <li key={link.label}>
                          <a
                            href={githubUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block text-[14.5px] leading-[22px] font-normal text-[var(--ink-muted)] transition-colors duration-200 hover:text-[var(--brand-primary)]"
                          >
                            {link.label}
                          </a>
                        </li>
                      );
                    }
                    if ('externalNotice' in link) {
                      return (
                        <li key={link.label}>
                          <a
                            href={`${githubUrl}/blob/main/NOTICE.md`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block text-[14.5px] leading-[22px] font-normal text-[var(--ink-muted)] transition-colors duration-200 hover:text-[var(--brand-primary)]"
                          >
                            {link.label}
                          </a>
                        </li>
                      );
                    }
                    return (
                      <li key={link.label}>
                        <a
                          href={link.href}
                          className="block text-[14.5px] leading-[22px] font-normal text-[var(--ink-muted)] transition-colors duration-200 hover:text-[var(--brand-primary)]"
                        >
                          {link.label}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Sleek Thin Masked Wordmark (exact sarvam.ai compact height so full footer fits in one window) */}
        <div
          aria-hidden="true"
          className="relative -mb-2 mx-auto w-[92%] max-w-[1220px] select-none md:-mb-3"
        >
          <svg
            viewBox="0 0 1280 190"
            className="block h-auto w-full"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <pattern
                id="larch-footer-tapestry-fill"
                patternUnits="userSpaceOnUse"
                width="1280"
                height="720"
              >
                <image
                  href="/images/larch-footer-tapestry.jpg"
                  x="0"
                  y="-250"
                  width="1280"
                  height="720"
                  preserveAspectRatio="xMidYMid slice"
                  className="larch-footer-tapestry-img"
                />
              </pattern>
            </defs>
            <text
              x="640"
              y="178"
              textAnchor="middle"
              fill="url(#larch-footer-tapestry-fill)"
              fontFamily="var(--font-display)"
              fontSize="244"
              fontWeight="500"
              letterSpacing="20"
            >
              larch
            </text>
          </svg>
        </div>
      </footer>
    </div>
  );
};
