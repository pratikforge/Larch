import React, { useEffect, useState } from 'react';

const NARROW_LOWER = 'iltrf';
const MEDIUM_LOWER = 'acenosuzvx';
const WIDE_LOWER = 'bdghkpqwy';
const NARROW_UPPER = 'ILTFJ';
const MEDIUM_UPPER = 'CEKPRSUZ';
const WIDE_UPPER = 'ABDGHMNOQVW';

function pickWidthMatchedGlyph(targetChar: string, seed: number): string {
  if (targetChar >= 'A' && targetChar <= 'Z') {
    const pool = NARROW_UPPER.includes(targetChar)
      ? NARROW_UPPER
      : WIDE_UPPER.includes(targetChar)
        ? WIDE_UPPER
        : MEDIUM_UPPER;
    return pool.charAt(seed % pool.length);
  }
  if (targetChar >= 'a' && targetChar <= 'z') {
    const pool = NARROW_LOWER.includes(targetChar)
      ? NARROW_LOWER
      : WIDE_LOWER.includes(targetChar)
        ? WIDE_LOWER
        : MEDIUM_LOWER;
    return pool.charAt(seed % pool.length);
  }
  return targetChar;
}

export interface ScrambleTextProps {
  text: string;
  as?: 'h1' | 'h2' | 'p' | 'span';
  delayMs?: number;
  durationMs?: number;
  className?: string;
}

/**
 * Refined, zero-jitter typographic settle reveal:
 * Uses width-matched character pools strictly inside a soft 3-character wave
 * ahead of an ease-out frontier so proportional headlines never jump or re-wrap.
 */
export const ScrambleText: React.FC<ScrambleTextProps> = ({
  text,
  as: Tag = 'h1',
  delayMs = 40,
  durationMs = 820,
  className = '',
}) => {
  const [phase, setPhase] = useState<{ active: boolean; progress: number; step: number }>({
    active: false,
    progress: 1,
    step: 0,
  });

  useEffect(() => {
    if (typeof window === 'undefined') {
      setPhase({ active: false, progress: 1, step: 0 });
      return;
    }
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof window.requestAnimationFrame !== 'function') {
      setPhase({ active: false, progress: 1, step: 0 });
      return;
    }

    let rafId = 0;
    let startTime = 0;
    let lastTick = 0;
    let step = 0;
    const frameInterval = 52;

    const renderFrame = (now: number) => {
      if (startTime === 0) {
        startTime = now;
        lastTick = now - frameInterval;
      }
      const raw = Math.min(1, (now - startTime) / Math.max(1, durationMs));
      const eased = 1 - Math.pow(1 - raw, 3);

      if (raw >= 1) {
        setPhase({ active: false, progress: 1, step: 0 });
        return;
      }

      if (now - lastTick >= frameInterval) {
        lastTick = now;
        step += 1;
        setPhase({ active: true, progress: eased, step });
      }
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const timerId = window.setTimeout(() => {
      setPhase({ active: true, progress: 0, step: 0 });
      rafId = window.requestAnimationFrame(renderFrame);
    }, Math.max(0, delayMs));

    return () => {
      window.clearTimeout(timerId);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [text, delayMs, durationMs]);

  if (!phase.active) {
    return <Tag className={className}>{text}</Tag>;
  }

  const frontier = phase.progress * text.length;
  const waveWidth = 3.2;

  return (
    <Tag className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {Array.from(text).map((ch, idx) => {
          const isLetter = /[A-Za-z]/.test(ch);
          if (!isLetter || idx < Math.floor(frontier)) {
            return <span key={idx}>{ch}</span>;
          }
          if (idx < frontier + waveWidth) {
            const glyph = pickWidthMatchedGlyph(ch, phase.step + idx * 3);
            return (
              <span
                key={idx}
                style={{
                  color: 'var(--brand-primary)',
                  opacity: 0.82,
                  transition: 'opacity 140ms ease',
                }}
              >
                {glyph}
              </span>
            );
          }
          return (
            <span key={idx} style={{ opacity: 0.24 }}>
              {ch}
            </span>
          );
        })}
      </span>
    </Tag>
  );
};
