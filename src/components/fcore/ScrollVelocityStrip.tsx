import React, { useEffect, useRef } from 'react';

export interface ScrollVelocityItem {
  id: string;
  indexLabel: string;
  title: string;
  body: string;
}

export interface ScrollVelocityStripProps {
  items: readonly ScrollVelocityItem[];
  baseVelocity?: number;
  ariaLabel?: string;
}

function wrapRange(min: number, max: number, v: number): number {
  const rangeSize = max - min;
  return ((((v - min) % rangeSize) + rangeSize) % rangeSize) + min;
}

export const ScrollVelocityStrip: React.FC<ScrollVelocityStripProps> = ({
  items,
  baseVelocity = -1.9,
  ariaLabel = 'Feature highlights',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const hoveredRef = useRef(false);

  useEffect(() => {
    const container = containerRef.current;
    const track = trackRef.current;
    if (!container || !track || typeof window === 'undefined') return;

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || typeof window.requestAnimationFrame !== 'function') return;

    let isVisible = typeof IntersectionObserver === 'undefined';
    let lastTime = performance.now();
    let lastScrollY = window.scrollY || 0;
    let smoothVelocity = 0;
    let springVel = 0;
    let baseX = 0;
    let directionFactor = 1;
    let rafId: number | null = null;
    const stiffness = 100;
    const damping = 50;

    const startLoop = () => {
      if (rafId !== null || !isVisible || document.visibilityState === 'hidden') return;
      lastTime = performance.now();
      lastScrollY = window.scrollY || 0;
      rafId = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const tick = (now: number) => {
      rafId = null;
      if (!isVisible || document.visibilityState === 'hidden') return;

      const deltaMs = Math.min(Math.max(now - lastTime, 0), 64);
      lastTime = now;
      const dt = deltaMs / 1000;

      const currentScrollY = window.scrollY || 0;
      const rawScrollVelocity = dt > 0 ? (currentScrollY - lastScrollY) / dt : 0;
      lastScrollY = currentScrollY;

      if (dt > 0) {
        const substeps = 4;
        const subDt = dt / substeps;
        for (let s = 0; s < substeps; s += 1) {
          const force = stiffness * (rawScrollVelocity - smoothVelocity);
          const accel = force - damping * springVel;
          springVel += accel * subDt;
          smoothVelocity += springVel * subDt;
        }
      }

      const velocityFactor = smoothVelocity * (5 / 10000);
      if (deltaMs > 0 && !hoveredRef.current) {
        let moveBy = directionFactor * baseVelocity * dt;
        if (velocityFactor < 0) directionFactor = -1;
        else if (velocityFactor > 0) directionFactor = 1;
        moveBy += directionFactor * moveBy * velocityFactor;
        baseX += moveBy;
      }

      const wrappedX = wrapRange(0, -50, baseX);
      track.style.transform = `translate3d(${wrappedX.toFixed(4)}%, 0, 0)`;
      rafId = window.requestAnimationFrame(tick);
    };

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((entry) => entry.isIntersecting);
          if (isVisible) startLoop();
          else stopLoop();
        },
        { rootMargin: '260px 0px' },
      );
      io.observe(container);
    }

    const onVisibility = () => {
      if (isVisible && document.visibilityState === 'visible') startLoop();
      else stopLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);
    startLoop();

    return () => {
      stopLoop();
      if (io) io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [baseVelocity]);

  const renderSet = (isClone: boolean) => (
    <div className="fc-scroll-velocity-set" aria-hidden={isClone ? 'true' : undefined}>
      {items.map((item) => (
        <div key={`${isClone ? 'clone-' : ''}${item.id}`} className="fc-scroll-velocity-item">
          <article className="flex w-full flex-col rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-7 shadow-[var(--shadow-card)]">
            <span className="num-tabular font-display text-[14px] font-extrabold text-[var(--brand-primary)]">
              {item.indexLabel}
            </span>
            <h3 className="font-display mt-3 text-[20px] leading-snug font-extrabold text-[var(--ink-primary)]">
              {item.title}
            </h3>
            <p className="mt-2 text-[14.5px] leading-[1.58] text-[var(--ink-muted)]">
              {item.body}
            </p>
          </article>
        </div>
      ))}
    </div>
  );

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={ariaLabel}
      className="fc-scroll-velocity"
      onMouseEnter={() => {
        hoveredRef.current = true;
      }}
      onMouseLeave={() => {
        hoveredRef.current = false;
      }}
    >
      <div ref={trackRef} className="fc-scroll-velocity-track">
        {renderSet(false)}
        {renderSet(true)}
      </div>
    </div>
  );
};
