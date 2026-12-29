import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  CalendarRange,
  Check,
  ChevronRight,
  Copy,
  Dumbbell,
  HandHeart,
  Languages,
  Loader2,
  MapPin,
  MessageCircle,
  Pencil,
  Search,
  Send,
  Settings,
  Share2,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  ClubMemberProfile,
  ClubPost,
  MutualFriend,
  SupportedLanguageCode,
  UserProfile,
  WorkoutCheckpoint,
  WorkoutRoutine,
} from '../../contracts/types';
import { getLanguageOption, normalizeLanguageCode } from '../../lib/i18n';
import { translateText } from '../../lib/sarvamClient';
import { SEED_CLUB_PROFILES } from '../../lib/seedData';
import { computeTotalVolume } from '../../lib/workoutLogic';
import { ModalShell } from '../common/ModalShell';
import { MuscleHeatmap } from '../common/MuscleHeatmap';
import { ClubProfileModal } from './ClubProfileModal';

export type ConnectSubView = 'feed' | 'discover' | 'profile' | 'board' | 'connections';
export type ConnectionListTab = 'mutual' | 'followers' | 'following' | 'for_you';

export interface ClubTabProps {
  profile: UserProfile;
  checkpoints: WorkoutCheckpoint[];
  posts: ClubPost[];
  friends: MutualFriend[];
  clubSource: 'supabase' | 'local_fallback';
  initialSubView?: 'feed' | 'discover' | 'profile' | 'profiles' | 'board';
  navNonce?: number;
  onToggleRespect: (postId: string) => Promise<void>;
  onAddComment: (postId: string, text: string) => Promise<void>;
  onAcceptFriend: (id: string) => Promise<void>;
  onDeclineFriend: (id: string) => Promise<void>;
  onAddFriendByCode: (code: string, name?: string) => Promise<void>;
  onAdoptSplit?: (routines: WorkoutRoutine[], authorName: string) => Promise<void>;
  onOpenSettings?: (editProfile?: boolean) => void;
  onOpenStage2?: () => void;
  onJumpToTab?: (tab: 'you' | 'plan' | 'log' | 'stats', statsView?: 'overview' | 'muscles' | 'lifts' | 'vault') => void;
  onOpenCheckpointLogs?: (checkpointId: string) => void;
  onOpenSplitImport?: () => void;
}

const BLOCKED_STORAGE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function parseFollowingStorage(
  raw: string | null,
  fallback: Record<string, boolean>,
): Record<string, boolean> {
  const safeMap: Record<string, boolean> = Object.assign(Object.create(null), fallback);
  if (!raw) return safeMap;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return safeMap;
    }
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!BLOCKED_STORAGE_KEYS.has(key) && typeof val === 'boolean') {
        safeMap[key] = val;
      }
    }
  } catch {
    // Ignore malformed storage entries
  }
  return safeMap;
}

const DISCOVER_PHOTOS: Record<string, string> = {
  'Meera Nair': '/images/editorial/runner-twilight.jpg',
  'Rohan Deshmukh': '/images/editorial/stairs-spotlight.jpg',
  'Priya Subramanian': '/images/editorial/track-stillness.jpg',
  'Kabir Malhotra': '/images/editorial/barbell-chiaroscuro.jpg',
  'Ananya Verma': '/images/editorial/partners-track.jpg',
  'Dev Kulkarni': '/images/editorial/sprint-momentum.jpg',
};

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

function computeProfileCompletion(profile: UserProfile): number {
  let score = 0;
  if (profile.name.trim()) score += 20;
  if (profile.handle?.trim()) score += 15;
  if (profile.city?.trim()) score += 15;
  if (profile.bio?.trim()) score += 15;
  if (profile.preferredSplit?.trim()) score += 15;
  if (profile.stage2Completed) score += 10;
  if (profile.avatarUrl) score += 10;
  return Math.min(100, score);
}

function resolveInitialView(
  raw?: 'feed' | 'discover' | 'profile' | 'profiles' | 'board',
): ConnectSubView {
  if (raw === 'profiles' || raw === 'discover') return 'discover';
  if (raw === 'profile') return 'profile';
  if (raw === 'board') return 'board';
  return 'feed';
}

