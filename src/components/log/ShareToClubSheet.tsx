import React, { useState } from 'react';
import { Award, CheckCircle2, Globe, Lock, Send, UserPlus, Users } from 'lucide-react';
import type { ClubPost, ClubVisibility, UserProfile, WorkoutCheckpoint } from '../../contracts/types';
import { ModalShell } from '../common/ModalShell';
import { MuscleHeatmap } from '../common/MuscleHeatmap';

export interface ShareToClubSheetProps {
  checkpoint: WorkoutCheckpoint;
  profile: UserProfile;
  onClose: () => void;
  onPublish: (post: ClubPost) => Promise<void>;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const ShareToClubSheet: React.FC<ShareToClubSheetProps> = ({
  checkpoint,
  profile,
  onClose,
  onPublish,
}) => {
  const [visibility, setVisibility] = useState<ClubVisibility>('friends');
  const [showPrNumber, setShowPrNumber] = useState(false);
  const [partnerTag, setPartnerTag] = useState(checkpoint.partnerTag ?? '');
  const [humanNote, setHumanNote] = useState(checkpoint.humanNote ?? '');
  const [submitting, setSubmitting] = useState(false);

  const handlePublish = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);

    const cleanedPartner = partnerTag.trim().replace(/^@+/, '');
    const post: ClubPost = {
      id: `post-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      authorName: profile.name,
      authorInitials: getInitials(profile.name),
      createdAt: Date.now(),
      visibility,
      selfLogged: true,
      title: checkpoint.title,
      checkpointNumber: checkpoint.checkpointNumber,
      muscleIntensity: checkpoint.muscleIntensity,
      relativeMilestone: checkpoint.relativeMilestone,
      shownPrNumber: showPrNumber && checkpoint.prHighlight ? checkpoint.prHighlight : undefined,
      partnerTag: cleanedPartner ? `@${cleanedPartner}` : undefined,
      eventPrepStamp: checkpoint.eventPrepLabel || undefined,
      humanNote: humanNote.trim() || `Checkpoint #${checkpoint.checkpointNumber} complete.`,
      respectCount: 0,
      respectedByMe: false,
      respectFriends: [],
      comments: [],
    };

    try {
      await onPublish(post);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="Share to Club"
      subtitle={`Checkpoint #${checkpoint.checkpointNumber} · ${checkpoint.title}`}
      onClose={onClose}
      variant="sheet"
    >
      <form onSubmit={handlePublish} className="flex flex-col gap-4">
        {/* Visibility selector */}
        <div className="flex flex-col gap-2">
          <span className="text-[12px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
            Who can see this checkpoint
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setVisibility('friends')}
              aria-pressed={visibility === 'friends'}
              className="larch-flow-btn flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-3 text-[14px] font-bold"
              style={{
                backgroundColor:
                  visibility === 'friends' ? 'var(--brand-primary-soft)' : 'var(--bg-surface-alt)',
                borderColor:
                  visibility === 'friends' ? 'var(--brand-primary)' : 'var(--border-subtle)',
                color: visibility === 'friends' ? 'var(--brand-primary)' : 'var(--ink-primary)',
              }}
            >
              <Users size={17} />
              <span>Mutual Friends</span>
            </button>

            <button
              type="button"
              onClick={() => setVisibility('public')}
              aria-pressed={visibility === 'public'}
              className="larch-flow-btn flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-3 text-[14px] font-bold"
              style={{
                backgroundColor:
                  visibility === 'public' ? 'var(--brand-primary-soft)' : 'var(--bg-surface-alt)',
                borderColor:
                  visibility === 'public' ? 'var(--brand-primary)' : 'var(--border-subtle)',
                color: visibility === 'public' ? 'var(--brand-primary)' : 'var(--ink-primary)',
              }}
            >
              <Globe size={17} />
              <span>Public</span>
            </button>
          </div>
        </div>

        {/* Live post preview card */}
        <div className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-bold text-[var(--ink-primary)]">{profile.name}</span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-muted)]">
              <CheckCircle2 size={12} />
              Self-logged
            </span>
          </div>

          <div className="mt-2.5 flex items-center gap-3">
            <MuscleHeatmap intensity={checkpoint.muscleIntensity} compact />
            <div className="min-w-0 flex-1">
              <p className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
                {checkpoint.title} · #{checkpoint.checkpointNumber}
              </p>
              <p className="mt-0.5 text-[13px] font-medium text-[var(--ink-muted)]">
                {checkpoint.relativeMilestone}
              </p>
              {showPrNumber && checkpoint.prHighlight && (
                <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[var(--brand-accent-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--brand-accent)]">
                  <Award size={12} />
                  {checkpoint.prHighlight}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Show PR weight number toggle (OFF by default) */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[14px] font-bold text-[var(--ink-primary)]">
              <Lock size={14} className="text-[var(--ink-muted)]" />
              <span>Show PR number</span>
            </div>
            <p className="mt-0.5 text-[12px] font-medium text-[var(--ink-muted)]">
              {checkpoint.prHighlight
                ? `Off by default. Includes ${checkpoint.prHighlight} only if toggled on.`
                : 'Off by default. Exact weights stay private unless you opt in.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={showPrNumber}
            aria-label="Show PR number"
            disabled={!checkpoint.prHighlight}
            onClick={() => setShowPrNumber((prev) => !prev)}
            className="flex h-11 w-14 shrink-0 items-center rounded-full p-1 transition-colors disabled:opacity-45"
            style={{
              backgroundColor: showPrNumber ? 'var(--brand-primary)' : 'var(--path-track)',
            }}
          >
            <span
              className="h-7 w-7 rounded-full bg-white shadow-sm transition-transform"
              style={{ transform: showPrNumber ? 'translateX(20px)' : 'translateX(0px)' }}
            />
          </button>
        </div>

        {/* Partner tag */}
        <label className="flex flex-col gap-1.5">
          <span className="flex items-center gap-1.5 text-[12px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
            <UserPlus size={14} />
            Tag a training partner (optional)
          </span>
          <input
            type="text"
            value={partnerTag}
            onChange={(e) => setPartnerTag(e.target.value)}
            maxLength={30}
            placeholder="with @Rohan"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 text-[14px] font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
          />
        </label>

        {/* 1-line human note */}
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
            One-line note (optional)
          </span>
          <input
            type="text"
            value={humanNote}
            onChange={(e) => setHumanNote(e.target.value)}
            maxLength={140}
            placeholder="How did today feel?"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 text-[14px] font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
          />
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="larch-flow-btn mt-1 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full text-[15px] font-bold"
          style={{
            backgroundColor: 'var(--brand-primary)',
            color: 'var(--brand-primary-ink)',
          }}
        >
          <Send size={17} />
          <span>{submitting ? 'Posting...' : 'Post to Club'}</span>
        </button>
      </form>
    </ModalShell>
  );
};
