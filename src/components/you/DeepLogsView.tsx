import React from 'react';
import { Award, Flag, Lock, Share2, Sparkles, Users } from 'lucide-react';
import type { LocalProgressPhoto, UserProfile, WorkoutCheckpoint } from '../../contracts/types';
import { getCopy } from '../../lib/i18n';
import { ModalShell } from '../common/ModalShell';
import { MuscleHeatmap } from '../common/MuscleHeatmap';

export interface DeepLogsViewProps {
  checkpoint: WorkoutCheckpoint;
  photo?: LocalProgressPhoto;
  profile?: UserProfile;
  languageCode?: string;
  onClose: () => void;
  onCreateStory: (checkpointId: string) => void;
  onShareToClub: (checkpointId: string) => void;
}

export const DeepLogsView: React.FC<DeepLogsViewProps> = ({
  checkpoint,
  photo,
  profile,
  languageCode,
  onClose,
  onCreateStory,
  onShareToClub,
}) => {
  const copy = getCopy(languageCode ?? profile?.voiceLanguage);

  return (
    <ModalShell
      title={`${copy.myLogsTitle} · #${checkpoint.checkpointNumber}`}
      subtitle={`${checkpoint.dateISO} · ${checkpoint.title}`}
      onClose={onClose}
      variant="full"
    >
      <div className="flex flex-col gap-4 pb-6">
        {/* Summary & Metadata Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold"
            style={{
              backgroundColor: 'var(--brand-primary-soft)',
              color: 'var(--brand-primary)',
            }}
          >
            <Lock size={13} strokeWidth={2.4} />
            Private Weights
          </span>

          {checkpoint.partnerTag && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 py-1 text-[12px] font-bold text-[var(--ink-primary)]">
              <Users size={13} strokeWidth={2.3} />
              with {checkpoint.partnerTag}
            </span>
          )}

          {checkpoint.eventPrepLabel && (
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold"
              style={{
                backgroundColor: 'var(--brand-accent-soft)',
                color: 'var(--brand-accent)',
              }}
            >
              <Flag size={13} strokeWidth={2.3} />
              {checkpoint.eventPrepLabel}
            </span>
          )}

          {checkpoint.prHighlight && (
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold"
              style={{
                backgroundColor: 'var(--state-success-bg)',
                color: 'var(--state-success-ink)',
              }}
            >
              <Award size={13} strokeWidth={2.4} />
              {checkpoint.prHighlight}
            </span>
          )}
        </div>

        {/* Muscle Heatmap Card */}
        <section className="flex flex-col items-center rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4">
          <MuscleHeatmap intensity={checkpoint.muscleIntensity} />
          <p className="mt-2.5 text-center text-[13px] font-semibold text-[var(--ink-muted)]">
            {checkpoint.relativeMilestone}
          </p>
        </section>

        {/* Human Note */}
        {checkpoint.humanNote && (
          <section className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
              Session Note
            </p>
            <p className="mt-1 text-[14px] leading-relaxed font-medium text-[var(--ink-primary)]">
              &ldquo;{checkpoint.humanNote}&rdquo;
            </p>
          </section>
        )}

        {/* Local On-Device Photo Preview */}
        {photo && (
          <section className="overflow-hidden rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]">
            <img
              src={photo.dataUrl}
              alt={`Local checkpoint photo from ${photo.dateISO}`}
              className="max-h-[260px] w-full object-cover"
            />
            <div className="flex items-center gap-2 px-3.5 py-2.5 text-[12px] font-semibold text-[var(--ink-muted)]">
              <Lock size={13} className="shrink-0 text-[var(--brand-primary)]" />
              <span>{copy.onDevicePhotosNote}</span>
            </div>
          </section>
        )}

        {/* Exercises & Private Set Table */}
        <div className="flex flex-col gap-3">
          <h3 className="font-display text-[16px] font-bold text-[var(--ink-primary)]">
            Exercises ({checkpoint.exercises.length})
          </h3>

          {checkpoint.exercises.map((exercise) => (
            <article
              key={exercise.id}
              className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
                  {exercise.name}
                </h4>
                <span className="rounded-full bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-bold capitalize text-[var(--ink-muted)]">
                  {exercise.muscleGroups.join(', ')}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-[40px_1fr_72px_72px] gap-2 border-b border-[var(--border-subtle)] pb-1.5 text-[11px] font-bold uppercase tracking-[0.05em] text-[var(--ink-muted)]">
                <span>Set</span>
                <span>Prev</span>
                <span className="text-right">KG</span>
                <span className="text-right">Reps</span>
              </div>

              <div className="mt-1.5 flex flex-col gap-1">
                {exercise.sets.map((set) => (
                  <div
                    key={set.id}
                    className="grid min-h-[38px] grid-cols-[40px_1fr_72px_72px] items-center gap-2 rounded-[10px] px-1.5 text-[14px]"
                    style={{
                      backgroundColor: set.completed
                        ? 'var(--set-checked-bg)'
                        : 'transparent',
                      color: set.completed
                        ? 'var(--set-checked-ink)'
                        : 'var(--ink-primary)',
                    }}
                  >
                    <span className="num-tabular font-bold">{set.setNumber}</span>
                    <span className="num-tabular text-[12px] font-semibold text-[var(--ink-muted)]">
                      {set.prevLabel ?? '-'}
                    </span>
                    <span className="num-tabular text-right font-bold">{set.kg}</span>
                    <span className="num-tabular text-right font-bold">{set.reps}</span>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>

        {/* Bottom Actions */}
        <div className="mt-2 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onCreateStory(checkpoint.id)}
            className="larch-flow-btn flex min-h-[48px] items-center justify-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-4 text-[13px] font-bold text-[var(--brand-primary-ink)]"
          >
            <Sparkles size={16} strokeWidth={2.2} />
            {copy.createStoryBtn}
          </button>

          <button
            type="button"
            onClick={() => onShareToClub(checkpoint.id)}
            className="larch-flow-btn flex min-h-[48px] items-center justify-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 text-[13px] font-bold text-[var(--ink-primary)]"
          >
            <Share2 size={16} strokeWidth={2.2} />
            {copy.shareToClubBtn}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
