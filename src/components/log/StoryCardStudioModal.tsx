import React, { useEffect, useRef, useState } from 'react';
import { Download, Image as ImageIcon, Lock, Share2, ShieldCheck } from 'lucide-react';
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

  const [template, setTemplate] = useState<StoryTemplateId>('editorial');
  const [hideExactWeights, setHideExactWeights] = useState(true);
  const [customPhotoDataUrl, setCustomPhotoDataUrl] = useState<string | undefined>(
    localPhoto?.dataUrl,
  );
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const activePhotoUrl = customPhotoDataUrl ?? localPhoto?.dataUrl;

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
        setExportStatus('Preview ready.');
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
    setExportStatus(null);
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
      link.download = `larch-checkpoint-${checkpoint.checkpointNumber}-${template}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setExportStatus('Saved 1080x1920 PNG to your device.');
    } catch {
      setExportStatus('Could not export PNG right now.');
    } finally {
      setExporting(false);
    }
  };

  const handleShare = async () => {
    if (exporting) return;
    setExporting(true);
    setExportStatus(null);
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
        `larch-checkpoint-${checkpoint.checkpointNumber}.png`,
        `Checkpoint #${checkpoint.checkpointNumber} on Larch`,
      );
      setExportStatus(
        outcome === 'shared'
          ? 'Shared your 9:16 Story Card.'
          : 'Downloaded 1080x1920 PNG ready to post.',
      );
    } catch {
      setExportStatus('Could not share story card right now.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <ModalShell
      title="9:16 Story Card Studio"
      subtitle="Rendered locally on your device · $0 cloud upload"
      onClose={onClose}
      variant="full"
    >
      <div className="flex flex-col gap-4 pb-4">
        {/* Live 9:16 Canvas Preview */}
        <div className="flex justify-center rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <canvas
            ref={canvasRef}
            aria-label="9:16 Story Card preview"
            className="h-[360px] w-[202.5px] rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] shadow-md"
          />
        </div>

        {/* Template Selector Pills */}
        <div className="grid grid-cols-3 gap-2">
          {TEMPLATES.map((item) => {
            const active = template === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTemplate(item.id)}
                aria-pressed={active}
                className={`min-h-[44px] rounded-2xl border px-2 text-[12px] font-bold transition-colors ${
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

        {/* Privacy Toggle: Hide Exact Weights (ON by default) */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[14px] font-bold text-[var(--ink-primary)]">
              <Lock size={14} className="text-[var(--ink-muted)]" />
              <span>Hide exact weights</span>
            </div>
            <p className="mt-0.5 text-[12px] font-medium text-[var(--ink-muted)]">
              On by default. Shares your relative milestone without raw kg numbers.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={hideExactWeights}
            aria-label="Hide exact weights"
            onClick={() => setHideExactWeights((prev) => !prev)}
            className="flex h-11 w-14 shrink-0 items-center rounded-full p-1 transition-colors"
            style={{
              backgroundColor: hideExactWeights ? 'var(--brand-primary)' : 'var(--path-track)',
            }}
          >
            <span
              className="h-7 w-7 rounded-full bg-white shadow-sm transition-transform"
              style={{ transform: hideExactWeights ? 'translateX(20px)' : 'translateX(0px)' }}
            />
          </button>
        </div>

        {/* Optional Local Photo Selector (never uploaded) */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-[var(--ink-primary)]">
              Local Background Photo
            </p>
            <p className="text-[12px] font-medium text-[var(--ink-muted)]">
              Stays on your device. Never uploaded to any server.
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
            className="larch-flow-btn flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-[12px] font-bold text-[var(--ink-primary)]"
          >
            <ImageIcon size={15} />
            <span>{activePhotoUrl ? 'Change Photo' : 'Choose Photo'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-[var(--bg-surface)] px-3 py-2 text-[12px] font-semibold text-[var(--ink-muted)]">
          <ShieldCheck size={15} className="shrink-0 text-[var(--brand-primary)]" />
          <span>Rendered locally on your device · $0 cloud upload</span>
        </div>

        {exportStatus && (
          <p
            aria-live="polite"
            className="rounded-xl bg-[var(--state-success-bg)] px-3 py-2 text-center text-[13px] font-bold text-[var(--state-success-ink)]"
          >
            {exportStatus}
          </p>
        )}

        {/* Export Footer */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            disabled={exporting}
            onClick={handleDownload}
            className="larch-flow-btn flex min-h-[50px] items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[14px] font-bold text-[var(--ink-primary)]"
          >
            <Download size={17} />
            <span>Download PNG</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={handleShare}
            className="larch-flow-btn flex min-h-[50px] items-center justify-center gap-2 rounded-full text-[14px] font-bold"
            style={{
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--brand-primary-ink)',
            }}
          >
            <Share2 size={17} />
            <span>Share Story</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
