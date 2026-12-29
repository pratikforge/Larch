import { BRAND_INVITE_PREFIX } from '../config/brand';
import {
  ALL_MUSCLE_GROUPS,
  type ClubPost,
  type ClubVisibility,
  type MuscleIntensityMap,
  type MutualFriend,
} from '../contracts/types';
import { larchDb } from './db';
import { sanitizeUserText } from './sanitizer';
import { SEED_CLUB_POSTS, SEED_MUTUAL_FRIENDS } from './seedData';

export interface RemoteClubAdapter {
  fetchPosts(visibility: ClubVisibility): Promise<ClubPost[]>;
  insertPost(post: ClubPost): Promise<ClubPost>;
  fetchFriends(): Promise<MutualFriend[]>;
  upsertFriend(friend: MutualFriend): Promise<MutualFriend>;
}

let cachedSupabaseAdapterPromise: Promise<RemoteClubAdapter | null> | null = null;

function sanitizeMuscleIntensity(raw: unknown): MuscleIntensityMap {
  const safe = Object.create(null) as MuscleIntensityMap;
  const source =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : null;

  for (const muscle of ALL_MUSCLE_GROUPS) {
    const val = source && Object.prototype.hasOwnProperty.call(source, muscle)
      ? Number(source[muscle])
      : 0;
    const clamped = Number.isFinite(val) ? Math.min(3, Math.max(0, Math.round(val))) : 0;
    safe[muscle] = clamped as 0 | 1 | 2 | 3;
  }

  return safe;
}

function resolveSafeRestBaseUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (
      parsed.protocol === 'https:' ||
      (parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'))
    ) {
      return parsed.origin + parsed.pathname.replace(/\/+$/, '');
    }
  } catch {
    // Reject malformed URLs
  }
  return null;
}

