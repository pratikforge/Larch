import React, { useMemo, useRef, useState } from 'react';
import { Camera, Flag, Loader2, Lock, Plus, Sparkles, Trash2 } from 'lucide-react';
import { PRIVACY_VAULT_NOTE } from '../../config/brand';
import type {
  JourneyWrapResponse,
  LocalProgressPhoto,
  MuscleGroup,
  UserProfile,
  WorkoutCheckpoint,
} from '../../contracts/types';
import { normalizeLanguageCode } from '../../lib/i18n';
import { fetchJourneyWrap } from '../../lib/sarvamClient';
import { aggregateMuscleIntensity, computeDaysOut } from '../../lib/workoutLogic';
import { ModalShell } from '../common/ModalShell';
import { MuscleHeatmap } from '../common/MuscleHeatmap';

export interface DeepJourneyViewProps {
  profile: UserProfile;
  checkpoints: WorkoutCheckpoint[];
  photos: LocalProgressPhoto[];
  onClose: () => void;
  onAddPhoto: (file: File) => Promise<void>;
  onDeletePhoto?: (photoId: string) => Promise<void>;
  onCreateStory?: (checkpointId: string) => void;
  onOpenStage2?: () => void;
}

export const DeepJourneyView: React.FC<DeepJourneyViewProps> = ({
  profile,
  checkpoints,
  photos,
  onClose,
  onAddPhoto,
  onDeletePhoto,
  onCreateStory,
  onOpenStage2,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [sliderPct, setSliderPct] = useState(50);
  const [isUploading, setIsUploading] = useState(false);
  const [wrapLoading, setWrapLoading] = useState(false);
  const [wrapData, setWrapData] = useState<JourneyWrapResponse | null>(null);
  const [wrapError, setWrapError] = useState<string | null>(null);

  const sortedPhotos = useMemo(
    () => [...photos].sort((a, b) => a.createdAt - b.createdAt),
    [photos],
  );

  const allExercises = useMemo(
    () => checkpoints.flatMap((cp) => cp.exercises),
    [checkpoints],
  );

  const overallIntensity = useMemo(
    () => aggregateMuscleIntensity(allExercises),
    [allExercises],
  );

  const topMuscles = useMemo(() => {
    return (Object.keys(overallIntensity) as MuscleGroup[])
      .filter((m) => overallIntensity[m] > 0)
      .sort((a, b) => overallIntensity[b] - overallIntensity[a])
      .slice(0, 3);
  }, [overallIntensity]);

  const latestCheckpoint = useMemo(() => {
    if (checkpoints.length === 0) return null;
    return [...checkpoints].sort((a, b) => b.checkpointNumber - a.checkpointNumber)[0];
  }, [checkpoints]);

  const weeklyDone = useMemo(() => {
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    return checkpoints.filter((cp) => now - cp.createdAt <= sevenDaysMs).length;
  }, [checkpoints]);

  const eventPrep = profile.activeEventPrep;
  const daysOut = eventPrep ? computeDaysOut(eventPrep.targetDateISO) : null;
  const eventPct = eventPrep
    ? Math.min(100, Math.round((eventPrep.completedSessions / Math.max(1, eventPrep.targetSessions)) * 100))
    : 0;

  const beforePhoto = sortedPhotos[0];
  const afterPhoto = sortedPhotos[sortedPhotos.length - 1];

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      await onAddPhoto(file);
    } finally {
      setIsUploading(false);
      event.target.value = '';
    }
  };

  const handleGenerateWrap = async () => {
    if (wrapLoading) return;
    setWrapLoading(true);
    setWrapError(null);
    try {
      const res = await fetchJourneyWrap({
        userName: profile.name,
        totalCheckpoints: checkpoints.length,
        weeklyDone,
        weeklyRhythm: profile.weeklyRhythm,
        topMuscles,
        eventPrepName: eventPrep?.name,
        daysOut: daysOut ?? undefined,
        languageCode: normalizeLanguageCode(profile.voiceLanguage),
      });
      setWrapData(res);
    } catch {
      setWrapError('Could not generate your weekly wrap right now.');
    } finally {
      setWrapLoading(false);
    }
  };

  return (
    <ModalShell
      title="My Journey"
      subtitle={`${profile.name}'s progress reflection`}
      onClose={onClose}
      variant="full"
    >
      <div className="flex flex-col gap-5 pb-8">
        {/* Hero Wrapped Checkpoints Card */}
        <section
          className="rounded-[24px] p-5 text-[var(--brand-primary-ink)]"
          style={{ backgroundColor: 'var(--brand-primary)' }}
        >
          <p className="text-[12px] font-bold uppercase tracking-[0.06em] opacity-80">
            Cumulative Progress
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="num-tabular font-display text-[44px] leading-none font-extrabold tracking-[-0.03em]">
              {checkpoints.length}
            </span>
            <span className="font-display text-[18px] font-bold">Checkpoints</span>
          </div>
          <p className="mt-2 text-[14px] leading-snug font-medium opacity-90">
            We showed up {weeklyDone} of {profile.weeklyRhythm} days this week. Checkpoints stay permanent, even after busy seasons.
          </p>

          {latestCheckpoint && onCreateStory && (
            <button
              type="button"
              onClick={() => onCreateStory(latestCheckpoint.id)}
              className="larch-flow-btn mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-bold text-[#1A1918]"
            >
              <Sparkles size={15} strokeWidth={2.3} />
              Create 9:16 Journey Story
            </button>
          )}
        </section>

        {/* Weekly Consistency Wrap (Sarvam Token Factory) */}
        <section
          aria-label="Weekly Consistency Wrap"
          className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-[17px] font-bold text-[var(--ink-primary)]">
                Weekly Consistency Wrap
              </h3>
              <p className="text-[12px] font-semibold text-[var(--ink-muted)]">
                Powered by Sarvam Token Factory
              </p>
            </div>
            <button
              type="button"
              disabled={wrapLoading}
              onClick={() => void handleGenerateWrap()}
              className="larch-flow-btn flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--brand-primary-soft)] px-3.5 text-[12px] font-bold text-[var(--brand-primary)]"
            >
              {wrapLoading ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Sparkles size={14} />
              )}
              <span>{wrapLoading ? 'Writing...' : 'Generate Weekly Wrap'}</span>
            </button>
          </div>

          {wrapError && (
            <p className="mt-2.5 rounded-xl bg-[var(--state-warning-bg)] px-3 py-2 text-[12px] font-semibold text-[var(--state-warning-ink)]">
              {wrapError}
            </p>
          )}

          {wrapData && (
            <div
              aria-live="polite"
              className="mt-3 flex flex-col gap-2 divide-y divide-[var(--border-subtle)] rounded-2xl bg-[var(--bg-surface)] p-3.5"
            >
              <div className="flex flex-col gap-1">
                <p className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
                  {wrapData.headline}
                </p>
                <p className="text-[13px] leading-relaxed font-medium text-[var(--ink-muted)]">
                  {wrapData.summary}
                </p>
              </div>
              <div className="flex flex-col gap-1 pt-2">
                <p className="text-[13px] font-semibold text-[var(--brand-primary)]">
                  {wrapData.pacingCue}
                </p>
                <span className="num-tabular text-[11px] font-semibold text-[var(--ink-muted)]">
                  {wrapData.modelUsed} · {wrapData.latencyMs}ms
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Top Muscles Worked Across All Checkpoints */}
        <section className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[17px] font-bold text-[var(--ink-primary)]">
              Muscle Balance
            </h3>
            <span className="text-[12px] font-semibold text-[var(--ink-muted)]">
              All checkpoints
            </span>
          </div>
          <div className="mt-3 flex justify-center">
            <MuscleHeatmap intensity={overallIntensity} />
          </div>
        </section>

        {/* Event Prep Timeline */}
        <section className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flag size={17} style={{ color: 'var(--brand-accent)' }} />
              <h3 className="font-display text-[17px] font-bold text-[var(--ink-primary)]">
                Event Prep Timeline
              </h3>
            </div>
            {daysOut !== null && (
              <span
                className="num-tabular rounded-full px-2.5 py-0.5 text-[12px] font-bold"
                style={{
                  backgroundColor: 'var(--brand-accent-soft)',
                  color: 'var(--brand-accent)',
                }}
              >
                {daysOut} days out
              </span>
            )}
          </div>

          {eventPrep ? (
            <div className="mt-3">
              <p className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
                {eventPrep.name}
              </p>
              <p className="num-tabular mt-0.5 text-[12px] font-semibold text-[var(--ink-muted)]">
                Target {eventPrep.targetDateISO} · {eventPrep.completedSessions} of{' '}
                {eventPrep.targetSessions} prep sessions
              </p>
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${eventPct}%`,
                    backgroundColor: 'var(--brand-accent)',
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="mt-2.5 flex items-center justify-between gap-3">
              <p className="text-[13px] font-medium text-[var(--ink-muted)]">
                Prepping for HYROX or a personal milestone? Add a countdown anytime.
              </p>
              {onOpenStage2 && (
                <button
                  type="button"
                  onClick={onOpenStage2}
                  className="larch-flow-btn min-h-[44px] shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-[12px] font-bold text-[var(--ink-primary)]"
                >
                  Set Event
                </button>
              )}
            </div>
          )}
        </section>

        {/* On-Device Visual Progress Vault */}
        <section className="rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-[18px] font-bold tracking-[-0.02em] text-[var(--ink-primary)]">
                Visual Progress Vault
              </h3>
              <p className="mt-1 text-[13px] leading-snug font-semibold text-[var(--ink-muted)]">
                Get to know yourself, and see how you changed throughout YOUR OWN JOURNEY.
              </p>
            </div>
          </div>

          {/* Prominent Privacy Lock Badge */}
          <div
            className="mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-bold"
            style={{
              backgroundColor: 'var(--brand-primary-soft)',
              color: 'var(--brand-primary)',
            }}
          >
            <Lock size={13} strokeWidth={2.5} />
            <span>{PRIVACY_VAULT_NOTE}</span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Before / After Slider when 2+ local photos exist */}
          {sortedPhotos.length >= 2 && beforePhoto && afterPhoto ? (
            <div className="mt-4">
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                {/* Latest (After) Base Layer */}
                <img
                  src={afterPhoto.dataUrl}
                  alt={`Latest progress photo from ${afterPhoto.dateISO}`}
                  className="absolute inset-0 h-full w-full object-cover"
                />

                {/* Earlier (Before) Clipped Layer */}
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - sliderPct}% 0 0)` }}
                >
                  <img
                    src={beforePhoto.dataUrl}
                    alt={`Earlier progress photo from ${beforePhoto.dateISO}`}
                    className="h-full w-full object-cover"
                  />
                </div>

                {/* Vertical Divider Line */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white shadow"
                  style={{ left: `${sliderPct}%` }}
                />

                {/* Date Labels */}
                <span className="num-tabular absolute top-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold text-white">
                  Earlier · {beforePhoto.dateISO}
                </span>
                <span className="num-tabular absolute top-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold text-white">
                  Latest · {afterPhoto.dateISO}
                </span>
              </div>

              <div className="mt-3 px-1">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={sliderPct}
                  onChange={(event) => setSliderPct(Number(event.target.value))}
                  aria-label="Compare before and after progress photos"
                  className="h-11 w-full cursor-pointer accent-[var(--brand-primary)]"
                />
              </div>
            </div>
          ) : sortedPhotos.length === 1 && beforePhoto ? (
            <div className="mt-4 overflow-hidden rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <img
                src={beforePhoto.dataUrl}
                alt={`Progress photo from ${beforePhoto.dateISO}`}
                className="aspect-[4/5] w-full object-cover"
              />
              <p className="px-3 py-2 text-[12px] font-semibold text-[var(--ink-muted)]">
                1 local photo saved ({beforePhoto.dateISO}). Add one more later to compare side by side.
              </p>
            </div>
          ) : (
            <div className="mt-4 flex flex-col items-center rounded-[18px] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-6 text-center">
              <Camera size={24} className="text-[var(--brand-primary)]" />
              <p className="mt-2 font-display text-[14px] font-bold text-[var(--ink-primary)]">
                Your private progress mirror
              </p>
              <p className="mt-0.5 text-[12px] font-medium text-[var(--ink-muted)]">
                Add photos anytime. They stay inside your browser vault and never leave your device.
              </p>
            </div>
          )}

          {/* Filmstrip + Add Button */}
          <div className="mt-4 flex items-center gap-2.5 overflow-x-auto pt-2 pr-2 pb-1">
            <button
              type="button"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="larch-flow-btn flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-4 text-[13px] font-bold text-[var(--brand-primary-ink)]"
            >
              <Plus size={16} strokeWidth={2.5} />
              {isUploading ? 'Saving...' : 'Add Local Progress Photo'}
            </button>

            {sortedPhotos.map((photo) => (
              <div
                key={photo.id}
                className="group relative h-14 w-14 shrink-0 rounded-[12px] border border-[var(--border-subtle)]"
              >
                <img
                  src={photo.dataUrl}
                  alt={`Thumbnail ${photo.dateISO}`}
                  className="h-full w-full rounded-[11px] object-cover"
                />
                {onDeletePhoto && (
                  <button
                    type="button"
                    aria-label={`Delete photo from ${photo.dateISO}`}
                    onClick={() => void onDeletePhoto(photo.id)}
                    className="absolute -top-2 -right-2 flex h-9 w-9 items-center justify-center rounded-full text-white opacity-95 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-95"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white/80 bg-black/75 shadow-sm">
                      <Trash2 size={12} />
                    </span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </ModalShell>
  );
};
