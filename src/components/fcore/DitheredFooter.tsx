import React, { useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { LarchLogo } from '../common/LarchLogo';
import { FlowButton } from './FlowButton';

export interface DitheredFooterProps {
  githubUrl: string;
  onNavigate: (path: string) => void;
}

export const DitheredFooter: React.FC<DitheredFooterProps> = ({ githubUrl, onNavigate }) => {
  const fieldRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number>(0);

  const handlePointerMove: React.PointerEventHandler<HTMLDivElement> = (ev) => {
    if (ev.pointerType !== 'mouse') return;
    const field = fieldRef.current;
    if (!field) return;
    const rect = field.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const y = ev.clientY - rect.top;
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    rafRef.current = window.requestAnimationFrame(() => {
      field.style.setProperty('--df-x', `${x.toFixed(1)}px`);
      field.style.setProperty('--df-y', `${y.toFixed(1)}px`);
      field.classList.add('df-lit');
    });
  };

  const handlePointerLeave = () => {
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    fieldRef.current?.classList.remove('df-lit');
  };

  return (
    <footer className="fc-df-footer mt-14">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-14">
        <div className="grid gap-5 md:grid-cols-12">
          {/* Chamfered Brand & Launch Box */}
          <div className="fc-df-cut md:col-span-5">
            <div className="fc-df-cut-inner flex flex-col justify-between p-6 sm:p-7">
              <div>
                <div className="inline-flex items-center rounded-xl bg-white/95 px-3 py-1.5">
                  <LarchLogo size={22} />
                </div>
                <p className="mt-4 text-[14.5px] leading-[1.65] text-white/75">
                  Your own gym journey, built offline-first for calm consistency across English and
                  10 Indian languages. MIT-attributed, $0 cloud photo storage.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap gap-2.5">
                <FlowButton variant="primary" size="sm" onClick={() => onNavigate('/demo')}>
                  Open Live Demo
                </FlowButton>
                <FlowButton variant="on-dark" size="sm" onClick={() => onNavigate('/app')}>
                  Start Fresh
                </FlowButton>
              </div>
            </div>
          </div>

          {/* Chamfered Product Column */}
          <div className="fc-df-cut md:col-span-3">
            <div className="fc-df-cut-inner p-6">
              <p className="text-[11px] font-extrabold tracking-[0.1em] text-[#7FD1A8] uppercase">
                Product
              </p>
              <ul className="mt-4 space-y-2.5 text-[14px] font-semibold text-white/80">
                <li>
                  <a href="#features" className="transition-colors hover:text-white">
                    Features &amp; MuscleMap
                  </a>
                </li>
                <li>
                  <a href="#demo" className="transition-colors hover:text-white">
                    Interactive Sandbox
                  </a>
                </li>
                <li>
                  <a href="#sarvam" className="transition-colors hover:text-white">
                    11 Sarvam AI Routes
                  </a>
                </li>
                <li>
                  <a href="#download" className="transition-colors hover:text-white">
                    Web PWA &amp; Android APK
                  </a>
                </li>
                <li>
                  <a href="#faq" className="transition-colors hover:text-white">
                    Questions &amp; Privacy
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* Chamfered Open Source & Privacy Column */}
          <div className="fc-df-cut md:col-span-4">
            <div className="fc-df-cut-inner flex flex-col justify-between p-6">
              <div>
                <p className="text-[11px] font-extrabold tracking-[0.1em] text-[#7FD1A8] uppercase">
                  Open Source &amp; Architecture
                </p>
                <ul className="mt-4 space-y-2.5 text-[14px] font-semibold text-white/80">
                  <li>
                    <a
                      href={githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 transition-colors hover:text-white"
                    >
                      GitHub Repository
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </li>
                  <li>
                    <a
                      href={`${githubUrl}/blob/main/NOTICE.md`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 transition-colors hover:text-white"
                    >
                      MIT Attributions (NOTICE.md)
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </li>
                  <li className="text-white/60">1,326 MIT Exercises · Dexie IndexedDB</li>
                </ul>
              </div>
              <p className="mt-6 text-[12px] font-semibold text-white/45">
                Larch · Clean-room MIT build · No AGPL code · No cloud photo uploads
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Stochastic SVG-Dither Spotlight Band + Rising Wordmark */}
      <div
        className="fc-df-band"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        <div ref={fieldRef} className="fc-df-field" aria-hidden="true">
          <div className="fc-df-dots" />
        </div>
        <div className="fc-df-mark" aria-hidden="true">
          LARCH
        </div>
      </div>
    </footer>
  );
};
