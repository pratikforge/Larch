import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Fingerprint, Sparkles } from 'lucide-react';
import type { SupportedLanguageCode } from '../../contracts/types';
import { LANGUAGE_OPTIONS, getCopy, normalizeLanguageCode } from '../../lib/i18n';
import { triggerHaptic } from '../../lib/nativeBridge';
import { LarchLogo } from '../common/LarchLogo';

export interface Stage1OnboardingProps {
  onComplete: (name: string, rhythm: 2 | 3 | 4 | 5) => void;
  onLoadDemo: () => void;
  languageCode?: SupportedLanguageCode;
  onSelectLanguage?: (code: SupportedLanguageCode) => void;
}

type Step = 1 | 2 | 3 | 4;

const RHYTHM_OPTIONS: Array<{ value: 2 | 3 | 4 | 5; title: string; caption: string }> = [
  { value: 2, title: '2 days', caption: 'Steady start' },
  { value: 3, title: '3 days', caption: 'Balanced flow' },
  { value: 4, title: '4 days', caption: 'Strong rhythm' },
  { value: 5, title: '5+ days', caption: 'Locked in' },
];

const HOLD_DURATION_MS = 2400;
const CONFETTI_COLORS = ['#F0900C', '#E44830', '#24CC6C', '#18B490', '#3090D8', '#FCC000'];

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vr: number;
  isCircle: boolean;
}