async function postgrestRequest<T>(
  baseUrl: string,
  anonKey: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4000);
  try {
    const headers = new Headers(init.headers);
    headers.set('apikey', anonKey);
    headers.set('Authorization', `Bearer ${anonKey}`);
    headers.set('Accept', 'application/json');
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetch(`${baseUrl}/rest/v1/${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`PostgREST HTTP ${res.status}`);
    }
    if (res.status === 204) {
      return undefined as T;
    }
    const text = await res.text();
    return (text ? JSON.parse(text) : undefined) as T;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function getOptionalSupabaseAdapter(): Promise<RemoteClubAdapter | null> {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const rawUrl = env?.VITE_SUPABASE_URL?.trim();
  const anonKey = env?.VITE_SUPABASE_ANON_KEY?.trim();
  if (!rawUrl || !anonKey || typeof fetch !== 'function') {
    return null;
  }
  const baseUrl = resolveSafeRestBaseUrl(rawUrl);
  if (!baseUrl) {
    return null;
  }

  if (!cachedSupabaseAdapterPromise) {
    cachedSupabaseAdapterPromise = Promise.resolve<RemoteClubAdapter>({
      async fetchPosts(visibility: ClubVisibility): Promise<ClubPost[]> {
        const query = `larch_club_posts?select=*&visibility=eq.${encodeURIComponent(
          visibility,
        )}&order=created_at.desc&limit=50`;
        const data = await postgrestRequest<unknown>(baseUrl, anonKey, query, { method: 'GET' });
        if (!Array.isArray(data)) {
          throw new Error('Supabase posts unavailable');
        }

        return data.map((row: Record<string, unknown>) => ({
          id: String(row.id ?? `sb-${Date.now()}`),
          authorName: sanitizeUserText(String(row.author_name ?? 'Friend'), 40),
          authorInitials: sanitizeUserText(String(row.author_initials ?? 'FR'), 3),
          createdAt: Number(row.created_at ?? Date.now()),
          visibility: row.visibility === 'public' ? 'public' : 'friends',
          selfLogged: true,
          title: sanitizeUserText(String(row.title ?? 'Workout'), 80),
          checkpointNumber: Number(row.checkpoint_number ?? 1),
          muscleIntensity: sanitizeMuscleIntensity(row.muscle_intensity),
          relativeMilestone: sanitizeUserText(String(row.relative_milestone ?? ''), 160),
          shownPrNumber: row.shown_pr_number
            ? sanitizeUserText(String(row.shown_pr_number), 40)
            : undefined,
          partnerTag: row.partner_tag
            ? sanitizeUserText(String(row.partner_tag), 32)
            : undefined,
          eventPrepStamp: row.event_prep_stamp
            ? sanitizeUserText(String(row.event_prep_stamp), 60)
            : undefined,
          humanNote: sanitizeUserText(String(row.human_note ?? ''), 220),
          respectCount: Number(row.respect_count ?? 0),
          respectedByMe: false,
          respectFriends: [],
          comments: [],
        }));
      },

      async insertPost(post: ClubPost): Promise<ClubPost> {
        await postgrestRequest<void>(baseUrl, anonKey, 'larch_club_posts', {
          method: 'POST',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({
            id: post.id,
            author_name: sanitizeUserText(post.authorName, 40) || 'Friend',
            author_initials: sanitizeUserText(post.authorInitials, 3) || 'FR',
            visibility: post.visibility,
            self_logged: true,
            title: sanitizeUserText(post.title, 80) || 'Workout',
            checkpoint_number: post.checkpointNumber,
            muscle_intensity: sanitizeMuscleIntensity(post.muscleIntensity),
            relative_milestone: sanitizeUserText(post.relativeMilestone, 160) || 'Session logged',
            shown_pr_number: post.shownPrNumber
              ? sanitizeUserText(post.shownPrNumber, 40)
              : null,
            partner_tag: post.partnerTag ? sanitizeUserText(post.partnerTag, 32) : null,
            event_prep_stamp: post.eventPrepStamp
              ? sanitizeUserText(post.eventPrepStamp, 60)
              : null,
            human_note: sanitizeUserText(post.humanNote, 220),
            respect_count: 0,
            created_at: post.createdAt,
          }),
        });
        return post;
      },

      async fetchFriends(): Promise<MutualFriend[]> {
        const data = await postgrestRequest<unknown>(
          baseUrl,
          anonKey,
          'larch_mutual_friends?select=*&limit=50',
          { method: 'GET' },
        );
        if (!Array.isArray(data)) {
          throw new Error('Supabase friends unavailable');
        }
        return data.map((row: Record<string, unknown>) => ({
          id: String(row.id ?? `fr-${Date.now()}`),
          name: sanitizeUserText(String(row.name ?? 'Friend'), 40),
          initials: sanitizeUserText(String(row.initials ?? 'FR'), 3),
          inviteCode: sanitizeUserText(
            String(row.invite_code ?? `${BRAND_INVITE_PREFIX}-0000`),
            20,
          ),
          status: row.status === 'pending_incoming' ? 'pending_incoming' : 'accepted',
          monthlyCheckpoints: Number(row.monthly_checkpoints ?? 0),
          allCheckpoints: Number(row.all_checkpoints ?? 0),
          weeklyDone: Number(row.weekly_done ?? 0),
          weeklyTarget: Number(row.weekly_target ?? 3),
          eventPrepLabel: row.event_prep_label
            ? sanitizeUserText(String(row.event_prep_label), 50)
            : undefined,
        }));
      },

      async upsertFriend(friend: MutualFriend): Promise<MutualFriend> {
        await postgrestRequest<void>(baseUrl, anonKey, 'larch_mutual_friends', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify({
            id: friend.id,
            name: sanitizeUserText(friend.name, 40) || 'Friend',
            initials: sanitizeUserText(friend.initials, 3) || 'FR',
            invite_code: friend.inviteCode,
            status: friend.status,
            monthly_checkpoints: friend.monthlyCheckpoints,
            all_checkpoints: friend.allCheckpoints,
            weekly_done: friend.weeklyDone,
            weekly_target: friend.weeklyTarget,
            event_prep_label: friend.eventPrepLabel
              ? sanitizeUserText(friend.eventPrepLabel, 50)
              : null,
            created_at: Date.now(),
          }),
        });
        return friend;
      },
    });
  }

  return cachedSupabaseAdapterPromise;
}

async function ensureLocalClubSeeded(): Promise<void> {
  const [postCount, friendCount] = await Promise.all([
    larchDb.clubPosts.count(),
    larchDb.friends.count(),
  ]);

  if (postCount === 0) {
    await larchDb.clubPosts.bulkPut(SEED_CLUB_POSTS);
  } else {
    // Upgrade legacy English-only seeded posts in place while keeping respects/comments intact
    const existingSeeded = await larchDb.clubPosts.bulkGet(
      SEED_CLUB_POSTS.map((p) => p.id),
    );
    const updates: ClubPost[] = [];
    SEED_CLUB_POSTS.forEach((seedPost, idx) => {
      const current = existingSeeded[idx];
      if (current && !current.noteLanguageCode && seedPost.noteLanguageCode) {
        updates.push({
          ...current,
          humanNote: seedPost.humanNote,
          noteLanguageCode: seedPost.noteLanguageCode,
        });
      }
    });
    if (updates.length > 0) {
      await larchDb.clubPosts.bulkPut(updates);
    }
  }
  if (friendCount === 0) {
    await larchDb.friends.bulkPut(SEED_MUTUAL_FRIENDS);
  }
}

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'FR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function createClubRepository(opts?: { remote?: RemoteClubAdapter | null }) {
  async function resolveRemote(): Promise<RemoteClubAdapter | null> {
    if (opts && 'remote' in opts) {
      return opts.remote ?? null;
    }
    return getOptionalSupabaseAdapter();
  }

  return {
    async listPosts(
      visibility: ClubVisibility,
    ): Promise<{ posts: ClubPost[]; source: 'supabase' | 'local_fallback' }> {
      await ensureLocalClubSeeded();
      const remote = await resolveRemote();
      if (remote) {
        try {
          const remotePosts = await remote.fetchPosts(visibility);
          if (remotePosts.length > 0) {
            return {
              posts: remotePosts.sort((a, b) => b.createdAt - a.createdAt),
              source: 'supabase',
            };
          }
        } catch {
          // Fall through cleanly to local Dexie fallback
        }
      }

      const localPosts = await larchDb.clubPosts
        .where('visibility')
        .equals(visibility)
        .toArray();

      return {
        posts: localPosts.sort((a, b) => b.createdAt - a.createdAt),
        source: 'local_fallback',
      };
    },

    async publishPost(
      post: ClubPost,
    ): Promise<{ post: ClubPost; source: 'supabase' | 'local_fallback' }> {
      await ensureLocalClubSeeded();
      const cleanPost: ClubPost = {
        ...post,
        authorName: sanitizeUserText(post.authorName, 40) || 'Friend',
        authorInitials: sanitizeUserText(post.authorInitials, 4) || makeInitials(post.authorName),
        selfLogged: true,
        title: sanitizeUserText(post.title, 80) || 'Workout Session',
        relativeMilestone: sanitizeUserText(post.relativeMilestone, 160),
        shownPrNumber: post.shownPrNumber ? sanitizeUserText(post.shownPrNumber, 80) : undefined,
        partnerTag: post.partnerTag ? sanitizeUserText(post.partnerTag, 40) : undefined,
        eventPrepStamp: post.eventPrepStamp
          ? sanitizeUserText(post.eventPrepStamp, 60)
          : undefined,
        humanNote: sanitizeUserText(post.humanNote, 240),
      };

      await larchDb.clubPosts.put(cleanPost);

      const remote = await resolveRemote();
      if (remote) {
        try {
          const saved = await remote.insertPost(cleanPost);
          return { post: saved, source: 'supabase' };
        } catch {
          return { post: cleanPost, source: 'local_fallback' };
        }
      }

      return { post: cleanPost, source: 'local_fallback' };
    },

    async toggleRespect(postId: string, myName: string): Promise<ClubPost[]> {
      await ensureLocalClubSeeded();
      const safeName = sanitizeUserText(myName, 30) || 'You';
      const existing = await larchDb.clubPosts.get(postId);
      if (existing) {
        const nextRespected = !existing.respectedByMe;
        const filteredFriends = existing.respectFriends.filter((f) => f !== safeName);
        const nextFriends = nextRespected ? [safeName, ...filteredFriends] : filteredFriends;
        const nextCount = Math.max(0, existing.respectCount + (nextRespected ? 1 : -1));
        await larchDb.clubPosts.put({
          ...existing,
          respectedByMe: nextRespected,
          respectCount: nextCount,
          respectFriends: nextFriends,
        });
      }

      const all = await larchDb.clubPosts.toArray();
      return all.sort((a, b) => b.createdAt - a.createdAt);
    },

    async addComment(postId: string, author: string, text: string): Promise<ClubPost[]> {
      await ensureLocalClubSeeded();
      const safeAuthor = sanitizeUserText(author, 30) || 'Friend';
      const safeText = sanitizeUserText(text, 200);
      const existing = await larchDb.clubPosts.get(postId);
      if (existing && safeText.length > 0) {
        const comment = {
          id: `c-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          author: safeAuthor,
          text: safeText,
          createdAt: Date.now(),
        };
        await larchDb.clubPosts.put({
          ...existing,
          comments: [...existing.comments, comment],
        });
      }

      const all = await larchDb.clubPosts.toArray();
      return all.sort((a, b) => b.createdAt - a.createdAt);
    },

    async listFriends(): Promise<{
      friends: MutualFriend[];
      source: 'supabase' | 'local_fallback';
    }> {
      await ensureLocalClubSeeded();
      const remote = await resolveRemote();
      if (remote) {
        try {
          const remoteFriends = await remote.fetchFriends();
          if (remoteFriends.length > 0) {
            return { friends: remoteFriends, source: 'supabase' };
          }
        } catch {
          // Fall back cleanly to local Dexie
        }
      }

      const localFriends = await larchDb.friends.toArray();
      return { friends: localFriends, source: 'local_fallback' };
    },

    async acceptFriend(id: string): Promise<MutualFriend[]> {
      await ensureLocalClubSeeded();
      const existing = await larchDb.friends.get(id);
      if (existing) {
        const updated: MutualFriend = { ...existing, status: 'accepted' };
        await larchDb.friends.put(updated);
        const remote = await resolveRemote();
        if (remote) {
          try {
            await remote.upsertFriend(updated);
          } catch {
            // Keep local acceptance intact
          }
        }
      }
      return larchDb.friends.toArray();
    },

    async declineFriend(id: string): Promise<MutualFriend[]> {
      await ensureLocalClubSeeded();
      await larchDb.friends.delete(id);
      return larchDb.friends.toArray();
    },

    async addFriendByCode(code: string, name?: string): Promise<MutualFriend[]> {
      await ensureLocalClubSeeded();
      const cleanCode = sanitizeUserText(code, 20).toUpperCase();
      if (!cleanCode) {
        return larchDb.friends.toArray();
      }

      const existing = await larchDb.friends.where('inviteCode').equals(cleanCode).first();
      if (existing) {
        if (existing.status !== 'accepted') {
          await larchDb.friends.put({ ...existing, status: 'accepted' });
        }
        return larchDb.friends.toArray();
      }

      const cleanName = sanitizeUserText(name ?? `Buddy ${cleanCode.slice(-4)}`, 36) || 'Gym Buddy';
      const newFriend: MutualFriend = {
        id: `fr-${Date.now()}`,
        name: cleanName,
        initials: makeInitials(cleanName),
        inviteCode: cleanCode,
        status: 'accepted',
        monthlyCheckpoints: 4,
        allCheckpoints: 6,
        weeklyDone: 2,
        weeklyTarget: 3,
      };

      await larchDb.friends.put(newFriend);
      const remote = await resolveRemote();
      if (remote) {
        try {
          await remote.upsertFriend(newFriend);
        } catch {
          // Local friend already persisted
        }
      }
      return larchDb.friends.toArray();
    },
  };
}
