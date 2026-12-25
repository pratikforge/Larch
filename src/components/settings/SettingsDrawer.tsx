import React, { useEffect, useState } from 'react';
import {
  Check,
  Download,
  Globe,
  HardDrive,
  Headphones,
  Mic,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { HONEST_V1_ROADMAP_NOTE } from '../../config/brand';
import type {
  OtaThemeManifest,
  SeasonThemeId,
  SupportedLanguageCode,
  UserProfile,
} from '../../contracts/types';
import { exportLocalLogsJson, getVaultStorageStats } from '../../lib/db';
import { LANGUAGE_OPTIONS, getCopy, normalizeLanguageCode } from '../../lib/i18n';
import { ModalShell } from '../common/ModalShell';

export interface SettingsDrawerProps {
  profile: UserProfile;
  manifest: OtaThemeManifest;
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
}

const SARVAM_PRODUCTS_LIST: ReadonlyArray<{ name: string; role: string }> = [
  { name: 'Sarvam 105B', role: 'Workout parsing, readiness check-in, and coaching' },
  { name: 'Token Factory', role: 'Calm weekly and milestone Journey Wrap summaries' },
  { name: 'Sarvam Prism', role: 'Pre-session readiness classification and pacing cues' },
  { name: 'Saaras', role: 'Hands-free workout speech-to-text in 10 Indian languages' },
  { name: "Bulbul / Sarvam's latest TTS model", role: 'Warm multilingual milestone voice cheers' },
  { name: 'Dictate', role: 'Spoken post-workout reflection cleanup' },
  { name: 'Mayura / Sarvam Translate', role: '1-tap Club post translation across 11 languages' },
  { name: 'Document AI', role: 'Training split photo and PDF extraction' },
  { name: 'Voice Agents', role: 'Conversational 1-to-1 Voice Partner check-ins' },
  { name: 'Content Studio', role: 'Milestone audio dubbing and multilingual voices' },
  { name: 'Cowork', role: 'Autonomous multi-day workout planning handed into Log' },
];

const THEME_ORDER: SeasonThemeId[] = [
  'winter_christmas',
  'spring',
  'summer',
  'autumn',
  'festive',
];

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  profile,
  manifest,
  onClose,
  onSelectTheme,
  onSelectLanguage,
  onOpenVoicePartner,
  onOpenContentStudio,
  onReplayOnboarding,
  onTestCheer,
  onClearPhotos,
  onResetDemo,
  onOpenStage2,
}) => {
  const activeLanguage = normalizeLanguageCode(profile.voiceLanguage);
  const copy = getCopy(activeLanguage);
  const [vaultStats, setVaultStats] = useState<{ count: number; mbLabel: string }>({
    count: 0,
    mbLabel: '0.00 MB',
  });
  const [testingCheer, setTestingCheer] = useState(false);
  const [confirmClearPhotos, setConfirmClearPhotos] = useState(false);
  const [confirmResetDemo, setConfirmResetDemo] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const stats = await getVaultStorageStats();
        if (!active) return;
        const mb = (stats.totalBytes / (1024 * 1024)).toFixed(2);
        setVaultStats({ count: stats.count, mbLabel: `${mb} MB` });
      } catch {
        // Keep zero defaults if IndexedDB is unavailable
      }
    })();
    return () => {
      active = false;
    };
  }, []);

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

  return (
    <ModalShell
      title={copy.settingsTitle}
      subtitle={`OTA themes.json · v${manifest.schemaVersion}`}
      onClose={onClose}
      variant="sheet"
    >
      <div className="flex flex-col gap-5 pb-4">
        {/* Live Seasonal & Festive OTA Theme Switcher */}
        <section>
          <div className="flex items-center gap-2">
            <Palette size={17} className="text-[var(--brand-primary)]" />
            <h3 className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
              {copy.seasonalThemesTitle}
            </h3>
          </div>
          <p className="mt-0.5 text-[12px] font-medium text-[var(--ink-muted)]">
            Switches instantly over the air with WCAG AA contrast across every surface.
          </p>

          <div className="mt-3 flex flex-col gap-2">
            {THEME_ORDER.map((id) => {
              const theme = manifest.themes[id];
              if (!theme) return null;
              const isSelected = profile.activeThemeId === id;

              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectTheme(id)}
                  className="larch-flow-btn flex min-h-[52px] w-full items-center justify-between gap-3 rounded-[16px] border px-3.5 py-2.5 text-left"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--brand-primary-soft)'
                      : 'var(--bg-surface-alt)',
                    borderColor: isSelected ? 'var(--brand-primary)' : 'var(--border-subtle)',
                    borderWidth: isSelected ? '2px' : '1px',
                  }}
                >
                  <div className="flex items-center gap-3">
                    {/* 3 Color Swatch Dots */}
                    <span className="flex items-center -space-x-1" aria-hidden="true">
                      <span
                        className="h-5 w-5 rounded-full border border-black/15"
                        style={{ backgroundColor: theme.tokens['--bg-canvas'] }}
                      />
                      <span
                        className="h-5 w-5 rounded-full border border-white"
                        style={{ backgroundColor: theme.tokens['--brand-primary'] }}
                      />
                      <span
                        className="h-5 w-5 rounded-full border border-white"
                        style={{ backgroundColor: theme.tokens['--brand-accent'] }}
                      />
                    </span>
                    <span className="text-[14px] font-bold text-[var(--ink-primary)]">
                      {theme.label}
                    </span>
                  </div>

                  {isSelected && (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[var(--brand-primary-ink)]">
                      <Check size={14} strokeWidth={2.8} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Language (10 Indian Languages + English) */}
        <section>
          <div className="flex items-center gap-2">
            <Globe size={17} className="text-[var(--brand-primary)]" />
            <h3 className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
              {copy.languageLabel} (10 + EN)
            </h3>
          </div>
          <p className="mt-0.5 text-[12px] font-medium text-[var(--ink-muted)]">
            Updates app copy, voice logging, cheers, and club translations instantly.
          </p>

          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="App language">
            {LANGUAGE_OPTIONS.map((option) => {
              const isSelected = activeLanguage === option.code;
              return (
                <button
                  key={option.code}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectLanguage?.(option.code)}
                  className="larch-flow-btn min-h-[44px] rounded-full border px-3.5 text-[13px] font-bold transition-colors"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--brand-primary)'
                      : 'var(--bg-surface-alt)',
                    color: isSelected
                      ? 'var(--brand-primary-ink)'
                      : 'var(--ink-primary)',
                    borderColor: isSelected ? 'var(--brand-primary)' : 'var(--border-subtle)',
                  }}
                >
                  {option.code === 'en-IN'
                    ? option.englishLabel
                    : `${option.nativeLabel} · ${option.englishLabel}`}
                </button>
              );
            })}
          </div>
        </section>

        {/* Profile & Preferences */}
        <section className="flex flex-col gap-2.5">
          <h3 className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
            {copy.profileControlsTitle}
          </h3>

          <button
            type="button"
            onClick={onOpenStage2}
            className="larch-flow-btn flex min-h-[48px] w-full items-center justify-between rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 text-[14px] font-bold text-[var(--ink-primary)]"
          >
            <span className="flex items-center gap-2.5">
              <SlidersHorizontal size={17} className="text-[var(--brand-primary)]" />
              Edit Split, Voice &amp; Event Prep
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenVoicePartner?.()}
            className="larch-flow-btn flex min-h-[48px] w-full items-center justify-between rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 text-[14px] font-bold text-[var(--ink-primary)]"
          >
            <span className="flex items-center gap-2.5">
              <Mic size={17} className="text-[var(--brand-primary)]" />
              {copy.voicePartnerBtn} (Voice Agents)
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenContentStudio?.()}
            className="larch-flow-btn flex min-h-[48px] w-full items-center justify-between rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 text-[14px] font-bold text-[var(--ink-primary)]"
          >
            <span className="flex items-center gap-2.5">
              <Headphones size={17} className="text-[var(--brand-primary)]" />
              {copy.contentStudioBtn} (Content Studio)
            </span>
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
            className="larch-flow-btn flex min-h-[48px] w-full items-center justify-between rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 text-[14px] font-bold text-[var(--ink-primary)]"
          >
            <span className="flex items-center gap-2.5">
              <Volume2 size={17} className="text-[var(--brand-primary)]" />
              {testingCheer ? copy.savingBtn : copy.testVoiceCheerBtn}
            </span>
          </button>

          <button
            type="button"
            onClick={onReplayOnboarding}
            className="larch-flow-btn flex min-h-[48px] w-full items-center justify-between rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 text-[14px] font-bold text-[var(--ink-primary)]"
          >
            <span className="flex items-center gap-2.5">
              <RotateCcw size={17} className="text-[var(--ink-muted)]" />
              {copy.replayOnboardingBtn}
            </span>
          </button>
        </section>

        {/* Local Vault Storage & Data Controls */}
        <section className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4">
          <div className="flex items-center gap-2">
            <HardDrive size={16} className="text-[var(--brand-primary)]" />
            <h3 className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
              {copy.localVaultTitle}
            </h3>
          </div>
          <p className="num-tabular mt-1 text-[13px] font-semibold text-[var(--ink-muted)]">
            {vaultStats.count} photos · {vaultStats.mbLabel} · {copy.onDevicePhotosNote}
          </p>

          <div className="mt-3 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => void handleExport()}
              className="larch-flow-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-[13px] font-bold text-[var(--ink-primary)]"
            >
              <Download size={15} strokeWidth={2.2} />
              {copy.exportLogsBtn}
            </button>
            {exportStatus && (
              <p aria-live="polite" className="text-center text-[12px] font-semibold text-[var(--ink-muted)]">
                {exportStatus}
              </p>
            )}

            {/* Inline-Confirmed Clear Local Photos */}
            {!confirmClearPhotos ? (
              <button
                type="button"
                onClick={() => setConfirmClearPhotos(true)}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] px-4 text-[13px] font-bold"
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
                <span className="text-[12px] font-bold" style={{ color: 'var(--state-danger-ink)' }}>
                  Delete all local photos?
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmClearPhotos(false)}
                    className="min-h-[44px] rounded-full bg-white px-3 text-[12px] font-bold text-[var(--ink-primary)]"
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
                    className="min-h-[44px] rounded-full px-3 text-[12px] font-bold text-white"
                    style={{ backgroundColor: 'var(--state-danger-ink)' }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            )}

            {/* Inline-Confirmed Reset Demo Data */}
            {!confirmResetDemo ? (
              <button
                type="button"
                onClick={() => setConfirmResetDemo(true)}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] px-4 text-[13px] font-bold text-[var(--ink-muted)]"
              >
                <RotateCcw size={15} />
                Reset Demo Data
              </button>
            ) : (
              <div
                className="flex items-center justify-between gap-2 rounded-[14px] p-2.5"
                style={{ backgroundColor: 'var(--state-warning-bg)' }}
              >
                <span className="text-[12px] font-bold" style={{ color: 'var(--state-warning-ink)' }}>
                  Restore fresh demo checkpoints?
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmResetDemo(false)}
                    className="min-h-[44px] rounded-full bg-white px-3 text-[12px] font-bold text-[var(--ink-primary)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onResetDemo();
                      setConfirmResetDemo(false);
                    }}
                    className="min-h-[44px] rounded-full px-3 text-[12px] font-bold text-white"
                    style={{ backgroundColor: 'var(--state-warning-ink)' }}
                  >
                    Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 11 Sarvam AI Products powering Larch */}
        <section className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-[var(--brand-primary)]" />
            <h3 className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
              {copy.poweredBySarvamTitle}
            </h3>
          </div>
          <ul className="mt-2.5 flex flex-col gap-1.5">
            {SARVAM_PRODUCTS_LIST.map((item, idx) => (
              <li
                key={item.name}
                className="flex items-baseline justify-between gap-2 text-[12px] leading-snug"
              >
                <span className="font-bold text-[var(--ink-primary)]">
                  {idx + 1}. {item.name}
                </span>
                <span className="text-right font-medium text-[var(--ink-muted)]">
                  {item.role}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Honest v1 Roadmap Note */}
        <footer className="rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[12px] leading-relaxed font-medium text-[var(--ink-muted)]">
          {HONEST_V1_ROADMAP_NOTE}
        </footer>
      </div>
    </ModalShell>
  );
};
