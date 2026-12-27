import React, { useEffect, useState } from 'react';
import { Calendar, Check, Flag, Mic, User } from 'lucide-react';
import type { EventPrepJourney, SupportedLanguageCode, UserProfile } from '../../contracts/types';
import { LANGUAGE_OPTIONS, normalizeLanguageCode } from '../../lib/i18n';
import { ModalShell } from '../common/ModalShell';

export interface Stage2PersonalizeSheetProps {
  profile: UserProfile;
  onClose: () => void;
  onSave: (updates: Partial<UserProfile>) => void;
}

const SPLIT_OPTIONS = [
  'Upper / Lower',
  'Push / Pull / Legs',
  'Full Body',
  'HYROX Hybrid',
  'My Own Flow',
] as const;

const EVENT_PRESETS: Array<{ name: string; daysAhead: number; targetSessions: number }> = [
  { name: 'HYROX Mumbai Prep', daysAhead: 42, targetSessions: 20 },
  { name: '12-Week Strength Block', daysAhead: 84, targetSessions: 36 },
  { name: 'First Pull-Up', daysAhead: 60, targetSessions: 24 },
];

const LOADER_STEPS = [
  'Personalizing just for you...',
  'Mapping your checkpoints...',
  'Tuning your voice partner...',
] as const;

