import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface LetterSwapNavItem {
  label: string;
  href: string;
}

export interface LetterSwapNavProps {
  items: readonly LetterSwapNavItem[];
  ariaLabel?: string;
  className?: string;
}

const STAGGER_MS = 25;

function shuffleDelays(length: number): number[] {
  const indices = Array.from({ length }, (_, idx) => idx);
  for (let i = indices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }
  const delays = Array.from({ length }, () => 0);
  for (let pos = 0; pos < indices.length; pos += 1) {
    delays[indices[pos]] = pos * STAGGER_MS;
  }
  return delays;
}

const SwapWordLink: React.FC<{
  item: LetterSwapNavItem;
  onActivate: (el: HTMLLIElement) => void;
  liRef: (el: HTMLLIElement | null) => void;
}> = ({ item, onActivate, liRef }) => {
  const [swapped, setSwapped] = useState(false);
  const [delays, setDelays] = useState<number[]>(() =>
    Array.from({ length: item.label.length }, (_, idx) => idx * STAGGER_MS),
  );
  const localRef = useRef<HTMLLIElement | null>(null);

  const triggerSwap = (nextState: boolean) => {
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) {
      setDelays(shuffleDelays(item.label.length));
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
        href={item.href}
        aria-label={item.label}
        className="fc-nav-link"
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
  ariaLabel = 'Primary',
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
    <nav aria-label={ariaLabel} className={className}>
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
          className={`fc-nav-capsule ${indicator.visible ? 'is-visible' : ''}`}
          style={{
            transform: `translate3d(${indicator.left.toFixed(1)}px, -50%, 0)`,
            width: `${indicator.width.toFixed(1)}px`,
          }}
        />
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
            key={item.href}
            item={item}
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
