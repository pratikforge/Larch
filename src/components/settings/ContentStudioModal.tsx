import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Globe,
  Loader2,
  Mic,
  Square,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  ContentStudioResponse,
  SupportedLanguageCode,
  UserProfile,
  WorkoutCheckpoint,
} from '../../contracts/types';
import { LANGUAGE_OPTIONS, getCopy, normalizeLanguageCode } from '../../lib/i18n';
import { runContentStudio } from '../../lib/sarvamClient';
import { ModalShell } from '../common/ModalShell';

export interface ContentStudioModalProps {
  profile: UserProfile;
  checkpoint?: WorkoutCheckpoint;
  onClose: () => void;
}

type StudioTab = 'dub' | 'clone';

function getOptionDisplay(opt: unknown): { code: SupportedLanguageCode; label: string } {
  const item = opt as {
    code: SupportedLanguageCode;
    label?: string;
    nativeLabel?: string;
    name?: string;
    nativeName?: string;
  };
  return {
    code: item.code,
    label: item.nativeLabel || item.label || item.nativeName || item.name || item.code,
  };
}

export const ContentStudioModal: React.FC<ContentStudioModalProps> = ({
  profile,
  checkpoint,
  onClose,
}) => {
  const sourceLang = normalizeLanguageCode(profile.voiceLanguage);
  const copy = getCopy(sourceLang);

  const indianLanguageOptions = useMemo(
    () =>
      LANGUAGE_OPTIONS.map(getOptionDisplay).filter((item) => item.code !== 'en-IN'),
    [],
  );

  const [activeTab, setActiveTab] = useState<StudioTab>('dub');

  // Tab 1: Multilingual Recap Dubbing
  const [selectedTargets, setSelectedTargets] = useState<SupportedLanguageCode[]>([
    'hi-IN',
    'ta-IN',
  ]);
  const [dubLoading, setDubLoading] = useState(false);
  const [dubReceipt, setDubReceipt] = useState<ContentStudioResponse | null>(null);
  const [dubError, setDubError] = useState<string | null>(null);

  // Tab 2: Personal Partner Voice (list_voices & clone_cheer)
  const [consentChecked, setConsentChecked] = useState(false);
  const [cloneLang, setCloneLang] = useState<SupportedLanguageCode>(
    sourceLang === 'en-IN' ? 'hi-IN' : sourceLang,
  );
  const [voicesLoading, setVoicesLoading] = useState(false);
  const [voicesReceipt, setVoicesReceipt] = useState<ContentStudioResponse | null>(null);

  const [refBlob, setRefBlob] = useState<Blob | null>(null);
  const [refLabel, setRefLabel] = useState<string | null>(null);
  const [recordingRef, setRecordingRef] = useState(false);
  const [cloneLoading, setCloneLoading] = useState(false);
  const [cloneReceipt, setCloneReceipt] = useState<ContentStudioResponse | null>(null);
  const [cloneError, setCloneError] = useState<string | null>(null);
  const [isPlayingClone, setIsPlayingClone] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const stopTimerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (stopTimerRef.current !== null) {
        window.clearTimeout(stopTimerRef.current);
        stopTimerRef.current = null;
      }
      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.onstop = null;
        if (mediaRecorderRef.current.state === 'recording') {
          try {
            mediaRecorderRef.current.stop();
          } catch {
            // Safe cleanup
          }
        }
        mediaRecorderRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const toggleTargetLanguage = (code: SupportedLanguageCode) => {
    setSelectedTargets((prev) => {
      if (prev.includes(code)) {
        return prev.filter((item) => item !== code);
      }
      if (prev.length >= 5) {
        return prev;
      }
      return [...prev, code];
    });
  };

  const handleCreateDubJob = async () => {
    if (selectedTargets.length === 0 || dubLoading) return;
    setDubLoading(true);
    setDubError(null);
    try {
      const recapText = checkpoint
        ? `Checkpoint #${checkpoint.checkpointNumber}: ${checkpoint.title}. ${checkpoint.relativeMilestone}`
        : `${profile.name}'s Larch consistency milestone recap.`;
      const res = await runContentStudio({
        action: 'dub_recap',
        sourceLanguageCode: sourceLang,
        targetLanguages: selectedTargets,
        text: recapText,
      });
      setDubReceipt(res);
    } catch {
      setDubError('Could not start multilingual dub job right now.');
    } finally {
      setDubLoading(false);
    }
  };

  const handleCheckVoices = async () => {
    if (voicesLoading) return;
    setVoicesLoading(true);
    setCloneError(null);
    try {
      const res = await runContentStudio({ action: 'list_voices' });
      setVoicesReceipt(res);
    } catch {
      setCloneError('Could not check workspace voices right now.');
    } finally {
      setVoicesLoading(false);
    }
  };

  const handleUploadVoiceFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setRefBlob(file);
    setRefLabel(file.name);
    setCloneError(null);
    event.target.value = '';
  };

  const handleToggleRecordSample = async () => {
    if (recordingRef) {
      mediaRecorderRef.current?.stop();
      if (stopTimerRef.current !== null) {
        window.clearTimeout(stopTimerRef.current);
        stopTimerRef.current = null;
      }
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setCloneError('Microphone unavailable. Upload a 5-15s audio clip instead.');
      return;
    }

    try {
      setCloneError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!isMountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream);
      } catch (err) {
        stream.getTracks().forEach((track) => track.stop());
        if (streamRef.current === stream) streamRef.current = null;
        throw err;
      }
      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        if (streamRef.current === stream) {
          streamRef.current = null;
        }
        if (!isMountedRef.current) return;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        setRefBlob(blob);
        setRefLabel('Recorded voice clip ready');
        setRecordingRef(false);
      };

      try {
        recorder.start();
      } catch (err) {
        stream.getTracks().forEach((track) => track.stop());
        if (streamRef.current === stream) streamRef.current = null;
        mediaRecorderRef.current = null;
        throw err;
      }
      setRecordingRef(true);
      stopTimerRef.current = window.setTimeout(() => {
        if (recorder.state === 'recording') {
          recorder.stop();
        }
      }, 15_000);
    } catch {
      if (isMountedRef.current) {
        setRecordingRef(false);
        setCloneError('Microphone permission declined. Upload a short voice clip instead.');
      }
    }
  };

  const handleSynthesizeClone = async () => {
    if (!consentChecked || cloneLoading) return;
    setCloneLoading(true);
    setCloneError(null);
    try {
      const cheerText = checkpoint
        ? `Checkpoint ${checkpoint.checkpointNumber} locked in, ${profile.name}. Proud of how we showed up today.`
        : `Another calm checkpoint logged, ${profile.name}. Keep building your own path.`;
      const res = await runContentStudio({
        action: 'clone_cheer',
        sourceLanguageCode: cloneLang,
        targetLanguages: [cloneLang],
        text: cheerText,
        refAudioBlob: refBlob ?? undefined,
      });
      if (!isMountedRef.current) return;
      setCloneReceipt(res);
    } catch (err) {
      if (!isMountedRef.current) return;
      setCloneError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not synthesize custom-voice cheer right now.',
      );
    } finally {
      if (isMountedRef.current) {
        setCloneLoading(false);
      }
    }
  };

  const handlePlayCloneAudio = async () => {
    if (!cloneReceipt?.audioBase64 || typeof Audio === 'undefined') return;
    if (isPlayingClone && audioRef.current) {
      audioRef.current.pause();
      setIsPlayingClone(false);
      return;
    }
    try {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(
        `data:${cloneReceipt.mimeType || 'audio/wav'};base64,${cloneReceipt.audioBase64}`,
      );
      audioRef.current = audio;
      audio.onended = () => setIsPlayingClone(false);
      audio.onerror = () => setIsPlayingClone(false);
      setIsPlayingClone(true);
      await audio.play();
    } catch {
      setIsPlayingClone(false);
    }
  };

  return (
    <ModalShell
      title={copy.contentStudioBtn}
      subtitle="Sarvam Content Studio · Dubbing & Voice Cloning"
      onClose={onClose}
      variant="sheet"
    >
      <div className="flex flex-col gap-4 pb-2">
        {/* Segmented Tab Switch */}
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-surface)] p-1">
          <button
            type="button"
            aria-pressed={activeTab === 'dub'}
            onClick={() => setActiveTab('dub')}
            className="min-h-[44px] rounded-lg px-3 text-[13px] font-bold transition-colors"
            style={{
              backgroundColor: activeTab === 'dub' ? 'var(--bg-surface-alt)' : 'transparent',
              color: activeTab === 'dub' ? 'var(--ink-primary)' : 'var(--ink-muted)',
              boxShadow: activeTab === 'dub' ? 'var(--shadow-card)' : 'none',
            }}
          >
            Multilingual Dubbing
          </button>
          <button
            type="button"
            aria-pressed={activeTab === 'clone'}
            onClick={() => setActiveTab('clone')}
            className="min-h-[44px] rounded-lg px-3 text-[13px] font-bold transition-colors"
            style={{
              backgroundColor: activeTab === 'clone' ? 'var(--bg-surface-alt)' : 'transparent',
              color: activeTab === 'clone' ? 'var(--ink-primary)' : 'var(--ink-muted)',
              boxShadow: activeTab === 'clone' ? 'var(--shadow-card)' : 'none',
            }}
          >
            Personal Partner Voice
          </button>
        </div>

        {activeTab === 'dub' ? (
          <section aria-label="Multilingual Recap Dubbing" className="flex flex-col gap-3.5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
                  Target Indian Languages
                </h3>
                <span className="num-tabular text-[12px] font-semibold text-[var(--ink-muted)]">
                  {selectedTargets.length}/5 selected
                </span>
              </div>
              <p className="mt-0.5 text-[12px] font-medium text-[var(--ink-muted)]">
                Select up to 5 Indian languages to dub your milestone recap audio.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {indianLanguageOptions.map((opt) => {
                const isSelected = selectedTargets.includes(opt.code);
                const limitReached = !isSelected && selectedTargets.length >= 5;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    disabled={limitReached}
                    aria-pressed={isSelected}
                    onClick={() => toggleTargetLanguage(opt.code)}
                    className="larch-flow-btn flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-[12px] font-bold transition-colors"
                    style={{
                      backgroundColor: isSelected
                        ? 'var(--brand-primary-soft)'
                        : 'var(--bg-surface-alt)',
                      borderColor: isSelected ? 'var(--brand-primary)' : 'var(--border-subtle)',
                      color: isSelected ? 'var(--brand-primary)' : 'var(--ink-primary)',
                      opacity: limitReached ? 0.5 : 1,
                    }}
                  >
                    {isSelected && <Check size={13} strokeWidth={2.8} />}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={selectedTargets.length === 0 || dubLoading}
              onClick={() => void handleCreateDubJob()}
              className="larch-flow-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full text-[14px] font-bold"
              style={{
                backgroundColor: 'var(--brand-primary)',
                color: 'var(--brand-primary-ink)',
              }}
            >
              {dubLoading ? <Loader2 size={16} className="animate-spin" /> : <Globe size={16} />}
              <span>{dubLoading ? copy.savingBtn : copy.dubRecapBtn}</span>
            </button>

            {dubError && (
              <p className="rounded-xl bg-[var(--state-warning-bg)] px-3 py-2 text-[12px] font-semibold text-[var(--state-warning-ink)]">
                {dubError}
              </p>
            )}

            {dubReceipt && (
              <div
                aria-live="polite"
                className="flex flex-col gap-1.5 rounded-2xl bg-[var(--bg-surface-alt)] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold tracking-[0.05em] text-[var(--state-success-ink)] uppercase">
                    {dubReceipt.fallbackUsed ? 'Offline Preview' : 'Live Sarvam Dubbing Job'}
                  </span>
                  <span className="num-tabular text-[11px] font-semibold text-[var(--ink-muted)]">
                    {dubReceipt.latencyMs}ms
                  </span>
                </div>
                {dubReceipt.jobId && (
                  <p className="num-tabular text-[12px] font-bold text-[var(--ink-primary)]">
                    Job ID: {dubReceipt.jobId}
                  </p>
                )}
                <p className="text-[12px] font-medium text-[var(--ink-muted)]">{dubReceipt.note}</p>
              </div>
            )}
          </section>
        ) : (
          <section aria-label="Personal Partner Voice" className="flex flex-col gap-3.5">
            {/* Reference 5-15s Voice Clip + Cheer Language */}
            <div className="flex flex-col divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 py-1">
              <div className="flex flex-col gap-2.5 py-3">
                <span className="text-[12.5px] font-bold text-[var(--ink-primary)]">
                  Reference Voice Clip (5-15s)
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggleRecordSample()}
                    className="larch-flow-btn flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px] font-bold text-[var(--ink-primary)]"
                  >
                    {recordingRef ? <Square size={14} /> : <Mic size={14} />}
                    <span>{recordingRef ? 'Stop Clip' : 'Record 5-15s'}</span>
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*"
                    onChange={handleUploadVoiceFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="larch-flow-btn flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px] font-bold text-[var(--ink-primary)]"
                  >
                    <Upload size={14} />
                    <span>Upload Audio</span>
                  </button>
                </div>
                {refLabel && (
                  <p className="text-[12px] font-semibold text-[var(--brand-primary)]">
                    Clip ready: {refLabel}
                  </p>
                )}
              </div>

              {/* Target Indian Language Picker (Cleanly Aligned) */}
              <div className="flex items-center justify-between gap-3 py-3">
                <label
                  htmlFor="content-studio-clone-lang"
                  className="text-[12.5px] font-bold text-[var(--ink-primary)]"
                >
                  Cheer Language
                </label>
                <div className="relative">
                  <select
                    id="content-studio-clone-lang"
                    value={cloneLang}
                    onChange={(e) => setCloneLang(e.target.value as SupportedLanguageCode)}
                    className="h-10 appearance-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-0 pr-9 pl-3.5 text-[13px] leading-none font-bold text-[var(--ink-primary)]"
                  >
                    {indianLanguageOptions.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={15}
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[var(--ink-muted)]"
                  />
                </div>
              </div>
            </div>

            {/* Explicit Consent Toggle */}
            <button
              type="button"
              role="checkbox"
              aria-checked={consentChecked}
              onClick={() => setConsentChecked((prev) => !prev)}
              className="flex min-h-[46px] w-full items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-colors"
              style={{
                backgroundColor: consentChecked
                  ? 'var(--brand-primary-soft)'
                  : 'var(--bg-surface-alt)',
                borderColor: consentChecked ? 'var(--brand-primary)' : 'var(--border-subtle)',
              }}
            >
              <span
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border"
                style={{
                  backgroundColor: consentChecked ? 'var(--brand-primary)' : 'var(--bg-surface)',
                  borderColor: consentChecked ? 'var(--brand-primary)' : 'var(--border-subtle)',
                  color: '#FFFFFF',
                }}
              >
                {consentChecked && <Check size={13} strokeWidth={2.8} />}
              </span>
              <span className="text-[12.5px] leading-snug font-semibold text-[var(--ink-primary)]">
                I confirm this is my own voice or I have permission
              </span>
            </button>

            {/* Primary + Secondary Actions */}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={!consentChecked || !refBlob || cloneLoading}
                onClick={() => void handleSynthesizeClone()}
                className="larch-flow-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full text-[13.5px] font-bold"
                style={{
                  backgroundColor:
                    consentChecked && refBlob
                      ? 'var(--brand-primary)'
                      : 'var(--cta-disabled-bg)',
                  color:
                    consentChecked && refBlob
                      ? 'var(--brand-primary-ink)'
                      : 'var(--cta-disabled-ink)',
                }}
              >
                {cloneLoading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Volume2 size={16} />
                )}
                <span>
                  {cloneLoading ? 'Synthesizing Cheer...' : 'Synthesize Custom-Voice Cheer'}
                </span>
              </button>

              <button
                type="button"
                disabled={voicesLoading}
                onClick={() => void handleCheckVoices()}
                className="larch-flow-btn flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 text-[12.5px] font-bold text-[var(--ink-primary)]"
              >
                {voicesLoading && <Loader2 size={14} className="animate-spin" />}
                <span>{copy.listVoicesBtn}</span>
              </button>
            </div>

            {voicesReceipt && (
              <p
                aria-live="polite"
                className="rounded-xl bg-[var(--bg-surface-alt)] px-3 py-2 text-[12px] font-semibold text-[var(--ink-primary)]"
              >
                {typeof voicesReceipt.voiceCount === 'number'
                  ? `${voicesReceipt.voiceCount} workspace voice(s) available. `
                  : ''}
                {voicesReceipt.note}
              </p>
            )}

            {consentChecked && !refBlob && (
              <p className="text-center text-[11px] font-medium text-[var(--ink-muted)]">
                Record or upload a 5-15s clip above to enable synthesis.
              </p>
            )}

            {cloneError && (
              <p className="rounded-xl bg-[var(--state-warning-bg)] px-3 py-2 text-[12px] font-semibold text-[var(--state-warning-ink)]">
                {cloneError}
              </p>
            )}

            {cloneReceipt && (
              <div
                aria-live="polite"
                className="flex flex-col gap-2 rounded-2xl bg-[var(--bg-surface-alt)] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold tracking-[0.05em] text-[var(--state-success-ink)] uppercase">
                    {cloneReceipt.status}
                  </span>
                  <span className="num-tabular text-[11px] font-semibold text-[var(--ink-muted)]">
                    {cloneReceipt.latencyMs}ms
                  </span>
                </div>
                <p className="text-[12px] font-medium text-[var(--ink-muted)]">
                  {cloneReceipt.note}
                </p>
                {cloneReceipt.audioBase64 && (
                  <button
                    type="button"
                    onClick={() => void handlePlayCloneAudio()}
                    className="larch-flow-btn inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[var(--brand-primary-soft)] px-4 text-[12px] font-bold text-[var(--brand-primary)]"
                  >
                    {isPlayingClone ? <VolumeX size={15} /> : <Volume2 size={15} />}
                    <span>{isPlayingClone ? 'Stop Preview' : 'Play Custom-Voice Cheer'}</span>
                  </button>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </ModalShell>
  );
};
