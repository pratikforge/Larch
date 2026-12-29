import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CatalogExercise,
  ClubPost,
  CoworkPlannedSession,
  LocalProgressPhoto,
  MutualFriend,
  OtaThemeManifest,
  OverlayState,
  SeasonThemeId,
  SupportedLanguageCode,
  TabId,
  UserProfile,
  WorkoutCheckpoint,
  WorkoutRoutine,
} from './contracts/types';
import { BottomNav } from './components/common/BottomNav';
import { SeasonalAtmosphere } from './components/common/SeasonalAtmosphere';
import { YouPathTab } from './components/you/YouPathTab';
import { createClubRepository } from './lib/clubRepository';
import {
  bulkImportCheckpoints,
  compressImageFileToDataUrl,
  deleteLocalPhoto,
  deleteLocalPhotos,
  loadAppState,
  resetLocalDatabase,
  saveCheckpoint,
  saveCustomExercise,
  saveLocalPhoto,
  saveRoutines,
  saveUserProfile,
  seedDemoWorkspace,
} from './lib/db';
import { normalizeLanguageCode } from './lib/i18n';
import { STARTER_PLAN_BUNDLES } from './lib/proLifter';
import { fetchPartnerCheer } from './lib/sarvamClient';
import {
  createDemoProfile,
  createFreshProfile,
  SEED_CLUB_POSTS,
  SEED_DEMO_CHECKPOINTS,
  SEED_MUTUAL_FRIENDS,
} from './lib/seedData';
import {
  DEFAULT_THEME_MANIFEST,
  applyThemeTokens,
  getThemeById,
  loadOtaThemeManifest,
} from './lib/themeEngine';
import { useColorMode } from './lib/colorMode';

export interface AppProps {
  autoSeedDemo?: boolean;
  forceFreshOnboarding?: boolean;
  embed?: boolean;
  ephemeralDemo?: boolean;
  initialTab?: TabId;
  initialClubSubView?: 'feed' | 'discover' | 'profile' | 'profiles' | 'board';
  initialStatsSubView?: 'overview' | 'muscles' | 'lifts' | 'vault';
}

const Stage1Onboarding = lazy(() =>
  import('./components/onboarding/Stage1Onboarding').then((m) => ({
    default: m.Stage1Onboarding,
  })),
);
const PlanTab = lazy(() =>
  import('./components/plan/PlanTab').then((m) => ({ default: m.PlanTab })),
);
const LogTab = lazy(() =>
  import('./components/log/LogTab').then((m) => ({ default: m.LogTab })),
);
const StatsTab = lazy(() =>
  import('./components/stats/StatsTab').then((m) => ({ default: m.StatsTab })),
);
const ClubTab = lazy(() =>
  import('./components/club/ClubTab').then((m) => ({ default: m.ClubTab })),
);
const NodePreviewPopup = lazy(() =>
  import('./components/you/NodePreviewPopup').then((m) => ({ default: m.NodePreviewPopup })),
);
const FinishCelebrationSheet = lazy(() =>
  import('./components/log/FinishCelebrationSheet').then((m) => ({
    default: m.FinishCelebrationSheet,
  })),
);
const ShareToClubSheet = lazy(() =>
  import('./components/log/ShareToClubSheet').then((m) => ({ default: m.ShareToClubSheet })),
);
const DeepLogsView = lazy(() =>
  import('./components/you/DeepLogsView').then((m) => ({ default: m.DeepLogsView })),
);
const DeepJourneyView = lazy(() =>
  import('./components/you/DeepJourneyView').then((m) => ({ default: m.DeepJourneyView })),
);
const StoryCardStudioModal = lazy(() =>
  import('./components/log/StoryCardStudioModal').then((m) => ({
    default: m.StoryCardStudioModal,
  })),
);
const SettingsDrawer = lazy(() =>
  import('./components/settings/SettingsDrawer').then((m) => ({ default: m.SettingsDrawer })),
);
const Stage2PersonalizeSheet = lazy(() =>
  import('./components/onboarding/Stage2PersonalizeSheet').then((m) => ({
    default: m.Stage2PersonalizeSheet,
  })),
);
const VoicePartnerModal = lazy(() =>
  import('./components/log/VoicePartnerModal').then((m) => ({
    default: m.VoicePartnerModal,
  })),
);
const ContentStudioModal = lazy(() =>
  import('./components/settings/ContentStudioModal').then((m) => ({
    default: m.ContentStudioModal,
  })),
);

async function buildCompressedLocalPhoto(
  file: File,
  checkpointId?: string,
): Promise<LocalProgressPhoto> {
  const compressed = await compressImageFileToDataUrl(file, 1080);
  return {
    id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    checkpointId,
    dateISO: new Date().toISOString().slice(0, 10),
    dataUrl: compressed.dataUrl,
    caption: checkpointId ? 'Checkpoint photo' : 'Progress check-in',
    byteSize: compressed.byteSize,
    createdAt: Date.now(),
  };
}

