import React, { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  CopyPlus,
  Dumbbell,
  Flag,
  MapPin,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import type { ClubMemberProfile, ClubPost, WorkoutRoutine } from '../../contracts/types';
import { ModalShell } from '../common/ModalShell';
import { MuscleHeatmap } from '../common/MuscleHeatmap';

export interface ClubProfileModalProps {
  member: ClubMemberProfile;
  memberPosts: ClubPost[];
  isFollowing: boolean;
  onToggleFollow: (memberId: string) => void;
  onAdoptSplit?: (routines: WorkoutRoutine[], authorName: string) => Promise<void>;
  onClose: () => void;
}

export const ClubProfileModal: React.FC<ClubProfileModalProps> = ({
  member,
  memberPosts,
  isFollowing,
  onToggleFollow,
  onAdoptSplit,
  onClose,
}) => {
  const [expandedDayIdx, setExpandedDayIdx] = useState<number>(0);
  const [adopting, setAdopting] = useState(false);
  const [adopted, setAdopted] = useState(false);

  const handleAdopt = async () => {
    if (!member.sharedSplitDays || !onAdoptSplit || adopting) return;
    setAdopting(true);
    try {
      const nextRoutines: WorkoutRoutine[] = member.sharedSplitDays.map((day, idx) => ({
        id: `club-${member.id}-day-${idx + 1}-${Date.now()}`,
        name: day.dayLabel,
        rotationOrder: idx + 1,
        focusTag: day.focus,
        exercises: day.exercises.map((ex) => ({ ...ex })),
      }));
      await onAdoptSplit(nextRoutines, member.name);
      setAdopted(true);
    } finally {
      setAdopting(false);
    }
  };

  return (
    <ModalShell
      title={member.name}
      subtitle={`${member.handle} · ${member.city}`}
      onClose={onClose}
      variant="full"
    >
      <div className="flex flex-col gap-4 pb-6">
        {/* Profile Header Strip */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4">
          <div className="flex min-w-0 items-center gap-3">
            {member.avatarUrl ? (
              <img
                src={member.avatarUrl}
                alt={member.name}
                className="h-12 w-12 shrink-0 rounded-full object-cover"
              />
            ) : (
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-display text-[15px] font-extrabold"
                style={{
                  backgroundColor: 'var(--brand-primary)',
                  color: 'var(--brand-primary-ink)',
                }}
              >
                {member.initials}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
                {member.name}
              </p>
              <p className="flex items-center gap-1 text-[12px] font-semibold text-[var(--ink-muted)]">
                <MapPin size={11} />
                <span>{member.city}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onToggleFollow(member.id)}
            aria-pressed={isFollowing}
            className="larch-flow-btn flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border px-3.5 text-[12.5px] font-bold transition-colors"
            style={{
              backgroundColor: isFollowing
                ? 'var(--brand-primary-soft)'
                : 'var(--brand-primary)',
              borderColor: 'var(--brand-primary)',
              color: isFollowing ? 'var(--brand-primary)' : 'var(--brand-primary-ink)',
            }}
          >
            {isFollowing ? <UserCheck size={14} /> : <UserPlus size={14} />}
            <span>{isFollowing ? 'Following' : 'Follow'}</span>
          </button>
        </div>

        {/* Bio + Event Prep */}
        <div className="rounded-2xl bg-[var(--bg-surface)] px-4 py-3.5">
          <p className="text-[13.5px] leading-relaxed font-medium text-[var(--ink-primary)]">
            {member.bio}
          </p>
          {member.eventPrepLabel && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-bold text-[var(--brand-accent)]">
              <Flag size={12} />
              <span>{member.eventPrepLabel}</span>
            </p>
          )}
        </div>

        {/* 3-Column Rhythm Strip */}
        <dl className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 py-3 text-center">
            <dt className="text-[11px] font-bold text-[var(--ink-muted)]">Checkpoints</dt>
            <dd className="num-tabular font-display mt-1 text-[20px] font-extrabold text-[var(--ink-primary)]">
              {member.totalCheckpoints}
            </dd>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 py-3 text-center">
            <dt className="text-[11px] font-bold text-[var(--ink-muted)]">Rhythm</dt>
            <dd className="num-tabular font-display mt-1 text-[20px] font-extrabold text-[var(--brand-primary)]">
              {member.weeklyRhythm}d/wk
            </dd>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 py-3 text-center">
            <dt className="text-[11px] font-bold text-[var(--ink-muted)]">Followers</dt>
            <dd className="num-tabular font-display mt-1 text-[20px] font-extrabold text-[var(--ink-primary)]">
              {member.followersCount + (isFollowing && !member.following ? 1 : !isFollowing && member.following ? -1 : 0)}
            </dd>
          </div>
        </dl>

        {/* 7-Day Muscle Focus */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 py-3.5">
          <div>
            <p className="text-[11px] font-bold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
              Recent Muscle Focus
            </p>
            <p className="font-display mt-0.5 text-[14px] font-bold text-[var(--ink-primary)]">
              {member.monthlyCheckpoints} sessions this month
            </p>
            <p className="mt-0.5 text-[12px] font-medium text-[var(--ink-muted)]">
              Weights stay private by default.
            </p>
          </div>
          <MuscleHeatmap intensity={member.recentMuscleIntensity} compact />
        </div>

        {/* Shared Workout Split */}
        {member.sharedSplitTitle && member.sharedSplitDays && member.sharedSplitDays.length > 0 && (
          <section
            aria-label={`${member.name} workout split`}
            className="flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-[0.08em] text-[var(--brand-primary)] uppercase">
                  <Dumbbell size={12} />
                  <span>Shared Workout Split</span>
                </p>
                <h3 className="font-display mt-1 text-[17px] font-extrabold text-[var(--ink-primary)]">
                  {member.sharedSplitTitle}
                </h3>
              </div>
              <span className="num-tabular text-[12px] font-bold text-[var(--ink-muted)]">
                {member.sharedSplitDays.length} days
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {member.sharedSplitDays.map((day, idx) => {
                const isOpen = expandedDayIdx === idx;
                return (
                  <div
                    key={day.dayLabel}
                    className="overflow-hidden rounded-xl bg-[var(--bg-surface)]"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedDayIdx(isOpen ? -1 : idx)}
                      aria-expanded={isOpen}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-bold text-[var(--ink-primary)]">
                          {day.dayLabel}
                        </p>
                        <p className="text-[11.5px] font-semibold text-[var(--ink-muted)]">
                          {day.focus} · {day.exercises.length} exercises
                        </p>
                      </div>
                      {isOpen ? (
                        <ChevronUp size={16} className="shrink-0 text-[var(--ink-muted)]" />
                      ) : (
                        <ChevronDown size={16} className="shrink-0 text-[var(--ink-muted)]" />
                      )}
                    </button>
                    {isOpen && (
                      <ul
                        className="space-y-1.5 px-3.5 pb-3 pt-1"
                        style={{ borderTop: '1px solid var(--border-subtle)' }}
                      >
                        {day.exercises.map((ex) => (
                          <li
                            key={ex.name}
                            className="flex items-center justify-between gap-2 text-[12.5px]"
                          >
                            <span className="font-semibold text-[var(--ink-primary)]">
                              {ex.name}
                            </span>
                            <span className="num-tabular shrink-0 font-bold text-[var(--brand-primary)]">
                              {ex.targetSets} x {ex.targetReps}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>

            {onAdoptSplit && (
              <button
                type="button"
                disabled={adopting || adopted}
                onClick={() => void handleAdopt()}
                className="larch-flow-btn flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl text-[13.5px] font-bold transition-colors disabled:opacity-80"
                style={{
                  backgroundColor: adopted ? 'var(--state-success-bg)' : 'var(--brand-primary)',
                  color: adopted ? 'var(--state-success-ink)' : 'var(--brand-primary-ink)',
                }}
              >
                {adopted ? <Check size={16} /> : <CopyPlus size={16} />}
                <span>
                  {adopted
                    ? 'Added to your Plan'
                    : adopting
                      ? 'Copying split...'
                      : 'Add Split to My Plan'}
                </span>
              </button>
            )}
          </section>
        )}

        {/* Recent Shared Checkpoints */}
        {memberPosts.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="text-[11px] font-extrabold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
              Recent Shared Checkpoints
            </h3>
            {memberPosts.map((post) => (
              <div
                key={post.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-3.5"
              >
                <p className="font-display text-[14px] font-bold text-[var(--ink-primary)]">
                  {post.title} · <span className="num-tabular">#{post.checkpointNumber}</span>
                </p>
                <p className="mt-0.5 text-[12.5px] font-semibold text-[var(--brand-primary)]">
                  {post.relativeMilestone}
                </p>
                {post.humanNote && (
                  <p className="mt-1.5 text-[12.5px] leading-snug text-[var(--ink-muted)]">
                    {post.humanNote}
                  </p>
                )}
              </div>
            ))}
          </section>
        )}
      </div>
    </ModalShell>
  );
};