export const ClubTab: React.FC<ClubTabProps> = ({
  profile,
  checkpoints,
  posts,
  friends,
  initialSubView = 'feed',
  navNonce = 0,
  onToggleRespect,
  onAddComment,
  onAcceptFriend,
  onDeclineFriend,
  onAddFriendByCode,
  onAdoptSplit,
  onOpenSettings,
  onOpenStage2,
  onJumpToTab,
  onOpenCheckpointLogs,
  onOpenSplitImport,
}) => {
  const [subView, setSubView] = useState<ConnectSubView>(() =>
    resolveInitialView(initialSubView),
  );
  const [returnSubView, setReturnSubView] = useState<ConnectSubView | null>(null);
  const [connectionsTab, setConnectionsTab] = useState<ConnectionListTab>('followers');
  const [connectionsQuery, setConnectionsQuery] = useState('');

  useEffect(() => {
    if (navNonce > 0) {
      setSubView(resolveInitialView(initialSubView));
      setReturnSubView(null);
    }
  }, [initialSubView, navNonce]);

  const navigateFromProfile = (next: ConnectSubView, connTab?: ConnectionListTab) => {
    setReturnSubView('profile');
    if (connTab) {
      setConnectionsTab(connTab);
      setConnectionsQuery('');
    }
    setSubView(next);
  };
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [dismissedSuggestions, setDismissedSuggestions] = useState<Record<string, boolean>>({});
  const [followingIds, setFollowingIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = Object.create(null);
    for (const member of SEED_CLUB_PROFILES) {
      initial[member.id] = member.following;
    }
    try {
      const saved = window.localStorage.getItem('larch_club_following');
      return parseFollowingStorage(saved, initial);
    } catch {
      return initial;
    }
  });

  const respectInFlightRef = useRef<Set<string>>(new Set());
  const commentInFlightRef = useRef<Set<string>>(new Set());
  const translateInFlightRef = useRef<Set<string>>(new Set());
  const addFriendInFlightRef = useRef(false);
  const [addingFriend, setAddingFriend] = useState(false);

  const [discoverQuery, setDiscoverQuery] = useState('');
  const [boardPeriod, setBoardPeriod] = useState<'month' | 'all'>('month');
  const [profileMetric, setProfileMetric] = useState<'sessions' | 'sets' | 'volume'>('sessions');
  const [expandedCommentsPostId, setExpandedCommentsPostId] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [poppingPostId, setPoppingPostId] = useState<string | null>(null);
  const [mapPreviewPostIds, setMapPreviewPostIds] = useState<Record<string, boolean>>({});
  const [inviteOpen, setInviteOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [sharedProfileNotice, setSharedProfileNotice] = useState(false);
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [friendNameInput, setFriendNameInput] = useState('');
  const [inviteFeedback, setInviteFeedback] = useState<string | null>(null);

  // Translate each post into the user's Settings language (or fall back to Hindi/English if already matching)
  const userLang = useMemo<SupportedLanguageCode>(
    () => normalizeLanguageCode(profile.voiceLanguage),
    [profile.voiceLanguage],
  );

  const getPostTargetLang = (post: ClubPost): SupportedLanguageCode => {
    const postLang = post.noteLanguageCode ?? 'en-IN';
    if (postLang !== userLang) return userLang;
    return userLang === 'en-IN' ? 'hi-IN' : 'en-IN';
  };

  const [translatedPosts, setTranslatedPosts] = useState<
    Record<string, { humanNote: string; relativeMilestone: string }>
  >({});
  const [showingTranslated, setShowingTranslated] = useState<Record<string, boolean>>({});
  const [translatingPostId, setTranslatingPostId] = useState<string | null>(null);

  const followingCount = useMemo(
    () => Object.values(followingIds).filter(Boolean).length,
    [followingIds],
  );
  const acceptedFriends = useMemo(
    () => friends.filter((f) => f.status === 'accepted'),
    [friends],
  );
  const pendingFriends = useMemo(
    () => friends.filter((f) => f.status === 'pending_incoming'),
    [friends],
  );

  // Unified Instagram-style connection directory (Mutual | Followers | Following | For You)
  const allConnectionAccounts = useMemo(() => {
    const byName = new Map<
      string,
      {
        id: string;
        name: string;
        handle: string;
        initials: string;
        avatarUrl?: string;
        city: string;
        subtitle: string;
        isMutual: boolean;
        isFollower: boolean;
      }
    >();

    for (const member of SEED_CLUB_PROFILES) {
      byName.set(member.name.toLowerCase(), {
        id: member.id,
        name: member.name,
        handle: member.handle.replace(/^@/, ''),
        initials: member.initials,
        avatarUrl: member.avatarUrl,
        city: member.city,
        subtitle: member.sharedSplitTitle ?? `${member.city} · ${member.weeklyRhythm}d/wk`,
        isMutual: member.isMutualFriend,
        isFollower: member.isMutualFriend || member.followersCount >= 2,
      });
    }

    for (const friend of acceptedFriends) {
      const key = friend.name.toLowerCase();
      const existing = byName.get(key);
      if (existing) {
        existing.isMutual = true;
        existing.isFollower = true;
      } else {
        byName.set(key, {
          id: friend.id,
          name: friend.name,
          handle: friend.name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'friend',
          initials: friend.initials,
          city: 'India',
          subtitle: `${friend.weeklyDone}/${friend.weeklyTarget} wk · ${friend.allCheckpoints} sessions`,
          isMutual: true,
          isFollower: true,
        });
      }
    }

    return Array.from(byName.values());
  }, [acceptedFriends]);

  const mutualAccounts = useMemo(
    () => allConnectionAccounts.filter((a) => a.isMutual),
    [allConnectionAccounts],
  );
  const followerAccounts = useMemo(
    () => allConnectionAccounts.filter((a) => a.isFollower),
    [allConnectionAccounts],
  );
  const followingAccounts = useMemo(
    () => allConnectionAccounts.filter((a) => Boolean(followingIds[a.id])),
    [allConnectionAccounts, followingIds],
  );
  const forYouAccounts = useMemo(
    () => allConnectionAccounts.filter((a) => !followingIds[a.id]),
    [allConnectionAccounts, followingIds],
  );

  const visibleConnectionAccounts = useMemo(() => {
    const base =
      connectionsTab === 'mutual'
        ? mutualAccounts
        : connectionsTab === 'followers'
          ? followerAccounts
          : connectionsTab === 'following'
            ? followingAccounts
            : forYouAccounts.length > 0
              ? forYouAccounts
              : allConnectionAccounts;
    const q = connectionsQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.handle.toLowerCase().includes(q) ||
        a.city.toLowerCase().includes(q) ||
        a.subtitle.toLowerCase().includes(q),
    );
  }, [
    allConnectionAccounts,
    connectionsQuery,
    connectionsTab,
    followerAccounts,
    followingAccounts,
    forYouAccounts,
    mutualAccounts,
  ]);

  const suggestedAthletes = useMemo(
    () =>
      SEED_CLUB_PROFILES.filter((m) => !dismissedSuggestions[m.id]).slice(0, 6),
    [dismissedSuggestions],
  );

  const feedPosts = useMemo(
    () => posts.filter((p) => p.visibility === 'friends'),
    [posts],
  );

  const discoverPosts = useMemo(() => {
    const q = discoverQuery.trim().toLowerCase();
    const base = posts.filter((p) => p.visibility === 'public' || p.visibility === 'friends');
    if (!q) return base;
    return base.filter(
      (p) =>
        p.authorName.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.humanNote.toLowerCase().includes(q),
    );
  }, [posts, discoverQuery]);

  const discoveredProfiles = useMemo(() => {
    const q = discoverQuery.trim().toLowerCase();
    if (!q) return SEED_CLUB_PROFILES;
    return SEED_CLUB_PROFILES.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.handle.toLowerCase().includes(q) ||
        m.city.toLowerCase().includes(q) ||
        (m.sharedSplitTitle?.toLowerCase().includes(q) ?? false) ||
        m.bio.toLowerCase().includes(q),
    );
  }, [discoverQuery]);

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

  const profileCompletionPct = useMemo(() => computeProfileCompletion(profile), [profile]);
  const displayHandle =
    profile.handle ?? `@${profile.name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'lifter'}`;

  const profileChartBars = useMemo(() => {
    const recent = [...checkpoints]
      .sort((a, b) => a.checkpointNumber - b.checkpointNumber)
      .slice(-7);
    const items = recent.map((cp) => {
      const sets = cp.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);
      const vol = computeTotalVolume(cp.exercises);
      const value =
        profileMetric === 'sessions'
          ? 1
          : profileMetric === 'sets'
            ? sets
            : Math.round(vol / 100);
      return {
        id: cp.id,
        label: `#${cp.checkpointNumber}`,
        value: Math.max(1, value),
        rawLabel:
          profileMetric === 'sessions'
            ? '1'
            : profileMetric === 'sets'
              ? `${sets}`
              : `${(vol / 1000).toFixed(1)}t`,
      };
    });
    const maxVal = Math.max(1, ...items.map((i) => i.value));
    return items.map((i) => ({ ...i, pct: Math.max(16, Math.round((i.value / maxVal) * 100)) }));
  }, [checkpoints, profileMetric]);

  const recentOwnWorkouts = useMemo(
    () => [...checkpoints].sort((a, b) => b.checkpointNumber - a.checkpointNumber).slice(0, 5),
    [checkpoints],
  );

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

  const selectedMember = useMemo(() => {
    if (!selectedMemberId) return null;
    const seeded = SEED_CLUB_PROFILES.find((m) => m.id === selectedMemberId);
    if (seeded) return seeded;
    const friend = acceptedFriends.find((f) => f.id === selectedMemberId);
    if (!friend) return null;
    const matchedByName = findMemberByName(friend.name);
    if (matchedByName) return matchedByName;
    return {
      id: friend.id,
      name: friend.name,
      handle: `@${friend.name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'friend'}`,
      initials: friend.initials,
      city: 'India',
      bio: `${friend.weeklyDone}/${friend.weeklyTarget} sessions this week.`,
      weeklyRhythm: friend.weeklyTarget,
      totalCheckpoints: friend.allCheckpoints,
      monthlyCheckpoints: friend.monthlyCheckpoints,
      eventPrepLabel: friend.eventPrepLabel,
      followersCount: 1,
      following: true,
      isMutualFriend: true,
      recentMuscleIntensity: {
        chest: 2 as const,
        back: 2 as const,
        shoulders: 1 as const,
        biceps: 1 as const,
        triceps: 1 as const,
        quads: 2 as const,
        hamstrings: 1 as const,
        glutes: 1 as const,
        calves: 0 as const,
        core: 2 as const,
      },
    };
  }, [selectedMemberId, acceptedFriends]);

  const selectedMemberPosts = useMemo(() => {
    if (!selectedMember) return [];
    return posts.filter(
      (p) => p.authorName.trim().toLowerCase() === selectedMember.name.trim().toLowerCase(),
    );
  }, [posts, selectedMember]);

  const handleRespectClick = async (postId: string) => {
    if (respectInFlightRef.current.has(postId)) return;
    respectInFlightRef.current.add(postId);
    setPoppingPostId(postId);
    window.setTimeout(() => setPoppingPostId(null), 220);
    try {
      await onToggleRespect(postId);
    } finally {
      respectInFlightRef.current.delete(postId);
    }
  };

  const handleCommentSubmit = async (postId: string, event: React.FormEvent) => {
    event.preventDefault();
    if (commentInFlightRef.current.has(postId)) return;
    const text = (commentDrafts[postId] ?? '').trim();
    if (!text) return;
    commentInFlightRef.current.add(postId);
    try {
      await onAddComment(postId, text);
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    } finally {
      commentInFlightRef.current.delete(postId);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard?.writeText(profile.inviteCode);
    } catch {
      // Ignore clipboard failures
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleShareProfile = async () => {
    const shareText = `Follow ${profile.name} (${displayHandle}) on Larch · Code ${profile.inviteCode}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${profile.name} on Larch`, text: shareText });
      } else {
        await navigator.clipboard?.writeText(shareText);
      }
    } catch {
      // Ignore share cancellation
    }
    setSharedProfileNotice(true);
    window.setTimeout(() => setSharedProfileNotice(false), 1800);
  };

  const handleAddFriendSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (addFriendInFlightRef.current) return;
    const code = friendCodeInput.trim().toUpperCase();
    if (!code) return;
    addFriendInFlightRef.current = true;
    setAddingFriend(true);
    try {
      await onAddFriendByCode(code, friendNameInput.trim() || undefined);
      setFriendCodeInput('');
      setFriendNameInput('');
      setInviteFeedback(`Added training partner (${code}) to your mutual board.`);
    } finally {
      addFriendInFlightRef.current = false;
      setAddingFriend(false);
    }
  };

  const handleToggleTranslatePost = async (post: ClubPost) => {
    if (translateInFlightRef.current.has(post.id)) return;
    const targetLang = getPostTargetLang(post);
    const cacheKey = `${post.id}:${targetLang}`;
    if (showingTranslated[post.id] && translatedPosts[cacheKey]) {
      setShowingTranslated((prev) => ({ ...prev, [post.id]: false }));
      return;
    }

    if (translatedPosts[cacheKey]) {
      setShowingTranslated((prev) => ({ ...prev, [post.id]: true }));
      return;
    }

    translateInFlightRef.current.add(post.id);
    setTranslatingPostId(post.id);
    try {
      const sourceLang = post.noteLanguageCode ?? 'auto';
      const noteRes = post.humanNote
        ? await translateText({
            input: post.humanNote,
            sourceLanguageCode: sourceLang,
            targetLanguageCode: targetLang,
            mode: 'modern-colloquial',
          })
        : null;

      setTranslatedPosts((prev) => ({
        ...prev,
        [cacheKey]: {
          humanNote: noteRes?.translatedText ?? post.humanNote,
          relativeMilestone: post.relativeMilestone,
        },
      }));
      setShowingTranslated((prev) => ({ ...prev, [post.id]: true }));
    } finally {
      translateInFlightRef.current.delete(post.id);
      setTranslatingPostId((prev) => (prev === post.id ? null : prev));
    }
  };

  const renderPostCard = (post: ClubPost, isDiscoverCard: boolean) => {
    const isCommentsOpen = expandedCommentsPostId === post.id;
    const targetLang = getPostTargetLang(post);
    const translateCacheKey = `${post.id}:${targetLang}`;
    const translatedEntry = translatedPosts[translateCacheKey];
    const isTranslatedView = Boolean(showingTranslated[post.id] && translatedEntry);
    const isTranslating = translatingPostId === post.id;
    const displayedNote = isTranslatedView ? translatedEntry.humanNote : post.humanNote;
    const sourceLangOpt = post.noteLanguageCode
      ? getLanguageOption(post.noteLanguageCode)
      : null;
    const targetLangOpt = getLanguageOption(targetLang);
    const matchedMember = findMemberByName(post.authorName);
    const isFollowingAuthor = matchedMember ? Boolean(followingIds[matchedMember.id]) : false;
    const discoverPhoto = isDiscoverCard ? DISCOVER_PHOTOS[post.authorName] : undefined;
    const showingMapOverlay = Boolean(mapPreviewPostIds[post.id]);
    const topComment = post.comments[0];

    return (
      <article
        key={post.id}
        className="flex flex-col gap-3 rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        {/* Author Header */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (matchedMember) setSelectedMemberId(matchedMember.id);
            }}
            disabled={!matchedMember}
            className="flex min-w-0 items-center gap-2.5 text-left disabled:cursor-default cursor-pointer"
          >
            {matchedMember?.avatarUrl ? (
              <img
                src={matchedMember.avatarUrl}
                alt={post.authorName}
                loading="lazy"
                decoding="async"
                className="h-10 w-10 shrink-0 rounded-full object-cover object-top"
              />
            ) : (
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-[13px] font-bold"
                style={{
                  backgroundColor: 'var(--brand-primary-soft)',
                  color: 'var(--brand-primary)',
                }}
              >
                {post.authorInitials}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate font-display text-[14.5px] font-bold text-[var(--ink-primary)] hover:text-[var(--brand-primary)]">
                {post.authorName}
              </p>
              <p className="flex items-center gap-1 truncate text-[11.5px] font-semibold text-[var(--ink-muted)]">
                <span>{formatRelativeTime(post.createdAt)}</span>
                {matchedMember?.city && (
                  <>
                    <span>·</span>
                    <MapPin size={10} className="shrink-0" />
                    <span className="truncate">{matchedMember.city}</span>
                  </>
                )}
              </p>
            </div>
          </button>

          {isDiscoverCard && matchedMember ? (
            <button
              type="button"
              onClick={() => handleToggleFollow(matchedMember.id)}
              aria-pressed={isFollowingAuthor}
              className="shrink-0 rounded-full px-3 py-1.5 text-[12px] font-bold transition-colors cursor-pointer"
              style={{
                backgroundColor: isFollowingAuthor
                  ? 'var(--brand-primary-soft)'
                  : 'transparent',
                color: 'var(--brand-primary)',
              }}
            >
              {isFollowingAuthor ? 'Following' : '+ Follow'}
            </button>
          ) : matchedMember?.sharedSplitTitle ? (
            <button
              type="button"
              onClick={() => setSelectedMemberId(matchedMember.id)}
              className="shrink-0 text-[12px] font-bold text-[var(--brand-primary)] hover:underline cursor-pointer"
            >
              Split
            </button>
          ) : null}
        </div>

        {/* Workout Title + Caption */}
        <div>
          <h3 className="font-display text-[16.5px] leading-snug font-extrabold text-[var(--ink-primary)]">
            {post.title}
          </h3>
          {displayedNote && (
            <div className="mt-1">
              <p className="line-clamp-3 text-[13.5px] leading-relaxed font-medium text-[var(--ink-muted)]">
                {displayedNote}
              </p>
              {isTranslatedView && sourceLangOpt && sourceLangOpt.code !== targetLang && (
                <p className="mt-0.5 text-[11px] font-semibold text-[var(--brand-primary)]">
                  Translated from {sourceLangOpt.englishLabel}
                </p>
              )}
            </div>
          )}
        </div>

        {/* 3-Column Metrics Strip (Hevy-inspired structure, zero forced duration timers) */}
        <div
          className="grid grid-cols-3 gap-2 py-2"
          style={{
            borderTop: '1px solid var(--border-subtle)',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div>
            <p className="text-[10.5px] font-bold text-[var(--ink-muted)]">Checkpoint</p>
            <p className="num-tabular font-display mt-0.5 text-[14px] font-extrabold text-[var(--ink-primary)]">
              #{post.checkpointNumber}
            </p>
          </div>
          <div>
            <p className="text-[10.5px] font-bold text-[var(--ink-muted)]">
              {post.partnerTag ? 'Partner' : 'Rhythm'}
            </p>
            <p className="truncate font-display mt-0.5 text-[14px] font-extrabold text-[var(--ink-primary)]">
              {post.partnerTag ?? `${matchedMember?.weeklyRhythm ?? 4}d / wk`}
            </p>
          </div>
          <div>
            <p className="text-[10.5px] font-bold text-[var(--ink-muted)]">Highlight</p>
            <p className="truncate font-display mt-0.5 text-[13.5px] font-extrabold text-[var(--brand-primary)]">
              {post.shownPrNumber ? (
                <span className="inline-flex items-center gap-1">
                  <Award size={12} />
                  PR
                </span>
              ) : post.eventPrepStamp ? (
                post.eventPrepStamp.split('·')[0].trim()
              ) : (
                'Steady'
              )}
            </p>
          </div>
        </div>

        {/* Visual Centerpiece: Discover Editorial Photo (with Map toggle) OR Clean Muscle Map Card */}
        {discoverPhoto && !showingMapOverlay ? (
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[16px] bg-[#11100D]">
            <img
              src={discoverPhoto}
              alt={`${post.authorName} ${post.title}`}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover object-center"
            />
            <button
              type="button"
              onClick={() =>
                setMapPreviewPostIds((prev) => ({ ...prev, [post.id]: true }))
              }
              className="absolute right-2.5 bottom-2.5 rounded-lg border border-white/20 bg-[#0A0907]/75 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-md cursor-pointer"
            >
              Muscle Map
            </button>
          </div>
        ) : (
          <div className="relative flex items-center justify-between gap-3 rounded-[16px] bg-[var(--bg-surface)] px-3.5 py-3">
            <MuscleHeatmap intensity={post.muscleIntensity} compact />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold tracking-[0.06em] text-[var(--brand-primary)] uppercase">
                Muscles Worked
              </p>
              <p className="mt-0.5 text-[12.5px] font-semibold text-[var(--ink-primary)]">
                {post.shownPrNumber
                  ? post.shownPrNumber
                  : post.eventPrepStamp || `Checkpoint #${post.checkpointNumber}`}
              </p>
            </div>
            {discoverPhoto && (
              <button
                type="button"
                onClick={() =>
                  setMapPreviewPostIds((prev) => ({ ...prev, [post.id]: false }))
                }
                className="shrink-0 text-[11px] font-bold text-[var(--brand-primary)] underline cursor-pointer"
              >
                Photo
              </button>
            )}
          </div>
        )}

        {/* Action Row (Respect | Comment | Translate) */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => void handleRespectClick(post.id)}
              aria-pressed={post.respectedByMe}
              className={`inline-flex min-h-[36px] items-center gap-1.5 text-[13px] font-bold transition-colors cursor-pointer ${
                poppingPostId === post.id ? 'larch-respect-pop' : ''
              }`}
              style={{
                color: post.respectedByMe ? 'var(--brand-primary)' : 'var(--ink-primary)',
              }}
            >
              <HandHeart size={18} strokeWidth={post.respectedByMe ? 2.4 : 1.9} />
              <span className="num-tabular">{post.respectCount}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setExpandedCommentsPostId((prev) => (prev === post.id ? null : post.id))
              }
              aria-expanded={isCommentsOpen}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-[13px] font-bold text-[var(--ink-primary)] cursor-pointer"
            >
              <MessageCircle size={18} strokeWidth={1.9} />
              <span className="num-tabular">{post.comments.length}</span>
            </button>
          </div>

          <button
            type="button"
            disabled={isTranslating}
            onClick={() => void handleToggleTranslatePost(post)}
            aria-label={
              isTranslatedView
                ? 'Show original'
                : `Translate to ${targetLangOpt.englishLabel}`
            }
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-[12px] font-bold text-[var(--brand-primary)] hover:bg-[var(--brand-primary-soft)] cursor-pointer"
          >
            {isTranslating ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Languages size={14} />
            )}
            <span>
              {isTranslatedView
                ? 'Original'
                : sourceLangOpt && sourceLangOpt.code !== userLang
                  ? `Translate · ${sourceLangOpt.englishLabel}`
                  : 'Translate'}
            </span>
          </button>
        </div>

        {/* Inline Top Comment Preview + Quick Comment Input */}
        {!isCommentsOpen && topComment && (
          <button
            type="button"
            onClick={() => setExpandedCommentsPostId(post.id)}
            className="text-left text-[12.5px] leading-snug text-[var(--ink-muted)]"
          >
            <span className="font-bold text-[var(--ink-primary)]">{topComment.author} </span>
            <span>{topComment.text}</span>
          </button>
        )}

        {isCommentsOpen && (
          <div className="flex flex-col gap-2 rounded-2xl bg-[var(--bg-surface)] p-3">
            {post.comments.length === 0 ? (
              <p className="text-[12px] font-semibold text-[var(--ink-muted)]">
                No cheers yet. Leave a note for {post.authorName}.
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {post.comments.map((comment) => (
                  <li key={comment.id} className="text-[12.5px] leading-snug">
                    <span className="font-bold text-[var(--ink-primary)]">
                      {comment.author}{' '}
                    </span>
                    <span className="font-medium text-[var(--ink-muted)]">{comment.text}</span>
                  </li>
                ))}
              </ul>
            )}

            <form
              onSubmit={(e) => void handleCommentSubmit(post.id, e)}
              className="mt-1 flex items-center gap-2"
            >
              <input
                type="text"
                value={commentDrafts[post.id] ?? ''}
                onChange={(e) =>
                  setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                }
                maxLength={120}
                placeholder="Add a comment..."
                aria-label={`Add a comment for ${post.authorName}`}
                className="min-h-[40px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 text-[12.5px] font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
              />
              <button
                type="submit"
                aria-label="Send comment"
                className="larch-flow-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                style={{
                  backgroundColor: 'var(--brand-primary)',
                  color: 'var(--brand-primary-ink)',
                }}
              >
                <Send size={15} />
              </button>
            </form>
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="flex flex-col gap-4 px-4 pt-4 pb-8">
      {/* Clean Connect Header (Hidden in dedicated Instagram-style Connections subpage) */}
      {subView !== 'connections' && (
      <header className="flex flex-col gap-3">
        {returnSubView === 'profile' && subView !== 'profile' && (
          <button
            type="button"
            onClick={() => {
              setSubView('profile');
              setReturnSubView(null);
            }}
            aria-label="Back to Profile"
            className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 py-1.5 text-[12.5px] font-bold text-[var(--ink-primary)] hover:border-[var(--brand-primary)]"
          >
            <ArrowLeft size={14} strokeWidth={2.4} />
            <span>Back to Profile</span>
          </button>
        )}

        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-[25px] leading-tight font-extrabold tracking-[-0.025em] text-[var(--ink-primary)]">
              Connect
            </h1>
            <p className="text-[12px] font-semibold text-[var(--ink-muted)]">
              Real friends, shared splits, your profile
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSubView('discover')}
              aria-label="Search lifters"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--ink-primary)]"
            >
              <Search size={17} />
            </button>
            <button
              type="button"
              onClick={() => {
                setInviteFeedback(null);
                setInviteOpen(true);
              }}
              aria-label="Invite a Training Partner"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--ink-primary)]"
            >
              <UserPlus size={17} />
            </button>
          </div>
        </div>

        {/* 4-Way Segmented Bar: Feed | Discover | Profile | Board */}
        <div
          role="tablist"
          aria-label="Connect sections"
          className="grid grid-cols-4 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
        >
          {(
            [
              { id: 'feed', label: 'Feed' },
              { id: 'discover', label: 'Discover' },
              { id: 'profile', label: 'Profile' },
              { id: 'board', label: 'Board' },
            ] as const
          ).map((item) => {
            const active = subView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setReturnSubView(null);
                  setSubView(item.id);
                }}
                className="min-h-[40px] rounded-lg px-1 text-[12.5px] font-bold transition-colors"
                style={{
                  backgroundColor: active ? 'var(--bg-surface-alt)' : 'transparent',
                  color: active ? 'var(--brand-primary)' : 'var(--ink-muted)',
                  boxShadow: active ? 'var(--shadow-card)' : 'none',
                }}
              >
                {item.label}
                {item.id === 'board' && pendingFriends.length > 0 && (
                  <span className="num-tabular ml-1 text-[10.5px] font-extrabold text-[var(--brand-accent)]">
                    {pendingFriends.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>
      )}

      {/* VIEW 0: INSTAGRAM-STYLE FOLLOWERS & FOLLOWING DIRECTORY */}
      {subView === 'connections' && (
        <section aria-label="Followers and Following" className="flex flex-col gap-3">
          {/* Top Back Bar + Handle */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Back to Profile"
              onClick={() => {
                setSubView('profile');
                setReturnSubView(null);
              }}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--ink-primary)] hover:border-[var(--brand-primary)]"
            >
              <ArrowLeft size={18} strokeWidth={2.3} />
            </button>
            <h1 className="truncate font-display text-[19px] font-extrabold tracking-[-0.02em] text-[var(--ink-primary)]">
              {displayHandle.replace(/^@/, '')}
            </h1>
          </div>

          {/* Horizontal Underlined Tab Bar (Mutual | Followers | Following | For You) */}
          <div
            role="tablist"
            aria-label="Connections tabs"
            className="-mx-4 flex items-center overflow-x-auto border-b border-[var(--border-subtle)] px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {(
              [
                { id: 'mutual', label: `${mutualAccounts.length} mutual` },
                { id: 'followers', label: `${followerAccounts.length} followers` },
                { id: 'following', label: `${followingAccounts.length} following` },
                { id: 'for_you', label: 'For You' },
              ] as const
            ).map((tab) => {
              const active = connectionsTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setConnectionsTab(tab.id)}
                  className="relative shrink-0 whitespace-nowrap px-3.5 py-2.5 text-[13px] font-bold transition-colors"
                  style={{
                    color: active ? 'var(--ink-primary)' : 'var(--ink-muted)',
                  }}
                >
                  <span className="num-tabular">{tab.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2 bottom-0 h-[2px] bg-[var(--ink-primary)]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Search Bar */}
          <label className="relative flex items-center">
            <Search
              size={15}
              className="pointer-events-none absolute left-3.5 text-[var(--ink-muted)]"
            />
            <input
              type="search"
              value={connectionsQuery}
              onChange={(e) => setConnectionsQuery(e.target.value)}
              placeholder="Search"
              aria-label="Search followers and following"
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] pr-3.5 pl-10 text-[13.5px] font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--brand-primary)] focus:outline-none"
            />
          </label>

          {/* Clean User Rows */}
          {visibleConnectionAccounts.length > 0 ? (
            <div className="flex flex-col gap-1">
              {visibleConnectionAccounts.map((account) => {
                const isFollowing = Boolean(followingIds[account.id]);
                return (
                  <div
                    key={`conn-${account.id}`}
                    className="flex items-center justify-between gap-3 rounded-2xl py-2 transition-colors hover:bg-[var(--bg-surface)]"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedMemberId(account.id)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      {account.avatarUrl ? (
                        <img
                          src={account.avatarUrl}
                          alt={account.name}
                          loading="lazy"
                          decoding="async"
                          className="h-12 w-12 shrink-0 rounded-full object-cover object-top ring-2 ring-[var(--brand-primary)]/40 ring-offset-2 ring-offset-[var(--bg-canvas)]"
                        />
                      ) : (
                        <div
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-display text-[15px] font-extrabold"
                          style={{
                            backgroundColor: 'var(--brand-primary-soft)',
                            color: 'var(--brand-primary)',
                          }}
                        >
                          {account.initials}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-[14px] leading-tight font-bold text-[var(--ink-primary)]">
                          {account.handle}
                        </p>
                        <p className="mt-0.5 truncate text-[12.5px] font-medium text-[var(--ink-muted)]">
                          {account.name}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleFollow(account.id)}
                      aria-pressed={isFollowing}
                      className="larch-flow-btn min-h-[34px] min-w-[94px] shrink-0 rounded-full px-4 text-[12.5px] font-bold transition-colors"
                      style={{
                        backgroundColor: isFollowing
                          ? 'var(--bg-surface-alt)'
                          : 'var(--brand-primary)',
                        color: isFollowing
                          ? 'var(--ink-primary)'
                          : 'var(--brand-primary-ink)',
                        border: isFollowing
                          ? '1px solid var(--border-subtle)'
                          : '1px solid var(--brand-primary)',
                      }}
                    >
                      {isFollowing ? 'Following' : 'Follow'}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-2 flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4 text-center">
              <p className="font-display text-[14.5px] font-bold text-[var(--ink-primary)]">
                Add &ldquo;{connectionsQuery.trim()}&rdquo; to your circle
              </p>
              <p className="text-[12px] font-medium text-[var(--ink-muted)]">
                Invite them with your friend code or add their code directly.
              </p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFriendNameInput(connectionsQuery.trim());
                    setInviteFeedback(null);
                    setInviteOpen(true);
                  }}
                  className="larch-flow-btn flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full bg-[var(--brand-primary)] text-[12.5px] font-bold text-[var(--brand-primary-ink)]"
                >
                  <UserPlus size={14} />
                  <span>Add &ldquo;{connectionsQuery.trim()}&rdquo; by Code</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConnectionsQuery('')}
                  className="min-h-[34px] text-[12px] font-bold text-[var(--ink-muted)]"
                >
                  Clear search
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* VIEW 1: FEED (Suggested Athletes Carousel + Following Feed) */}
      {subView === 'feed' && (
        <section aria-label="Connect Feed" className="flex flex-col gap-4">
          {suggestedAthletes.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-[15px] font-extrabold text-[var(--ink-primary)]">
                  Suggested Athletes
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setInviteFeedback(null);
                    setInviteOpen(true);
                  }}
                  className="text-[12px] font-bold text-[var(--brand-primary)] hover:underline cursor-pointer"
                >
                  + Invite a friend
                </button>
              </div>

              <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {suggestedAthletes.map((member) => {
                  const isFollowing = Boolean(followingIds[member.id]);
                  return (
                    <div
                      key={`suggest-${member.id}`}
                      className="relative flex w-[148px] shrink-0 flex-col items-center rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 pt-4 pb-3 text-center"
                      style={{ boxShadow: 'var(--shadow-card)' }}
                    >
                      <button
                        type="button"
                        aria-label={`Dismiss ${member.name}`}
                        onClick={() =>
                          setDismissedSuggestions((prev) => ({ ...prev, [member.id]: true }))
                        }
                        className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      >
                        <X size={13} />
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedMemberId(member.id)}
                        className="flex flex-col items-center cursor-pointer"
                      >
                        {member.avatarUrl ? (
                          <img
                            src={member.avatarUrl}
                            alt={member.name}
                            loading="lazy"
                            decoding="async"
                            className="h-16 w-16 rounded-full object-cover object-top"
                          />
                        ) : (
                          <div
                            className="flex h-16 w-16 items-center justify-center rounded-full font-display text-[18px] font-extrabold"
                            style={{
                              backgroundColor: 'var(--brand-primary-soft)',
                              color: 'var(--brand-primary)',
                            }}
                          >
                            {member.initials}
                          </div>
                        )}
                        <p className="mt-2.5 max-w-[124px] truncate font-display text-[13.5px] font-bold text-[var(--ink-primary)]">
                          {member.name}
                        </p>
                        <p className="max-w-[124px] truncate text-[11px] font-semibold text-[var(--ink-muted)]">
                          {member.city}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleFollow(member.id)}
                        aria-pressed={isFollowing}
                        className="mt-3 min-h-[34px] w-full rounded-lg text-[12px] font-bold transition-colors cursor-pointer"
                        style={{
                          backgroundColor: isFollowing
                            ? 'var(--brand-primary-soft)'
                            : 'var(--brand-primary)',
                          color: isFollowing
                            ? 'var(--brand-primary)'
                            : 'var(--brand-primary-ink)',
                        }}
                      >
                        {isFollowing ? 'Following' : 'Follow'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {feedPosts.length === 0 ? (
            <div className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-6 text-center">
              <p className="font-display text-[16px] font-bold text-[var(--ink-primary)]">
                Follow people to see their workouts in your feed.
              </p>
              <button
                type="button"
                onClick={() => setSubView('discover')}
                className="larch-flow-btn mt-4 min-h-[44px] rounded-xl bg-[var(--brand-primary)] px-5 text-[13px] font-bold text-[var(--brand-primary-ink)]"
              >
                Discover Athletes
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3.5">
              {feedPosts.map((post) => renderPostCard(post, false))}
            </div>
          )}
        </section>
      )}

      {/* VIEW 2: DISCOVER (Search + Real Photo Athlete IDs + Visual Workout Cards) */}
      {subView === 'discover' && (
        <section aria-label="Discover Athletes" className="flex flex-col gap-3.5">
          <label className="relative flex items-center">
            <Search
              size={15}
              className="pointer-events-none absolute left-3.5 text-[var(--ink-muted)]"
            />
            <input
              type="search"
              value={discoverQuery}
              onChange={(e) => setDiscoverQuery(e.target.value)}
              placeholder="Search lifters, cities, or splits..."
              aria-label="Discover lifters and splits"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] pr-3.5 pl-10 text-[13px] font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--brand-primary)] focus:outline-none"
            />
          </label>

          {/* Horizontal Photo-Based Athlete IDs */}
          {discoveredProfiles.length > 0 ? (
            <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {discoveredProfiles.map((member) => {
                const isFollowing = Boolean(followingIds[member.id]);
                return (
                  <div
                    key={`discover-${member.id}`}
                    className="flex w-[150px] shrink-0 flex-col overflow-hidden rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]"
                    style={{ boxShadow: 'var(--shadow-card)' }}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedMemberId(member.id)}
                      className="relative h-[118px] w-full overflow-hidden bg-[var(--bg-surface)] text-left cursor-pointer"
                    >
                      {member.avatarUrl ? (
                        <img
                          src={member.avatarUrl}
                          alt={member.name}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-display text-[20px] font-extrabold text-[var(--brand-primary)]">
                          {member.initials}
                        </div>
                      )}
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-12"
                        style={{
                          background:
                            'linear-gradient(180deg, transparent 0%, rgba(10,9,7,0.82) 100%)',
                        }}
                      />
                      <p className="absolute right-2.5 bottom-2 left-2.5 truncate font-display text-[13px] font-bold text-white">
                        {member.name}
                      </p>
                    </button>
                    <div className="flex flex-1 flex-col justify-between gap-2 p-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-semibold text-[var(--ink-muted)]">
                          {member.city} · {member.weeklyRhythm}d/wk
                        </p>
                        {member.sharedSplitTitle && (
                          <p className="mt-0.5 truncate text-[11.5px] font-bold text-[var(--ink-primary)]">
                            {member.sharedSplitTitle}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleFollow(member.id)}
                        aria-pressed={isFollowing}
                        className="min-h-[34px] w-full rounded-lg text-[11.5px] font-bold transition-colors cursor-pointer"
                        style={{
                          backgroundColor: isFollowing
                            ? 'var(--brand-primary-soft)'
                            : 'var(--brand-primary)',
                          color: isFollowing
                            ? 'var(--brand-primary)'
                            : 'var(--brand-primary-ink)',
                        }}
                      >
                        {isFollowing ? 'Following' : 'Follow'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4 text-center">
              <div>
                <p className="font-display text-[14.5px] font-extrabold text-[var(--ink-primary)]">
                  No Larch profile for &ldquo;{discoverQuery.trim()}&rdquo; yet
                </p>
                <p className="mt-0.5 text-[12px] font-medium text-[var(--ink-muted)]">
                  Invite them to share splits or import a screenshot of their routine right now.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => void handleShareProfile()}
                  className="larch-flow-btn flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full text-[12.5px] font-bold"
                  style={{
                    backgroundColor: 'var(--brand-primary)',
                    color: 'var(--brand-primary-ink)',
                  }}
                >
                  <Share2 size={14} />
                  <span>{sharedProfileNotice ? 'Invite Link Copied' : 'Invite to Larch'}</span>
                </button>
                {onOpenSplitImport && (
                  <button
                    type="button"
                    onClick={onOpenSplitImport}
                    className="larch-flow-btn flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[12.5px] font-bold text-[var(--ink-primary)]"
                  >
                    <span>Import their split (Document AI)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDiscoverQuery('')}
                  className="min-h-[34px] text-[12px] font-bold text-[var(--ink-muted)]"
                >
                  Show suggested lifters
                </button>
              </div>
            </div>
          )}

          {/* Visual Discover Workout Stream */}
          <div className="flex flex-col gap-3.5">
            {discoverPosts.map((post) => renderPostCard(post, true))}
          </div>
        </section>
      )}

      {/* VIEW 3: YOUR PROFILE (Inside Connect Tab!) */}
      {subView === 'profile' && (
        <section aria-label="Your Profile" className="flex flex-col gap-4">
          {/* Top Handle + Edit / Share / Settings Row */}
          <div className="flex items-center justify-between gap-2">
            <p className="truncate font-display text-[19px] font-extrabold text-[var(--ink-primary)]">
              {displayHandle}
            </p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Edit profile"
                onClick={() => onOpenSettings?.(true)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--ink-primary)]"
              >
                <Pencil size={15} />
              </button>
              <button
                type="button"
                aria-label="Share profile"
                onClick={() => void handleShareProfile()}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--ink-primary)]"
              >
                {sharedProfileNotice ? <Check size={15} className="text-[var(--brand-primary)]" /> : <Share2 size={15} />}
              </button>
              <button
                type="button"
                aria-label="Open Settings"
                onClick={() => onOpenSettings?.(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--ink-primary)]"
              >
                <Settings size={15} />
              </button>
            </div>
          </div>

          {/* Identity + Workouts / Followers / Following */}
          <div className="flex items-center gap-4">
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={profile.name}
                loading="lazy"
                decoding="async"
                className="h-16 w-16 shrink-0 rounded-full object-cover object-top"
              />
            ) : (
              <div
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full font-display text-[20px] font-extrabold"
                style={{
                  backgroundColor: 'var(--brand-primary)',
                  color: 'var(--brand-primary-ink)',
                }}
              >
                {getInitials(profile.name)}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
                {profile.name}
              </p>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => onJumpToTab?.('stats', 'overview')}
                  className="rounded-xl px-1.5 py-1 text-left transition-colors hover:bg-[var(--bg-surface)] cursor-pointer"
                >
                  <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Workouts</p>
                  <p className="num-tabular font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
                    {checkpoints.length}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => navigateFromProfile('connections', 'followers')}
                  className="rounded-xl px-1.5 py-1 text-left transition-colors hover:bg-[var(--bg-surface)] cursor-pointer"
                >
                  <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Followers</p>
                  <p className="num-tabular font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
                    {followerAccounts.length}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => navigateFromProfile('connections', 'following')}
                  className="rounded-xl px-1.5 py-1 text-left transition-colors hover:bg-[var(--bg-surface)] cursor-pointer"
                >
                  <p className="text-[11px] font-semibold text-[var(--ink-muted)]">Following</p>
                  <p className="num-tabular font-display text-[16px] font-extrabold text-[var(--ink-primary)]">
                    {followingCount}
                  </p>
                </button>
              </div>
            </div>
          </div>

          {profile.bio && (
            <p className="text-[13px] leading-snug font-medium text-[var(--ink-muted)]">
              {profile.bio}
              {profile.city ? ` · ${profile.city}` : ''}
            </p>
          )}

          {/* Profile Completion Banner */}
          {profileCompletionPct < 100 && (
            <button
              type="button"
              onClick={() => (onOpenStage2 ? onOpenStage2() : onOpenSettings?.(true))}
              className="larch-flow-btn flex min-h-[48px] w-full items-center justify-between rounded-[14px] border border-[var(--brand-primary)]/40 bg-[var(--brand-primary-soft)] px-4 py-3 text-left"
            >
              <span className="num-tabular text-[13.5px] font-bold text-[var(--ink-primary)]">
                Your profile is {profileCompletionPct}% finished
              </span>
              <ChevronRight size={17} className="shrink-0 text-[var(--brand-primary)]" />
            </button>
          )}

          {/* Activity Chart Card + Metric Switcher */}
          <div className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4">
            {profileChartBars.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-6 text-center text-[var(--ink-muted)]">
                <BarChart3 size={28} strokeWidth={1.7} />
                <p className="mt-2 text-[13px] font-semibold">No workouts logged yet</p>
              </div>
            ) : (
              <div className="flex h-[112px] items-end justify-between gap-2 pt-3">
                {profileChartBars.map((bar) => (
                  <div key={bar.id} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="num-tabular text-[10px] font-bold text-[var(--ink-muted)]">
                      {bar.rawLabel}
                    </span>
                    <div className="flex h-[68px] w-full items-end justify-center">
                      <div
                        className="w-full max-w-[26px] rounded-t-md bg-[var(--brand-primary)] transition-all duration-300"
                        style={{ height: `${bar.pct}%` }}
                      />
                    </div>
                    <span className="num-tabular text-[10px] font-bold text-[var(--ink-muted)]">
                      {bar.label}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {(
              [
                { id: 'sessions', label: 'Sessions' },
                { id: 'sets', label: 'Sets' },
                { id: 'volume', label: 'Volume' },
              ] as const
            ).map((m) => {
              const active = profileMetric === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setProfileMetric(m.id)}
                  aria-pressed={active}
                  className="min-h-[36px] rounded-full border px-4 text-[12.5px] font-bold transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active
                      ? 'var(--brand-primary)'
                      : 'var(--bg-surface-alt)',
                    borderColor: active ? 'var(--brand-primary)' : 'var(--border-subtle)',
                    color: active ? 'var(--brand-primary-ink)' : 'var(--ink-primary)',
                  }}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* 2x2 Dashboard Shortcuts */}
          <div>
            <h2 className="font-display text-[15px] font-extrabold text-[var(--ink-primary)]">
              Dashboard
            </h2>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              {[
                {
                  label: 'Statistics',
                  Icon: TrendingUp,
                  onClick: () => onJumpToTab?.('stats', 'overview'),
                },
                {
                  label: 'Exercises',
                  Icon: Dumbbell,
                  onClick: () => onJumpToTab?.('stats', 'lifts'),
                },
                {
                  label: 'Body Map',
                  Icon: BarChart3,
                  onClick: () => onJumpToTab?.('stats', 'muscles'),
                },
                {
                  label: 'Plan',
                  Icon: CalendarRange,
                  onClick: () => onJumpToTab?.('plan'),
                },
              ].map(({ label, Icon, onClick }) => (
                <button
                  key={label}
                  type="button"
                  onClick={onClick}
                  className="larch-flow-btn flex min-h-[52px] items-center gap-2.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 text-left text-[13.5px] font-bold text-[var(--ink-primary)] hover:border-[var(--brand-primary)]"
                >
                  <Icon size={17} className="shrink-0 text-[var(--brand-primary)]" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Recent Workouts */}
          <div>
            <h2 className="font-display text-[15px] font-extrabold text-[var(--ink-primary)]">
              Workouts
            </h2>
            {recentOwnWorkouts.length === 0 ? (
              <div className="mt-2.5 flex flex-col items-center rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] py-7 text-center">
                <Dumbbell size={26} className="text-[var(--ink-muted)]" />
                <p className="mt-2 text-[13.5px] font-semibold text-[var(--ink-muted)]">
                  No workouts yet
                </p>
                <button
                  type="button"
                  onClick={() => onJumpToTab?.('log')}
                  className="mt-3 text-[13px] font-bold text-[var(--brand-primary)] hover:underline cursor-pointer"
                >
                  Start tracking here
                </button>
              </div>
            ) : (
              <div className="mt-2.5 flex flex-col gap-2">
                {recentOwnWorkouts.map((cp) => (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => onOpenCheckpointLogs?.(cp.id)}
                    className="flex items-center justify-between gap-3 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 py-3 text-left hover:border-[var(--brand-primary)]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-display text-[14px] font-bold text-[var(--ink-primary)]">
                        {cp.title}
                      </p>
                      <p className="num-tabular text-[11.5px] font-semibold text-[var(--ink-muted)]">
                        #{cp.checkpointNumber} · {cp.dateISO} · {cp.exercises.length} exercises
                      </p>
                    </div>
                    <ChevronRight size={16} className="shrink-0 text-[var(--ink-muted)]" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* VIEW 4: MUTUAL FRIENDS BOARD */}
      {subView === 'board' && (
        <section aria-label="Friends Board" className="flex flex-col gap-4">
          <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3">
            <ShieldCheck size={18} className="mt-0.5 shrink-0 text-[var(--brand-primary)]" />
            <p className="text-[13px] leading-snug font-semibold text-[var(--ink-primary)]">
              Only mutual friends appear here. Real friends keep it honest.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setBoardPeriod('month')}
              aria-pressed={boardPeriod === 'month'}
              className="min-h-[40px] rounded-xl border px-4 text-[12.5px] font-bold transition-colors"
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
              className="min-h-[40px] rounded-xl border px-4 text-[12.5px] font-bold transition-colors"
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

          <div className="flex flex-col gap-2.5">
            {boardRows.map((row, index) => (
              <button
                key={row.id}
                type="button"
                onClick={() => {
                  if (row.isSelf) {
                    setSubView('profile');
                    return;
                  }
                  const matched = findMemberByName(row.name);
                  setSelectedMemberId(matched ? matched.id : row.id);
                }}
                aria-label={`Inspect ${row.name} training insights`}
                className="flex min-h-[64px] w-full items-center justify-between gap-3 rounded-[18px] bg-[var(--bg-surface-alt)] px-3.5 py-3 text-left transition-colors hover:border-[var(--brand-primary)] cursor-pointer"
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
                    <p className="truncate text-[14.5px] font-bold text-[var(--ink-primary)]">
                      {row.name}
                    </p>
                    <p className="num-tabular mt-0.5 truncate text-[12px] font-semibold text-[var(--ink-muted)]">
                      {row.weeklyDone}/{row.weeklyTarget} wk
                      {row.eventPrepLabel ? ` · ${row.eventPrepLabel}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <div className="text-right">
                    <p className="num-tabular font-display text-[18px] font-extrabold text-[var(--ink-primary)]">
                      {row.score}
                    </p>
                    <p className="text-[11px] font-semibold text-[var(--ink-muted)]">sessions</p>
                  </div>
                  <ChevronRight size={15} className="text-[var(--ink-muted)]" />
                </div>
              </button>
            ))}
          </div>

          {pendingFriends.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <h2 className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
                Pending Requests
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
                      <p className="truncate text-[14.5px] font-bold text-[var(--ink-primary)]">
                        {req.name}
                      </p>
                      <p className="text-[12px] font-semibold text-[var(--ink-muted)]">
                        Code {req.inviteCode} · {req.allCheckpoints} sessions
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => void onAcceptFriend(req.id)}
                      className="larch-flow-btn flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-[13px] font-bold"
                      style={{
                        backgroundColor: 'var(--brand-primary)',
                        color: 'var(--brand-primary-ink)',
                      }}
                    >
                      <UserCheck size={15} />
                      <span>Accept</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeclineFriend(req.id)}
                      className="larch-flow-btn flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] font-bold text-[var(--ink-primary)]"
                    >
                      <X size={15} />
                      <span>Decline</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setInviteFeedback(null);
              setInviteOpen(true);
            }}
            className="larch-flow-btn flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl text-[14.5px] font-bold"
            style={{
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--brand-primary-ink)',
            }}
          >
            <UserPlus size={17} />
            <span>Invite a Training Partner</span>
          </button>
        </section>
      )}

      {/* Member Profile & Shared Workout Split Modal */}
      {selectedMember && (
        <ClubProfileModal
          member={selectedMember}
          memberPosts={selectedMemberPosts}
          userLanguage={userLang}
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
                  onClick={() => void handleCopyCode()}
                  className="larch-flow-btn flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-[13px] font-bold text-[var(--ink-primary)]"
                >
                  {copiedCode ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>
            </div>

            <form onSubmit={(e) => void handleAddFriendSubmit(e)} className="flex flex-col gap-3">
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
                disabled={addingFriend}
                className="larch-flow-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl text-[14px] font-bold disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--brand-primary)',
                  color: 'var(--brand-primary-ink)',
                }}
              >
                <UserPlus size={17} />
                <span>{addingFriend ? 'Adding...' : 'Add Friend by Code'}</span>
              </button>
            </form>
          </div>
        </ModalShell>
      )}
    </div>
  );
};