function addDaysISO(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export const Stage2PersonalizeSheet: React.FC<Stage2PersonalizeSheetProps> = ({
  profile,
  onClose,
  onSave,
}) => {
  const [draftHandle, setDraftHandle] = useState<string>(
    profile.handle ?? `@${profile.name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'lifter'}`,
  );
  const [draftCity, setDraftCity] = useState<string>(profile.city ?? '');
  const [draftBio, setDraftBio] = useState<string>(profile.bio ?? '');
  const [selectedSplit, setSelectedSplit] = useState<string>(
    profile.preferredSplit ?? 'Upper / Lower',
  );
  const [selectedLang, setSelectedLang] = useState<SupportedLanguageCode>(() =>
    normalizeLanguageCode(profile.voiceLanguage),
  );
  const [eventEnabled, setEventEnabled] = useState<boolean>(Boolean(profile.activeEventPrep));
  const [eventName, setEventName] = useState<string>(
    profile.activeEventPrep?.name ?? 'HYROX Mumbai Prep',
  );
  const [eventDateISO, setEventDateISO] = useState<string>(
    profile.activeEventPrep?.targetDateISO ?? addDaysISO(42),
  );
  const [eventTargetSessions, setEventTargetSessions] = useState<number>(
    profile.activeEventPrep?.targetSessions ?? 20,
  );

  // Step 2: Labor-illusion animated reveal
  const [isPersonalizing, setIsPersonalizing] = useState(false);
  const [progressPct, setProgressPct] = useState(0);

  useEffect(() => {
    if (!isPersonalizing) return;

    const finishPersonalize = () => {
      const activeEventPrep: EventPrepJourney | undefined =
        eventEnabled && eventName.trim().length > 0
          ? {
              id: profile.activeEventPrep?.id ?? `event-${Date.now()}`,
              name: eventName.trim().slice(0, 40),
              targetDateISO: eventDateISO || addDaysISO(42),
              completedSessions: profile.activeEventPrep?.completedSessions ?? 0,
              targetSessions: eventTargetSessions,
            }
          : undefined;

      const rawHandle = draftHandle.trim().replace(/\s+/g, '').slice(0, 24);
      const cleanHandle = rawHandle
        ? rawHandle.startsWith('@')
          ? rawHandle
          : `@${rawHandle}`
        : undefined;

      onSave({
        handle: cleanHandle,
        city: draftCity.trim().slice(0, 40) || undefined,
        bio: draftBio.trim().slice(0, 140) || undefined,
        preferredSplit: selectedSplit,
        voiceLanguage: selectedLang,
        activeEventPrep,
        stage2Completed: true,
      });
      onClose();
    };

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      setProgressPct(100);
      const timerId = window.setTimeout(finishPersonalize, 150);
      return () => window.clearTimeout(timerId);
    }

    const totalMs = 2200;
    const startedAt = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - startedAt;
      const pct = Math.min(100, Math.round((elapsed / totalMs) * 100));
      setProgressPct(pct);

      if (elapsed >= totalMs) {
        finishPersonalize();
        return;
      }

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [
    isPersonalizing,
    eventEnabled,
    eventName,
    eventDateISO,
    eventTargetSessions,
    profile.activeEventPrep,
    selectedSplit,
    selectedLang,
    draftHandle,
    draftCity,
    draftBio,
    onSave,
    onClose,
  ]);

  if (isPersonalizing) {
    const activeIndex = progressPct < 34 ? 0 : progressPct < 70 ? 1 : 2;
    return (
      <ModalShell
        title="Setting up your path"
        subtitle="Tailoring checkpoints and voice"
        onClose={() => {
          // Allow graceful cancel if user taps close
          setIsPersonalizing(false);
        }}
        variant="sheet"
      >
        <div className="flex flex-col items-center py-6 text-center" aria-live="polite">
          <p className="num-tabular font-display text-[44px] leading-none font-extrabold tracking-[-0.03em] text-[var(--brand-primary)]">
            {progressPct}%
          </p>

          <div className="mt-5 h-2.5 w-full overflow-hidden rounded-xs bg-[var(--bg-surface)]">
            <div
              className="h-full rounded-xs transition-all duration-100"
              style={{
                width: `${progressPct}%`,
                background:
                  'linear-gradient(90deg, var(--brand-primary) 0%, var(--brand-accent) 100%)',
              }}
            />
          </div>

          <ul className="mt-7 flex w-full flex-col gap-3 text-left">
            {LOADER_STEPS.map((label, idx) => {
              const done = idx < activeIndex || progressPct >= 100;
              const current = idx === activeIndex && progressPct < 100;
              return (
                <li
                  key={label}
                  className="flex items-center gap-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 py-3"
                >
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
                    style={{
                      backgroundColor: done
                        ? 'var(--state-success-bg)'
                        : current
                          ? 'var(--brand-primary-soft)'
                          : 'var(--bg-surface)',
                      color: done
                        ? 'var(--state-success-ink)'
                        : current
                          ? 'var(--brand-primary)'
                          : 'var(--ink-muted)',
                    }}
                  >
                    <Check size={14} strokeWidth={2.6} />
                  </span>
                  <span
                    className="text-[14px] font-bold"
                    style={{
                      color:
                        done || current ? 'var(--ink-primary)' : 'var(--ink-muted)',
                    }}
                  >
                    {label}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </ModalShell>
    );
  }

  return (
    <ModalShell
      title="Complete Your Profile"
      subtitle="Let's know YOU better · identity, split, voice, and event prep"
      onClose={onClose}
      variant="sheet"
    >
      <div className="flex flex-col gap-5 pb-2">
        {/* Profile Identity Fields */}
        <div className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4">
          <div className="flex items-center gap-2">
            <User size={15} className="text-[var(--brand-primary)]" />
            <p className="text-[14px] font-bold text-[var(--ink-primary)]">
              Your Connect Identity
            </p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px] font-bold text-[var(--ink-muted)]">Username</span>
              <input
                type="text"
                value={draftHandle}
                onChange={(e) => setDraftHandle(e.target.value.slice(0, 24))}
                maxLength={24}
                placeholder="@yourname"
                className="h-11 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13.5px] font-semibold text-[var(--ink-primary)]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px] font-bold text-[var(--ink-muted)]">City / Gym</span>
              <input
                type="text"
                value={draftCity}
                onChange={(e) => setDraftCity(e.target.value.slice(0, 40))}
                maxLength={40}
                placeholder="e.g. Mumbai"
                className="h-11 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13.5px] font-semibold text-[var(--ink-primary)]"
              />
            </label>
          </div>
          <label className="mt-2.5 flex flex-col gap-1">
            <span className="text-[11.5px] font-bold text-[var(--ink-muted)]">Short Bio</span>
            <input
              type="text"
              value={draftBio}
              onChange={(e) => setDraftBio(e.target.value.slice(0, 140))}
              maxLength={140}
              placeholder="What are you training toward?"
              className="h-11 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13.5px] font-semibold text-[var(--ink-primary)]"
            />
          </label>
        </div>

        {/* Preferred Split */}
        <div>
          <p className="text-[14px] font-bold text-[var(--ink-primary)]">
            How do we usually structure our training?
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {SPLIT_OPTIONS.map((split) => {
              const active = selectedSplit === split;
              return (
                <button
                  key={split}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedSplit(split)}
                  className="larch-flow-btn min-h-[42px] rounded-lg border px-3.5 text-[13px] font-bold"
                  style={{
                    backgroundColor: active
                      ? 'var(--brand-primary)'
                      : 'var(--bg-surface-alt)',
                    color: active
                      ? 'var(--brand-primary-ink)'
                      : 'var(--ink-primary)',
                    borderColor: active ? 'var(--brand-primary)' : 'var(--border-subtle)',
                  }}
                >
                  {split}
                </button>
              );
            })}
          </div>
        </div>

        {/* Voice Partner Language (Clean Select Dropdown List) */}
        <div className="flex items-center justify-between gap-3 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 py-3">
          <div className="flex items-center gap-2">
            <Mic size={16} className="shrink-0 text-[var(--brand-primary)]" />
            <label
              htmlFor="stage2-voice-lang"
              className="text-[14px] font-bold text-[var(--ink-primary)]"
            >
              Voice Partner Language
            </label>
          </div>
          <select
            id="stage2-voice-lang"
            aria-label="Voice Partner Language"
            value={selectedLang}
            onChange={(e) => setSelectedLang(e.target.value as SupportedLanguageCode)}
            className="min-h-[42px] max-w-[180px] cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13px] font-bold text-[var(--ink-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
          >
            {LANGUAGE_OPTIONS.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.code === 'en-IN'
                  ? lang.englishLabel
                  : `${lang.nativeLabel} · ${lang.englishLabel}`}
              </option>
            ))}
          </select>
        </div>

        {/* Optional Event Prep Journey */}
        <div className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Flag size={16} className="text-[var(--brand-accent)]" />
              <span className="text-[14px] font-bold text-[var(--ink-primary)]">
                Event Prep Journey (Optional)
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={eventEnabled}
              aria-label="Toggle Event Prep Journey"
              onClick={() => setEventEnabled((prev) => !prev)}
              className="flex min-h-[44px] min-w-[56px] items-center justify-center"
            >
              <span
                className="relative inline-flex h-7 w-12 items-center rounded-lg transition-colors"
                style={{
                  backgroundColor: eventEnabled
                    ? 'var(--brand-primary)'
                    : 'var(--path-track)',
                }}
              >
                <span
                  className="inline-block h-5 w-5 rounded-md bg-white shadow-sm transition-transform"
                  style={{
                    transform: eventEnabled ? 'translateX(24px)' : 'translateX(4px)',
                  }}
                />
              </span>
            </button>
          </div>

          {eventEnabled && (
            <div className="mt-3 flex flex-col gap-3">
              <div className="flex flex-wrap gap-2">
                {EVENT_PRESETS.map((preset) => {
                  const isMatch = eventName === preset.name;
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => {
                        setEventName(preset.name);
                        setEventDateISO(addDaysISO(preset.daysAhead));
                        setEventTargetSessions(preset.targetSessions);
                      }}
                      className="min-h-[44px] rounded-lg border px-3 text-[12px] font-bold"
                      style={{
                        backgroundColor: isMatch
                          ? 'var(--brand-accent-soft)'
                          : 'var(--bg-surface)',
                        borderColor: isMatch
                          ? 'var(--brand-accent)'
                          : 'var(--border-subtle)',
                        color: isMatch
                          ? 'var(--brand-accent)'
                          : 'var(--ink-primary)',
                      }}
                    >
                      {preset.name}
                    </button>
                  );
                })}
              </div>

              <div>
                <label
                  htmlFor="larch-event-name"
                  className="block text-[12px] font-bold text-[var(--ink-muted)]"
                >
                  Milestone or Event Name
                </label>
                <input
                  id="larch-event-name"
                  type="text"
                  value={eventName}
                  maxLength={40}
                  onChange={(event) => setEventName(event.target.value)}
                  className="mt-1 h-11 w-full rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[14px] font-semibold text-[var(--ink-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="larch-event-date"
                  className="flex items-center gap-1.5 text-[12px] font-bold text-[var(--ink-muted)]"
                >
                  <Calendar size={13} />
                  Target Date
                </label>
                <input
                  id="larch-event-date"
                  type="date"
                  value={eventDateISO}
                  onChange={(event) => setEventDateISO(event.target.value)}
                  className="num-tabular mt-1 h-11 w-full rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[14px] font-semibold text-[var(--ink-primary)]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Save Button */}
        <button
          type="button"
          onClick={() => setIsPersonalizing(true)}
          className="larch-flow-btn flex min-h-[52px] w-full items-center justify-center rounded-xl bg-[var(--brand-primary)] px-6 text-[16px] font-bold text-[var(--brand-primary-ink)]"
        >
          Save Profile &amp; Path
        </button>
      </div>
    </ModalShell>
  );
};
