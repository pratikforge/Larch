import React from 'react';
import { Award, CheckCircle2, Globe, Share2 } from 'lucide-react';
import type { MuscleGroup, UserProfile, WorkoutCheckpoint } from '../../contracts/types';
import { ModalShell } from '../common/ModalShell';
import { MuscleHeatmap } from '../common/MuscleHeatmap';

export interface FinishCelebrationSheetProps {
  checkpoint: WorkoutCheckpoint;
  profile: UserProfile;
  onClose: () => void;
  onOpenStoryStudio: () => void;
  onShareToClub: () => void;
  onOpenContentStudio?: () => void;
}

const MUSCLE_PRETTY: Record<MuscleGroup, string> = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
  core: 'Core',
};

function buildPunchyHeadline(checkpoint: WorkoutCheckpoint, completedSets: number): string {
  const worked = (Object.keys(checkpoint.muscleIntensity) as MuscleGroup[])
    .filter((m) => checkpoint.muscleIntensity[m] > 0)
    .sort((a, b) => checkpoint.muscleIntensity[b] - checkpoint.muscleIntensity[a])
    .slice(0, 2)
    .map((m) => MUSCLE_PRETTY[m]);

  if (worked.length >= 2) {
    return `${worked[0]} & ${worked[1]} cooked. ${completedSets} sets banked.`;
  }
  if (worked.length === 1) {
    return `${worked[0]} lit up. ${completedSets} sets banked.`;
  }
  return `${completedSets} sets banked. Momentum stays alive.`;
}

export const FinishCelebrationSheet: React.FC<FinishCelebrationSheetProps> = ({
  checkpoint,
  profile,
  onClose,
  onOpenStoryStudio,
  onShareToClub,
  onOpenContentStudio,
}) => {
  const completedSets = checkpoint.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
    0,
  );
  const punchyLine = buildPunchyHeadline(checkpoint, completedSets);

  return (
    <ModalShell
      title="Session Locked"
      subtitle={`${checkpoint.title} · ${checkpoint.exercises.length} exercises · ${completedSets} sets`}
      onClose={onClose}
      variant="sheet"
    >
      <div className="flex flex-col gap-4">
        {/* Punchy social-ready celebration banner */}
        <div className="flex flex-col items-center rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 py-5 text-center">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-full"
            style={{
              backgroundColor: 'var(--state-success-bg)',
              color: 'var(--state-success-ink)',
            }}
          >
            <CheckCircle2 size={24} strokeWidth={2.4} />
          </div>

          <h3 className="mt-3 font-display text-[23px] leading-tight font-extrabold tracking-[-0.025em] text-[var(--ink-primary)]">
            #{checkpoint.checkpointNumber} in the books, {profile.name}.
          </h3>
          <p className="mt-1 text-[14px] font-bold text-[var(--brand-primary)]">
            {punchyLine}
          </p>

          {checkpoint.prHighlight && (
            <span className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] font-extrabold tracking-wide text-[var(--brand-accent)] uppercase">
              <Award size={14} />
              New PR · {checkpoint.prHighlight}
            </span>
          )}

          <div className="mt-4">
            <MuscleHeatmap
              intensity={checkpoint.muscleIntensity}
              gender={profile.bodyDiagramGender ?? 'male'}
            />
          </div>
        </div>

        {/* Clear Next Actions */}
        <div className="flex flex-col gap-2.5 pt-1">
          <button
            type="button"
            onClick={onOpenStoryStudio}
            className="larch-flow-btn flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full text-[14.5px] font-bold"
            style={{
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--brand-primary-ink)',
            }}
          >
            <Share2 size={17} />
            <span>Create 9:16 Story</span>
          </button>

          <button
            type="button"
            onClick={onShareToClub}
            className="larch-flow-btn flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[14px] font-bold text-[var(--ink-primary)]"
          >
            <Share2 size={17} />
            <span>Share to Connect</span>
          </button>

          {onOpenContentStudio && (
            <button
              type="button"
              onClick={onOpenContentStudio}
              className="larch-flow-btn flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] font-bold text-[var(--brand-primary)]"
            >
              <Globe size={16} />
              <span>Dub in Indian Languages</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] w-full rounded-full text-[14px] font-bold text-[var(--ink-muted)]"
          >
            Done
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
