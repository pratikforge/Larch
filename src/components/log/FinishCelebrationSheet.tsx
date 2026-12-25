import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Globe,
  Loader2,
  Share2,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CheerResponse, UserProfile, WorkoutCheckpoint } from '../../contracts/types';
import { normalizeLanguageCode } from '../../lib/i18n';
import { fetchPartnerCheer } from '../../lib/sarvamClient';
import { ModalShell } from '../common/ModalShell';
import { MuscleHeatmap } from '../common/MuscleHeatmap';

export interface FinishCelebrationSheetProps {
  checkpoint: WorkoutCheckpoint;
  profile: UserProfile;
  onClose: () => void;
  onOpenStoryStudio: () => void;
  onShareToClub: () => void;
  onOpenContentStudio?: () => void;
}

export const FinishCelebrationSheet: React.FC<FinishCelebrationSheetProps> = ({
  checkpoint,
  profile,
  onClose,
  onOpenStoryStudio,
  onShareToClub,
  onOpenContentStudio,
}) => {
  const [cheerLoading, setCheerLoading] = useState(false);
  const [cheerData, setCheerData] = useState<CheerResponse | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioNote, setAudioNote] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const handlePlayCheer = async () => {
    if (cheerLoading) return;

    if (audioRef.current && isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
      return;
    }

    setCheerLoading(true);
    setAudioNote(null);

    try {
      const milestoneType = checkpoint.prHighlight
        ? 'pr'
        : checkpoint.eventPrepLabel || profile.activeEventPrep
          ? 'event_prep'
          : 'checkpoint';

      const res =
        cheerData ??
        (await fetchPartnerCheer({
          userName: profile.name,
          checkpointCount: checkpoint.checkpointNumber,
          milestoneType,
          eventName: checkpoint.eventPrepLabel ?? profile.activeEventPrep?.name,
          languageCode: normalizeLanguageCode(profile.voiceLanguage),
        }));

      setCheerData(res);

      if (res.audioBase64 && typeof Audio !== 'undefined') {
        try {
          const audio = new Audio(`data:${res.mimeType || 'audio/wav'};base64,${res.audioBase64}`);
          audioRef.current = audio;
          audio.onended = () => setIsPlaying(false);
          audio.onerror = () => {
            setIsPlaying(false);
            setAudioNote('Showing caption (audio playback unavailable on this device).');
          };
          setIsPlaying(true);
          await audio.play();
        } catch {
          setIsPlaying(false);
          setAudioNote('Audio playback paused by browser. Caption shown below.');
        }
      } else {
        setAudioNote('Caption ready.');
      }
    } finally {
      setCheerLoading(false);
    }
  };

  const completedSets = checkpoint.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
    0,
  );

  return (
    <ModalShell
      title="Checkpoint Locked"
      subtitle={`${checkpoint.title} · ${checkpoint.exercises.length} exercises · ${completedSets} sets`}
      onClose={onClose}
      variant="sheet"
    >
      <div className="flex flex-col gap-4">
        {/* Warm WE celebration banner */}
        <div className="flex flex-col items-center rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 py-5 text-center">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{
              backgroundColor: 'var(--state-success-bg)',
              color: 'var(--state-success-ink)',
            }}
          >
            <CheckCircle2 size={26} strokeWidth={2.3} />
          </div>

          <h3 className="mt-3 font-display text-[22px] leading-tight font-extrabold tracking-[-0.02em] text-[var(--ink-primary)]">
            Checkpoint #{checkpoint.checkpointNumber} complete, {profile.name}.
          </h3>
          <p className="mt-1 text-[14px] font-semibold text-[var(--brand-primary)]">
            {checkpoint.relativeMilestone}
          </p>

          {checkpoint.prHighlight && (
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-accent-soft)] px-3 py-1 text-[12px] font-bold text-[var(--brand-accent)]">
              <Award size={14} />
              New PR · {checkpoint.prHighlight} (private by default)
            </span>
          )}

          <div className="mt-4">
            <MuscleHeatmap intensity={checkpoint.muscleIntensity} />
          </div>
        </div>

        {/* Expressive Partner Audio Cheer Card (Manual trigger only, 100% credit-safe) */}
        <div className="flex flex-col gap-2.5 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
                Partner Voice Cheer
              </p>
              <p className="text-[12px] font-semibold text-[var(--ink-muted)]">
                Expressive audio in {profile.voiceLanguage || 'en-IN'}
              </p>
            </div>
            <button
              type="button"
              onClick={handlePlayCheer}
              disabled={cheerLoading}
              className="larch-flow-btn flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 text-[13px] font-bold text-[var(--ink-primary)]"
            >
              {cheerLoading ? (
                <Loader2 size={16} className="animate-spin" />
              ) : isPlaying ? (
                <VolumeX size={16} />
              ) : (
                <Volume2 size={16} />
              )}
              <span>
                {cheerLoading ? 'Preparing...' : isPlaying ? 'Stop Cheer' : 'Play Partner Cheer'}
              </span>
            </button>
          </div>

          <div aria-live="polite" className="min-h-[20px]">
            {cheerData ? (
              <div className="rounded-xl bg-[var(--bg-surface-alt)] px-3 py-2.5 text-[13px] font-semibold text-[var(--ink-primary)]">
                <p>{cheerData.captionText}</p>
                <p className="num-tabular mt-1 text-[11px] font-semibold text-[var(--ink-muted)]">
                  {cheerData.latencyMs}ms · {cheerData.cached ? 'Cached' : 'Live Sarvam TTS'}
                  {audioNote ? ` · ${audioNote}` : ''}
                </p>
              </div>
            ) : (
              <p className="text-[12px] font-medium text-[var(--ink-muted)]">
                Tap whenever you want a quick spoken cheer from your training partner.
              </p>
            )}
          </div>
        </div>

        {/* 3 Clear Next Actions */}
        <div className="flex flex-col gap-2.5 pt-1">
          <button
            type="button"
            onClick={onOpenStoryStudio}
            className="larch-flow-btn flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full text-[15px] font-bold"
            style={{
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--brand-primary-ink)',
            }}
          >
            <Sparkles size={18} />
            <span>Create 9:16 Story</span>
          </button>

          <button
            type="button"
            onClick={onShareToClub}
            className="larch-flow-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[14px] font-bold text-[var(--ink-primary)]"
          >
            <Share2 size={17} />
            <span>Share to Club</span>
          </button>

          {onOpenContentStudio && (
            <button
              type="button"
              onClick={onOpenContentStudio}
              className="larch-flow-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[13px] font-bold text-[var(--brand-primary)]"
            >
              <Globe size={16} />
              <span>Dub in Indian Languages (Content Studio)</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] w-full rounded-full text-[14px] font-bold text-[var(--ink-muted)]"
          >
            Keep Private
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
