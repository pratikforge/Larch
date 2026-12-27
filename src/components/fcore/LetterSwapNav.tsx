import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface LetterSwapNavItem {
  label: string;
  href: string;
  route?: string;
}

export interface LetterSwapNavProps {
  items: readonly LetterSwapNavItem[];
  onNavigate?: (path: string) => void;
  ariaLabel?: string;
  onDark?: boolean;
  className?: string;
}

const STAGGER_MS = 22;

function sequentialDelays(length: number): number[] {
  return Array.from({ length }, (_, idx) => idx * STAGGER_MS);
}

const SwapWordLink: React.FC<{
  item: LetterSwapNavItem;
  onNavigate?: (path: string) => void;
  onActivate: (el: HTMLLIElement) => void;
  liRef: (el: HTMLLIElement | null) => void;
}> = ({ item, onNavigate, onActivate, liRef }) => {
  const [swapped, setSwapped] = useState(false);
  const delays = sequentialDelays(item.label.length);
  const localRef = useRef<HTMLLIElement | null>(null);

  const triggerSwap = (nextState: boolean) => {
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) {
      setSwapped(nextState);
    }
    if (nextState && localRef.current) {
      onActivate(localRef.current);
    }
  };

  let charCursor = 0;
  const words = item.label.split(' ');

  return (
    <li
      ref={(node) => {
        localRef.current = node;
        liRef(node);
      }}
      className="fc-nav-item"
      onMouseEnter={() => triggerSwap(true)}
      onMouseLeave={() => triggerSwap(false)}
    >
      <a
        href={item.route ?? item.href}
        aria-label={item.label}
        className="fc-nav-link"
        onClick={(e) => {
          if (item.route && onNavigate) {
            e.preventDefault();
            onNavigate(item.route);
          }
        }}
        onFocus={() => triggerSwap(true)}
        onBlur={() => triggerSwap(false)}
      >
        <span className={`fc-rls-wrap ${swapped ? 'is-swapped' : ''}`} aria-hidden="true">
          {words.map((word, wIdx) => (
            <span key={`${word}-${wIdx}`} className="fc-rls-word">
              {Array.from(word).map((ch, cIdx) => {
                const delay = delays[charCursor] ?? 0;
                charCursor += 1;
                return (
                  <span
                    key={`${ch}-${cIdx}`}
                    className="fc-rls-char"
                    style={{ '--fc-delay': `${delay}ms` } as React.CSSProperties}
                  >
                    <span className="fc-rls-primary">{ch}</span>
                    <span className="fc-rls-secondary">{ch}</span>
                  </span>
                );
              })}
            </span>
          ))}
        </span>
      </a>
    </li>
  );
};

export const LetterSwapNav: React.FC<LetterSwapNavProps> = ({
  items,
  onNavigate,
  ariaLabel = 'Primary',
  onDark = false,
  className = '',
}) => {
  const ulRef = useRef<HTMLUListElement | null>(null);
  const itemRefs = useRef<Array<HTMLLIElement | null>>([]);
  const [indicator, setIndicator] = useState<{ left: number; width: number; visible: boolean }>({
    left: 0,
    width: 0,
    visible: false,
  });

  const moveIndicator = useCallback((li: HTMLLIElement | null) => {
    const ul = ulRef.current;
    if (!ul || !li) return;
    const ulRect = ul.getBoundingClientRect();
    const aEl = li.querySelector('a') ?? li;
    const aRect = aEl.getBoundingClientRect();
    if (aRect.width <= 0) return;
    setIndicator({
      left: aRect.left - ulRect.left,
      width: aRect.width,
      visible: true,
    });
  }, []);

  useEffect(() => {
    const onResize = () => {
      setIndicator((prev) => ({ ...prev, visible: false }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <nav aria-label={ariaLabel} className={`${onDark ? 'fc-nav--on-dark' : ''} ${className}`.trim()}>
      <ul
        ref={ulRef}
        className="fc-nav-list"
        onMouseLeave={() => setIndicator((prev) => ({ ...prev, visible: false }))}
        onBlur={(ev) => {
          if (!ulRef.current?.contains(ev.relatedTarget as Node | null)) {
            setIndicator((prev) => ({ ...prev, visible: false }));
          }
        }}
      >
        <span
          aria-hidden="true"
          className={`fc-nav-underline ${indicator.visible ? 'is-visible' : ''}`}
          style={{
            transform: `translate3d(${(indicator.left + 10).toFixed(1)}px, 0, 0)`,
            width: `${Math.max(18, indicator.width - 20).toFixed(1)}px`,
          }}
        />
        {items.map((item, idx) => (
          <SwapWordLink
            key={item.route ?? item.href}
            item={item}
            onNavigate={onNavigate}
            onActivate={moveIndicator}
            liRef={(el) => {
              itemRefs.current[idx] = el;
            }}
          />
        ))}
      </ul>
    </nav>
  );
};