export const Stage1Onboarding: React.FC<Stage1OnboardingProps> = ({
  onComplete,
  onLoadDemo,
  languageCode,
  onSelectLanguage,
}) => {
  const [localLanguage, setLocalLanguage] = useState<SupportedLanguageCode>(() =>
    normalizeLanguageCode(languageCode),
  );
  const activeLanguage = languageCode ? normalizeLanguageCode(languageCode) : localLanguage;
  const copy = getCopy(activeLanguage);

  const handleLanguagePick = (code: SupportedLanguageCode) => {
    setLocalLanguage(code);
    onSelectLanguage?.(code);
  };

  const [step, setStep] = useState<Step>(1);
  const [name, setName] = useState('');
  const [rhythm, setRhythm] = useState<2 | 3 | 4 | 5 | null>(null);

  // Press-and-hold state (Screen 1.3)
  const [isHolding, setIsHolding] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [holdCancelled, setHoldCancelled] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const milestonePulseRef = useRef<{ mid: boolean; near: boolean }>({
    mid: false,
    near: false,
  });

  // Confetti canvas ref (Screen 1.4)
  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const trimmedName = name.trim();
  const canContinueStep2 = trimmedName.length >= 1 && rhythm !== null;

  const stopHoldLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const completeHold = useCallback(() => {
    stopHoldLoop();
    setIsHolding(false);
    setHoldProgress(1);
    setHoldCancelled(false);
    void triggerHaptic('heavy');
    setStep(4);
  }, [stopHoldLoop]);

  const startHold = useCallback(() => {
    if (step !== 3) return;
    setHoldCancelled(false);
    setIsHolding(true);
    startTimeRef.current = performance.now();
    milestonePulseRef.current = { mid: false, near: false };
    void triggerHaptic('light');

    const tick = (now: number) => {
      const elapsed = now - startTimeRef.current;
      const ratio = Math.min(1, elapsed / HOLD_DURATION_MS);
      setHoldProgress(ratio);

      if (elapsed >= 800 && !milestonePulseRef.current.mid) {
        milestonePulseRef.current.mid = true;
        void triggerHaptic('light');
      }
      if (elapsed >= 1700 && !milestonePulseRef.current.near) {
        milestonePulseRef.current.near = true;
        void triggerHaptic('medium');
      }

      if (ratio >= 1) {
        completeHold();
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [step, completeHold]);

  const cancelHold = useCallback(() => {
    if (!isHolding) return;
    stopHoldLoop();
    setIsHolding(false);
    if (holdProgress < 1) {
      setHoldProgress(0);
      setHoldCancelled(true);
    }
  }, [isHolding, holdProgress, stopHoldLoop]);

  useEffect(() => {
    return () => stopHoldLoop();
  }, [stopHoldLoop]);

  // 6-color confetti burst on Screen 1.4
  useEffect(() => {
    if (step !== 4 || prefersReducedMotion()) return;
    const canvas = confettiCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth || 390;
    const height = canvas.clientHeight || 844;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const originX = width / 2;
    const originY = height * 0.44;
    const particles: ConfettiParticle[] = Array.from({ length: 110 }, (_, idx) => {
      const angle = (Math.PI * 2 * idx) / 110 + (Math.random() - 0.5) * 0.4;
      const speed = 3.2 + Math.random() * 8.4;
      return {
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3.6,
        size: 5 + Math.random() * 5,
        color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.22,
        isCircle: idx % 3 === 0,
      };
    });

    const startedAt = performance.now();
    let frameId = 0;

    const renderFrame = (now: number) => {
      const elapsed = now - startedAt;
      ctx.clearRect(0, 0, width, height);

      if (elapsed > 2400) {
        return;
      }

      const alpha = elapsed > 1800 ? Math.max(0, 1 - (elapsed - 1800) / 600) : 1;
      ctx.globalAlpha = alpha;

      for (const p of particles) {
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.18;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vr;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        if (p.isCircle) {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.48, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.7);
        }
        ctx.restore();
      }

      frameId = requestAnimationFrame(renderFrame);
    };

    frameId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(frameId);
  }, [step]);

  // Coaching microcopy for Screen 1.3
  const holdCueText = (() => {
    if (isHolding) {
      if (holdProgress < 0.33) return 'Hold steady...';
      if (holdProgress < 0.71) return 'Keep holding...';
      return 'Almost there...';
    }
    if (holdCancelled) {
      return 'Take your time. Hold until the ring closes.';
    }
    return 'Press and hold for 2 seconds';
  })();

  const ringRadius = 68;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - holdProgress);

  // SCREEN 1.1: Seasonal Light Welcome
  if (step === 1) {
    return (
      <section className="relative flex flex-1 flex-col justify-between overflow-hidden bg-[var(--bg-canvas)] px-6 pt-8 pb-7">
        {/* Subtle seasonal botanical line art */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute -top-6 -right-8 h-64 w-64"
          style={{ opacity: 0.16, color: 'var(--brand-primary)' }}
          viewBox="0 0 220 220"
          fill="none"
        >
          <path
            d="M190 12C152 46 130 92 122 154"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M150 62C126 58 106 68 92 84"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M138 96C162 90 184 96 202 110"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M130 124C104 122 84 132 68 148"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="92" cy="84" r="3" fill="currentColor" />
          <circle cx="202" cy="110" r="3" fill="currentColor" />
          <circle cx="68" cy="148" r="3" fill="currentColor" />
          <circle cx="174" cy="40" r="2.2" fill="currentColor" />
          <circle cx="152" cy="156" r="2.2" fill="currentColor" />
        </svg>

        {/* Top Brand Anchor */}
        <div className="relative z-10 flex items-center justify-between">
          <LarchLogo size={32} showWordmark />
          <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 py-1 text-[12px] font-semibold text-[var(--ink-muted)]">
            Winter Edition
          </span>
        </div>

        {/* Language Strip (10 Indian languages + English) */}
        <div className="relative z-10 mt-4">
          <p className="mb-1.5 text-[11px] font-bold tracking-[0.02em] text-[var(--ink-muted)]">
            {copy.languageLabel} · 10 Indian languages + English
          </p>
          <div
            role="group"
            aria-label="Choose language"
            className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-1"
          >
            {LANGUAGE_OPTIONS.map((option) => {
              const selected = activeLanguage === option.code;
              return (
                <button
                  key={option.code}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleLanguagePick(option.code)}
                  className="larch-flow-btn flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-bold transition-colors"
                  style={{
                    backgroundColor: selected
                      ? 'var(--brand-primary)'
                      : 'var(--bg-surface-alt)',
                    color: selected
                      ? 'var(--brand-primary-ink)'
                      : 'var(--ink-primary)',
                    borderColor: selected ? 'var(--brand-primary)' : 'var(--border-subtle)',
                  }}
                >
                  <span>{option.nativeLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center Hero Message */}
        <div className="relative z-10 my-auto flex flex-col items-start py-6">
          <div
            className="mb-5 flex h-16 w-16 items-center justify-center rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]"
            style={{ boxShadow: 'var(--shadow-card)' }}
          >
            <LarchLogo size={38} showWordmark={false} />
          </div>

          <h1 className="font-display text-[32px] leading-[1.12] font-extrabold tracking-[-0.03em] text-[var(--ink-primary)]">
            {copy.welcomeHeadline}
          </h1>
          <p className="mt-3 max-w-[280px] text-[16px] leading-[1.45] font-medium text-[var(--ink-muted)]">
            {copy.welcomeSub}
          </p>
        </div>

        {/* Bottom CTAs */}
        <div className="relative z-10 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => setStep(2)}
            className="larch-flow-btn flex min-h-[56px] w-full items-center justify-center rounded-full bg-[var(--brand-primary)] px-6 text-[16px] font-bold tracking-[-0.01em] text-[var(--brand-primary-ink)]"
          >
            {copy.beginCta}
          </button>

          <button
            type="button"
            onClick={onLoadDemo}
            className="larch-flow-btn flex min-h-[44px] w-full items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 text-[14px] font-bold text-[var(--ink-muted)]"
          >
            {copy.previewDemoCta}
          </button>
        </div>
      </section>
    );
  }

  // SCREEN 1.2: Name + Weekly Rhythm
  if (step === 2) {
    return (
      <section className="flex flex-1 flex-col justify-between bg-[var(--bg-canvas)] px-6 pt-5 pb-7">
        <div>
          {/* Header: Back + Progress Bar (50%) */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Go back"
              onClick={() => setStep(1)}
              className="larch-flow-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--ink-primary)]"
            >
              <ArrowLeft size={20} strokeWidth={2.2} />
            </button>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-surface)]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: '50%', backgroundColor: 'var(--brand-primary)' }}
              />
            </div>
          </div>

          <h1 className="mt-7 font-display text-[28px] leading-[1.18] font-bold tracking-[-0.025em] text-[var(--ink-primary)]">
            Let&apos;s start with you.
          </h1>

          {/* Name Input */}
          <div className="mt-6">
            <label
              htmlFor="larch-onboarding-name"
              className="block text-[15px] font-bold text-[var(--ink-primary)]"
            >
              What should we call you?
            </label>
            <input
              id="larch-onboarding-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value.slice(0, 24))}
              placeholder="Your first name or nickname"
              maxLength={24}
              autoComplete="given-name"
              className="mt-2.5 h-14 w-full rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 text-[16px] font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/60 focus:border-[var(--brand-primary)]"
            />
          </div>

          {/* Weekly Rhythm Cards */}
          <div className="mt-7">
            <p className="text-[15px] font-bold text-[var(--ink-primary)]">
              How many days feel right for us each week?
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Weekly rhythm">
              {RHYTHM_OPTIONS.map((option) => {
                const selected = rhythm === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setRhythm(option.value);
                      void triggerHaptic('light');
                    }}
                    className="larch-flow-btn flex min-h-[76px] flex-col items-start justify-between rounded-[16px] border p-3.5 text-left transition-colors"
                    style={{
                      backgroundColor: selected
                        ? 'var(--brand-primary-soft)'
                        : 'var(--bg-surface-alt)',
                      borderColor: selected ? 'var(--brand-primary)' : 'var(--border-subtle)',
                      borderWidth: selected ? '2px' : '1px',
                    }}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="font-display text-[17px] font-bold text-[var(--ink-primary)]">
                        {option.title}
                      </span>
                      {selected && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[var(--brand-primary-ink)]">
                          <Check size={13} strokeWidth={2.8} />
                        </span>
                      )}
                    </div>
                    <span className="text-[13px] font-semibold text-[var(--ink-muted)]">
                      {option.caption}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky Bottom Continue */}
        <div className="pt-6">
          <button
            type="button"
            disabled={!canContinueStep2}
            aria-disabled={!canContinueStep2}
            onClick={() => {
              if (canContinueStep2) setStep(3);
            }}
            className="larch-flow-btn flex min-h-[56px] w-full items-center justify-center rounded-full px-6 text-[16px] font-bold transition-colors"
            style={{
              backgroundColor: canContinueStep2
                ? 'var(--brand-primary)'
                : 'var(--cta-disabled-bg)',
              color: canContinueStep2
                ? 'var(--brand-primary-ink)'
                : 'var(--cta-disabled-ink)',
            }}
          >
            Continue
          </button>
        </div>
      </section>
    );
  }

  // SCREEN 1.3: 1-to-1 Press-and-Hold Commitment Ritual
  if (step === 3) {
    const selectedRhythm = rhythm ?? 3;
    const isWaveDark = holdProgress > 0.28;

    return (
      <section className="relative flex flex-1 flex-col justify-between overflow-hidden bg-[var(--bg-canvas)] px-6 pt-5 pb-7">
        {/* Expanding Radial Wave Layer anchored at center hold button */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 z-0 rounded-full"
          style={{
            width: '220vmax',
            height: '220vmax',
            backgroundColor: 'var(--hold-wave-bg)',
            transform: `translate(-50%, -50%) scale(${holdProgress})`,
            transition: isHolding ? 'none' : 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1)',
            willChange: 'transform',
          }}
        />

        {/* Header */}
        <div
          className="relative z-10 flex items-center gap-3 transition-opacity duration-200"
          style={{ opacity: isHolding ? 0.15 : 1 }}
        >
          <button
            type="button"
            aria-label="Go back"
            onClick={() => setStep(2)}
            className="larch-flow-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--ink-primary)]"
          >
            <ArrowLeft size={20} strokeWidth={2.2} />
          </button>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-surface)]">
            <div
              className="h-full rounded-full"
              style={{ width: '85%', backgroundColor: 'var(--brand-primary)' }}
            />
          </div>
        </div>

        {/* Pledge Card */}
        <div
          className="relative z-10 mt-6 rounded-[20px] border p-5 transition-colors duration-200"
          style={{
            backgroundColor: isWaveDark ? 'rgba(255,255,255,0.08)' : 'var(--bg-surface)',
            borderColor: isWaveDark ? 'rgba(255,255,255,0.16)' : 'var(--border-subtle)',
          }}
        >
          <h1
            className="font-display text-[19px] leading-[1.35] font-bold tracking-[-0.02em]"
            style={{ color: isWaveDark ? '#FFFFFF' : 'var(--ink-primary)' }}
          >
            We show up {selectedRhythm} days a week. No noise, no timers, just honest work.
          </h1>
        </div>

        {/* Central 124px Hold Button + 148px SVG Ring */}
        <div className="relative z-10 my-auto flex flex-col items-center py-6">
          <div className="relative flex h-[148px] w-[148px] items-center justify-center">
            <svg
              width="148"
              height="148"
              viewBox="0 0 148 148"
              className="pointer-events-none absolute inset-0 -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="74"
                cy="74"
                r={ringRadius}
                fill="none"
                stroke={isWaveDark ? 'rgba(255,255,255,0.22)' : 'var(--border-subtle)'}
                strokeWidth="5"
              />
              <circle
                cx="74"
                cy="74"
                r={ringRadius}
                fill="none"
                stroke={isWaveDark ? '#FFFFFF' : 'var(--brand-primary)'}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>

            <button
              type="button"
              aria-label={`${copy.holdBreatheBegin} Press and hold for 2 seconds.`}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture?.(event.pointerId);
                startHold();
              }}
              onPointerUp={cancelHold}
              onPointerCancel={cancelHold}
              onKeyDown={(event) => {
                if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
                  event.preventDefault();
                  startHold();
                }
              }}
              onKeyUp={(event) => {
                if (event.key === ' ' || event.key === 'Enter') {
                  event.preventDefault();
                  cancelHold();
                }
              }}
              className="flex h-[124px] w-[124px] select-none flex-col items-center justify-center rounded-full text-center transition-transform duration-150"
              style={{
                backgroundColor: 'var(--brand-primary)',
                color: 'var(--brand-primary-ink)',
                transform: isHolding ? 'scale(0.95)' : 'scale(1)',
                touchAction: 'none',
                boxShadow: '0 10px 28px rgba(26, 25, 24, 0.16)',
              }}
            >
              <Fingerprint size={36} strokeWidth={1.9} />
            </button>
          </div>

          <p
            className="mt-5 font-display text-[20px] font-bold tracking-[-0.02em]"
            style={{ color: isWaveDark ? '#FFFFFF' : 'var(--ink-primary)' }}
          >
            {copy.holdBreatheBegin}
          </p>

          <p
            aria-live="polite"
            className="mt-1.5 min-h-[22px] text-center text-[14px] font-semibold"
            style={{ color: isWaveDark ? 'rgba(255,255,255,0.82)' : 'var(--ink-muted)' }}
          >
            {holdCueText}
          </p>
        </div>

        {/* Accessible 1-tap fallback for keyboard / reduced-motion users */}
        <div className="relative z-10 flex justify-center">
          <button
            type="button"
            onClick={completeHold}
            className="flex min-h-[44px] items-center justify-center rounded-full px-5 text-[14px] font-bold underline-offset-4 hover:underline"
            style={{ color: isWaveDark ? 'rgba(255,255,255,0.85)' : 'var(--ink-muted)' }}
          >
            Confirm quietly
          </button>
        </div>
      </section>
    );
  }

  // SCREEN 1.4: Instant Gratification Confetti + Personal Name Reveal
  return (
    <section
      className="relative flex flex-1 flex-col justify-between overflow-hidden px-6 pt-12 pb-8"
      style={{ backgroundColor: 'var(--hold-wave-bg)', color: '#FFFFFF' }}
    >
      <canvas
        ref={confettiCanvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 h-full w-full"
      />

      <div className="relative z-10 flex items-center justify-center">
        <LarchLogo size={30} showWordmark inverted />
      </div>

      <div className="relative z-10 my-auto flex flex-col items-center text-center">
        <span
          className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-full"
          style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}
        >
          <Sparkles size={28} strokeWidth={2} color="#FFFFFF" />
        </span>

        <h1 className="font-display text-[34px] leading-[1.12] font-extrabold tracking-[-0.03em] text-white">
          {copy.startsSimplePrefix}, {trimmedName || 'friend'}.
        </h1>
        <p className="mt-3 max-w-[280px] text-[16px] leading-[1.45] font-medium text-white/80">
          We&apos;re right beside you from checkpoint one.
        </p>
      </div>

      <div className="relative z-10">
        <button
          type="button"
          onClick={() => onComplete(trimmedName || 'Friend', rhythm ?? 3)}
          className="larch-flow-btn flex min-h-[56px] w-full items-center justify-center rounded-full bg-white px-6 text-[16px] font-bold text-[#1A1918]"
        >
          See My Path
        </button>
      </div>
    </section>
  );
};
