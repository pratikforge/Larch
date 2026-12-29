import React from 'react';
import { Globe, Smartphone } from 'lucide-react';
import { LarchLogo } from '../common/LarchLogo';

export interface DitheredFooterProps {
  githubUrl: string;
  onNavigate: (path: string) => void;
}

interface FooterLinkItem {
  label: string;
  href?: string;
  route?: string;
  externalUrl?: string;
  githubSuffix?: string;
}

interface FooterColumn {
  heading: string;
  links: readonly FooterLinkItem[];
}

const FOOTER_COLUMNS: readonly FooterColumn[] = [
  {
    heading: 'Product',
    links: [
      { label: 'For You', href: '#worlds' },
      { label: 'Active Log', href: '#log-demo' },
      { label: 'Muscle Map', href: '#stats-demo' },
      { label: 'Connect & Splits', href: '#club-demo' },
      { label: 'Download App', route: '/download' },
      { label: 'Live Demo', route: '/demo' },
    ],
  },
  {
    heading: 'Explore',
    links: [
      { label: 'Five Pillars', href: '#method' },
      { label: 'Followable Splits', href: '#splits' },
      { label: 'Event Prep', href: '#hyrox' },
      { label: 'Story Sharing', href: '#sharing' },
      { label: 'Questions & FAQ', href: '#faq' },
    ],
  },
  {
    heading: 'Sarvam AI',
    links: [
      { label: '11-Product Stack', href: '#sarvam' },
      { label: 'Sarvam AI', externalUrl: 'https://www.sarvam.ai' },
      { label: 'Developer Docs', externalUrl: 'https://docs.sarvam.ai' },
      {
        label: 'Year-End Hackathon',
        externalUrl: 'https://www.sarvam.ai/year-end-hackathon',
      },
    ],
  },
  {
    heading: 'Open Source',
    links: [
      { label: 'GitHub Repo', githubSuffix: '' },
      { label: 'Android APK Release', githubSuffix: '/releases/tag/v1.0.0' },
      { label: 'MIT Attributions', githubSuffix: '/blob/main/NOTICE.md' },
      { label: 'README & Proofs', githubSuffix: '#readme' },
    ],
  },
];

