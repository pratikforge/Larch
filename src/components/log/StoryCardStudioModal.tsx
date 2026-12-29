import React, { useEffect, useRef, useState } from 'react';
import { Camera, Download, Lock, Share2 } from 'lucide-react';
import type {
  LocalProgressPhoto,
  OtaThemeDefinition,
  UserProfile,
  WorkoutCheckpoint,
} from '../../contracts/types';
import { shareStoryPng } from '../../lib/nativeBridge';
import { validateMagicBytes } from '../../lib/sanitizer';
import {
  STORY_BACKGROUND_PRESETS,
  exportStoryCardBlob,
  renderStoryCardToCanvas,
  type StoryTemplateId,
} from '../../lib/storyCanvas';
import { ModalShell } from '../common/ModalShell';

export interface StoryCardStudioModalProps {
  checkpoint: WorkoutCheckpoint;
  profile: UserProfile;
  theme: OtaThemeDefinition;
  localPhoto?: LocalProgressPhoto;
  totalCheckpoints: number;
  onClose: () => void;
}

export const StoryCardStudioModal: React.FC<StoryCardStudioModalProps> = ({
  checkpoint,
  profile,
  theme,
  localPhoto,
  totalCheckpoints,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastHideTimerRef = useRef<number | null>(null);
  const toastClearTimerRef = useRef<number | null>(null);

  const [template, setTemplate] = useState<StoryTemplateId>('photo_overlay');
  const [selectedPresetUrl, setSelectedPresetUrl] = useState<string>(
    STORY_BACKGROUND_PRESETS[0].url,
  );
  const [customPhotoDataUrl, setCustomPhotoDataUrl] = useState<string | undefined>(
    localPhoto?.dataUrl,
  );
  const [hideExactWeights, setHideExactWeights] = useState(true);
  const [toastText, setToastText] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const [exporting, setExporting] = useState(false);

  const activePhotoUrl =
    template === 'editorial'
      ? undefined
      : (customPhotoDataUrl ?? selectedPresetUrl);

  const showTransientToast = (msg: string) => {
    if (toastHideTimerRef.current !== null) window.clearTimeout(toastHideTimerRef.current);
    if (toastClearTimerRef.current !== null) window.clearTimeout(toastClearTimerRef.current);
    setToastText(msg);
    setToastVisible(true);
    toastHideTimerRef.current = window.setTimeout(() => {
      setToastVisible(false);
    }, 2400);
    toastClearTimerRef.current = window.setTimeout(() => {
      setToastText(null);
    }, 2800);
  };

  useEffect(() => {
    return () => {
      if (toastHideTimerRef.current !== null) window.clearTimeout(toastHideTimerRef.current);
      if (toastClearTimerRef.current !== null) window.clearTimeout(toastClearTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;

    void renderStoryCardToCanvas(canvas, {
      template,
      checkpoint,
      profile,
      theme,
      totalCheckpoints,
      hideExactWeights,
      localPhotoDataUrl: activePhotoUrl,
    }).catch(() => {
      if (!cancelled) {
        showTransientToast('Preview ready.');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [template, checkpoint, profile, theme, totalCheckpoints, hideExactWeights, activePhotoUrl]);

  const handleLocalPhotoPick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size <= 0 || file.size > 10 * 1024 * 1024) {
      showTransientToast('Please choose a PNG, JPEG, or WebP photo up to 10 MB.');
      event.target.value = '';
      return;
    }
    try {
      const headerBuffer = await file.slice(0, 12).arrayBuffer();
      const headerBytes = new Uint8Array(headerBuffer);
      if (!validateMagicBytes(headerBytes, 'image')) {
        showTransientToast('Unsupported image format. Choose PNG, JPEG, or WebP.');
        event.target.value = '';
        return;
      }
    } catch {
      showTransientToast('Could not read that photo file.');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomPhotoDataUrl(reader.result);
        setTemplate('photo_overlay');
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleDownload = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const blob = await exportStoryCardBlob({
        template,
        checkpoint,
        profile,
        theme,
        totalCheckpoints,
        hideExactWeights,
        localPhotoDataUrl: activePhotoUrl,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `larch-session-${checkpoint.checkpointNumber}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showTransientToast('Saved 9:16 PNG to your device.');
    } catch {
      showTransientToast('Could not export PNG right now.');
    } finally {
      setExporting(false);
    }
  };

  const handleShareInstagram = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const blob = await exportStoryCardBlob({
        template,
        checkpoint,
        profile,
        theme,
        totalCheckpoints,
        hideExactWeights,
        localPhotoDataUrl: activePhotoUrl,
      });
      const outcome = await shareStoryPng(
        blob,
        `larch-session-${checkpoint.checkpointNumber}.png`,
        `Session #${checkpoint.checkpointNumber} on Larch`,
      );
      if (outcome === 'shared') {
        showTransientToast('Shared your 9:16 Story Card.');
      } else {
        showTransientToast('PNG saved. Opening Instagram Stories...');
        if (typeof window !== 'undefined') {
          const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
          if (isMobile) {
            window.location.href = 'instagram://story-camera';
            window.setTimeout(() => {
              window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
            }, 650);
          } else {
            window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
          }
        }
      }
    } catch {
      showTransientToast('Could not share story card right now.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <ModalShell
      title="9:16 Story Card"
      subtitle="Transparent split & anatomy overlay"
      onClose={onClose}
      variant="full"
    >
      <div className="relative flex flex-col gap-4 pb-4">
        {/* Live 9:16 Full-Bleed Canvas Preview */}
        <div className="flex justify-center rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <canvas
            ref={canvasRef}
            aria-label="9:16 Story Card preview"
            className="h-[388px] w-[218px] rounded-[20px] border border-[var(--border-subtle)] bg-[#09090B] shadow-xl"
          />
        </div>

        {/* Custom Background Strip: Upload Your Own Photo + Curated Photo Presets + Dark Studio */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
              Background Photo
            </span>
            <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
              Stays on your phone
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleLocalPhotoPick}
            className="hidden"
          />

          <div className="grid grid-cols-3 gap-2">
            {/* 1. Upload Your Own Photo */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="larch-flow-btn flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2 text-[11px] font-bold transition-colors"
              style={{
                borderColor:
                  template === 'photo_overlay' && Boolean(customPhotoDataUrl)
                    ? 'var(--brand-primary)'
                    : 'var(--border-subtle)',
                backgroundColor:
                  template === 'photo_overlay' && Boolean(customPhotoDataUrl)
                    ? 'var(--brand-primary-soft)'
                    : 'var(--bg-surface-alt)',
                color: 'var(--ink-primary)',
              }}
            >
              <Camera size={15} className="text-[var(--brand-primary)]" />
              <span>{customPhotoDataUrl ? 'Change Photo' : 'Your Photo'}</span>
            </button>

            {/* 2. Dark Studio (No Photo) */}
            <button
              type="button"
              onClick={() => setTemplate('editorial')}
              aria-pressed={template === 'editorial'}
              className="relative flex min-h-[54px] items-end justify-start overflow-hidden rounded-2xl border bg-[#0C0B09] p-2 text-left text-[11px] font-bold text-white transition-colors"
              style={{
                borderColor:
                  template === 'editorial' ? 'var(--brand-primary)' : 'var(--border-subtle)',
                borderWidth: template === 'editorial' ? '2px' : '1px',
              }}
            >
              <span>Obsidian</span>
            </button>

            {/* 3..6 Curated Local Gym / Larch Backgrounds */}
            {STORY_BACKGROUND_PRESETS.map((preset) => {
              const active =
                template === 'photo_overlay' &&
                !customPhotoDataUrl &&
                selectedPresetUrl === preset.url;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setCustomPhotoDataUrl(undefined);
                    setSelectedPresetUrl(preset.url);
                    setTemplate('photo_overlay');
                  }}
                  aria-pressed={active}
                  className="relative flex min-h-[54px] items-end justify-start overflow-hidden rounded-2xl border p-2 text-left text-[11px] font-bold text-white transition-colors"
                  style={{
                    borderColor: active ? 'var(--brand-primary)' : 'var(--border-subtle)',
                    borderWidth: active ? '2px' : '1px',
                  }}
                >
                  <img
                    src={preset.url}
                    alt={preset.label}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent"
                  />
                  <span className="relative z-10 truncate">{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Privacy Toggle: Hide Exact Weights */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[13.5px] font-bold text-[var(--ink-primary)]">
              <Lock size={14} className="text-[var(--ink-muted)]" />
              <span>Hide exact weights</span>
            </div>
            <p className="mt-0.5 text-[11.5px] font-medium text-[var(--ink-muted)]">
              Toggle off to flex volume and PR numbers on your story.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={hideExactWeights}
            aria-label="Hide exact weights"
            onClick={() => setHideExactWeights((prev) => !prev)}
            className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200"
            style={{
              backgroundColor: hideExactWeights ? 'var(--brand-primary)' : 'var(--path-track)',
            }}
          >
            <span
              className="block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200"
              style={{ transform: hideExactWeights ? 'translateX(20px)' : 'translateX(0px)' }}
            />
          </button>
        </div>

        {/* Transient Fade-Out Notification Popup */}
        {toastText && (
          <div
            role="status"
            aria-live="polite"
            className={`pointer-events-none sticky bottom-16 z-20 mx-auto w-full rounded-xl border border-[var(--state-success-ink)]/25 bg-[var(--state-success-bg)] px-3.5 py-2.5 text-center text-[12.5px] font-bold text-[var(--state-success-ink)] shadow-md transition-all duration-300 ${
              toastVisible ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
            }`}
          >
            {toastText}
          </div>
        )}

        {/* Export Footer */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            disabled={exporting}
            onClick={handleDownload}
            className="larch-flow-btn flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[13.5px] font-bold text-[var(--ink-primary)]"
          >
            <Download size={16} />
            <span>Download PNG</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={handleShareInstagram}
            className="larch-flow-btn flex min-h-[48px] items-center justify-center gap-2 rounded-full text-[13.5px] font-bold"
            style={{
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--brand-primary-ink)',
            }}
          >
            <Share2 size={16} />
            <span>Share Story</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
