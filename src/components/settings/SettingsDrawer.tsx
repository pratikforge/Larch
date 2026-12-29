import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronRight,
  Copy,
  Download,
  Dumbbell,
  Globe,
  HardDrive,
  Headphones,
  HelpCircle,
  Info,
  Mic,
  Moon,
  RotateCcw,
  Ruler,
  Shield,
  SlidersHorizontal,
  Sun,
  Trash2,
  Upload,
  User,
  Volume2,
} from 'lucide-react';
import type {
  BodyDiagramGender,
  OtaThemeManifest,
  SeasonThemeId,
  SupportedLanguageCode,
  UserProfile,
  WorkoutCheckpoint,
} from '../../contracts/types';
import { useColorMode } from '../../lib/colorMode';
import {
  compressImageFileToDataUrl,
  exportLocalLogsJson,
  getVaultStorageStats,
} from '../../lib/db';
import { LANGUAGE_OPTIONS, getCopy, normalizeLanguageCode } from '../../lib/i18n';
import { DEFAULT_EQUIPMENT_PROFILE, parseStrongHevyCsv } from '../../lib/proLifter';
import { ModalShell } from '../common/ModalShell';

export interface SettingsDrawerProps {
  profile: UserProfile;
  manifest: OtaThemeManifest;
  initialEditProfile?: boolean;
  onClose: () => void;
  onSelectTheme: (id: SeasonThemeId) => void;
  onSelectLanguage?: (code: SupportedLanguageCode) => void;
  onOpenVoicePartner?: () => void;
  onOpenContentStudio?: () => void;
  onReplayOnboarding: () => void;
  onTestCheer: () => Promise<void>;
  onClearPhotos: () => Promise<void>;
  onResetDemo: () => Promise<void>;
  onOpenStage2: () => void;
  onUpdateProfilePrefs?: (updates: Partial<UserProfile>) => Promise<void>;
  onImportCsvCheckpoints?: (checkpoints: WorkoutCheckpoint[]) => Promise<void>;
  nextCheckpointNumber?: number;
}

type SettingsPanel =
  | 'main'
  | 'profile'
  | 'privacy'
  | 'workouts'
  | 'data'
  | 'faq'
  | 'about';

const BAR_WEIGHT_OPTIONS = [20, 15, 10] as const;

