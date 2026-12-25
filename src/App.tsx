import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ShieldCheck, Users } from 'lucide-react';
import type {
  LocalProgressPhoto,
  OtaThemeManifest,
  OverlayState,
  SeasonThemeId,
  TabId,
  UserProfile,
  WorkoutCheckpoint,
} from './contracts/types';
import { BottomNav } from './components/common/BottomNav';
import { Stage1Onboarding } from './components/onboarding/Stage1Onboarding';
import { YouPathTab } from './components/you/YouPathTab';
import {
  deleteLocalPhotos,
  loadAppState,
  resetLocalDatabase,
  saveCheckpoint,
  saveUserProfile,
  seedDemoWorkspace,
} from './lib/db';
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
const NodePreviewPopup = lazy(() =>
  import('./components/you/NodePreviewPopup').then((m) => ({ default: m.NodePreviewPopup })),
);
const SettingsDrawer = lazy(() =>
  import('./components/settings/SettingsDrawer').then((m) => ({ default: m.SettingsDrawer })),
);
const Stage2PersonalizeSheet = lazy(() =>
  import('./components/onboarding/Stage2PersonalizeSheet').then((m) => ({
    default: m.Stage2PersonalizeSheet,
  })),
);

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
  const toastTimerRef = useRef<number | null>(null);
  const userActedRef = useRef(false);

  const [hydrated, setHydrated] = useState(false);
  const [manifest, setManifest] = useState<OtaThemeManifest>(DEFAULT_THEME_MANIFEST);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [checkpoints, setCheckpoints] = useState<WorkoutCheckpoint[]>([]);
  const [photos, setPhotos] = useState<LocalProgressPhoto[]>([]);

  const [activeTab, setActiveTab] = useState<TabId>('you');
  const [overlay, setOverlay] = useState<OverlayState>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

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
      setHydrated(true);
    }

    void hydrate();
    return () => {
      active = false;
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  const activeThemeId: SeasonThemeId = profile?.activeThemeId ?? manifest.defaultThemeId;
  const activeTheme = useMemo(
    () => getThemeById(activeThemeId, manifest),
    [activeThemeId, manifest],
  );

  useEffect(() => {
    applyThemeTokens(activeThemeId, manifest);
  }, [activeThemeId, manifest]);

  const handleStage1Complete = useCallback(async (name: string, rhythm: 2 | 3 | 4 | 5) => {
    userActedRef.current = true;
    const fresh = createFreshProfile(name, rhythm);
    setProfile(fresh);
    setActiveTab('you');
    setOverlay(null);
    await saveUserProfile(fresh);
  }, []);

  const handleLoadDemo = useCallback(async () => {
    userActedRef.current = true;
    const demoProfile = createDemoProfile();
    setProfile(demoProfile);
    setCheckpoints(SEED_DEMO_CHECKPOINTS);
    setActiveTab('you');
    setOverlay(null);
    await seedDemoWorkspace();
  }, []);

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
      showToast('Your path and partner preferences are saved.');
    },
    [profile, showToast],
  );

  const handleFinishCheckpoint = useCallback(
    async (cp: WorkoutCheckpoint) => {
      await saveCheckpoint(cp);
      setCheckpoints((prev) => [...prev, cp]);
      setActiveTab('you');
      showToast(`Checkpoint #${cp.checkpointNumber} locked in.`);
    },
    [showToast],
  );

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
    showToast('Demo workspace restored.');
  }, [profile?.activeThemeId, showToast]);

  const handleReplayOnboarding = useCallback(async () => {
    setOverlay(null);
    if (profile) {
      const updated: UserProfile = { ...profile, stage1Completed: false };
      await saveUserProfile(updated);
      setProfile(updated);
    }
  }, [profile]);

  const handleTestCheer = useCallback(async () => {
    showToast('Voice partner cheers with Sarvam latest TTS land in Day 2.');
  }, [showToast]);

  const weeklyDone = useMemo(() => {
    if (!profile) return 0;
    const sevenDaysAgo = Date.now() - 7 * 86_400_000;
    const recent = checkpoints.filter((cp) => cp.createdAt >= sevenDaysAgo).length;
    return Math.min(profile.weeklyRhythm, recent);
  }, [checkpoints, profile]);

  const overlayCheckpoint = useMemo(() => {
    if (overlay && overlay.type === 'node_preview') {
      return checkpoints.find((c) => c.id === overlay.checkpointId) ?? checkpoints[checkpoints.length - 1];
    }
    return undefined;
  }, [checkpoints, overlay]);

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
                  onTapToday={() => {
                    setOverlay(null);
                    setActiveTab('log');
                  }}
                  onTapPastNode={(checkpointId) =>
                    setOverlay({ type: 'node_preview', checkpointId })
                  }
                  onOpenStage2={() => setOverlay({ type: 'stage2_onboarding' })}
                  onOpenSettings={() => setOverlay({ type: 'settings_theme' })}
                  onOpenJourney={() => showToast('Deep Journey & Progress Vault land in Day 3.')}
                />
              )}

              <Suspense fallback={<OverlayFallback />}>
                {activeTab === 'log' && (
                  <LogTab
                    profile={profile}
                    checkpoints={checkpoints}
                    onFinishCheckpoint={handleFinishCheckpoint}
                  />
                )}
              </Suspense>

              {activeTab === 'club' && (
                <section className="flex flex-col gap-4 px-5 pt-6 pb-8">
                  <div
                    className="rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-5"
                    style={{ boxShadow: 'var(--shadow-card)' }}
                  >
                    <div className="flex items-center gap-2 text-[var(--brand-primary)]">
                      <Users size={19} strokeWidth={2.2} />
                      <span className="text-[12px] font-bold uppercase tracking-[0.05em]">
                        Real Friends Only
                      </span>
                    </div>
                    <h1 className="mt-2 font-display text-[20px] font-bold text-[var(--ink-primary)]">
                      Honest Club &amp; Mutual Friends Board
                    </h1>
                    <p className="mt-1.5 text-[13px] leading-relaxed font-medium text-[var(--ink-muted)]">
                      Every post carries a transparent Self-logged badge, and leaderboards exist only among mutual friends who keep each other honest.
                    </p>
                    <div className="mt-4 flex items-center justify-between rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
                      <span className="text-[12px] font-bold text-[var(--ink-muted)]">
                        Your invite code
                      </span>
                      <span className="num-tabular font-display text-[14px] font-extrabold text-[var(--brand-primary)]">
                        {profile.inviteCode}
                      </span>
                    </div>
                    <p className="mt-3 flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ink-muted)]">
                      <ShieldCheck size={14} className="text-[var(--brand-primary)]" />
                      Club feed &amp; Supabase sync arrive in Day 4.
                    </p>
                  </div>
                </section>
              )}
            </main>

            <BottomNav
              activeTab={activeTab}
              onSelect={(tab) => {
                setOverlay(null);
                setActiveTab(tab);
              }}
            />

            <Suspense fallback={<OverlayFallback />}>
              {overlay?.type === 'node_preview' && overlayCheckpoint && (
                <NodePreviewPopup
                  checkpoint={overlayCheckpoint}
                  totalCheckpoints={checkpoints.length}
                  weeklyDone={weeklyDone}
                  profile={profile}
                  onClose={() => setOverlay(null)}
                  onOpenFullLogs={() => {
                    setOverlay(null);
                    showToast('Full Day Logs & Story Card Studio land in Day 3.');
                  }}
                  onExploreJourney={() => {
                    setOverlay(null);
                    showToast('Spotify-Wrapped Journey & Vault land in Day 3.');
                  }}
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
                  onReplayOnboarding={handleReplayOnboarding}
                  onTestCheer={handleTestCheer}
                  onClearPhotos={handleClearPhotos}
                  onResetDemo={handleResetDemo}
                  onOpenStage2={() => setOverlay({ type: 'stage2_onboarding' })}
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