function renderDemoVaultCardDataUrl(opts: {
  title: string;
  subtitle: string;
  dateISO: string;
  bgColor: string;
  accentColor: string;
  treeScale: number;
  labelSide?: 'left' | 'right';
}): { dataUrl: string; byteSize: number } {
  const width = 720;
  const height = 900;

  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = opts.bgColor;
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = 'rgba(26, 25, 24, 0.08)';
      ctx.lineWidth = 2;
      ctx.strokeRect(36, 36, width - 72, height - 72);

      ctx.save();
      ctx.translate(width / 2, height * 0.44);
      ctx.scale(opts.treeScale, opts.treeScale);

      const drawTriangle = (topY: number, baseY: number, halfW: number, alpha: number) => {
        ctx.beginPath();
        ctx.moveTo(0, topY);
        ctx.lineTo(halfW, baseY);
        ctx.lineTo(-halfW, baseY);
        ctx.closePath();
        ctx.fillStyle = opts.accentColor;
        ctx.globalAlpha = alpha;
        ctx.fill();
      };

      drawTriangle(-150, -35, 86, 0.96);
      drawTriangle(-80, 45, 114, 0.78);
      drawTriangle(-5, 125, 142, 0.58);

      ctx.globalAlpha = 1;
      ctx.strokeStyle = opts.accentColor;
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 125);
      ctx.lineTo(0, 175);
      ctx.stroke();
      ctx.restore();

      const alignLeft = opts.labelSide !== 'right';
      const labelX = alignLeft ? 56 : width - 56;
      ctx.textAlign = alignLeft ? 'left' : 'right';

      ctx.fillStyle = '#5F5C58';
      ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('LARCH VAULT', labelX, 112);

      ctx.fillStyle = '#1A1918';
      ctx.font = '800 30px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(opts.title, labelX, 712);

      ctx.fillStyle = '#5F5C58';
      ctx.font = '600 20px "Nunito", system-ui, sans-serif';
      ctx.fillText(opts.dateISO, labelX, 752);

      ctx.fillStyle = opts.accentColor;
      ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('On-Device Preview', labelX, 822);

      const dataUrl = canvas.toDataURL('image/png');
      return { dataUrl, byteSize: Math.round((dataUrl.length * 3) / 4) };
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${opts.bgColor}"/><text x="360" y="420" text-anchor="middle" font-family="sans-serif" font-size="36" font-weight="700" fill="#1A1918">${opts.title}</text><text x="360" y="470" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#5F5C58">On-Device Demo Preview · Never Uploaded</text></svg>`;
  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return { dataUrl, byteSize: svg.length };
}

const VALID_EMBED_TABS = new Set<TabId>(['you', 'plan', 'log', 'stats', 'club']);

interface TabErrorBoundaryProps {
  resetKey: string;
  children: React.ReactNode;
}

interface TabErrorBoundaryState {
  hasError: boolean;
}

class TabErrorBoundary extends React.Component<TabErrorBoundaryProps, TabErrorBoundaryState> {
  state: TabErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): TabErrorBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: TabErrorBoundaryProps): void {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  private handleReload = (): void => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    } else {
      this.setState({ hasError: false });
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto my-8 flex max-w-[360px] flex-col items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-6 text-center">
          <p className="font-display text-[16px] font-bold text-[var(--ink-primary)]">
            Something went sideways in this view.
          </p>
          <p className="text-[12.5px] font-medium text-[var(--ink-muted)]">
            Your workouts and local photos are safe on this device.
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="larch-flow-btn min-h-[42px] rounded-full bg-[var(--brand-primary)] px-5 text-[13px] font-bold text-[var(--brand-primary-ink)]"
          >
            Reload View
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const OverlayFallback: React.FC = () => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center"
    style={{ backgroundColor: 'rgba(26, 25, 24, 0.24)' }}
  >
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-5 py-3 text-[13px] font-bold text-[var(--ink-primary)]">
      Loading view...
    </div>
  </div>
);

