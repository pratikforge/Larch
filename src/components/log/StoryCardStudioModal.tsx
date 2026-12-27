import React, { useEffect, useRef, useState } from 'react';
import { Download, Image as ImageIcon, Lock, Share2 } from 'lucide-react';
import type {
  LocalProgressPhoto,
  OtaThemeDefinition,
  UserProfile,
  WorkoutCheckpoint,
} from '../../contracts/types';
import { shareStoryPng } from '../../lib/nativeBridge';
import {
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

const TEMPLATES: Array<{ id: StoryTemplateId; label: string }> = [
  { id: 'editorial', label: 'Light Editorial' },
  { id: 'photo_overlay', label: 'Photo Overlay' },
  { id: 'journey_wrapped', label: 'Journey Wrapped' },
];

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

  const [template, setTemplate] = useState<StoryTemplateId>('editorial');
  const [hideExactWeights, setHideExactWeights] = useState(true);
  const [customPhotoDataUrl, setCustomPhotoDataUrl] = useState<string | undefined>(
    localPhoto?.dataUrl,
  );
  const [toastText, setToastText] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const [exporting, setExporting] = useState(false);

  const activePhotoUrl = customPhotoDataUrl ?? localPhoto?.dataUrl;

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

  const handleLocalPhotoPick = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomPhotoDataUrl(reader.result);
        setTemplate('photo_overlay');
      }
    };
    reader.readAsDataURL(file);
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
      link.download = `larch-session-${checkpoint.checkpointNumber}-${template}.png`;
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
      subtitle="Ready to post on Instagram Stories"
      onClose={onClose}
      variant="full"
    >
      <div className="relative flex flex-col gap-4 pb-4">
        {/* Live 9:16 Canvas Preview */}
        <div className="flex justify-center rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <canvas
            ref={canvasRef}
            aria-label="9:16 Story Card preview"
            className="h-[360px] w-[202.5px] rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] shadow-md"
          />
        </div>

        {/* Template Selector */}
        <div className="grid grid-cols-3 gap-2">
          {TEMPLATES.map((item) => {
            const active = template === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTemplate(item.id)}
                aria-pressed={active}
                className={`min-h-[40px] rounded-full border px-2 text-[12px] font-bold transition-colors ${
                  active
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-[var(--brand-primary-ink)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Privacy Toggle: Hide Exact Weights (Proper Toggle Switch Proportions) */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[13.5px] font-bold text-[var(--ink-primary)]">
              <Lock size={14} className="text-[var(--ink-muted)]" />
              <span>Hide exact weights</span>
            </div>
            <p className="mt-0.5 text-[11.5px] font-medium text-[var(--ink-muted)]">
              Toggle off if you want to flex your PR numbers.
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

        {/* Optional Local Photo Selector */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-[var(--ink-primary)]">Background Photo</p>
            <p className="text-[11.5px] font-medium text-[var(--ink-muted)]">
              Private on your phone. Never uploaded.
            </p>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleLocalPhotoPick}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="larch-flow-btn flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-[12px] font-bold text-[var(--ink-primary)]"
          >
            <ImageIcon size={14} />
            <span>{activePhotoUrl ? 'Change' : 'Add Photo'}</span>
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
