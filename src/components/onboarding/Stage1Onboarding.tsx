import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Fingerprint } from 'lucide-react';
import type { SupportedLanguageCode } from '../../contracts/types';
import { getCopy, normalizeLanguageCode } from '../../lib/i18n';
import { triggerHaptic } from '../../lib/nativeBridge';
import { LarchLogo } from '../common/LarchLogo';
import { FlowButton, ScrambleText } from '../fcore';

const ONBOARDING_CARDS = [
  {
    src: '/images/editorial/track-stillness.jpg',
    alt: 'Calm focus between sets on track',
    rotate: '-11deg',
    translateX: '-44px',
    translateY: '14px',
    zIndex: 1,
  },
  {
    src: '/images/editorial/sprint-momentum.jpg',
    alt: 'Athlete in steady motion across dark lanes',
    rotate: '0deg',
    translateX: '0px',
    translateY: '0px',
    zIndex: 3,
  },
  {
    src: '/images/editorial/barbell-chiaroscuro.jpg',
    alt: 'Quiet strength over a steel barbell',
    rotate: '11deg',
    translateX: '44px',
    translateY: '16px',
    zIndex: 2,
  },
] as const;

export interface Stage1OnboardingProps {
  onComplete: (name: string, rhythm: 2 | 3 | 4 | 5) => void | Promise<void>;
  onLoadDemo: () => void | Promise<void>;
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
}) => {
  const activeLanguage = normalizeLanguageCode(languageCode);
  const copy = getCopy(activeLanguage);
  const [activeCardIdx, setActiveCardIdx] = useState(1);

  const [step, setStep] = useState<Step>(1);
  const [name, setName] = useState('');
  const [rhythm, setRhythm] = useState<2 | 3 | 4 | 5 | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);
  const submittingRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleGuardedLoadDemo = () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmittingAction(true);
    try {
      void Promise.resolve(onLoadDemo())
        .catch(() => {
          // Unlock below so the user can retry if async load fails
        })
        .finally(() => {
          submittingRef.current = false;
          if (isMountedRef.current) {
            setSubmittingAction(false);
          }
        });
    } catch {
      submittingRef.current = false;
      if (isMountedRef.current) {
        setSubmittingAction(false);
      }
    }
  };

  const handleGuardedComplete = () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmittingAction(true);
    try {
      void Promise.resolve(onComplete(trimmedName || 'Friend', rhythm ?? 3))
        .catch(() => {
          // Unlock below so the user can retry if async save fails
        })
        .finally(() => {
          submittingRef.current = false;
          if (isMountedRef.current) {
            setSubmittingAction(false);
          }
        });
    } catch {
      submittingRef.current = false;
      if (isMountedRef.current) {
        setSubmittingAction(false);
      }
    }
  };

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

  // SCREEN 1.1: Fanned Playing-Card Editorial Welcome + Crisp Copy Below
  if (step === 1) {
    return (
      <section className="flex flex-1 flex-col justify-between overflow-hidden bg-[var(--bg-canvas)] px-6 pt-7 pb-7 text-[var(--ink-primary)]">
        {/* Top Brand Anchor (clean, no duplicate language picker) */}
        <div className="flex items-center justify-between">
          <LarchLogo size={28} showWordmark />
          <span className="font-mono text-[10.5px] font-bold tracking-[0.18em] text-[var(--brand-primary)] uppercase">
            Start · Log · Share
          </span>
        </div>

        {/* Fanned Playing-Card Photo Stack */}
        <div className="my-auto flex flex-col items-center py-4">
          <div
            aria-label="Training moments"
            className="relative flex h-[238px] w-full items-center justify-center"
          >
            {ONBOARDING_CARDS.map((card, idx) => {
              const isFront = activeCardIdx === idx;
              return (
                <button
                  key={card.src}
                  type="button"
                  onClick={() => setActiveCardIdx(idx)}
                  aria-label={card.alt}
                  className="absolute h-[206px] w-[144px] overflow-hidden rounded-[20px] border-2 bg-[#141210] shadow-[0_18px_40px_rgba(0,0,0,0.28)] transition-all duration-300 ease-out cursor-pointer"
                  style={{
                    borderColor: isFront ? 'var(--brand-primary)' : 'rgba(255,255,255,0.16)',
                    zIndex: isFront ? 10 : card.zIndex,
                    transform: isFront
                      ? `translate(${card.translateX}, -6px) rotate(${card.rotate}) scale(1.04)`
                      : `translate(${card.translateX}, ${card.translateY}) rotate(${card.rotate}) scale(0.96)`,
                  }}
                >
                  <img
                    src={card.src}
                    alt={card.alt}
                    className="h-full w-full object-cover object-center"
                  />
                </button>
              );
            })}
          </div>

          {/* Crisp Copy Below Cards */}
          <div className="mt-5 flex flex-col items-center text-center">
            <ScrambleText
              as="h1"
              text={copy.welcomeHeadline}
              className="font-condensed text-[42px] leading-[0.95] tracking-[-0.01em] text-[var(--ink-primary)]"
            />
            <p className="mt-2.5 max-w-[270px] text-[14.5px] leading-[1.5] font-medium text-[var(--ink-muted)]">
              Start messy. Start now. {copy.welcomeSub}
            </p>
          </div>
        </div>

        {/* Bottom CTAs */}
        <div className="flex flex-col gap-2.5">
          <FlowButton
            variant="primary"
            fullWidth
            onClick={() => setStep(2)}
            className="min-h-[54px] text-[15.5px]"
          >
            {copy.beginCta}
          </FlowButton>

          <button
            type="button"
            disabled={submittingAction}
            onClick={handleGuardedLoadDemo}
            className="larch-flow-btn flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-5 text-[14px] font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)] disabled:opacity-60"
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
            <div className="h-1.5 flex-1 overflow-hidden rounded-xs bg-[var(--bg-surface)]">
              <div
                className="h-full rounded-xs transition-all duration-300"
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
            className="larch-flow-btn flex min-h-[56px] w-full items-center justify-center rounded-xl px-6 text-[16px] font-bold transition-colors"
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
          className="pointer-events-none absolute top-1/2 left-1/2 z-0 aspect-square rounded-full"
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
          <div className="h-1.5 flex-1 overflow-hidden rounded-xs bg-[var(--bg-surface)]">
            <div
              className="h-full rounded-xs"
              style={{ width: '85%', backgroundColor: 'var(--brand-primary)' }}
            />
          </div>
        </div>

        {/* Crisp, Bold, Fill-Free Pledge Statement */}
        <div className="relative z-10 mt-8 px-1">
          <p
            className="font-mono text-[11px] font-bold tracking-[0.18em] uppercase"
            style={{ color: isWaveDark ? '#F59E0B' : 'var(--brand-primary)' }}
          >
            Your Promise
          </p>
          <h1
            className="font-condensed mt-2 text-[34px] leading-[1.02] tracking-[-0.01em] transition-colors duration-200"
            style={{ color: isWaveDark ? '#FFFFFF' : 'var(--ink-primary)' }}
          >
            We show up {selectedRhythm} days a week.
            <span
              className="mt-1.5 block font-display text-[17px] leading-[1.35] font-bold tracking-[-0.01em]"
              style={{ color: isWaveDark ? 'rgba(255,255,255,0.78)' : 'var(--ink-muted)' }}
            >
              No noise, no timers, just honest work.
            </span>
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
            className="flex min-h-[44px] items-center justify-center rounded-lg px-5 text-[14px] font-bold underline-offset-4 hover:underline"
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
          style={{ backgroundColor: 'rgba(255,255,255,0.14)' }}
        >
          <Check size={28} strokeWidth={2.4} color="#FFFFFF" />
        </span>

        <h1 className="font-display text-[34px] leading-[1.12] font-extrabold tracking-[-0.03em] text-white">
          {copy.startsSimplePrefix}, {trimmedName || 'friend'}.
        </h1>
        <p className="mt-3 max-w-[280px] text-[16px] leading-[1.45] font-medium text-white/80">
          We&apos;re right beside you from checkpoint one.
        </p>
      </div>

      <div className="relative z-10">
        <FlowButton
          variant="outline"
          fullWidth
          disabled={submittingAction}
          onClick={handleGuardedComplete}
          className="min-h-[56px] border-white bg-white text-[16px] text-[#1A1918]"
        >
          See My Path
        </FlowButton>
      </div>
    </section>
  );
};
