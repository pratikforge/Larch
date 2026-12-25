import React from 'react';
import { Flag } from 'lucide-react';
import type { UserProfile, WorkoutCheckpoint } from '../../contracts/types';
import { getCopy } from '../../lib/i18n';
import { computeDaysOut } from '../../lib/workoutLogic';
import { ModalShell } from '../common/ModalShell';
import { MuscleHeatmap } from '../common/MuscleHeatmap';

export interface NodePreviewPopupProps {
  checkpoint: WorkoutCheckpoint;
  totalCheckpoints: number;
  weeklyDone: number;
  profile: UserProfile;
  onClose: () => void;
  onOpenFullLogs: () => void;
  onExploreJourney: () => void;
}

function formatDateTag(dateISO: string): string {
  const parts = dateISO.split('-');
  if (parts.length !== 3) return dateISO;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return dateISO;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export const NodePreviewPopup: React.FC<NodePreviewPopupProps> = ({
  checkpoint,
  totalCheckpoints,
  weeklyDone,
  profile,
  onClose,
  onOpenFullLogs,
  onExploreJourney,
}) => {
  const copy = getCopy(profile.voiceLanguage);
  const totalSets = checkpoint.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);
  const dateTag = formatDateTag(checkpoint.dateISO);
  const daysOut = profile.activeEventPrep
    ? computeDaysOut(profile.activeEventPrep.targetDateISO)
    : null;

  return (
    <ModalShell
      title={`Checkpoint #${checkpoint.checkpointNumber}`}
      subtitle={`${dateTag} · ${checkpoint.title}`}
      onClose={onClose}
      variant="center"
    >
      {/* Side-by-side 2-card equal-height flexbox grid */}
      <div className="grid grid-cols-2 items-stretch gap-3">
        {/* Left Card: My Logs */}
        <article className="flex min-h-[212px] flex-col rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-3.5">
          <div className="flex flex-1 flex-col">
            <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
              {dateTag}
            </span>
            <h3 className="mt-0.5 font-display text-[16px] font-bold text-[var(--ink-primary)]">
              {copy.myLogsTitle}
            </h3>
            <p className="mt-1 line-clamp-2 text-[12px] leading-snug font-semibold text-[var(--ink-muted)]">
              {checkpoint.title} ·{' '}
              <span className="num-tabular">{totalSets} sets</span>
            </p>

            <div className="my-auto flex items-center justify-center py-2">
              <MuscleHeatmap intensity={checkpoint.muscleIntensity} compact />
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenFullLogs}
            className="larch-flow-btn mt-auto flex min-h-[44px] w-full items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] font-bold text-[var(--ink-primary)]"
          >
            {copy.viewFullLogsBtn}
          </button>
        </article>

        {/* Right Card: My Journey */}
        <article className="flex min-h-[212px] flex-col rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-3.5">
          <div className="flex flex-1 flex-col">
            <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
              {copy.myJourneyTitle}
            </span>
            <h3 className="mt-0.5 font-display text-[16px] font-bold text-[var(--ink-primary)]">
              {copy.myJourneyTitle}
            </h3>

            <div className="my-auto py-2">
              <p className="num-tabular font-display text-[30px] leading-none font-extrabold tracking-[-0.03em] text-[var(--brand-primary)]">
                {totalCheckpoints}
              </p>
              <p className="mt-1 text-[12px] font-bold text-[var(--ink-primary)] capitalize">
                {copy.checkpointsLabel}
              </p>
              <p className="num-tabular mt-1.5 text-[12px] font-semibold text-[var(--ink-muted)]">
                {weeklyDone}/{profile.weeklyRhythm} {copy.thisWeekLabel}
              </p>
              {profile.activeEventPrep && daysOut !== null && (
                <p
                  className="mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold"
                  style={{
                    backgroundColor: 'var(--brand-accent-soft)',
                    color: 'var(--brand-accent)',
                  }}
                >
                  <Flag size={11} strokeWidth={2.5} />
                  <span className="num-tabular truncate">{daysOut}d out</span>
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onExploreJourney}
            className="larch-flow-btn mt-auto flex min-h-[44px] w-full items-center justify-center rounded-full bg-[var(--brand-primary)] px-2.5 text-[12px] font-bold text-[var(--brand-primary-ink)]"
          >
            {copy.exploreJourneyBtn}
          </button>
        </article>
      </div>
    </ModalShell>
  );
};