export const DitheredFooter: React.FC<DitheredFooterProps> = ({ githubUrl, onNavigate }) => {
  const isOnRoot =
    typeof window === 'undefined' ||
    window.location.pathname === '/' ||
    window.location.pathname === '';

  const handleRouteClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    route: string,
  ) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    onNavigate(route);
  };

  const handleHashClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    hashHref: string,
  ) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      event.preventDefault();
      onNavigate(`/${hashHref}`);
    }
  };

  return (
    <div className="relative bg-[var(--bg-surface-alt)]">
      {/* Architectural curved apron terminating the page body above the footer */}
      <div
        aria-hidden="true"
        className="relative z-10 -mb-4 h-12 w-full rounded-b-[32px] bg-[var(--bg-canvas)] md:h-20"
        style={{ borderBottom: '1px solid var(--border-subtle)' }}
      />

      <footer
        className="relative flex w-full flex-col items-center justify-between gap-8 overflow-hidden pt-12 md:gap-10 md:pt-16"
        style={{
          background:
            'linear-gradient(180deg, var(--bg-surface-alt) 0%, var(--bg-surface) 100%)',
          borderTop: '1px solid var(--border-subtle)',
        }}
      >
        {/* Top Content Grid (Left Brand/Social/Legal + Right 4 Linked Columns) */}
        <div className="relative z-10 mx-auto flex w-[90%] max-w-[1200px] flex-col items-start justify-between gap-10 md:flex-row lg:gap-20">
          {/* Left Column: Wordmark, Tagline, Real Hyperlink Social Row, Legal Box */}
          <div className="flex w-full shrink-0 flex-col gap-6 md:w-[210px]">
            <div className="flex flex-col gap-3">
              <a
                href={isOnRoot ? '#top' : '/'}
                onClick={(e) => {
                  if (!isOnRoot) handleRouteClick(e, '/');
                }}
                aria-label="Larch top"
                className="inline-flex w-fit items-center"
              >
                <LarchLogo size={34} />
              </a>
              <p className="text-[12px] leading-none font-medium text-[var(--ink-muted)]">
                Your own gym journey
              </p>
            </div>

            {/* Find us at (all real <a> hyperlinks) */}
            <div className="flex flex-col gap-3">
              <p className="text-[12px] font-medium text-[var(--ink-muted)]">Find us at</p>
              <div className="flex items-center gap-3.5 text-[var(--ink-muted)]">
                <a
                  href={githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Larch GitHub Repository"
                  className="transition-colors hover:text-[var(--brand-primary)]"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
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
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </a>
                <a
                  href="/demo"
                  onClick={(e) => handleRouteClick(e, '/demo')}
                  aria-label="Open Larch live mobile demo"
                  className="transition-colors hover:text-[var(--brand-primary)]"
                >
                  <Smartphone size={18} />
                </a>
                <a
                  href="/app"
                  onClick={(e) => handleRouteClick(e, '/app')}
                  aria-label="Open fresh Larch web app"
                  className="transition-colors hover:text-[var(--brand-primary)]"
                >
                  <Globe size={18} />
                </a>
              </div>
            </div>

            {/* Sharp-Cornered Copyright & Privacy Box */}
            <div className="w-full border border-[var(--border-subtle)] p-3 text-[12px] leading-[1.45] text-[var(--ink-muted)]">
              <p>© 2026 Larch. Clean-room MIT open-source build.</p>
              <p className="mt-2">
                Built with Sarvam AI across 10 Indian languages. Progress photos stay on your
                device.
              </p>
            </div>
          </div>

          {/* Right 4-Column Open Link Grid (100% Real Hyperlinks) */}
          <div className="grid w-full min-w-0 flex-1 grid-cols-2 gap-5 sm:grid-cols-2 md:flex md:justify-between md:gap-8">
            {FOOTER_COLUMNS.map((col) => (
              <div
                key={col.heading}
                className="border border-[var(--border-subtle)] p-5 md:border-none md:p-0"
              >
                <h3 className="font-mono text-[12px] leading-[18px] font-normal tracking-[0.06em] text-[var(--ink-primary)] uppercase">
                  {col.heading}
                </h3>
                <ul className="mt-4 flex flex-col gap-[10px]">
                  {col.links.map((link) => {
                    if (link.route) {
                      return (
                        <li key={link.label}>
                          <a
                            href={link.route}
                            onClick={(e) => handleRouteClick(e, link.route!)}
                            className="block text-left text-[15px] leading-[24px] font-normal text-[var(--ink-muted)] transition-colors duration-200 hover:text-[var(--brand-primary)]"
                          >
                            {link.label}
                          </a>
                        </li>
                      );
                    }
                    if (link.externalUrl) {
                      return (
                        <li key={link.label}>
                          <a
                            href={link.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block text-[15px] leading-[24px] font-normal text-[var(--ink-muted)] transition-colors duration-200 hover:text-[var(--brand-primary)]"
                          >
                            {link.label}
                          </a>
                        </li>
                      );
                    }
                    if (typeof link.githubSuffix === 'string') {
                      return (
                        <li key={link.label}>
                          <a
                            href={`${githubUrl}${link.githubSuffix}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block text-[15px] leading-[24px] font-normal text-[var(--ink-muted)] transition-colors duration-200 hover:text-[var(--brand-primary)]"
                          >
                            {link.label}
                          </a>
                        </li>
                      );
                    }
                    if (!link.href) return null;
                    const resolvedHref =
                      link.href.startsWith('#') && !isOnRoot ? `/${link.href}` : link.href;
                    return (
                      <li key={link.label}>
                        <a
                          href={resolvedHref}
                          onClick={
                            link.href.startsWith('#')
                              ? (e) => handleHashClick(e, link.href!)
                              : undefined
                          }
                          className="block text-[15px] leading-[24px] font-normal text-[var(--ink-muted)] transition-colors duration-200 hover:text-[var(--brand-primary)]"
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

        {/* Bottom Monumental Lowercase Masked Wordmark */}
        <div
          aria-hidden="true"
          className="relative -mb-2 mx-auto w-[96%] max-w-[1320px] select-none md:-mb-6"
        >
          <svg
            viewBox="0 0 1280 330"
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
                  y="-190"
                  width="1280"
                  height="720"
                  preserveAspectRatio="xMidYMid slice"
                  className="larch-footer-tapestry-img"
                />
              </pattern>
            </defs>
            <text
              x="640"
              y="314"
              textAnchor="middle"
              fill="url(#larch-footer-tapestry-fill)"
              fontFamily="var(--font-display)"
              fontSize="455"
              fontWeight="800"
              letterSpacing="-18"
            >
              Larch
            </text>
          </svg>
        </div>
      </footer>
    </div>
  );
};