export function App({
  autoSeedDemo = false,
  forceFreshOnboarding = false,
  embed = false,
  ephemeralDemo = false,
  initialTab = 'you',
  initialClubSubView = 'feed',
  initialStatsSubView = 'overview',
}: AppProps = {}) {
  const isEphemeralDemo = Boolean(ephemeralDemo);
  const clubRepo = useMemo(() => createClubRepository(), []);
  const cheerAudioRef = useRef<HTMLAudioElement | null>(null);
  const cheerInFlightRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const userActedRef = useRef(false);

  // Ephemeral iframe demo mode hydrates synchronously from in-memory seeded data (zero IndexedDB lock contention across iframes)
  const [hydrated, setHydrated] = useState<boolean>(isEphemeralDemo);
  const [manifest, setManifest] = useState<OtaThemeManifest>(DEFAULT_THEME_MANIFEST);
  const [profile, setProfile] = useState<UserProfile | null>(() =>
    isEphemeralDemo && !forceFreshOnboarding ? createDemoProfile() : null,
  );
  const [checkpoints, setCheckpoints] = useState<WorkoutCheckpoint[]>(() =>
    isEphemeralDemo && !forceFreshOnboarding ? [...SEED_DEMO_CHECKPOINTS] : [],
  );
  const [photos, setPhotos] = useState<LocalProgressPhoto[]>([]);
  const [routines, setRoutines] = useState<WorkoutRoutine[]>([...STARTER_PLAN_BUNDLES[0].routines]);
  const [customExercises, setCustomExercises] = useState<CatalogExercise[]>([]);
  const [posts, setPosts] = useState<ClubPost[]>(() =>
    isEphemeralDemo ? [...SEED_CLUB_POSTS].sort((a, b) => b.createdAt - a.createdAt) : [],
  );
  const [friends, setFriends] = useState<MutualFriend[]>(() =>
    isEphemeralDemo ? [...SEED_MUTUAL_FRIENDS] : [],
  );
  const [clubSource, setClubSource] = useState<'supabase' | 'local_fallback'>('local_fallback');
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  );

  const [activeTab, setActiveTab] = useState<TabId>(initialTab);
  const [clubSubViewOverride, setClubSubViewOverride] = useState<
    'feed' | 'discover' | 'profile' | 'profiles' | 'board'
  >(initialClubSubView);
  const [clubNavNonce, setClubNavNonce] = useState(0);
  const [returnToProfile, setReturnToProfile] = useState(false);
  const [statsSubTabOverride, setStatsSubTabOverride] = useState<
    'overview' | 'muscles' | 'lifts' | 'vault'
  >(initialStatsSubView);
  const [settingsEditProfile, setSettingsEditProfile] = useState(false);
  const [overlay, setOverlay] = useState<OverlayState>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [onboardingLang, setOnboardingLang] = useState<SupportedLanguageCode>('en-IN');
  const [pendingCoworkSession, setPendingCoworkSession] = useState<CoworkPlannedSession | null>(null);
  const [pendingRoutine, setPendingRoutine] = useState<WorkoutRoutine | null>(null);
  const [openSplitImportInLog, setOpenSplitImportInLog] = useState(false);
  const [colorMode] = useColorMode();

  const showToast = useCallback((message: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMessage(message);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
      toastTimerRef.current = null;
    }, 3400);
  }, []);

  const refreshClubData = useCallback(async () => {
    const [friendsPostsRes, publicPostsRes, friendsRes] = await Promise.all([
      clubRepo.listPosts('friends'),
      clubRepo.listPosts('public'),
      clubRepo.listFriends(),
    ]);
    const mergedMap = new Map<string, ClubPost>();
    for (const p of [...friendsPostsRes.posts, ...publicPostsRes.posts]) {
      mergedMap.set(p.id, p);
    }
    const mergedPosts = Array.from(mergedMap.values()).sort((a, b) => b.createdAt - a.createdAt);
    setPosts(mergedPosts);
    setFriends(friendsRes.friends);
    setClubSource(
      friendsPostsRes.source === 'supabase' || friendsRes.source === 'supabase'
        ? 'supabase'
        : 'local_fallback',
    );
  }, [clubRepo]);

  // Network connectivity status (online/offline)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Same-origin postMessage bridge for embed mode tab switching without iframe reload
  useEffect(() => {
    if (!embed || typeof window === 'undefined') return;
    const handleEmbedMessage = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      const data = ev.data as { type?: unknown; tab?: unknown } | null;
      if (!data || typeof data !== 'object' || data.type !== 'larch:navigate-embed') return;
      if (typeof data.tab === 'string' && VALID_EMBED_TABS.has(data.tab as TabId)) {
        setOverlay(null);
        setReturnToProfile(false);
        setActiveTab(data.tab as TabId);
      }
    };
    window.addEventListener('message', handleEmbedMessage);
    return () => window.removeEventListener('message', handleEmbedMessage);
  }, [embed]);

  // Initial local hydration + OTA theme manifest load (ZERO Sarvam API calls on mount!)
  useEffect(() => {
    let active = true;

    async function hydrate() {
      if (isEphemeralDemo) {
        const loadedManifest = await loadOtaThemeManifest({ isEmbed: embed }).catch(
          () => DEFAULT_THEME_MANIFEST,
        );
        if (!active) return;
        setManifest(loadedManifest);
        const themeId = profile?.activeThemeId ?? loadedManifest.defaultThemeId;
        applyThemeTokens(themeId, loadedManifest);
        setHydrated(true);
        return;
      }

      const [loadedManifest, appState] = await Promise.all([
        loadOtaThemeManifest(),
        loadAppState(),
      ]);
      if (!active) return;

      setManifest(loadedManifest);

      if (!userActedRef.current) {
        if (forceFreshOnboarding && (!appState.profile || appState.profile.isDemoMode)) {
          setProfile(null);
          setCheckpoints([]);
          setPhotos(appState.photos);
          setRoutines([...STARTER_PLAN_BUNDLES[0].routines]);
          setCustomExercises(appState.customExercises);
          applyThemeTokens(loadedManifest.defaultThemeId, loadedManifest);
        } else if (!appState.profile && autoSeedDemo) {
          const seeded = await seedDemoWorkspace();
          if (!active) return;
          setProfile(seeded.profile);
          setCheckpoints(seeded.checkpoints);
          setRoutines(seeded.routines);
          setPhotos(appState.photos);
          setCustomExercises(appState.customExercises);
          applyThemeTokens(seeded.profile.activeThemeId, loadedManifest);
        } else {
          setProfile(appState.profile);
          setCheckpoints(appState.checkpoints);
          setPhotos(appState.photos);
          setRoutines(appState.routines);
          setCustomExercises(appState.customExercises);
          const themeId = appState.profile?.activeThemeId ?? loadedManifest.defaultThemeId;
          applyThemeTokens(themeId, loadedManifest);
        }
      }

      await refreshClubData();
      if (active) {
        setHydrated(true);
      }
    }

    void hydrate();
    return () => {
      active = false;
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      if (cheerAudioRef.current) {
        cheerAudioRef.current.pause();
        cheerAudioRef.current = null;
      }
    };
  }, [autoSeedDemo, embed, isEphemeralDemo, forceFreshOnboarding, refreshClubData]);

  const activeThemeId: SeasonThemeId = profile?.activeThemeId ?? manifest.defaultThemeId;
  const atmosphereEnabled = profile?.seasonalAtmosphere !== false;
  const activeTheme = useMemo(
    () => getThemeById(activeThemeId, manifest),
    [activeThemeId, manifest],
  );

  useEffect(() => {
    applyThemeTokens(activeThemeId, manifest);
  }, [activeThemeId, manifest, colorMode]);

  const handleStage1Complete = useCallback(
    async (name: string, rhythm: 2 | 3 | 4 | 5) => {
      userActedRef.current = true;
      const fresh: UserProfile = {
        ...createFreshProfile(name, rhythm),
        voiceLanguage: onboardingLang,
      };
      setProfile(fresh);
      setActiveTab('you');
      setOverlay(null);
      if (!isEphemeralDemo) {
        await saveUserProfile(fresh);
        await refreshClubData();
      }
    },
    [isEphemeralDemo, onboardingLang, refreshClubData],
  );

  const handleSelectLanguage = useCallback(
    async (code: SupportedLanguageCode) => {
      const normalized = normalizeLanguageCode(code);
      setOnboardingLang(normalized);
      if (!profile) return;
      const updated: UserProfile = { ...profile, voiceLanguage: normalized };
      setProfile(updated);
      if (!isEphemeralDemo) {
        await saveUserProfile(updated);
      }
    },
    [isEphemeralDemo, profile],
  );

  const handleLoadDemo = useCallback(async () => {
    userActedRef.current = true;
    const demoProfile = createDemoProfile();
    const defaultRoutines = [...STARTER_PLAN_BUNDLES[0].routines];
    setProfile(demoProfile);
    setCheckpoints(SEED_DEMO_CHECKPOINTS);
    setRoutines(defaultRoutines);
    setActiveTab('you');
    setOverlay(null);
    if (!isEphemeralDemo) {
      await seedDemoWorkspace();
      await refreshClubData();
    }
  }, [isEphemeralDemo, refreshClubData]);

  const handleSelectTheme = useCallback(
    async (themeId: SeasonThemeId) => {
      applyThemeTokens(themeId, manifest);
      if (!profile) return;
      const updated: UserProfile = { ...profile, activeThemeId: themeId };
      setProfile(updated);
      if (!isEphemeralDemo) {
        await saveUserProfile(updated);
      }
    },
    [isEphemeralDemo, manifest, profile],
  );

  const handleUpdateProfilePrefs = useCallback(
    async (updates: Partial<UserProfile>) => {
      if (!profile) return;
      const updated: UserProfile = { ...profile, ...updates };
      setProfile(updated);
      if (!isEphemeralDemo) {
        await saveUserProfile(updated);
      }
      if (updates.activeEventPrep) {
        showToast(`Saved goal: ${updates.activeEventPrep.name}`);
      }
    },
    [isEphemeralDemo, profile, showToast],
  );

  const handleUpdateRoutines = useCallback(
    async (nextRoutines: WorkoutRoutine[]) => {
      setRoutines(nextRoutines);
      if (!isEphemeralDemo) {
        await saveRoutines(nextRoutines);
      }
      showToast('Training plan updated.');
    },
    [isEphemeralDemo, showToast],
  );

  const handleSaveCustomExercise = useCallback(
    async (exercise: CatalogExercise) => {
      const normalized: CatalogExercise = { ...exercise, isCustom: true };
      if (!isEphemeralDemo) {
        await saveCustomExercise(normalized);
      }
      setCustomExercises((prev) => {
        const filtered = prev.filter((item) => item.id !== normalized.id);
        return [normalized, ...filtered];
      });
      showToast(`Saved "${normalized.n}" to your local catalog.`);
    },
    [isEphemeralDemo, showToast],
  );

  const handleImportCsvCheckpoints = useCallback(
    async (imported: WorkoutCheckpoint[]) => {
      if (imported.length === 0) return;
      if (!isEphemeralDemo) {
        await bulkImportCheckpoints(imported);
      }
      setCheckpoints((prev) =>
        [...prev, ...imported].sort((a, b) => a.checkpointNumber - b.checkpointNumber),
      );
      showToast(`Imported ${imported.length} checkpoints locally.`);
    },
    [isEphemeralDemo, showToast],
  );

  const handleSaveStage2 = useCallback(
    async (updates: Partial<UserProfile>) => {
      if (!profile) return;
      const updated: UserProfile = {
        ...profile,
        ...updates,
        stage2Completed: true,
      };
      setProfile(updated);
      if (!isEphemeralDemo) {
        await saveUserProfile(updated);
      }
      setOverlay(null);
      showToast('Your path and voice partner are personalized.');
    },
    [isEphemeralDemo, profile, showToast],
  );

  const handleFinishCheckpoint = useCallback(
    async (cp: WorkoutCheckpoint, photoFile?: File | null) => {
      let checkpointToSave = cp;
      if (photoFile) {
        const localPhoto = await buildCompressedLocalPhoto(photoFile, cp.id);
        if (!isEphemeralDemo) {
          await saveLocalPhoto(localPhoto);
        }
        setPhotos((prev) => [localPhoto, ...prev]);
        checkpointToSave = { ...cp, localPhotoId: localPhoto.id };
      }

      if (!isEphemeralDemo) {
        await saveCheckpoint(checkpointToSave);
      }
      setCheckpoints((prev) => [...prev, checkpointToSave]);

      if (profile) {
        const shouldAdvanceRotation = profile.planMode !== 'fixed_week' && routines.length > 0;
        const matchesEventPrep =
          Boolean(checkpointToSave.eventPrepId) &&
          profile.activeEventPrep?.id === checkpointToSave.eventPrepId;

        if (shouldAdvanceRotation || matchesEventPrep) {
          const updatedProfile: UserProfile = {
            ...profile,
            ...(shouldAdvanceRotation
              ? { rotationCursor: ((profile.rotationCursor ?? 0) + 1) % routines.length }
              : {}),
            ...(matchesEventPrep && profile.activeEventPrep
              ? {
                  activeEventPrep: {
                    ...profile.activeEventPrep,
                    completedSessions: profile.activeEventPrep.completedSessions + 1,
                  },
                }
              : {}),
          };
          setProfile(updatedProfile);
          if (!isEphemeralDemo) {
            await saveUserProfile(updatedProfile);
          }
        }
      }

      setOverlay({ type: 'finish_celebration', checkpointId: checkpointToSave.id });
    },
    [isEphemeralDemo, profile, routines.length],
  );

  const handleStartRoutine = useCallback(
    (routine: WorkoutRoutine) => {
      setPendingRoutine(routine);
      setOverlay(null);
      setActiveTab('log');
      showToast(`Loaded "${routine.name}" into Log.`);
    },
    [showToast],
  );

  const handlePublishToClub = useCallback(
    async (post: ClubPost) => {
      await clubRepo.publishPost(post);
      await refreshClubData();
      setActiveTab('club');
      showToast('Posted to Connect.');
    },
    [clubRepo, refreshClubData, showToast],
  );

  const handleToggleRespect = useCallback(
    async (postId: string) => {
      const updated = await clubRepo.toggleRespect(postId, profile?.name ?? 'You');
      setPosts(updated);
    },
    [clubRepo, profile?.name],
  );

  const handleAddComment = useCallback(
    async (postId: string, text: string) => {
      const updated = await clubRepo.addComment(postId, profile?.name ?? 'You', text);
      setPosts(updated);
    },
    [clubRepo, profile?.name],
  );

  const handleAcceptFriend = useCallback(
    async (id: string) => {
      const updated = await clubRepo.acceptFriend(id);
      setFriends(updated);
      showToast('Added to your Mutual Friends Board.');
    },
    [clubRepo, showToast],
  );

  const handleDeclineFriend = useCallback(
    async (id: string) => {
      const updated = await clubRepo.declineFriend(id);
      setFriends(updated);
    },
    [clubRepo],
  );

  const handleAddFriendByCode = useCallback(
    async (code: string, name?: string) => {
      const updated = await clubRepo.addFriendByCode(code, name);
      setFriends(updated);
    },
    [clubRepo],
  );

  const handleAddVaultPhoto = useCallback(
    async (file: File) => {
      const localPhoto = await buildCompressedLocalPhoto(file);
      if (!isEphemeralDemo) {
        await saveLocalPhoto(localPhoto);
      }
      setPhotos((prev) => [localPhoto, ...prev]);
    },
    [isEphemeralDemo],
  );

  const handleSeedDemoPhotos = useCallback(async () => {
    const now = Date.now();
    const earlierTs = now - 35 * 86_400_000;
    const earlierDate = new Date(earlierTs).toISOString().slice(0, 10);
    const latestDate = new Date(now).toISOString().slice(0, 10);

    const beforeCard = renderDemoVaultCardDataUrl({
      title: 'Week 1 · Checkpoint 1',
      subtitle: 'Starting your steady path',
      dateISO: earlierDate,
      bgColor: '#F6F3EC',
      accentColor: '#5B7C6A',
      treeScale: 0.88,
      labelSide: 'left',
    });
    const afterCard = renderDemoVaultCardDataUrl({
      title: 'Week 6 · Checkpoint 14',
      subtitle: 'Showing up consistently',
      dateISO: latestDate,
      bgColor: '#E9F1EC',
      accentColor: '#2B5D47',
      treeScale: 1.06,
      labelSide: 'right',
    });

    const beforePhoto: LocalProgressPhoto = {
      id: `demo-photo-before-${now}`,
      dateISO: earlierDate,
      dataUrl: beforeCard.dataUrl,
      caption: 'Week 1 · Checkpoint 1',
      byteSize: beforeCard.byteSize,
      createdAt: earlierTs,
    };
    const afterPhoto: LocalProgressPhoto = {
      id: `demo-photo-after-${now}`,
      dateISO: latestDate,
      dataUrl: afterCard.dataUrl,
      caption: 'Week 6 · Checkpoint 14',
      byteSize: afterCard.byteSize,
      createdAt: now,
    };

    if (!isEphemeralDemo) {
      await saveLocalPhoto(beforePhoto);
      await saveLocalPhoto(afterPhoto);
    }
    setPhotos((prev) => [afterPhoto, beforePhoto, ...prev]);
    showToast('Added 2 on-device preview photos. Drag the slider to compare.');
  }, [isEphemeralDemo, showToast]);

  const handleLoadCoworkSession = useCallback(
    (session: CoworkPlannedSession) => {
      setPendingCoworkSession(session);
      setOverlay(null);
      setActiveTab('log');
      showToast('Loaded Cowork session into Log.');
    },
    [showToast],
  );

  const handleDeleteVaultPhoto = useCallback(
    async (photoId: string) => {
      if (!isEphemeralDemo) {
        await deleteLocalPhoto(photoId);
      }
      setPhotos((prev) => prev.filter((p) => p.id !== photoId));
    },
    [isEphemeralDemo],
  );

  const handleClearPhotos = useCallback(async () => {
    if (!isEphemeralDemo) {
      await deleteLocalPhotos();
    }
    setPhotos([]);
    showToast('Cleared all local vault photos from this device.');
  }, [isEphemeralDemo, showToast]);

  const handleResetDemo = useCallback(async () => {
    if (isEphemeralDemo) {
      const demoProfile: UserProfile = {
        ...createDemoProfile(),
        activeThemeId: profile?.activeThemeId ?? 'winter_christmas',
      };
      setProfile(demoProfile);
      setCheckpoints([...SEED_DEMO_CHECKPOINTS]);
      setRoutines([...STARTER_PLAN_BUNDLES[0].routines]);
      setCustomExercises([]);
      setPhotos([]);
      setActiveTab('you');
      setOverlay(null);
      showToast('Demo workspace restored.');
      return;
    }

    await resetLocalDatabase();
    const seeded = await seedDemoWorkspace();
    const demoProfile: UserProfile = {
      ...seeded.profile,
      activeThemeId: profile?.activeThemeId ?? seeded.profile.activeThemeId,
    };
    if (demoProfile.activeThemeId !== seeded.profile.activeThemeId) {
      await saveUserProfile(demoProfile);
    }
    setProfile(demoProfile);
    setCheckpoints(seeded.checkpoints);
    setRoutines(seeded.routines);
    setCustomExercises([]);
    setPhotos([]);
    setActiveTab('you');
    setOverlay(null);
    await refreshClubData();
    showToast('Demo workspace restored.');
  }, [isEphemeralDemo, profile?.activeThemeId, refreshClubData, showToast]);

  const handleReplayOnboarding = useCallback(async () => {
    setOverlay(null);
    if (profile) {
      const updated: UserProfile = { ...profile, stage1Completed: false };
      if (!isEphemeralDemo) {
        await saveUserProfile(updated);
      }
      setProfile(updated);
    }
  }, [isEphemeralDemo, profile]);

  const handleTestCheer = useCallback(async () => {
    if (cheerInFlightRef.current) return;
    cheerInFlightRef.current = true;
    if (cheerAudioRef.current) {
      cheerAudioRef.current.pause();
      cheerAudioRef.current = null;
    }
    try {
      const res = await fetchPartnerCheer({
        userName: profile?.name ?? 'Friend',
        checkpointCount: Math.max(1, checkpoints.length),
        milestoneType: 'checkpoint',
        eventName: profile?.activeEventPrep?.name,
        languageCode: normalizeLanguageCode(profile?.voiceLanguage),
      });

      if (res.audioBase64 && typeof Audio !== 'undefined') {
        try {
          const audio = new Audio(`data:${res.mimeType || 'audio/wav'};base64,${res.audioBase64}`);
          cheerAudioRef.current = audio;
          await audio.play();
        } catch {
          // Fallback to caption toast below
        }
      }

      showToast(res.captionText);
    } finally {
      cheerInFlightRef.current = false;
    }
  }, [checkpoints.length, profile, showToast]);

  const weeklyDone = useMemo(() => {
    if (!profile) return 0;
    const sevenDaysAgo = Date.now() - 7 * 86_400_000;
    const recent = checkpoints.filter((cp) => cp.createdAt >= sevenDaysAgo).length;
    return Math.min(profile.weeklyRhythm, recent);
  }, [checkpoints, profile]);

  const overlayCheckpoint = useMemo(() => {
    if (
      overlay &&
      (overlay.type === 'node_preview' ||
        overlay.type === 'deep_logs' ||
        overlay.type === 'finish_celebration' ||
        overlay.type === 'story_studio' ||
        overlay.type === 'share_to_club' ||
        (overlay.type === 'content_studio' && overlay.checkpointId))
    ) {
      return checkpoints.find((c) => c.id === overlay.checkpointId) ?? checkpoints[checkpoints.length - 1];
    }
    return undefined;
  }, [checkpoints, overlay]);

  const activeLanguage = normalizeLanguageCode(profile?.voiceLanguage ?? onboardingLang);

  // Android hardware back-button handler: close overlay -> return to You tab -> minimize cleanly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleNativeBack = () => {
      const win = window as unknown as { __larchBackHandled?: boolean };
      if (overlay !== null) {
        setOverlay(null);
        win.__larchBackHandled = true;
        return;
      }
      if (activeTab !== 'you') {
        setActiveTab('you');
        win.__larchBackHandled = true;
        return;
      }
      win.__larchBackHandled = false;
    };
    window.addEventListener('larch:android-back', handleNativeBack);
    return () => window.removeEventListener('larch:android-back', handleNativeBack);
  }, [overlay, activeTab]);

  const overlayPhoto = useMemo(() => {
    if (!overlayCheckpoint) return undefined;
    return photos.find(
      (p) => p.id === overlayCheckpoint.localPhotoId || p.checkpointId === overlayCheckpoint.id,
    );
  }, [overlayCheckpoint, photos]);

  const contentLaneMaxWidth = 'max-w-full';

  // Build LogTab extra props safely so parallel branch updates remain strongly typed
  const logTabProps = {
    profile: profile!,
    checkpoints,
    routines,
    onFinishCheckpoint: handleFinishCheckpoint,
    onOpenVoicePartner: () => setOverlay({ type: 'voice_partner' }),
    pendingCoworkSession,
    onConsumeCoworkSession: () => setPendingCoworkSession(null),
    pendingRoutine,
    onConsumeRoutine: () => setPendingRoutine(null),
    openSplitImportOnMount: openSplitImportInLog,
    onConsumeOpenSplitImport: () => setOpenSplitImportInLog(false),
    customExercises,
    onSaveCustomExercise: handleSaveCustomExercise,
  };

  return (
    <div
      data-theme={activeThemeId}
      data-atmosphere={atmosphereEnabled ? 'on' : 'off'}
      className={`larch-viewport ${embed ? 'larch-viewport--embed' : ''}`}
    >
      <SeasonalAtmosphere themeId={activeThemeId} enabled={atmosphereEnabled} />

      <div className={`larch-shell ${embed ? 'larch-shell--embed' : ''}`}>
        {!hydrated ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <p className="font-display text-[15px] font-bold text-[var(--ink-muted)]">
              Opening Larch...
            </p>
          </div>
        ) : !profile || !profile.stage1Completed ? (
          <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col">
            <Suspense
              fallback={
                <div className="flex flex-1 items-center justify-center p-6">
                  <p className="font-display text-[15px] font-bold text-[var(--ink-muted)]">
                    Opening Larch...
                  </p>
                </div>
              }
            >
              <Stage1Onboarding
                languageCode={activeLanguage}
                onSelectLanguage={handleSelectLanguage}
                onComplete={handleStage1Complete}
                onLoadDemo={handleLoadDemo}
              />
            </Suspense>
          </div>
        ) : (
          <>
            {isOffline && (
              <div
                role="status"
                aria-live="polite"
                className="shrink-0 border-b border-[var(--border-subtle)] bg-[var(--state-warning-bg)] px-4 py-1.5 text-center text-[11.5px] font-bold text-[var(--state-warning-ink)]"
              >
                Offline mode: logs and photos stay saved on this device.
              </div>
            )}
            <main className="larch-scroll-area">
              <div className={`larch-content-lane ${contentLaneMaxWidth}`}>
                <TabErrorBoundary resetKey={activeTab}>
                  {activeTab === 'you' && (
                    <YouPathTab
                      profile={profile}
                      checkpoints={checkpoints}
                      photos={photos}
                      terrainMotif={activeTheme.terrainMotif}
                      onQuickLanguageChange={handleSelectLanguage}
                      onTapToday={() => {
                        setOverlay(null);
                        setActiveTab('log');
                      }}
                      onTapPastNode={(checkpointId) =>
                        setOverlay({ type: 'node_preview', checkpointId })
                      }
                      onOpenStage2={() => setOverlay({ type: 'stage2_onboarding' })}
                      onOpenSettings={() => setOverlay({ type: 'settings_theme' })}
                      onOpenJourney={() => {
                        setOverlay(null);
                        setActiveTab('stats');
                      }}
                    />
                  )}

                  <Suspense fallback={<OverlayFallback />}>
                    {activeTab === 'plan' && (
                      <PlanTab
                        profile={profile}
                        routines={routines}
                        checkpoints={checkpoints}
                        customExercises={customExercises}
                        onSaveCustomExercise={handleSaveCustomExercise}
                        onUpdateRoutines={handleUpdateRoutines}
                        onUpdateProfilePrefs={handleUpdateProfilePrefs}
                        onStartRoutine={handleStartRoutine}
                        onLoadCoworkSession={handleLoadCoworkSession}
                        onBack={
                          returnToProfile
                            ? () => {
                                setReturnToProfile(false);
                                setClubSubViewOverride('profile');
                                setClubNavNonce((n) => n + 1);
                                setActiveTab('club');
                              }
                            : undefined
                        }
                        backLabel="Profile"
                      />
                    )}

                    {activeTab === 'log' && (
                      <LogTab {...(logTabProps as React.ComponentProps<typeof LogTab>)} />
                    )}

                    {activeTab === 'stats' && (
                      <StatsTab
                        key={statsSubTabOverride}
                        profile={profile}
                        checkpoints={checkpoints}
                        photos={photos}
                        initialSubTab={statsSubTabOverride}
                        onAddPhoto={handleAddVaultPhoto}
                        onDeletePhoto={handleDeleteVaultPhoto}
                        onSeedDemoPhotos={handleSeedDemoPhotos}
                        onCreateStory={(checkpointId) =>
                          setOverlay({ type: 'story_studio', checkpointId })
                        }
                        onOpenStage2={() => setOverlay({ type: 'stage2_onboarding' })}
                        onLoadCoworkSession={handleLoadCoworkSession}
                        onBack={
                          returnToProfile
                            ? () => {
                                setReturnToProfile(false);
                                setClubSubViewOverride('profile');
                                setClubNavNonce((n) => n + 1);
                                setActiveTab('club');
                              }
                            : undefined
                        }
                        backLabel="Profile"
                      />
                    )}

                    {activeTab === 'club' && (
                      <ClubTab
                        profile={profile}
                        checkpoints={checkpoints}
                        posts={posts}
                        friends={friends}
                        clubSource={clubSource}
                        initialSubView={clubSubViewOverride}
                        navNonce={clubNavNonce}
                        onToggleRespect={handleToggleRespect}
                        onAddComment={handleAddComment}
                        onAcceptFriend={handleAcceptFriend}
                        onDeclineFriend={handleDeclineFriend}
                        onAddFriendByCode={handleAddFriendByCode}
                        onAdoptSplit={async (adoptedRoutines, authorName) => {
                          await handleUpdateRoutines(adoptedRoutines);
                          showToast(`Adopted ${authorName}'s split into your Plan.`);
                        }}
                        onOpenSettings={(editProfile) => {
                          setSettingsEditProfile(Boolean(editProfile));
                          setOverlay({ type: 'settings_theme' });
                        }}
                        onOpenStage2={() => setOverlay({ type: 'stage2_onboarding' })}
                        onJumpToTab={(tab, statsView) => {
                          if (statsView) setStatsSubTabOverride(statsView);
                          setReturnToProfile(tab === 'stats' || tab === 'plan');
                          setOverlay(null);
                          setActiveTab(tab);
                        }}
                        onOpenCheckpointLogs={(checkpointId) =>
                          setOverlay({ type: 'deep_logs', checkpointId })
                        }
                        onOpenSplitImport={() => {
                          setOverlay(null);
                          setOpenSplitImportInLog(true);
                          setActiveTab('log');
                        }}
                      />
                    )}
                  </Suspense>
                </TabErrorBoundary>
              </div>
            </main>

            <BottomNav
              activeTab={activeTab}
              languageCode={activeLanguage}
              embed={embed}
              onSelect={(tab) => {
                setOverlay(null);
                setReturnToProfile(false);
                setActiveTab(tab);
              }}
            />

            {/* Single mutually-exclusive overlay slot */}
            <Suspense fallback={<OverlayFallback />}>
              {overlay?.type === 'node_preview' && overlayCheckpoint && (
                <NodePreviewPopup
                  checkpoint={overlayCheckpoint}
                  totalCheckpoints={checkpoints.length}
                  weeklyDone={weeklyDone}
                  profile={profile}
                  onClose={() => setOverlay(null)}
                  onOpenFullLogs={() =>
                    setOverlay({ type: 'deep_logs', checkpointId: overlayCheckpoint.id })
                  }
                  onExploreJourney={() => setOverlay({ type: 'deep_journey' })}
                />
              )}

              {overlay?.type === 'finish_celebration' && overlayCheckpoint && (
                <FinishCelebrationSheet
                  checkpoint={overlayCheckpoint}
                  profile={profile}
                  onClose={() => {
                    setOverlay(null);
                    setActiveTab('you');
                  }}
                  onOpenStoryStudio={() =>
                    setOverlay({ type: 'story_studio', checkpointId: overlayCheckpoint.id })
                  }
                  onShareToClub={() =>
                    setOverlay({ type: 'share_to_club', checkpointId: overlayCheckpoint.id })
                  }
                  onOpenContentStudio={() =>
                    setOverlay({ type: 'content_studio', checkpointId: overlayCheckpoint.id })
                  }
                />
              )}

              {overlay?.type === 'share_to_club' && overlayCheckpoint && (
                <ShareToClubSheet
                  checkpoint={overlayCheckpoint}
                  profile={profile}
                  onClose={() => setOverlay(null)}
                  onPublish={handlePublishToClub}
                />
              )}

              {overlay?.type === 'deep_logs' && overlayCheckpoint && (
                <DeepLogsView
                  checkpoint={overlayCheckpoint}
                  photo={overlayPhoto}
                  profile={profile}
                  onClose={() => setOverlay(null)}
                  onCreateStory={(checkpointId) =>
                    setOverlay({ type: 'story_studio', checkpointId })
                  }
                  onShareToClub={(checkpointId) =>
                    setOverlay({ type: 'share_to_club', checkpointId })
                  }
                />
              )}

              {overlay?.type === 'deep_journey' && (
                <DeepJourneyView
                  profile={profile}
                  checkpoints={checkpoints}
                  photos={photos}
                  onClose={() => setOverlay(null)}
                  onAddPhoto={handleAddVaultPhoto}
                  onDeletePhoto={handleDeleteVaultPhoto}
                  onCreateStory={(checkpointId) =>
                    setOverlay({ type: 'story_studio', checkpointId })
                  }
                  onOpenStage2={() => setOverlay({ type: 'stage2_onboarding' })}
                  onLoadCoworkSession={handleLoadCoworkSession}
                  onSeedDemoPhotos={handleSeedDemoPhotos}
                />
              )}

              {overlay?.type === 'story_studio' && overlayCheckpoint && (
                <StoryCardStudioModal
                  checkpoint={overlayCheckpoint}
                  profile={profile}
                  theme={activeTheme}
                  localPhoto={overlayPhoto}
                  totalCheckpoints={checkpoints.length}
                  onClose={() => setOverlay(null)}
                />
              )}

              {overlay?.type === 'stage2_onboarding' && (
                <Stage2PersonalizeSheet
                  profile={profile}
                  onClose={() => setOverlay(null)}
                  onSave={handleSaveStage2}
                />
              )}

              {overlay?.type === 'settings_theme' && (
                <SettingsDrawer
                  profile={profile}
                  manifest={manifest}
                  initialEditProfile={settingsEditProfile}
                  onClose={() => {
                    setSettingsEditProfile(false);
                    setOverlay(null);
                  }}
                  onSelectTheme={handleSelectTheme}
                  onSelectLanguage={handleSelectLanguage}
                  onOpenVoicePartner={() => setOverlay({ type: 'voice_partner' })}
                  onOpenContentStudio={() => setOverlay({ type: 'content_studio' })}
                  onReplayOnboarding={handleReplayOnboarding}
                  onTestCheer={handleTestCheer}
                  onClearPhotos={handleClearPhotos}
                  onResetDemo={handleResetDemo}
                  onOpenStage2={() => setOverlay({ type: 'stage2_onboarding' })}
                  onUpdateProfilePrefs={handleUpdateProfilePrefs}
                  onImportCsvCheckpoints={handleImportCsvCheckpoints}
                  nextCheckpointNumber={checkpoints.length + 1}
                />
              )}

              {overlay?.type === 'voice_partner' && (
                <VoicePartnerModal
                  profile={profile}
                  checkpointCount={checkpoints.length}
                  onClose={() => setOverlay(null)}
                />
              )}

              {overlay?.type === 'content_studio' && (
                <ContentStudioModal
                  profile={profile}
                  checkpoint={overlayCheckpoint}
                  onClose={() => setOverlay(null)}
                />
              )}
            </Suspense>

            {toastMessage && (
              <div
                role="status"
                aria-live="polite"
                className="pointer-events-none fixed right-4 bottom-[82px] left-4 z-50 mx-auto max-w-[360px] rounded-xl border border-[var(--border-subtle)] bg-[var(--ink-primary)] px-4 py-3 text-center text-[13px] font-bold text-[var(--bg-canvas)] shadow-lg"
              >
                {toastMessage}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default App;
