import React, { useEffect, useState } from 'react';

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

export interface ScrambleTextProps {
  text: string;
  as?: 'h1' | 'h2' | 'p' | 'span';
  delayMs?: number;
  durationMs?: number;
  className?: string;
}

export const ScrambleText: React.FC<ScrambleTextProps> = ({
  text,
  as: Tag = 'h1',
  delayMs = 0,
  durationMs = 740,
  className = '',
}) => {
  const [display, setDisplay] = useState(text);
  const [scrambling, setScrambling] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setDisplay(text);
      setScrambling(false);
      return;
    }
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof window.requestAnimationFrame !== 'function') {
      setDisplay(text);
      setScrambling(false);
      return;
    }

    let rafId = 0;
    let startTime = 0;
    let lastTick = 0;
    const frameInterval = 32;

    const renderFrame = (now: number) => {
      if (startTime === 0) {
        startTime = now;
        lastTick = now - frameInterval;
      }
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / Math.max(1, durationMs));
      if (progress >= 1) {
        setDisplay(text);
        setScrambling(false);
        return;
      }
      if (now - lastTick >= frameInterval) {
        lastTick = now;
        const locked = Math.floor(progress * text.length);
        let next = '';
        for (let i = 0; i < text.length; i += 1) {
          const ch = text.charAt(i);
          if (i < locked || !/[A-Za-z0-9]/.test(ch)) {
            next += ch;
          } else {
            next += GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length));
          }
        }
        setDisplay(next);
      }
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const timerId = window.setTimeout(() => {
      setScrambling(true);
      rafId = window.requestAnimationFrame(renderFrame);
    }, Math.max(0, delayMs));

    return () => {
      window.clearTimeout(timerId);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [text, delayMs, durationMs]);

  return (
    <Tag className={className}>
      {scrambling ? (
        <>
          <span className="sr-only">{text}</span>
          <span aria-hidden="true">{display}</span>
        </>
      ) : (
        text
      )}
    </Tag>
  );
};
