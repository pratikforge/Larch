import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlowIconButton } from './FlowButton';

export interface CoverflowSlideItem {
  id: string;
  initials: string;
  name: string;
  role: string;
  badge: string;
  quote: string;
  footerMeta?: string;
}

export interface TestimonialCoverflowProps {
  items: readonly CoverflowSlideItem[];
  defaultIndex?: number;
  heading?: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
}

export const TestimonialCoverflow: React.FC<TestimonialCoverflowProps> = ({
  items,
  defaultIndex = 1,
  heading,
  subtitle,
  headerRight,
}) => {
  const count = items.length;
  const safeDefault = Math.max(0, Math.min(count - 1, defaultIndex));
  const [activeIndex, setActiveIndex] = useState(safeDefault);
  const [dragging, setDragging] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Array<HTMLLIElement | null>>([]);
  const progressRef = useRef<HTMLDivElement | null>(null);

  const stateRef = useRef({
    index: safeDefault,
    pos: safeDefault,
    targetPos: safeDefault,
    vel: 0,
    cardW: 440,
    rafId: null as number | null,
    lastTime: 0,
    down: null as {
      id: number;
      x: number;
      p: number;
      t: number;
      v: number;
      moved: boolean;
    } | null,
    suppressClick: false,
  });

  const applyTransforms = useCallback(() => {
    const st = stateRef.current;
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const maxIdx = Math.max(1, count - 1);
    const ratio = Math.max(0, Math.min(1, st.pos / maxIdx));

    if (progressRef.current) {
      progressRef.current.style.width = `${Math.max(12, ratio * 100).toFixed(2)}%`;
    }

    for (let i = 0; i < count; i += 1) {
      const slide = slideRefs.current[i];
      if (!slide) continue;
      const v = i - st.pos;
      const absV = Math.abs(v);
      const sign = v === 0 ? 0 : v > 0 ? 1 : -1;

      const x = reduced
        ? v * (st.cardW + 16)
        : sign * Math.min(absV, 1) * st.cardW * 0.6 + Math.max(0, absV - 1) * st.cardW * 0.28 * sign;
      const rotateY = reduced ? 0 : Math.max(-1.4, Math.min(1.4, v)) * -36;
      const scale = reduced ? 1 : 1 - Math.min(absV, 2) * 0.12;
      const z = reduced ? 0 : -Math.min(absV, 2) * 115;
      const opacity = Math.max(0, 1 - absV * (reduced ? 1 : 0.42));
      const zIndex = 100 - Math.round(absV * 10);

      slide.style.width = `${st.cardW}px`;
      slide.style.marginLeft = `${(-st.cardW / 2).toFixed(1)}px`;
      slide.style.transform = `translate3d(${x.toFixed(2)}px, 0px, ${z.toFixed(
        2,
      )}px) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      slide.style.opacity = opacity.toFixed(3);
      slide.style.zIndex = String(zIndex);
    }
  }, [count]);

  const startAnimation = useCallback(() => {
    const st = stateRef.current;
    if (st.rafId !== null || typeof window === 'undefined') return;
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const tick = (now: number) => {
      if (!st.lastTime) st.lastTime = now;
      const dt = Math.min(0.032, Math.max(0.004, (now - st.lastTime) / 1000));
      st.lastTime = now;

      if (st.down) {
        st.rafId = null;
        return;
      }

      if (reduced) {
        st.pos = st.targetPos;
        applyTransforms();
        st.rafId = null;
        st.lastTime = 0;
        return;
      }

      const force = -140 * (st.pos - st.targetPos);
      const damping = -17 * st.vel;
      st.vel += (force + damping) * dt;
      st.pos += st.vel * dt;

      if (Math.abs(st.targetPos - st.pos) < 0.0015 && Math.abs(st.vel) < 0.005) {
        st.pos = st.targetPos;
        st.vel = 0;
        applyTransforms();
        st.rafId = null;
        st.lastTime = 0;
        return;
      }

      applyTransforms();
      st.rafId = window.requestAnimationFrame(tick);
    };

    st.lastTime = 0;
    st.rafId = window.requestAnimationFrame(tick);
  }, [applyTransforms]);

  const goTo = useCallback(
    (nextIdx: number, flingVel?: number) => {
      const clamped = Math.max(0, Math.min(count - 1, nextIdx));
      const st = stateRef.current;
      st.index = clamped;
      st.targetPos = clamped;
      if (typeof flingVel === 'number' && Number.isFinite(flingVel)) {
        st.vel = flingVel;
      }
      setActiveIndex(clamped);
      startAnimation();
    },
    [count, startAnimation],
  );

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const measure = () => {
      const nextW = Math.min(480, Math.max(264, stage.offsetWidth - 28));
      stateRef.current.cardW = nextW;
      applyTransforms();
    };
    measure();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(stage);
    } else {
      window.addEventListener('resize', measure);
    }

    return () => {
      if (ro) ro.disconnect();
      else window.removeEventListener('resize', measure);
      if (stateRef.current.rafId !== null) {
        window.cancelAnimationFrame(stateRef.current.rafId);
        stateRef.current.rafId = null;
      }
    };
  }, [applyTransforms]);

  return (
    <div className="w-full">
      {(heading || headerRight) && (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            {heading && (
              <h3 className="font-display text-[23px] font-extrabold tracking-[-0.025em] text-[var(--ink-primary)] sm:text-[26px]">
                {heading}
              </h3>
            )}
            {subtitle && (
              <p className="mt-1.5 max-w-2xl text-[14.5px] leading-[1.6] text-[var(--ink-muted)]">
                {subtitle}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {headerRight}
            <div className="flex items-center gap-2">
              <FlowIconButton
                direction="prev"
                ariaLabel="Previous reflection"
                disabled={activeIndex <= 0}
                onClick={() => goTo(activeIndex - 1)}
              />
              <FlowIconButton
                direction="next"
                ariaLabel="Next reflection"
                disabled={activeIndex >= count - 1}
                onClick={() => goTo(activeIndex + 1)}
              />
            </div>
          </div>
        </div>
      )}

      <div
        ref={stageRef}
        tabIndex={0}
        role="region"
        aria-roledescription="carousel"
        aria-label="Mutual Friends Club reflections"
        className={`fc-cf-stage mt-6 ${dragging ? 'is-grabbing' : ''}`}
        onKeyDown={(ev) => {
          if (ev.key === 'ArrowRight') {
            ev.preventDefault();
            goTo(activeIndex + 1);
          } else if (ev.key === 'ArrowLeft') {
            ev.preventDefault();
            goTo(activeIndex - 1);
          }
        }}
        onPointerDown={(ev) => {
          if (ev.button > 0) return;
          const st = stateRef.current;
          if (st.rafId !== null) {
            window.cancelAnimationFrame(st.rafId);
            st.rafId = null;
          }
          st.vel = 0;
          st.suppressClick = false;
          st.down = {
            id: ev.pointerId,
            x: ev.clientX,
            p: st.pos,
            t: performance.now(),
            v: 0,
            moved: false,
          };
          setDragging(true);
        }}
        onPointerMove={(ev) => {
          const st = stateRef.current;
          if (!st.down || st.down.id !== ev.pointerId) return;
          const dx = ev.clientX - st.down.x;
          if (Math.abs(dx) > 4) st.down.moved = true;
          const next = st.down.p - dx / (st.cardW * 0.6);
          const now = performance.now();
          const dtMs = Math.max(1, now - st.down.t);
          st.down.v = ((st.down.p - next - (st.down.p - st.pos)) / dtMs) * 1000;
          st.down.t = now;
          st.pos = Math.max(-0.35, Math.min(count - 0.65, next));
          applyTransforms();
        }}
        onPointerUp={(ev) => {
          const st = stateRef.current;
          if (!st.down || st.down.id !== ev.pointerId) return;
          const snapshot = st.down;
          st.down = null;
          setDragging(false);
          if (snapshot.moved) {
            st.suppressClick = true;
            const stale = performance.now() - snapshot.t > 80;
            const v = stale ? 0 : snapshot.v;
            goTo(Math.round(st.pos - v * 0.12), -v);
          }
        }}
        onPointerCancel={() => {
          const st = stateRef.current;
          st.down = null;
          setDragging(false);
          goTo(Math.round(st.pos), 0);
        }}
      >
        <ul className="fc-cf-list">
          {items.map((item, idx) => (
            <li
              key={item.id}
              ref={(el) => {
                slideRefs.current[idx] = el;
              }}
              aria-hidden={idx !== activeIndex}
              onClick={() => {
                if (stateRef.current.suppressClick) {
                  stateRef.current.suppressClick = false;
                  return;
                }
                if (idx !== activeIndex) goTo(idx);
              }}
              className="fc-cf-slide"
            >
              <figure className="fc-cf-card">
                <div className="fc-cf-card-aura" aria-hidden="true" />
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full bg-[var(--brand-primary-soft)] px-3 py-1 text-[11.5px] font-extrabold text-[var(--brand-primary)]">
                    {item.badge}
                  </span>
                  {item.footerMeta && (
                    <span className="text-[11.5px] font-bold text-[var(--ink-muted)]">
                      {item.footerMeta}
                    </span>
                  )}
                </div>
                <blockquote className="mt-4 text-[16px] leading-[1.6] font-semibold text-[var(--ink-primary)]">
                  &ldquo;{item.quote}&rdquo;
                </blockquote>
                <figcaption className="mt-5 flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[13px] font-extrabold text-white">
                    {item.initials}
                  </span>
                  <div className="min-w-0">
                    <span className="block truncate font-display text-[14.5px] font-extrabold text-[var(--ink-primary)]">
                      {item.name}
                    </span>
                    <span className="block truncate text-[12.5px] font-semibold text-[var(--ink-muted)]">
                      {item.role}
                    </span>
                  </div>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>

      {/* Progress Rail + Indicator Dots */}
      <div className="mt-2 flex items-center gap-4">
        <div className="fc-cf-progress-track">
          <div ref={progressRef} className="fc-cf-progress-fill" />
        </div>
        <div className="flex items-center gap-1" role="tablist" aria-label="Choose reflection slide">
          {items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              aria-label={`Show slide ${idx + 1}: ${item.name}`}
              aria-current={idx === activeIndex ? 'true' : 'false'}
              onClick={() => goTo(idx)}
              className="fc-cf-dot-btn grid h-7 w-7 place-items-center bg-transparent cursor-pointer"
            >
              <span className="fc-cf-dot" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
