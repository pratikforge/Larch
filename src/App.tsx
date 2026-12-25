import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ClubPost,
  LocalProgressPhoto,
  MutualFriend,
  OtaThemeManifest,
  OverlayState,
  SeasonThemeId,
  SupportedLanguageCode,
  TabId,
  UserProfile,
  WorkoutCheckpoint,
} from './contracts/types';
import { BottomNav } from './components/common/BottomNav';
import { Stage1Onboarding } from './components/onboarding/Stage1Onboarding';
import { YouPathTab } from './components/you/YouPathTab';
import { createClubRepository } from './lib/clubRepository';
import {
  compressImageFileToDataUrl,
  deleteLocalPhotos,
  larchDb,
  loadAppState,
  resetLocalDatabase,
  saveCheckpoint,
  saveLocalPhoto,
  saveUserProfile,
  seedDemoWorkspace,
} from './lib/db';
import { normalizeLanguageCode } from './lib/i18n';
import { fetchPartnerCheer } from './lib/sarvamClient';
import { createDemoProfile, createFreshProfile, SEED_DEMO_CHECKPOINTS } from './lib/seedData';
import {
  DEFAULT_THEME_MANIFEST,
  applyThemeTokens,
  getThemeById,
  loadOtaThemeManifest,
} from './lib/themeEngine';

