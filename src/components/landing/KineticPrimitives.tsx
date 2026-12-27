import React, { useEffect, useRef, useState } from 'react';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export interface OdometerNumberProps {
  value: string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Vertical slot-machine odometer reveal for numeric characters when scrolled into view
 * (matching the rolling counter cadence in HEAT while staying static under reduced-motion).
 */
export const OdometerNumber: React.FC<OdometerNumberProps> = ({
  value,
  className = '',
  style,
}) => {
  const hostRef = useRef<HTMLSpanElement | null>(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setEntered(true);
      return;
    }
    if (el.getBoundingClientRect().top < window.innerHeight + 120) {
      setEntered(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setEntered(true);
          observer.disconnect();
        }
      },
      { threshold: 0.01, rootMargin: '140px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const chars = Array.from(value);

  return (
    <span
      ref={hostRef}
      aria-label={value}
      className={`num-tabular inline-flex items-baseline leading-none ${className}`.trim()}
      style={style}
    >
      {chars.map((ch, idx) => {
        const digit = Number(ch);
        const isDigit = ch >= '0' && ch <= '9' && !Number.isNaN(digit);
        if (!isDigit) {
          return (
            <span key={`c-${idx}`} aria-hidden="true" className="inline-block">
              {ch}
            </span>
          );
        }
        return (
          <span
            key={`d-${idx}`}
            aria-hidden="true"
            className="relative inline-block h-[1em] overflow-hidden align-baseline"
          >
            <span
              className="flex flex-col transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transform: `translateY(-${entered ? digit * 10 : 0}%)`,
                transitionDelay: `${idx * 70}ms`,
              }}
            >
              {DIGITS.map((d) => (
                <span key={d} className="block h-[1em] leading-[1em]">
                  {d}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
};

export interface SteppedPhotoCardProps {
  imageSrc: string;
  imageAlt: string;
  tagLabel?: string;
  title: string;
  subtitle: string;
  metaLeft?: string;
  metaRight?: string;
  delayMs?: number;
  onClick?: () => void;
}

export const SteppedPhotoCard: React.FC<SteppedPhotoCardProps> = ({
  imageSrc,
  imageAlt,
  tagLabel,
  title,
  subtitle,
  metaLeft,
  metaRight,
  delayMs = 0,
  onClick,
}) => {
  const cardRef = useRef<HTMLElement | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }
    if (el.getBoundingClientRect().top < window.innerHeight + 120) {
      setRevealed(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.01, rootMargin: '140px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <article ref={cardRef} className="group flex flex-col">
      <button
        type="button"
        onClick={onClick}
        className="relative aspect-[3/4] w-full overflow-hidden rounded-lg bg-[var(--bg-surface)] text-left cursor-pointer"
      >
        <div
          data-revealed={revealed ? 'true' : 'false'}
          className="larch-stair-clip h-full w-full"
          style={{ transitionDelay: `${delayMs}ms` }}
        >
          <img
            src={imageSrc}
            alt={imageAlt}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        </div>
        {tagLabel && (
          <span className="absolute top-3 left-3 rounded-md bg-[#000000]/85 px-2.5 py-1 text-[11px] font-bold tracking-[0.04em] text-[#F59E0B] uppercase backdrop-blur-xs">
            {tagLabel}
          </span>
        )}
      </button>

      <div className="mt-3.5">
        <h3 className="font-display text-[17px] leading-snug font-bold text-[var(--ink-primary)]">
          {title}
        </h3>
        <p className="mt-0.5 text-[13.5px] font-medium text-[var(--ink-muted)]">{subtitle}</p>
        {(metaLeft || metaRight) && (
          <div className="num-tabular mt-1.5 flex items-center gap-2 text-[12.5px] font-bold text-[var(--ink-primary)]">
            {metaLeft && <span className="text-[var(--brand-primary)]">{metaLeft}</span>}
            {metaRight && <span className="text-[var(--ink-muted)]">{metaRight}</span>}
          </div>
        )}
      </div>
    </article>
  );
};