const SETTINGS_FAQ = [
  {
    q: 'Are my photos uploaded anywhere?',
    a: 'No. Every progress photo stays strictly on your own phone and never leaves your device.',
  },
  {
    q: 'Can I keep my lifting weights private?',
    a: 'Yes. Weights stay private by default on shared cards, and you can choose to show a PR whenever you want.',
  },
  {
    q: 'Does Larch work without internet?',
    a: 'Yes. Logging, plans, plate math, and your exercise library work completely offline.',
  },
] as const;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  profile,
  initialEditProfile = false,
  onClose,
  onSelectLanguage,
  onOpenVoicePartner,
  onOpenContentStudio,
  onReplayOnboarding,
  onTestCheer,
  onClearPhotos,
  onResetDemo,
  onOpenStage2,
  onUpdateProfilePrefs,
  onImportCsvCheckpoints,
  nextCheckpointNumber = 1,
}) => {
  const activeLanguage = normalizeLanguageCode(profile.voiceLanguage);
  const copy = getCopy(activeLanguage);
  const [colorMode, setColorMode] = useColorMode();
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const [panel, setPanel] = useState<SettingsPanel>(
    initialEditProfile ? 'profile' : 'main',
  );
  const [draftName, setDraftName] = useState(profile.name);
  const [draftHandle, setDraftHandle] = useState(
    profile.handle ?? `@${profile.name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'lifter'}`,
  );
  const [draftBio, setDraftBio] = useState(profile.bio ?? '');
  const [draftCity, setDraftCity] = useState(profile.city ?? '');
  const [draftAvatar, setDraftAvatar] = useState<string | undefined>(profile.avatarUrl);
  const [draftUnit, setDraftUnit] = useState<'kg' | 'lb'>(profile.weightUnit ?? 'kg');
  const [draftGender, setDraftGender] = useState<BodyDiagramGender>(
    profile.bodyDiagramGender ?? 'male',
  );
  const [draftPublic, setDraftPublic] = useState<boolean>(profile.profilePublic !== false);
  const [savingProfile, setSavingProfile] = useState(false);
  const savingProfileRef = useRef(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [vaultStats, setVaultStats] = useState<{ count: number; mbLabel: string }>({
    count: 0,
    mbLabel: '0.00 MB',
  });
  const [testingCheer, setTestingCheer] = useState(false);
  const [confirmClearPhotos, setConfirmClearPhotos] = useState(false);
  const [confirmResetDemo, setConfirmResetDemo] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [csvStatus, setCsvStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);

  const atmosphereOn = profile.seasonalAtmosphere !== false;
  const diagramGender: BodyDiagramGender = profile.bodyDiagramGender ?? 'male';
  const weightUnit: 'kg' | 'lb' = profile.weightUnit ?? 'kg';
  const showRir = profile.showRirColumn !== false;
  const showPlateMath = profile.showPlateMath !== false;
  const currentBarKg =
    profile.equipmentProfile?.barWeightKg ?? DEFAULT_EQUIPMENT_PROFILE.barWeightKg;

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const stats = await getVaultStorageStats();
        if (!active) return;
        const mb = (stats.totalBytes / (1024 * 1024)).toFixed(2);
        setVaultStats({ count: stats.count, mbLabel: `${mb} MB` });
      } catch {
        // Keep defaults
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarError(null);
    try {
      const compressed = await compressImageFileToDataUrl(file, 480);
      setDraftAvatar(compressed.dataUrl);
    } catch (err) {
      setAvatarError(
        err instanceof Error
          ? err.message
          : 'Please choose a valid PNG, JPEG, or WebP photo under 10 MB.',
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProfileRef.current || savingProfile) return;
    savingProfileRef.current = true;
    setSavingProfile(true);
    try {
      const cleanName = draftName.trim().slice(0, 30) || profile.name;
      const rawHandle = draftHandle.trim().replace(/\s+/g, '').slice(0, 24);
      const cleanHandle = rawHandle
        ? rawHandle.startsWith('@')
          ? rawHandle
          : `@${rawHandle}`
        : undefined;
      await onUpdateProfilePrefs?.({
        name: cleanName,
        handle: cleanHandle,
        bio: draftBio.trim().slice(0, 140),
        city: draftCity.trim().slice(0, 40),
        avatarUrl: draftAvatar,
        weightUnit: draftUnit,
        bodyDiagramGender: draftGender,
        profilePublic: draftPublic,
      });
      setPanel('main');
    } finally {
      savingProfileRef.current = false;
      setSavingProfile(false);
    }
  };

  const handleCopyInviteCode = async () => {
    try {
      await navigator.clipboard?.writeText(profile.inviteCode);
    } catch {
      // Clipboard may be unavailable
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleExport = async () => {
    try {
      const json = await exportLocalLogsJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `larch-logs-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setExportStatus('Exported local logs JSON.');
    } catch {
      setExportStatus('Could not export logs right now.');
    }
  };

  const handleCsvFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setCsvStatus({ ok: false, text: 'CSV file exceeds 2 MB safety cap.' });
      e.target.value = '';
      return;
    }
    setImportingCsv(true);
    setCsvStatus(null);
    try {
      const text = await file.text();
      const parsed = parseStrongHevyCsv(text, nextCheckpointNumber);
      if (!parsed.ok) {
        setCsvStatus({ ok: false, text: parsed.error ?? 'Could not parse workout CSV.' });
        return;
      }
      await onImportCsvCheckpoints?.(parsed.checkpoints);
      setCsvStatus({
        ok: true,
        text: `Imported ${parsed.checkpoints.length} checkpoints (${parsed.importedRows} sets) locally.`,
      });
    } catch {
      setCsvStatus({ ok: false, text: 'Unable to read the selected CSV file.' });
    } finally {
      setImportingCsv(false);
      e.target.value = '';
    }
  };

  const handleSelectBarWeight = async (barKg: number) => {
    const baseEquipment = profile.equipmentProfile ?? DEFAULT_EQUIPMENT_PROFILE;
    await onUpdateProfilePrefs?.({
      equipmentProfile: {
        ...baseEquipment,
        barWeightKg: barKg,
      },
    });
  };

  const BackButton = () => (
    <button
      type="button"
      onClick={() => setPanel('main')}
      className="inline-flex w-fit items-center gap-1.5 text-[13px] font-bold text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
    >
      <ArrowLeft size={15} />
      <span>Back to Settings</span>
    </button>
  );

  // SUB-PANEL: EDIT PROFILE (No Weekly Goal!)
  if (panel === 'profile') {
    return (
      <ModalShell title="Edit Profile" onClose={onClose} variant="sheet">
        <form onSubmit={(e) => void handleSaveProfile(e)} className="flex flex-col gap-4 pb-4">
          <BackButton />

          <div className="flex items-center gap-4 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4">
            <div className="relative">
              {draftAvatar ? (
                <img
                  src={draftAvatar}
                  alt={draftName}
                  className="h-16 w-16 rounded-full object-cover object-top"
                />
              ) : (
                <div
                  className="flex h-16 w-16 items-center justify-center rounded-full font-display text-[18px] font-extrabold"
                  style={{
                    backgroundColor: 'var(--brand-primary)',
                    color: 'var(--brand-primary-ink)',
                  }}
                >
                  {getInitials(draftName)}
                </div>
              )}
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleAvatarChange(e)}
                className="hidden"
              />
              <button
                type="button"
                aria-label="Change profile photo"
                onClick={() => avatarInputRef.current?.click()}
                className="absolute -right-1 -bottom-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[var(--bg-surface-alt)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]"
              >
                <Camera size={13} />
              </button>
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
                Profile Photo
              </p>
              <p className="text-[12px] text-[var(--ink-muted)]">On-device only.</p>
              {avatarError && (
                <p role="alert" className="mt-1 text-[11.5px] font-bold text-[var(--state-warning-ink)]">
                  {avatarError}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-bold text-[var(--ink-muted)]">Display Name</span>
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value.slice(0, 30))}
                maxLength={30}
                required
                className="h-12 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 text-[14px] font-semibold text-[var(--ink-primary)]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-bold text-[var(--ink-muted)]">Username</span>
              <input
                type="text"
                value={draftHandle}
                onChange={(e) => setDraftHandle(e.target.value.slice(0, 24))}
                maxLength={24}
                placeholder="@yourname"
                className="h-12 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 text-[14px] font-semibold text-[var(--ink-primary)]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-bold text-[var(--ink-muted)]">City / Gym</span>
              <input
                type="text"
                value={draftCity}
                onChange={(e) => setDraftCity(e.target.value.slice(0, 40))}
                maxLength={40}
                placeholder="e.g. Mumbai"
                className="h-12 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 text-[14px] font-semibold text-[var(--ink-primary)]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-bold text-[var(--ink-muted)]">Bio</span>
              <textarea
                rows={2}
                value={draftBio}
                onChange={(e) => setDraftBio(e.target.value.slice(0, 140))}
                maxLength={140}
                placeholder="What are you training toward?"
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-3 text-[13.5px] font-medium text-[var(--ink-primary)]"
              />
            </label>
          </div>

          <div className="flex flex-col divide-y divide-[var(--border-subtle)] rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4">
            <div className="flex items-center justify-between gap-2 py-3">
              <span className="text-[13px] font-bold text-[var(--ink-primary)]">Units</span>
              <div className="flex items-center gap-1 rounded-xl bg-[var(--bg-surface)] p-1">
                {(['kg', 'lb'] as const).map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => setDraftUnit(unit)}
                    className="min-h-[32px] rounded-lg px-3 text-[12px] font-bold uppercase"
                    style={{
                      backgroundColor:
                        draftUnit === unit ? 'var(--brand-primary)' : 'transparent',
                      color:
                        draftUnit === unit ? 'var(--brand-primary-ink)' : 'var(--ink-muted)',
                    }}
                  >
                    {unit}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 py-3">
              <span className="text-[13px] font-bold text-[var(--ink-primary)]">Body View</span>
              <div className="flex items-center gap-1 rounded-xl bg-[var(--bg-surface)] p-1">
                {(['male', 'female'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setDraftGender(g)}
                    className="min-h-[32px] rounded-lg px-3 text-[12px] font-bold capitalize"
                    style={{
                      backgroundColor:
                        draftGender === g ? 'var(--brand-primary)' : 'transparent',
                      color:
                        draftGender === g ? 'var(--brand-primary-ink)' : 'var(--ink-muted)',
                    }}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 py-3">
              <div>
                <p className="text-[13px] font-bold text-[var(--ink-primary)]">
                  Discoverable Profile
                </p>
                <p className="text-[11.5px] text-[var(--ink-muted)]">
                  Let friends find your shared split
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={draftPublic}
                onClick={() => setDraftPublic((prev) => !prev)}
                className="min-h-[36px] min-w-[60px] rounded-lg px-3 text-[12px] font-extrabold"
                style={{
                  backgroundColor: draftPublic ? 'var(--brand-primary)' : 'var(--bg-surface)',
                  color: draftPublic ? 'var(--brand-primary-ink)' : 'var(--ink-muted)',
                }}
              >
                {draftPublic ? 'On' : 'Off'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="larch-flow-btn flex min-h-[50px] w-full items-center justify-center rounded-xl bg-[var(--brand-primary)] text-[14.5px] font-bold text-[var(--brand-primary-ink)] disabled:opacity-60"
          >
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </ModalShell>
    );
  }

  // SUB-PANEL: PRIVACY & SOCIAL
  if (panel === 'privacy') {
    const isDiscoverable = profile.profilePublic !== false;
    return (
      <ModalShell title="Privacy & Social" onClose={onClose} variant="sheet">
        <div className="flex flex-col gap-4 pb-4">
          <BackButton />

          <div className="flex flex-col divide-y divide-[var(--border-subtle)] rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4">
            <div className="flex items-center justify-between gap-3 py-3.5">
              <div>
                <p className="text-[13.5px] font-bold text-[var(--ink-primary)]">
                  Discoverable Profile
                </p>
                <p className="text-[12px] text-[var(--ink-muted)]">
                  Show your shared split in Connect Discover
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isDiscoverable}
                onClick={() =>
                  void onUpdateProfilePrefs?.({ profilePublic: !isDiscoverable })
                }
                className="min-h-[36px] min-w-[60px] rounded-lg px-3 text-[12px] font-extrabold"
                style={{
                  backgroundColor: isDiscoverable
                    ? 'var(--brand-primary)'
                    : 'var(--bg-surface)',
                  color: isDiscoverable ? 'var(--brand-primary-ink)' : 'var(--ink-muted)',
                }}
              >
                {isDiscoverable ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 py-3.5">
              <div>
                <p className="text-[13.5px] font-bold text-[var(--ink-primary)]">Friend Code</p>
                <p className="num-tabular text-[12.5px] font-semibold text-[var(--ink-muted)]">
                  {profile.inviteCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyInviteCode()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px] font-bold text-[var(--ink-primary)]"
              >
                {copiedCode ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedCode ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
        </div>
      </ModalShell>
    );
  }

  // SUB-PANEL: WORKOUTS PREFERENCES
  if (panel === 'workouts') {
    return (
      <ModalShell title="Workout Preferences" onClose={onClose} variant="sheet">
        <div className="flex flex-col gap-4 pb-4">
          <BackButton />

          <div className="flex flex-col divide-y divide-[var(--border-subtle)] rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4">
            <div className="flex items-center justify-between gap-3 py-3.5">
              <span className="text-[13.5px] font-bold text-[var(--ink-primary)]">
                Effort Column (RIR)
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={showRir}
                aria-label="Effort Column (RIR)"
                onClick={() => void onUpdateProfilePrefs?.({ showRirColumn: !showRir })}
                className="min-h-[36px] min-w-[60px] rounded-lg px-3 text-[12px] font-extrabold"
                style={{
                  backgroundColor: showRir ? 'var(--brand-primary)' : 'var(--bg-surface)',
                  color: showRir ? 'var(--brand-primary-ink)' : 'var(--ink-muted)',
                }}
              >
                {showRir ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex flex-col gap-3 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13.5px] font-bold text-[var(--ink-primary)]">
                  Barbell Plate Math
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showPlateMath}
                  aria-label="Barbell Plate Math"
                  onClick={() =>
                    void onUpdateProfilePrefs?.({ showPlateMath: !showPlateMath })
                  }
                  className="min-h-[36px] min-w-[60px] rounded-lg px-3 text-[12px] font-extrabold"
                  style={{
                    backgroundColor: showPlateMath
                      ? 'var(--brand-primary)'
                      : 'var(--bg-surface)',
                    color: showPlateMath ? 'var(--brand-primary-ink)' : 'var(--ink-muted)',
                  }}
                >
                  {showPlateMath ? 'On' : 'Off'}
                </button>
              </div>

              {showPlateMath && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[12.5px] font-semibold text-[var(--ink-muted)]">
                    Default Bar
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Default barbell weight"
                    className="flex items-center gap-1 rounded-xl bg-[var(--bg-surface)] p-1"
                  >
                    {BAR_WEIGHT_OPTIONS.map((kg) => {
                      const active = currentBarKg === kg;
                      return (
                        <button
                          key={kg}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => void handleSelectBarWeight(kg)}
                          className="num-tabular min-h-[34px] rounded-lg px-3 text-[12px] font-bold"
                          style={{
                            backgroundColor: active
                              ? 'var(--bg-surface-alt)'
                              : 'transparent',
                            color: active ? 'var(--brand-primary)' : 'var(--ink-muted)',
                          }}
                        >
                          {kg} kg
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 py-3.5">
              <span className="text-[13.5px] font-bold text-[var(--ink-primary)]">
                Seasonal Atmosphere
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={atmosphereOn}
                aria-label="Seasonal Atmosphere"
                onClick={() =>
                  void onUpdateProfilePrefs?.({ seasonalAtmosphere: !atmosphereOn })
                }
                className="min-h-[36px] min-w-[60px] rounded-lg px-3 text-[12px] font-extrabold"
                style={{
                  backgroundColor: atmosphereOn
                    ? 'var(--brand-primary)'
                    : 'var(--bg-surface)',
                  color: atmosphereOn ? 'var(--brand-primary-ink)' : 'var(--ink-muted)',
                }}
              >
                {atmosphereOn ? 'On' : 'Off'}
              </button>
            </div>
          </div>
        </div>
      </ModalShell>
    );
  }

  // SUB-PANEL: EXPORT & IMPORT DATA
  if (panel === 'data') {
    return (
      <ModalShell title="Export & Import Data" onClose={onClose} variant="sheet">
        <div className="flex flex-col gap-4 pb-4">
          <BackButton />

          <div className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4">
            <p className="num-tabular text-[13px] font-semibold text-[var(--ink-muted)]">
              {vaultStats.count} photos · {vaultStats.mbLabel} · On-device only
            </p>

            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              aria-label="Import Workout History CSV"
              onChange={(e) => void handleCsvFileChange(e)}
              className="hidden"
            />

            <div className="mt-3.5 flex flex-col gap-2.5">
              <button
                type="button"
                disabled={importingCsv}
                onClick={() => csvInputRef.current?.click()}
                className="larch-flow-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary-soft)] px-4 text-[13px] font-bold text-[var(--brand-primary)]"
              >
                <Upload size={15} strokeWidth={2.3} />
                <span>
                  {importingCsv ? 'Importing CSV...' : 'Import Workout History (CSV)'}
                </span>
              </button>

              {csvStatus && (
                <p
                  role="status"
                  aria-live="polite"
                  className="text-center text-[12px] font-bold"
                  style={{
                    color: csvStatus.ok
                      ? 'var(--state-success-ink)'
                      : 'var(--state-danger-ink)',
                  }}
                >
                  {csvStatus.text}
                </p>
              )}

              <button
                type="button"
                onClick={() => void handleExport()}
                className="larch-flow-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-[13px] font-bold text-[var(--ink-primary)]"
              >
                <Download size={15} strokeWidth={2.2} />
                {copy.exportLogsBtn}
              </button>
              {exportStatus && (
                <p className="text-center text-[12px] font-semibold text-[var(--ink-muted)]">
                  {exportStatus}
                </p>
              )}

              {!confirmClearPhotos ? (
                <button
                  type="button"
                  onClick={() => setConfirmClearPhotos(true)}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] px-4 text-[13px] font-bold"
                  style={{ color: 'var(--state-danger-ink)' }}
                >
                  <Trash2 size={15} />
                  Clear Local Photos
                </button>
              ) : (
                <div
                  className="flex items-center justify-between gap-2 rounded-[14px] p-2.5"
                  style={{ backgroundColor: 'var(--state-danger-bg)' }}
                >
                  <span
                    className="text-[12px] font-bold"
                    style={{ color: 'var(--state-danger-ink)' }}
                  >
                    Delete all local photos?
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmClearPhotos(false)}
                      className="min-h-[38px] rounded-lg bg-white px-3 text-[12px] font-bold text-[#181510]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onClearPhotos();
                        setVaultStats({ count: 0, mbLabel: '0.00 MB' });
                        setConfirmClearPhotos(false);
                      }}
                      className="min-h-[38px] rounded-lg px-3 text-[12px] font-bold text-white"
                      style={{ backgroundColor: 'var(--state-danger-ink)' }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}

              {!confirmResetDemo ? (
                <button
                  type="button"
                  onClick={() => setConfirmResetDemo(true)}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] px-4 text-[13px] font-bold text-[var(--ink-muted)]"
                >
                  <RotateCcw size={15} />
                  Reset Demo Data
                </button>
              ) : (
                <div
                  className="flex items-center justify-between gap-2 rounded-[14px] p-2.5"
                  style={{ backgroundColor: 'var(--state-warning-bg)' }}
                >
                  <span
                    className="text-[12px] font-bold"
                    style={{ color: 'var(--state-warning-ink)' }}
                  >
                    Restore demo data?
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmResetDemo(false)}
                      className="min-h-[38px] rounded-lg bg-white px-3 text-[12px] font-bold text-[#181510]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onResetDemo();
                        setConfirmResetDemo(false);
                      }}
                      className="min-h-[38px] rounded-lg px-3 text-[12px] font-bold text-white"
                      style={{ backgroundColor: 'var(--state-warning-ink)' }}
                    >
                      Reset
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </ModalShell>
    );
  }

  // SUB-PANEL: FAQ
  if (panel === 'faq') {
    return (
      <ModalShell title="Frequently Asked Questions" onClose={onClose} variant="sheet">
        <div className="flex flex-col gap-3.5 pb-4">
          <BackButton />
          {SETTINGS_FAQ.map((item) => (
            <div
              key={item.q}
              className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4"
            >
              <p className="font-display text-[14px] font-bold text-[var(--ink-primary)]">
                {item.q}
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--ink-muted)]">
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </ModalShell>
    );
  }

  // SUB-PANEL: ABOUT
  if (panel === 'about') {
    return (
      <ModalShell title="About Larch" onClose={onClose} variant="sheet">
        <div className="flex flex-col gap-4 pb-4">
          <BackButton />
          <div className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4">
            <p className="font-display text-[17px] font-extrabold text-[var(--ink-primary)]">
              Larch · v1.1.1
            </p>
            <p className="mt-2 text-[13.5px] leading-relaxed text-[var(--ink-muted)]">
              Calm gym tracking, private on-device photos, and real friends across 10 Indian
              languages plus English.
            </p>
          </div>
        </div>
      </ModalShell>
    );
  }

  // MAIN GROUPED SETTINGS SCREEN
  return (
    <ModalShell title="Settings" onClose={onClose} variant="sheet">
      <div className="flex flex-col gap-5 pb-4">
        {/* ACCOUNT GROUP */}
        <section className="flex flex-col gap-1.5">
          <h3 className="px-1 text-[12px] font-extrabold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
            Account
          </h3>
          <div className="flex flex-col divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]">
            <button
              type="button"
              onClick={() => setPanel('profile')}
              className="flex min-h-[54px] w-full items-center justify-between gap-3 px-4 text-left hover:bg-[var(--bg-surface)]"
            >
              <span className="flex items-center gap-3 text-[14px] font-bold text-[var(--ink-primary)]">
                <User size={17} className="text-[var(--brand-primary)]" />
                <span>Profile</span>
              </span>
              <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--ink-muted)]">
                <span className="max-w-[120px] truncate">{profile.name}</span>
                <ChevronRight size={16} />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setPanel('privacy')}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 text-left hover:bg-[var(--bg-surface)]"
            >
              <span className="flex items-center gap-3 text-[14px] font-bold text-[var(--ink-primary)]">
                <Shield size={17} className="text-[var(--brand-primary)]" />
                <span>Privacy &amp; Social</span>
              </span>
              <ChevronRight size={16} className="text-[var(--ink-muted)]" />
            </button>

            <button
              type="button"
              onClick={onOpenStage2}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 text-left hover:bg-[var(--bg-surface)]"
            >
              <span className="flex items-center gap-3 text-[14px] font-bold text-[var(--ink-primary)]">
                <SlidersHorizontal size={17} className="text-[var(--brand-primary)]" />
                <span>Split &amp; Event Prep</span>
              </span>
              <ChevronRight size={16} className="text-[var(--ink-muted)]" />
            </button>
          </div>
        </section>

        {/* PREFERENCES GROUP */}
        <section className="flex flex-col gap-1.5">
          <h3 className="px-1 text-[12px] font-extrabold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
            Preferences
          </h3>
          <div className="flex flex-col divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]">
            <button
              type="button"
              onClick={() => setPanel('workouts')}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 text-left hover:bg-[var(--bg-surface)]"
            >
              <span className="flex items-center gap-3 text-[14px] font-bold text-[var(--ink-primary)]">
                <Dumbbell size={17} className="text-[var(--brand-primary)]" />
                <span>Workouts</span>
              </span>
              <ChevronRight size={16} className="text-[var(--ink-muted)]" />
            </button>

            <div className="flex min-h-[52px] items-center justify-between gap-3 px-4">
              <span className="flex items-center gap-3 text-[14px] font-bold text-[var(--ink-primary)]">
                <Ruler size={17} className="text-[var(--brand-primary)]" />
                <span>Units</span>
              </span>
              <div className="flex items-center gap-1 rounded-xl bg-[var(--bg-surface)] p-1">
                {(['kg', 'lb'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => void onUpdateProfilePrefs?.({ weightUnit: u })}
                    className="min-h-[30px] rounded-lg px-2.5 text-[11.5px] font-bold uppercase"
                    style={{
                      backgroundColor: weightUnit === u ? 'var(--brand-primary)' : 'transparent',
                      color: weightUnit === u ? 'var(--brand-primary-ink)' : 'var(--ink-muted)',
                    }}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex min-h-[52px] items-center justify-between gap-3 px-4">
              <span className="flex items-center gap-3 text-[14px] font-bold text-[var(--ink-primary)]">
                <User size={17} className="text-[var(--brand-primary)]" />
                <span>Body Diagram</span>
              </span>
              <div
                role="radiogroup"
                aria-label="Body Diagram"
                className="flex items-center gap-1 rounded-xl bg-[var(--bg-surface)] p-1"
              >
                {(['male', 'female'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    role="radio"
                    aria-checked={diagramGender === g}
                    onClick={() => void onUpdateProfilePrefs?.({ bodyDiagramGender: g })}
                    className="min-h-[30px] rounded-lg px-2.5 text-[11.5px] font-bold capitalize"
                    style={{
                      backgroundColor:
                        diagramGender === g ? 'var(--brand-primary)' : 'transparent',
                      color:
                        diagramGender === g ? 'var(--brand-primary-ink)' : 'var(--ink-muted)',
                    }}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex min-h-[52px] items-center justify-between gap-3 px-4">
              <span className="flex items-center gap-3 text-[14px] font-bold text-[var(--ink-primary)]">
                <Globe size={17} className="text-[var(--brand-primary)]" />
                <span>{copy.languageLabel}</span>
              </span>
              <select
                aria-label="App language"
                value={activeLanguage}
                onChange={(e) => onSelectLanguage?.(e.target.value as SupportedLanguageCode)}
                className="min-h-[36px] max-w-[165px] cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] font-bold text-[var(--ink-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
              >
                {LANGUAGE_OPTIONS.map((option) => (
                  <option key={option.code} value={option.code}>
                    {option.code === 'en-IN'
                      ? option.englishLabel
                      : `${option.nativeLabel} · ${option.englishLabel}`}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex min-h-[52px] items-center justify-between gap-3 px-4">
              <span className="flex items-center gap-3 text-[14px] font-bold text-[var(--ink-primary)]">
                {colorMode === 'dark' ? (
                  <Moon size={17} className="text-[var(--brand-primary)]" />
                ) : (
                  <Sun size={17} className="text-[var(--brand-primary)]" />
                )}
                <span>Theme</span>
              </span>
              <div
                role="radiogroup"
                aria-label="Appearance mode"
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={colorMode === 'light'}
                  aria-label="Light mode"
                  onClick={() => setColorMode('light')}
                  className="flex h-8 w-8 items-center justify-center rounded-full transition-colors"
                  style={{
                    backgroundColor:
                      colorMode === 'light' ? 'var(--brand-primary)' : 'transparent',
                    color:
                      colorMode === 'light' ? 'var(--brand-primary-ink)' : 'var(--ink-muted)',
                  }}
                >
                  <Sun size={15} strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={colorMode === 'dark'}
                  aria-label="Dark mode"
                  onClick={() => setColorMode('dark')}
                  className="flex h-8 w-8 items-center justify-center rounded-full transition-colors"
                  style={{
                    backgroundColor:
                      colorMode === 'dark' ? 'var(--brand-primary)' : 'transparent',
                    color:
                      colorMode === 'dark' ? 'var(--brand-primary-ink)' : 'var(--ink-muted)',
                  }}
                >
                  <Moon size={15} strokeWidth={2.2} />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPanel('data')}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 text-left hover:bg-[var(--bg-surface)]"
            >
              <span className="flex items-center gap-3 text-[14px] font-bold text-[var(--ink-primary)]">
                <HardDrive size={17} className="text-[var(--brand-primary)]" />
                <span>Export &amp; Import Data</span>
              </span>
              <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--ink-muted)]">
                <span className="num-tabular">{vaultStats.count} photos</span>
                <ChevronRight size={16} />
              </span>
            </button>
          </div>
        </section>

        {/* VOICE & AUDIO GROUP */}
        <section className="flex flex-col gap-1.5">
          <h3 className="px-1 text-[12px] font-extrabold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
            Voice &amp; Audio
          </h3>
          <div className="flex flex-col divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]">
            <button
              type="button"
              onClick={() => onOpenVoicePartner?.()}
              className="flex min-h-[50px] w-full items-center justify-between gap-3 px-4 text-left hover:bg-[var(--bg-surface)]"
            >
              <span className="flex items-center gap-3 text-[14px] font-bold text-[var(--ink-primary)]">
                <Mic size={17} className="text-[var(--brand-primary)]" />
                <span>{copy.voicePartnerBtn}</span>
              </span>
              <ChevronRight size={16} className="text-[var(--ink-muted)]" />
            </button>

            <button
              type="button"
              onClick={() => onOpenContentStudio?.()}
              className="flex min-h-[50px] w-full items-center justify-between gap-3 px-4 text-left hover:bg-[var(--bg-surface)]"
            >
              <span className="flex items-center gap-3 text-[14px] font-bold text-[var(--ink-primary)]">
                <Headphones size={17} className="text-[var(--brand-primary)]" />
                <span>{copy.contentStudioBtn}</span>
              </span>
              <ChevronRight size={16} className="text-[var(--ink-muted)]" />
            </button>

            <button
              type="button"
              disabled={testingCheer}
              onClick={async () => {
                setTestingCheer(true);
                try {
                  await onTestCheer();
                } finally {
                  setTestingCheer(false);
                }
              }}
              className="flex min-h-[50px] w-full items-center justify-between gap-3 px-4 text-left hover:bg-[var(--bg-surface)]"
            >
              <span className="flex items-center gap-3 text-[14px] font-bold text-[var(--ink-primary)]">
                <Volume2 size={17} className="text-[var(--brand-primary)]" />
                <span>{testingCheer ? copy.savingBtn : copy.testVoiceCheerBtn}</span>
              </span>
              <ChevronRight size={16} className="text-[var(--ink-muted)]" />
            </button>
          </div>
        </section>

        {/* HELP & GUIDES GROUP */}
        <section className="flex flex-col gap-1.5">
          <h3 className="px-1 text-[12px] font-extrabold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
            Help
          </h3>
          <div className="flex flex-col divide-y divide-[var(--border-subtle)] overflow-hidden rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]">
            <button
              type="button"
              onClick={onReplayOnboarding}
              className="flex min-h-[50px] w-full items-center justify-between gap-3 px-4 text-left hover:bg-[var(--bg-surface)]"
            >
              <span className="flex items-center gap-3 text-[14px] font-bold text-[var(--ink-primary)]">
                <RotateCcw size={17} className="text-[var(--ink-muted)]" />
                <span>{copy.replayOnboardingBtn}</span>
              </span>
              <ChevronRight size={16} className="text-[var(--ink-muted)]" />
            </button>

            <button
              type="button"
              onClick={() => setPanel('faq')}
              className="flex min-h-[50px] w-full items-center justify-between gap-3 px-4 text-left hover:bg-[var(--bg-surface)]"
            >
              <span className="flex items-center gap-3 text-[14px] font-bold text-[var(--ink-primary)]">
                <HelpCircle size={17} className="text-[var(--ink-muted)]" />
                <span>Frequently Asked Questions</span>
              </span>
              <ChevronRight size={16} className="text-[var(--ink-muted)]" />
            </button>

            <button
              type="button"
              onClick={() => setPanel('about')}
              className="flex min-h-[50px] w-full items-center justify-between gap-3 px-4 text-left hover:bg-[var(--bg-surface)]"
            >
              <span className="flex items-center gap-3 text-[14px] font-bold text-[var(--ink-primary)]">
                <Info size={17} className="text-[var(--ink-muted)]" />
                <span>About</span>
              </span>
              <ChevronRight size={16} className="text-[var(--ink-muted)]" />
            </button>
          </div>
        </section>
      </div>
    </ModalShell>
  );
};