const LogTab = lazy(() =>
  import('./components/log/LogTab').then((m) => ({ default: m.LogTab })),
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

const OverlayFallback: React.FC = () => (
  <div
    className="absolute inset-0 z-50 flex items-center justify-center"
    style={{ backgroundColor: 'rgba(26, 25, 24, 0.24)' }}
  >
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-5 py-3 text-[13px] font-bold text-[var(--ink-primary)]">
      Loading view...
    </div>
  </div>
);

export function App() {
  const clubRepo = useMemo(() => createClubRepository(), []);
  const cheerAudioRef = useRef<HTMLAudioElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const userActedRef = useRef(false);

  const [hydrated, setHydrated] = useState(false);
  const [manifest, setManifest] = useState<OtaThemeManifest>(DEFAULT_THEME_MANIFEST);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [checkpoints, setCheckpoints] = useState<WorkoutCheckpoint[]>([]);
  const [photos, setPhotos] = useState<LocalProgressPhoto[]>([]);
  const [posts, setPosts] = useState<ClubPost[]>([]);
  const [friends, setFriends] = useState<MutualFriend[]>([]);
  const [clubSource, setClubSource] = useState<'supabase' | 'local_fallback'>('local_fallback');

  const [activeTab, setActiveTab] = useState<TabId>('you');
  const [overlay, setOverlay] = useState<OverlayState>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [onboardingLang, setOnboardingLang] = useState<SupportedLanguageCode>('en-IN');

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

  // Initial local hydration + OTA theme manifest load (ZERO Sarvam API calls on mount!)
  useEffect(() => {
    let active = true;

    async function hydrate() {
      const [loadedManifest, appState] = await Promise.all([
        loadOtaThemeManifest(),
        loadAppState(),
      ]);
      if (!active) return;

      setManifest(loadedManifest);
      if (!userActedRef.current) {
        setProfile(appState.profile);
        setCheckpoints(appState.checkpoints);
        setPhotos(appState.photos);
        const themeId = appState.profile?.activeThemeId ?? loadedManifest.defaultThemeId;
        applyThemeTokens(themeId, loadedManifest);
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
  }, [refreshClubData]);

  const activeThemeId: SeasonThemeId = profile?.activeThemeId ?? manifest.defaultThemeId;
  const activeTheme = useMemo(
    () => getThemeById(activeThemeId, manifest),
    [activeThemeId, manifest],
  );

  useEffect(() => {
    applyThemeTokens(activeThemeId, manifest);
  }, [activeThemeId, manifest]);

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
      await saveUserProfile(fresh);
      await refreshClubData();
    },
    [onboardingLang, refreshClubData],
  );

  const handleSelectLanguage = useCallback(
    async (code: SupportedLanguageCode) => {
      const normalized = normalizeLanguageCode(code);
      setOnboardingLang(normalized);
      if (!profile) return;
      const updated: UserProfile = { ...profile, voiceLanguage: normalized };
      setProfile(updated);
      await saveUserProfile(updated);
    },
    [profile],
  );

  const handleLoadDemo = useCallback(async () => {
    userActedRef.current = true;
    const demoProfile = createDemoProfile();
    setProfile(demoProfile);
    setCheckpoints(SEED_DEMO_CHECKPOINTS);
    setActiveTab('you');
    setOverlay(null);
    await seedDemoWorkspace();
    await refreshClubData();
  }, [refreshClubData]);

  const handleSelectTheme = useCallback(
    async (themeId: SeasonThemeId) => {
      applyThemeTokens(themeId, manifest);
      if (!profile) return;
      const updated: UserProfile = { ...profile, activeThemeId: themeId };
      setProfile(updated);
      await saveUserProfile(updated);
    },
    [manifest, profile],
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
      await saveUserProfile(updated);
      setOverlay(null);
      showToast('Your path and voice partner are personalized.');
    },
    [profile, showToast],
  );

  const handleFinishCheckpoint = useCallback(
    async (cp: WorkoutCheckpoint, photoFile?: File | null) => {
      let checkpointToSave = cp;
      if (photoFile) {
        const localPhoto = await buildCompressedLocalPhoto(photoFile, cp.id);
        await saveLocalPhoto(localPhoto);
        setPhotos((prev) => [localPhoto, ...prev]);
        checkpointToSave = { ...cp, localPhotoId: localPhoto.id };
      }

      await saveCheckpoint(checkpointToSave);
      setCheckpoints((prev) => [...prev, checkpointToSave]);
      setOverlay({ type: 'finish_celebration', checkpointId: checkpointToSave.id });
    },
    [],
  );

  const handlePublishToClub = useCallback(
    async (post: ClubPost) => {
      await clubRepo.publishPost(post);
      await refreshClubData();
      setActiveTab('club');
      showToast('Posted to Club.');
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

  const handleAddVaultPhoto = useCallback(async (file: File) => {
    const localPhoto = await buildCompressedLocalPhoto(file);
    await saveLocalPhoto(localPhoto);
    setPhotos((prev) => [localPhoto, ...prev]);
  }, []);

  const handleDeleteVaultPhoto = useCallback(async (photoId: string) => {
    await larchDb.photos.delete(photoId);
    setPhotos((prev) => prev.filter((p) => p.id !== photoId));
  }, []);

  const handleClearPhotos = useCallback(async () => {
    await deleteLocalPhotos();
    setPhotos([]);
    showToast('Cleared all local vault photos from this device.');
  }, [showToast]);

  const handleResetDemo = useCallback(async () => {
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
    setPhotos([]);
    setActiveTab('you');
    setOverlay(null);
    await refreshClubData();
    showToast('Demo workspace restored.');
  }, [profile?.activeThemeId, refreshClubData, showToast]);

  const handleReplayOnboarding = useCallback(async () => {
    setOverlay(null);
    if (profile) {
      const updated: UserProfile = { ...profile, stage1Completed: false };
      await saveUserProfile(updated);
      setProfile(updated);
    }
  }, [profile]);

  const handleTestCheer = useCallback(async () => {
    const res = await fetchPartnerCheer({
      userName: profile?.name ?? 'Friend',
      checkpointCount: Math.max(1, checkpoints.length),
      milestoneType: 'checkpoint',
      eventName: profile?.activeEventPrep?.name,
      languageCode: normalizeLanguageCode(profile?.voiceLanguage),
    });

    if (res.audioBase64 && typeof Audio !== 'undefined') {
      try {
        if (cheerAudioRef.current) {
          cheerAudioRef.current.pause();
        }
        const audio = new Audio(`data:${res.mimeType || 'audio/wav'};base64,${res.audioBase64}`);
        cheerAudioRef.current = audio;
        await audio.play();
      } catch {
        // Fallback to caption toast below
      }
    }

    showToast(res.captionText);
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

  const overlayPhoto = useMemo(() => {
    if (!overlayCheckpoint) return undefined;
    return photos.find(
      (p) => p.id === overlayCheckpoint.localPhotoId || p.checkpointId === overlayCheckpoint.id,
    );
  }, [overlayCheckpoint, photos]);

  return (
    <div className="larch-viewport">
      <div className="larch-shell">
        {!hydrated ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <p className="font-display text-[15px] font-bold text-[var(--ink-muted)]">
              Opening Larch...
            </p>
          </div>
        ) : !profile || !profile.stage1Completed ? (
          <Stage1Onboarding
            languageCode={activeLanguage}
            onSelectLanguage={handleSelectLanguage}
            onComplete={handleStage1Complete}
            onLoadDemo={handleLoadDemo}
          />
        ) : (
          <>
            <main className="larch-scroll-area">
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
                  onOpenJourney={() => setOverlay({ type: 'deep_journey' })}
                />
              )}

              <Suspense fallback={<OverlayFallback />}>
                {activeTab === 'log' && (
                  <LogTab
                    profile={profile}
                    checkpoints={checkpoints}
                    onFinishCheckpoint={handleFinishCheckpoint}
                    onOpenVoicePartner={() => setOverlay({ type: 'voice_partner' })}
                  />
                )}

                {activeTab === 'club' && (
                  <ClubTab
                    profile={profile}
                    checkpoints={checkpoints}
                    posts={posts}
                    friends={friends}
                    clubSource={clubSource}
                    onToggleRespect={handleToggleRespect}
                    onAddComment={handleAddComment}
                    onAcceptFriend={handleAcceptFriend}
                    onDeclineFriend={handleDeclineFriend}
                    onAddFriendByCode={handleAddFriendByCode}
                  />
                )}
              </Suspense>
            </main>

            <BottomNav
              activeTab={activeTab}
              languageCode={activeLanguage}
              onSelect={(tab) => {
                setOverlay(null);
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
                  onClose={() => setOverlay(null)}
                  onSelectTheme={handleSelectTheme}
                  onSelectLanguage={handleSelectLanguage}
                  onOpenVoicePartner={() => setOverlay({ type: 'voice_partner' })}
                  onOpenContentStudio={() => setOverlay({ type: 'content_studio' })}
                  onReplayOnboarding={handleReplayOnboarding}
                  onTestCheer={handleTestCheer}
                  onClearPhotos={handleClearPhotos}
                  onResetDemo={handleResetDemo}
                  onOpenStage2={() => setOverlay({ type: 'stage2_onboarding' })}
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
                className="pointer-events-none absolute right-4 bottom-[84px] left-4 z-50 rounded-2xl border border-[var(--border-subtle)] bg-[var(--ink-primary)] px-4 py-3 text-center text-[13px] font-bold text-white shadow-lg"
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
