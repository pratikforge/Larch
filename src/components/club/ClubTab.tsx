import React, { useMemo, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Dumbbell,
  Flag,
  Globe,
  HandHeart,
  Languages,
  Loader2,
  MessageCircle,
  Send,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  ClubMemberProfile,
  ClubPost,
  ClubVisibility,
  MutualFriend,
  SupportedLanguageCode,
  UserProfile,
  WorkoutCheckpoint,
  WorkoutRoutine,
} from '../../contracts/types';
import { LANGUAGE_OPTIONS, normalizeLanguageCode } from '../../lib/i18n';
import { translateText } from '../../lib/sarvamClient';
import { SEED_CLUB_PROFILES } from '../../lib/seedData';
import { ModalShell } from '../common/ModalShell';
import { MuscleHeatmap } from '../common/MuscleHeatmap';
import { ClubProfileModal } from './ClubProfileModal';

export interface ClubTabProps {
  profile: UserProfile;
  checkpoints: WorkoutCheckpoint[];
  posts: ClubPost[];
  friends: MutualFriend[];
  clubSource: 'supabase' | 'local_fallback';
  initialSubView?: 'feed' | 'profiles' | 'board';
  onToggleRespect: (postId: string) => Promise<void>;
  onAddComment: (postId: string, text: string) => Promise<void>;
  onAcceptFriend: (id: string) => Promise<void>;
  onDeclineFriend: (id: string) => Promise<void>;
  onAddFriendByCode: (code: string, name?: string) => Promise<void>;
  onAdoptSplit?: (routines: WorkoutRoutine[], authorName: string) => Promise<void>;
}

function formatRelativeTime(timestampMs: number): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'YO';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const ClubTab: React.FC<ClubTabProps> = ({
  profile,
  checkpoints,
  posts,
  friends,
  clubSource,
  initialSubView = 'feed',
  onToggleRespect,
  onAddComment,
  onAcceptFriend,
  onDeclineFriend,
  onAddFriendByCode,
  onAdoptSplit,
}) => {
  const [subView, setSubView] = useState<'feed' | 'profiles' | 'board'>(initialSubView);
  const [profileFilter, setProfileFilter] = useState<'all' | 'following'>('all');
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [followingIds, setFollowingIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const member of SEED_CLUB_PROFILES) {
      initial[member.id] = member.following;
    }
    try {
      const saved = window.localStorage.getItem('larch_club_following');
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, boolean>;
        return { ...initial, ...parsed };
      }
    } catch {
      // Ignore storage failures
    }
    return initial;
  });
  const [visibilityFilter, setVisibilityFilter] = useState<ClubVisibility>('friends');
  const [boardPeriod, setBoardPeriod] = useState<'month' | 'all'>('month');
  const [expandedCommentsPostId, setExpandedCommentsPostId] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [poppingPostId, setPoppingPostId] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [friendNameInput, setFriendNameInput] = useState('');
  const [inviteFeedback, setInviteFeedback] = useState<string | null>(null);

  // 1-Tap Translate (Mayura / Sarvam Translate)
  const indianLanguageOptions = useMemo(
    () =>
      LANGUAGE_OPTIONS.map((opt) => {
        const item = opt as {
          code: SupportedLanguageCode;
          label?: string;
          nativeLabel?: string;
          name?: string;
          nativeName?: string;
        };
        return {
          code: item.code,
          label: item.nativeLabel || item.label || item.nativeName || item.name || item.code,
        };
      }).filter((item) => item.code !== 'en-IN'),
    [],
  );

  const initialTranslateLang = useMemo<SupportedLanguageCode>(() => {
    const normalized = normalizeLanguageCode(profile.voiceLanguage);
    return normalized === 'en-IN' ? 'hi-IN' : normalized;
  }, [profile.voiceLanguage]);

  const [translateTargetLang, setTranslateTargetLang] =
    useState<SupportedLanguageCode>(initialTranslateLang);
  const [translatedPosts, setTranslatedPosts] = useState<
    Record<string, { humanNote: string; relativeMilestone: string; latencyMs: number }>
  >({});
  const [showingTranslated, setShowingTranslated] = useState<Record<string, boolean>>({});
  const [translatingPostId, setTranslatingPostId] = useState<string | null>(null);

  const visiblePosts = useMemo(() => {
    if (visibilityFilter === 'public') {
      return posts.filter((p) => p.visibility === 'public' || p.visibility === 'friends');
    }
    return posts.filter((p) => p.visibility === 'friends');
  }, [posts, visibilityFilter]);

  const acceptedFriends = useMemo(
    () => friends.filter((f) => f.status === 'accepted'),
    [friends],
  );
  const pendingFriends = useMemo(
    () => friends.filter((f) => f.status === 'pending_incoming'),
    [friends],
  );

  const boardRows = useMemo(() => {
    const now = new Date();
    const sevenDaysAgo = Date.now() - 7 * 86_400_000;
    const thisMonthCount = checkpoints.filter((cp) => {
      const d = new Date(`${cp.dateISO}T12:00:00`);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }).length;
    const recentCount = checkpoints.filter((cp) => cp.createdAt >= sevenDaysAgo).length;
    const weeklyDone = Math.min(profile.weeklyRhythm, recentCount);

    const selfRow = {
      id: 'self-user',
      name: `${profile.name} (You)`,
      initials: getInitials(profile.name),
      score: boardPeriod === 'month' ? thisMonthCount : checkpoints.length,
      weeklyDone,
      weeklyTarget: profile.weeklyRhythm,
      eventPrepLabel: profile.activeEventPrep?.name,
      isSelf: true,
    };

    const friendRows = acceptedFriends.map((f) => ({
      id: f.id,
      name: f.name,
      initials: f.initials,
      score: boardPeriod === 'month' ? f.monthlyCheckpoints : f.allCheckpoints,
      weeklyDone: f.weeklyDone,
      weeklyTarget: f.weeklyTarget,
      eventPrepLabel: f.eventPrepLabel,
      isSelf: false,
    }));

    return [selfRow, ...friendRows].sort((a, b) => b.score - a.score);
  }, [acceptedFriends, boardPeriod, checkpoints, profile]);

  const handleToggleFollow = (memberId: string) => {
    setFollowingIds((prev) => {
      const next = { ...prev, [memberId]: !prev[memberId] };
      try {
        window.localStorage.setItem('larch_club_following', JSON.stringify(next));
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  };

  const findMemberByName = (name: string): ClubMemberProfile | undefined => {
    const normalized = name.trim().toLowerCase();
    return SEED_CLUB_PROFILES.find((m) => m.name.toLowerCase() === normalized);
  };

  const visibleProfiles = useMemo(() => {
    if (profileFilter === 'following') {
      return SEED_CLUB_PROFILES.filter((m) => Boolean(followingIds[m.id]));
    }
    return SEED_CLUB_PROFILES;
  }, [followingIds, profileFilter]);

  const selectedMember = useMemo(
    () => SEED_CLUB_PROFILES.find((m) => m.id === selectedMemberId) ?? null,
    [selectedMemberId],
  );

  const selectedMemberPosts = useMemo(() => {
    if (!selectedMember) return [];
    return posts.filter(
      (p) => p.authorName.trim().toLowerCase() === selectedMember.name.trim().toLowerCase(),
    );
  }, [posts, selectedMember]);

  const handleRespectClick = async (postId: string) => {
    setPoppingPostId(postId);
    window.setTimeout(() => setPoppingPostId(null), 220);
    await onToggleRespect(postId);
  };

  const handleCommentSubmit = async (postId: string, event: React.FormEvent) => {
    event.preventDefault();
    const text = (commentDrafts[postId] ?? '').trim();
    if (!text) return;
    await onAddComment(postId, text);
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard?.writeText(profile.inviteCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  const handleAddFriendSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const code = friendCodeInput.trim().toUpperCase();
    if (!code) return;
    await onAddFriendByCode(code, friendNameInput.trim() || undefined);
    setFriendCodeInput('');
    setFriendNameInput('');
    setInviteFeedback(`Added training partner (${code}) to your mutual board.`);
  };

  const handleToggleTranslatePost = async (post: ClubPost) => {
    const cacheKey = `${post.id}:${translateTargetLang}`;
    if (showingTranslated[post.id]) {
      setShowingTranslated((prev) => ({ ...prev, [post.id]: false }));
      return;
    }

    if (translatedPosts[cacheKey]) {
      setShowingTranslated((prev) => ({ ...prev, [post.id]: true }));
      return;
    }

    setTranslatingPostId(post.id);
    try {
      const [noteRes, milestoneRes] = await Promise.all([
        post.humanNote
          ? translateText({
              input: post.humanNote,
              sourceLanguageCode: 'auto',
              targetLanguageCode: translateTargetLang,
              mode: 'modern-colloquial',
            })
          : Promise.resolve(null),
        translateText({
          input: post.relativeMilestone,
          sourceLanguageCode: 'auto',
          targetLanguageCode: translateTargetLang,
              mode: 'modern-colloquial',
        }),
      ]);

      setTranslatedPosts((prev) => ({
        ...prev,
        [cacheKey]: {
          humanNote: noteRes?.translatedText ?? post.humanNote,
          relativeMilestone: milestoneRes.translatedText,
          latencyMs: Math.max(noteRes?.latencyMs ?? 0, milestoneRes.latencyMs),
        },
      }));
      setShowingTranslated((prev) => ({ ...prev, [post.id]: true }));
    } finally {
      setTranslatingPostId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4 px-5 pt-4 pb-6">
      {/* Header & Segmented Sub-Navigation */}
      <header className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-[26px] leading-tight font-bold tracking-[-0.025em] text-[var(--ink-primary)]">
              Club
            </h1>
            <p className="text-[13px] font-semibold text-[var(--ink-muted)]">
              {clubSource === 'supabase' ? 'Synced live with your circle' : 'Real friends, honest checkpoints'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setInviteFeedback(null);
              setInviteOpen(true);
            }}
            aria-label="Invite a Training Partner"
            className="larch-flow-btn flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--ink-primary)]"
          >
            <UserPlus size={19} />
          </button>
        </div>

        {/* Segmented switch: Feed | Profiles | Board */}
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
          <button
            type="button"
            onClick={() => setSubView('feed')}
            aria-pressed={subView === 'feed'}
            className="min-h-[44px] rounded-lg text-[13px] font-bold transition-colors"
            style={{
              backgroundColor: subView === 'feed' ? 'var(--bg-surface-alt)' : 'transparent',
              color: subView === 'feed' ? 'var(--ink-primary)' : 'var(--ink-muted)',
              boxShadow: subView === 'feed' ? 'var(--shadow-card)' : 'none',
            }}
          >
            Feed
          </button>
          <button
            type="button"
            onClick={() => setSubView('profiles')}
            aria-pressed={subView === 'profiles'}
            className="min-h-[44px] rounded-lg text-[13px] font-bold transition-colors"
            style={{
              backgroundColor: subView === 'profiles' ? 'var(--bg-surface-alt)' : 'transparent',
              color: subView === 'profiles' ? 'var(--ink-primary)' : 'var(--ink-muted)',
              boxShadow: subView === 'profiles' ? 'var(--shadow-card)' : 'none',
            }}
          >
            Profiles
          </button>
          <button
            type="button"
            onClick={() => setSubView('board')}
            aria-pressed={subView === 'board'}
            aria-label={
              pendingFriends.length > 0
                ? `Friends Board (${pendingFriends.length} pending)`
                : 'Friends Board'
            }
            className="min-h-[44px] rounded-lg text-[13px] font-bold transition-colors"
            style={{
              backgroundColor: subView === 'board' ? 'var(--bg-surface-alt)' : 'transparent',
              color: subView === 'board' ? 'var(--ink-primary)' : 'var(--ink-muted)',
              boxShadow: subView === 'board' ? 'var(--shadow-card)' : 'none',
            }}
          >
            Board
            {pendingFriends.length > 0 && (
              <span className="num-tabular ml-1 text-[11px] font-extrabold text-[var(--brand-accent)]">
                {pendingFriends.length}
              </span>
            )}
          </button>
        </div>
      </header>

      {subView === 'feed' ? (
        <section aria-label="Journey Feed" className="flex flex-col gap-3.5">
          {/* Filter controls + compact Translate language selector */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVisibilityFilter('friends')}
                aria-pressed={visibilityFilter === 'friends'}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border px-4 text-[13px] font-bold transition-colors"
                style={{
                  backgroundColor:
                    visibilityFilter === 'friends'
                      ? 'var(--brand-primary-soft)'
                      : 'var(--bg-surface-alt)',
                  borderColor:
                    visibilityFilter === 'friends'
                      ? 'var(--brand-primary)'
                      : 'var(--border-subtle)',
                  color:
                    visibilityFilter === 'friends' ? 'var(--brand-primary)' : 'var(--ink-muted)',
                }}
              >
                <Users size={15} />
                <span>Mutual Friends</span>
              </button>
              <button
                type="button"
                onClick={() => setVisibilityFilter('public')}
                aria-pressed={visibilityFilter === 'public'}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border px-4 text-[13px] font-bold transition-colors"
                style={{
                  backgroundColor:
                    visibilityFilter === 'public'
                      ? 'var(--brand-primary-soft)'
                      : 'var(--bg-surface-alt)',
                  borderColor:
                    visibilityFilter === 'public'
                      ? 'var(--brand-primary)'
                      : 'var(--border-subtle)',
                  color:
                    visibilityFilter === 'public' ? 'var(--brand-primary)' : 'var(--ink-muted)',
                }}
              >
                <Globe size={15} />
                <span>Public</span>
              </button>
            </div>

            <label className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 text-[12px] font-bold text-[var(--ink-primary)]">
              <Languages size={14} className="shrink-0 text-[var(--brand-primary)]" />
              <select
                aria-label="Feed translation language"
                value={translateTargetLang}
                onChange={(e) => {
                  setTranslateTargetLang(e.target.value as SupportedLanguageCode);
                  setShowingTranslated({});
                }}
                className="bg-transparent text-[12px] font-bold text-[var(--ink-primary)] focus:outline-none"
              >
                {indianLanguageOptions.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {visiblePosts.length === 0 ? (
            <div className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-5 text-center">
              <p className="font-display text-[16px] font-bold text-[var(--ink-primary)]">
                Invite a gym buddy to see checkpoints here
              </p>
              <p className="mt-1 text-[13px] font-medium text-[var(--ink-muted)]">
                Share your invite code or browse public checkpoints from fellow lifters.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setInviteOpen(true)}
                  className="larch-flow-btn min-h-[44px] rounded-xl px-4 text-[13px] font-bold"
                  style={{
                    backgroundColor: 'var(--brand-primary)',
                    color: 'var(--brand-primary-ink)',
                  }}
                >
                  Invite Friend
                </button>
                <button
                  type="button"
                  onClick={() => setVisibilityFilter('public')}
                  className="larch-flow-btn min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-[13px] font-bold text-[var(--ink-primary)]"
                >
                  Browse Public Checkpoints
                </button>
              </div>
            </div>
          ) : (
            visiblePosts.map((post) => {
              const isCommentsOpen = expandedCommentsPostId === post.id;
              const translateCacheKey = `${post.id}:${translateTargetLang}`;
              const translatedEntry = translatedPosts[translateCacheKey];
              const isTranslatedView = Boolean(showingTranslated[post.id] && translatedEntry);
              const isTranslating = translatingPostId === post.id;
              const displayedMilestone = isTranslatedView
                ? translatedEntry.relativeMilestone
                : post.relativeMilestone;
              const displayedNote = isTranslatedView ? translatedEntry.humanNote : post.humanNote;
              const otherCount = Math.max(0, post.respectCount - (post.respectedByMe ? 1 : 0));
              const respectLabel = post.respectedByMe
                ? otherCount > 0
                  ? `You and ${otherCount} ${otherCount === 1 ? 'friend' : 'friends'} gave respect`
                  : 'You gave respect'
                : post.respectCount > 0
                  ? `${post.respectCount} ${post.respectCount === 1 ? 'friend' : 'friends'} gave respect`
                  : 'Be the first to give respect';

              return (
                <article
                  key={post.id}
                  className="flex flex-col gap-3 rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4"
                  style={{ boxShadow: 'var(--shadow-card)' }}
                >
                  {/* Card Header (Tap author to view profile & shared workout split) */}
                  {(() => {
                    const matchedMember = findMemberByName(post.authorName);
                    return (
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (matchedMember) setSelectedMemberId(matchedMember.id);
                          }}
                          disabled={!matchedMember}
                          className="flex min-w-0 items-center gap-2.5 text-left disabled:cursor-default cursor-pointer"
                        >
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-[13px] font-bold"
                            style={{
                              backgroundColor: 'var(--brand-primary-soft)',
                              color: 'var(--brand-primary)',
                            }}
                          >
                            {post.authorInitials}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[15px] font-bold text-[var(--ink-primary)] hover:text-[var(--brand-primary)]">
                              {post.authorName}
                            </p>
                            <p className="text-[12px] font-semibold text-[var(--ink-muted)]">
                              {formatRelativeTime(post.createdAt)}
                              {matchedMember?.sharedSplitTitle ? ' · View split' : ''}
                            </p>
                          </div>
                        </button>

                        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold tracking-[0.04em] text-[var(--ink-muted)] uppercase">
                          <CheckCircle2 size={12} />
                          Self-logged
                        </span>
                      </div>
                    );
                  })()}

                  {/* Optional Context Labels */}
                  {(post.partnerTag || post.eventPrepStamp) && (
                    <div className="flex flex-wrap gap-3">
                      {post.partnerTag && (
                        <span className="inline-flex items-center gap-1 text-[12px] font-bold text-[var(--brand-primary)]">
                          <Users size={12} />
                          with {post.partnerTag}
                        </span>
                      )}
                      {post.eventPrepStamp && (
                        <span className="inline-flex items-center gap-1 text-[12px] font-bold text-[var(--brand-accent)]">
                          <Flag size={12} />
                          {post.eventPrepStamp}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Core Proof Strip */}
                  <div className="flex items-center gap-3 rounded-2xl bg-[var(--bg-surface)] p-3">
                    <MuscleHeatmap intensity={post.muscleIntensity} compact />
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-[15px] leading-snug font-bold text-[var(--ink-primary)]">
                        {post.title} · Checkpoint{' '}
                        <span className="num-tabular">#{post.checkpointNumber}</span>
                      </p>
                      <p className="mt-0.5 text-[13px] font-semibold text-[var(--brand-primary)]">
                        {displayedMilestone}
                      </p>
                      {post.shownPrNumber && (
                        <span className="mt-1 inline-flex items-center gap-1 text-[11.5px] font-bold text-[var(--brand-accent)]">
                          <Award size={12} />
                          PR · {post.shownPrNumber}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 1-line human note + 1-Tap Sarvam Translate */}
                  {displayedNote && (
                    <p className="text-[14px] leading-relaxed font-medium text-[var(--ink-primary)]">
                      {displayedNote}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={isTranslating}
                      onClick={() => void handleToggleTranslatePost(post)}
                      className="larch-flow-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--bg-surface)] px-3 text-[12px] font-bold text-[var(--brand-primary)]"
                    >
                      {isTranslating ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Languages size={14} />
                      )}
                      <span>{isTranslatedView ? 'Show original' : 'Translate'}</span>
                    </button>
                    {isTranslatedView && translatedEntry && (
                      <span className="num-tabular text-[11px] font-semibold text-[var(--ink-muted)]">
                        Sarvam Translate · {translatedEntry.latencyMs}ms
                      </span>
                    )}
                  </div>

                  {/* Respect Avatar Strip */}
                  <div className="flex items-center gap-2">
                    {post.respectFriends.length > 0 && (
                      <div className="flex -space-x-1.5">
                        {post.respectFriends.slice(0, 3).map((friendName) => (
                          <span
                            key={friendName}
                            className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[var(--brand-primary-soft)] text-[10px] font-bold text-[var(--brand-primary)]"
                          >
                            {getInitials(friendName)}
                          </span>
                        ))}
                      </div>
                    )}
                    <span className="text-[12px] font-semibold text-[var(--ink-muted)]">
                      {respectLabel}
                    </span>
                  </div>

                  {/* Interaction Footer */}
                  <div className="flex items-center gap-2 border-t border-[var(--border-subtle)] pt-2.5">
                    <button
                      type="button"
                      onClick={() => handleRespectClick(post.id)}
                      aria-pressed={post.respectedByMe}
                      className={`larch-flow-btn flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border px-3 text-[13px] font-bold ${
                        poppingPostId === post.id ? 'larch-respect-pop' : ''
                      }`}
                      style={{
                        backgroundColor: post.respectedByMe
                          ? 'var(--brand-primary-soft)'
                          : 'var(--bg-surface)',
                        borderColor: post.respectedByMe
                          ? 'var(--brand-primary)'
                          : 'var(--border-subtle)',
                        color: post.respectedByMe ? 'var(--brand-primary)' : 'var(--ink-primary)',
                      }}
                    >
                      <HandHeart size={16} />
                      <span>Respect</span>
                      <span className="num-tabular">{post.respectCount}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCommentsPostId((prev) => (prev === post.id ? null : post.id))
                      }
                      aria-expanded={isCommentsOpen}
                      className="larch-flow-btn flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-[13px] font-bold text-[var(--ink-primary)]"
                    >
                      <MessageCircle size={16} />
                      <span className="num-tabular">{post.comments.length}</span>
                    </button>
                  </div>

                  {/* Expandable inline cheers */}
                  {isCommentsOpen && (
                    <div className="flex flex-col gap-2 rounded-2xl bg-[var(--bg-surface)] p-3">
                      {post.comments.length === 0 ? (
                        <p className="text-[12px] font-semibold text-[var(--ink-muted)]">
                          No cheers yet. Leave a quick note for {post.authorName}.
                        </p>
                      ) : (
                        <ul className="flex flex-col gap-1.5">
                          {post.comments.map((comment) => (
                            <li key={comment.id} className="text-[13px] leading-snug">
                              <span className="font-bold text-[var(--ink-primary)]">
                                {comment.author}:{' '}
                              </span>
                              <span className="font-medium text-[var(--ink-muted)]">
                                {comment.text}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}

                      <form
                        onSubmit={(e) => handleCommentSubmit(post.id, e)}
                        className="mt-1 flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={commentDrafts[post.id] ?? ''}
                          onChange={(e) =>
                            setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          maxLength={120}
                          placeholder="Add a quick cheer..."
                          aria-label={`Add a quick cheer for ${post.authorName}`}
                          className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 text-[13px] font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                        />
                        <button
                          type="submit"
                          aria-label="Send cheer"
                          className="larch-flow-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
                          style={{
                            backgroundColor: 'var(--brand-primary)',
                            color: 'var(--brand-primary-ink)',
                          }}
                        >
                          <Send size={16} />
                        </button>
                      </form>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      ) : subView === 'profiles' ? (
        <section aria-label="Club Profiles" className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setProfileFilter('all')}
                aria-pressed={profileFilter === 'all'}
                className="min-h-[40px] rounded-lg border px-3.5 text-[12.5px] font-bold transition-colors"
                style={{
                  backgroundColor:
                    profileFilter === 'all' ? 'var(--brand-primary-soft)' : 'var(--bg-surface-alt)',
                  borderColor:
                    profileFilter === 'all' ? 'var(--brand-primary)' : 'var(--border-subtle)',
                  color: profileFilter === 'all' ? 'var(--brand-primary)' : 'var(--ink-muted)',
                }}
              >
                All Lifters
              </button>
              <button
                type="button"
                onClick={() => setProfileFilter('following')}
                aria-pressed={profileFilter === 'following'}
                className="min-h-[40px] rounded-lg border px-3.5 text-[12.5px] font-bold transition-colors"
                style={{
                  backgroundColor:
                    profileFilter === 'following'
                      ? 'var(--brand-primary-soft)'
                      : 'var(--bg-surface-alt)',
                  borderColor:
                    profileFilter === 'following' ? 'var(--brand-primary)' : 'var(--border-subtle)',
                  color:
                    profileFilter === 'following' ? 'var(--brand-primary)' : 'var(--ink-muted)',
                }}
              >
                Following
              </button>
            </div>
            <span className="num-tabular text-[12px] font-bold text-[var(--ink-muted)]">
              {visibleProfiles.length} profiles
            </span>
          </div>

          <div className="flex flex-col gap-3">
            {visibleProfiles.map((member) => {
              const isFollowing = Boolean(followingIds[member.id]);
              return (
                <article
                  key={member.id}
                  className="flex flex-col gap-3 rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4"
                  style={{ boxShadow: 'var(--shadow-card)' }}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSelectedMemberId(member.id)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                    >
                      <div
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-display text-[13.5px] font-extrabold"
                        style={{
                          backgroundColor: 'var(--brand-primary-soft)',
                          color: 'var(--brand-primary)',
                        }}
                      >
                        {member.initials}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-display text-[15px] font-bold text-[var(--ink-primary)]">
                          {member.name}
                        </p>
                        <p className="truncate text-[12px] font-semibold text-[var(--ink-muted)]">
                          {member.handle} · {member.totalCheckpoints} checkpoints · {member.weeklyRhythm}d/wk
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleFollow(member.id)}
                      aria-pressed={isFollowing}
                      className="min-h-[36px] shrink-0 rounded-lg border px-3 text-[12px] font-bold transition-colors cursor-pointer"
                      style={{
                        backgroundColor: isFollowing
                          ? 'var(--brand-primary-soft)'
                          : 'var(--brand-primary)',
                        borderColor: 'var(--brand-primary)',
                        color: isFollowing
                          ? 'var(--brand-primary)'
                          : 'var(--brand-primary-ink)',
                      }}
                    >
                      {isFollowing ? 'Following' : 'Follow'}
                    </button>
                  </div>

                  {member.sharedSplitTitle && (
                    <button
                      type="button"
                      onClick={() => setSelectedMemberId(member.id)}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface)] px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--brand-primary-soft)] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.06em] text-[var(--brand-primary)] uppercase">
                          <Dumbbell size={11} />
                          <span>Shared Split</span>
                        </p>
                        <p className="truncate text-[13.5px] font-bold text-[var(--ink-primary)]">
                          {member.sharedSplitTitle}
                        </p>
                      </div>
                      <ChevronRight size={16} className="shrink-0 text-[var(--ink-muted)]" />
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <section aria-label="Friends Board" className="flex flex-col gap-4">
          {/* Calm honesty strip */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3">
            <ShieldCheck size={18} className="mt-0.5 shrink-0 text-[var(--brand-primary)]" />
            <p className="text-[13px] leading-snug font-semibold text-[var(--ink-primary)]">
              Only mutual friends appear here. Real friends keep it honest.
            </p>
          </div>

          {/* Period toggle */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setBoardPeriod('month')}
              aria-pressed={boardPeriod === 'month'}
              className="min-h-[44px] rounded-xl border px-4 text-[13px] font-bold transition-colors"
              style={{
                backgroundColor:
                  boardPeriod === 'month' ? 'var(--brand-primary-soft)' : 'var(--bg-surface-alt)',
                borderColor:
                  boardPeriod === 'month' ? 'var(--brand-primary)' : 'var(--border-subtle)',
                color: boardPeriod === 'month' ? 'var(--brand-primary)' : 'var(--ink-muted)',
              }}
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => setBoardPeriod('all')}
              aria-pressed={boardPeriod === 'all'}
              className="min-h-[44px] rounded-xl border px-4 text-[13px] font-bold transition-colors"
              style={{
                backgroundColor:
                  boardPeriod === 'all' ? 'var(--brand-primary-soft)' : 'var(--bg-surface-alt)',
                borderColor:
                  boardPeriod === 'all' ? 'var(--brand-primary)' : 'var(--border-subtle)',
                color: boardPeriod === 'all' ? 'var(--brand-primary)' : 'var(--ink-muted)',
              }}
            >
              All Checkpoints
            </button>
          </div>

          {/* Ranked Mutual Friends List */}
          <div className="flex flex-col gap-2.5">
            {boardRows.map((row, index) => (
              <div
                key={row.id}
                className="flex min-h-[68px] items-center justify-between gap-3 rounded-[18px] bg-[var(--bg-surface-alt)] px-3.5 py-3"
                style={{
                  border: row.isSelf
                    ? '2px solid var(--brand-primary)'
                    : '1px solid var(--border-subtle)',
                  boxShadow: 'var(--shadow-card)',
                }}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="num-tabular w-5 text-center font-display text-[15px] font-bold text-[var(--ink-muted)]">
                    {index + 1}
                  </span>
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-[13px] font-bold"
                    style={{
                      backgroundColor: row.isSelf
                        ? 'var(--brand-primary)'
                        : 'var(--brand-primary-soft)',
                      color: row.isSelf ? 'var(--brand-primary-ink)' : 'var(--brand-primary)',
                    }}
                  >
                    {row.initials}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-bold text-[var(--ink-primary)]">
                      {row.name}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] font-semibold text-[var(--ink-muted)]">
                      <span className="num-tabular">
                        {row.weeklyDone}/{row.weeklyTarget} wk
                      </span>
                      {row.eventPrepLabel && (
                        <span className="text-[11px] font-bold text-[var(--brand-accent)]">
                          · {row.eventPrepLabel}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <p className="num-tabular font-display text-[18px] font-extrabold text-[var(--ink-primary)]">
                    {row.score}
                  </p>
                  <p className="text-[11px] font-semibold text-[var(--ink-muted)]">checkpoints</p>
                </div>
              </div>
            ))}
          </div>

          {/* Pending Mutual Requests */}
          {pendingFriends.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <h2 className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
                Pending Mutual Requests
              </h2>
              {pendingFriends.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-col gap-3 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-3.5"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand-primary-soft)] font-display text-[13px] font-bold text-[var(--brand-primary)]">
                      {req.initials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-bold text-[var(--ink-primary)]">
                        {req.name}
                      </p>
                      <p className="text-[12px] font-semibold text-[var(--ink-muted)]">
                        Code {req.inviteCode} · {req.allCheckpoints} checkpoints
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onAcceptFriend(req.id)}
                      className="larch-flow-btn flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-[13px] font-bold"
                      style={{
                        backgroundColor: 'var(--brand-primary)',
                        color: 'var(--brand-primary-ink)',
                      }}
                    >
                      <UserCheck size={16} />
                      <span>Accept</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeclineFriend(req.id)}
                      className="larch-flow-btn flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] font-bold text-[var(--ink-primary)]"
                    >
                      <X size={16} />
                      <span>Decline</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Bottom Invite CTA */}
          <button
            type="button"
            onClick={() => {
              setInviteFeedback(null);
              setInviteOpen(true);
            }}
            className="larch-flow-btn flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl text-[15px] font-bold"
            style={{
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--brand-primary-ink)',
            }}
          >
            <UserPlus size={18} />
            <span>Invite a Training Partner</span>
          </button>
        </section>
      )}

      {/* Member Profile & Shared Workout Split Modal */}
      {selectedMember && (
        <ClubProfileModal
          member={selectedMember}
          memberPosts={selectedMemberPosts}
          isFollowing={Boolean(followingIds[selectedMember.id])}
          onToggleFollow={handleToggleFollow}
          onAdoptSplit={onAdoptSplit}
          onClose={() => setSelectedMemberId(null)}
        />
      )}

      {/* Invite & Add Friend Sheet */}
      {inviteOpen && (
        <ModalShell
          title="Invite a Training Partner"
          subtitle="Mutual friends keep checkpoints honest"
          onClose={() => setInviteOpen(false)}
          variant="sheet"
        >
          <div className="flex flex-col gap-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4">
              <span className="text-[12px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
                Your Friend Code
              </span>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="num-tabular font-display text-[22px] font-extrabold tracking-wide text-[var(--ink-primary)]">
                  {profile.inviteCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="larch-flow-btn flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-[13px] font-bold text-[var(--ink-primary)]"
                >
                  {copiedCode ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>
            </div>

            <form onSubmit={handleAddFriendSubmit} className="flex flex-col gap-3">
              <span className="text-[12px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
                Add Friend by Code
              </span>
              <input
                type="text"
                value={friendCodeInput}
                onChange={(e) => setFriendCodeInput(e.target.value)}
                maxLength={20}
                placeholder="e.g. LARCH-8812"
                required
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 text-[14px] font-bold text-[var(--ink-primary)] uppercase placeholder:normal-case placeholder:text-[var(--ink-muted)]"
              />
              <input
                type="text"
                value={friendNameInput}
                onChange={(e) => setFriendNameInput(e.target.value)}
                maxLength={28}
                placeholder="Friend's name (optional)"
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 text-[14px] font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
              />
              {inviteFeedback && (
                <p
                  aria-live="polite"
                  className="rounded-xl bg-[var(--state-success-bg)] px-3 py-2 text-[13px] font-bold text-[var(--state-success-ink)]"
                >
                  {inviteFeedback}
                </p>
              )}
              <button
                type="submit"
                className="larch-flow-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl text-[14px] font-bold"
                style={{
                  backgroundColor: 'var(--brand-primary)',
                  color: 'var(--brand-primary-ink)',
                }}
              >
                <UserPlus size={17} />
                <span>Add Friend by Code</span>
              </button>
            </form>
          </div>
        </ModalShell>
      )}
    </div>
  );
};
