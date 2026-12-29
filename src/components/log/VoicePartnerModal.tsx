import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Loader2, Mic, Send, Square, Volume2, VolumeX } from 'lucide-react';
import type {
  SupportedLanguageCode,
  UserProfile,
  VoiceAgentTurn,
} from '../../contracts/types';
import {
  createVoiceCaptureSession,
  type VoiceCaptureResult,
  type VoiceCaptureSession,
} from '../../lib/audioEncoder';
import { getCopy, getLanguageOption, normalizeLanguageCode } from '../../lib/i18n';
import { converseWithVoiceAgent } from '../../lib/sarvamClient';
import { ModalShell } from '../common/ModalShell';

export interface VoicePartnerModalProps {
  profile: UserProfile;
  checkpointCount: number;
  onClose: () => void;
}

interface TurnEntry extends VoiceAgentTurn {
  id: string;
  audioBase64?: string;
  mimeType?: string;
  latencyMs?: number;
}

const QUICK_PROMPTS = [
  'Felt strong on incline press today',
  'Low energy but I still showed up',
  'Prepping for HYROX, how should I pace this week?',
] as const;

function resolveLanguageLabel(code: SupportedLanguageCode): string {
  const opt = getLanguageOption(code) as
    | { label?: string; nativeLabel?: string; name?: string; nativeName?: string }
    | undefined;
  return opt?.nativeLabel || opt?.label || opt?.nativeName || opt?.name || code;
}

export const VoicePartnerModal: React.FC<VoicePartnerModalProps> = ({
  profile,
  checkpointCount,
  onClose,
}) => {
  const activeLang = normalizeLanguageCode(profile.voiceLanguage);
  const copy = getCopy(activeLang);
  const langLabel = resolveLanguageLabel(activeLang);

  const [turns, setTurns] = useState<TurnEntry[]>([]);
  const [draft, setDraft] = useState('');
  const [phase, setPhase] = useState<'idle' | 'recording' | 'thinking' | 'error'>('idle');
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [playingTurnId, setPlayingTurnId] = useState<string | null>(null);

  const captureSessionRef = useRef<VoiceCaptureSession | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isMountedRef = useRef(true);
  const requestAbortRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      requestAbortRef.current?.abort();
      requestAbortRef.current = null;
      captureSessionRef.current?.cancel();
      captureSessionRef.current = null;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (isMountedRef.current) {
      setPlayingTurnId(null);
    }
  };

  const playTurnAudio = async (turnId: string, audioBase64: string, mimeType?: string) => {
    if (!isMountedRef.current || !audioBase64 || typeof Audio === 'undefined') return;
    if (playingTurnId === turnId) {
      stopAudio();
      return;
    }
    stopAudio();
    try {
      const audio = new Audio(`data:${mimeType || 'audio/wav'};base64,${audioBase64}`);
      if (!isMountedRef.current) return;
      audioRef.current = audio;
      audio.onended = () => {
        if (isMountedRef.current) setPlayingTurnId(null);
      };
      audio.onerror = () => {
        if (isMountedRef.current) setPlayingTurnId(null);
      };
      setPlayingTurnId(turnId);
      await audio.play();
      if (!isMountedRef.current && audioRef.current === audio) {
        audio.pause();
        audioRef.current = null;
      }
    } catch {
      if (isMountedRef.current) {
        setPlayingTurnId(null);
      }
    }
  };

  const sendCheckIn = async (userMessage: string, audioBlob?: Blob) => {
    const cleanText = userMessage.trim();
    if ((!cleanText && !audioBlob) || inFlightRef.current || !isMountedRef.current) return;

    inFlightRef.current = true;
    requestAbortRef.current?.abort();
    const abortCtrl = new AbortController();
    requestAbortRef.current = abortCtrl;

    setPhase('thinking');
    setStatusNote(audioBlob ? 'Listening and preparing reply...' : 'Checking in with your partner...');

    try {
      const history: VoiceAgentTurn[] = turns.slice(-6).map((t) => ({
        role: t.role,
        content: t.content,
      }));

      const res = await converseWithVoiceAgent({
        userMessage: cleanText || 'Voice gym check-in',
        languageCode: activeLang,
        userName: profile.name,
        checkpointCount,
        history,
        speakReply: true,
        audioBlob,
        signal: abortCtrl.signal,
      });

      if (!isMountedRef.current) return;

      const stamp = Date.now();
      const userTurn: TurnEntry = {
        id: `u-${stamp}`,
        role: 'user',
        content: res.userTranscript || cleanText || 'Voice check-in',
      };
      const assistantTurn: TurnEntry = {
        id: `a-${stamp + 1}`,
        role: 'assistant',
        content: res.agentReplyText,
        audioBase64: res.audioBase64 || undefined,
        mimeType: res.mimeType,
        latencyMs: res.latencyMs,
      };

      setTurns((prev) => [...prev, userTurn, assistantTurn]);
      setDraft('');
      setPhase('idle');
      setStatusNote(null);

      if (res.audioBase64 && isMountedRef.current) {
        void playTurnAudio(assistantTurn.id, res.audioBase64, res.mimeType);
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      setPhase('error');
      setStatusNote(
        err instanceof Error && err.message
          ? err.message
          : 'Could not reach your voice partner right now. Try a quick prompt or try again.',
      );
    } finally {
      inFlightRef.current = false;
      if (requestAbortRef.current === abortCtrl) {
        requestAbortRef.current = null;
      }
    }
  };

  const handleCaptureComplete = async (capture: VoiceCaptureResult) => {
    if (!isMountedRef.current) return;
    captureSessionRef.current = null;
    if (!capture.hasAudio || capture.isSilent || capture.blob.size < 1000) {
      setPhase('error');
      setStatusNote('No speech detected. Speak closer to the mic or tap a reflection prompt.');
      return;
    }
    await sendCheckIn('', capture.blob);
  };

  const handleToggleMic = async () => {
    if (phase === 'thinking') return;

    if (phase === 'recording' && captureSessionRef.current) {
      const session = captureSessionRef.current;
      captureSessionRef.current = null;
      try {
        const capture = await session.stop();
        await handleCaptureComplete(capture);
      } catch {
        if (isMountedRef.current) {
          setPhase('error');
          setStatusNote('Could not finish recording. Try again or tap a prompt below.');
        }
      }
      return;
    }

    try {
      stopAudio();
      const session = await createVoiceCaptureSession({
        maxDurationMs: 25_000,
        onAutoStop: (capture) => {
          void handleCaptureComplete(capture);
        },
      });
      if (!isMountedRef.current) {
        session.cancel();
        return;
      }
      captureSessionRef.current = session;
      setPhase('recording');
      setStatusNote('Listening (up to 25s)... Tap Stop when finished.');
    } catch (err) {
      if (!isMountedRef.current) return;
      setPhase('error');
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setStatusNote('Microphone permission blocked. Tap a reflection prompt or type below.');
      } else if (errName === 'NotFoundError') {
        setStatusNote('No microphone detected. Tap a reflection prompt or type below.');
      } else {
        setStatusNote('Microphone unavailable on this device. Tap a quick reflection prompt below.');
      }
    }
  };

  const handleFormSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (phase === 'thinking' || phase === 'recording') return;
    void sendCheckIn(draft);
  };

  return (
    <ModalShell
      title={copy.voicePartnerBtn}
      subtitle={`${copy.voicePartnerShort} · ${langLabel}`}
      onClose={onClose}
      variant="sheet"
    >
      <div className="flex flex-col gap-4 pb-2">
        {/* Mic Action Row */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={phase === 'thinking'}
            onClick={() => void handleToggleMic()}
            className="larch-flow-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl text-[14px] font-bold"
            style={{
              backgroundColor:
                phase === 'recording' ? 'var(--brand-accent)' : 'var(--brand-primary)',
              color: 'var(--brand-primary-ink)',
            }}
          >
            {phase === 'recording' ? (
              <>
                <Square size={16} />
                <span>{copy.stopRecordingBtn}</span>
              </>
            ) : phase === 'thinking' ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>{copy.savingBtn}</span>
              </>
            ) : (
              <>
                <Mic size={17} />
                <span>{copy.voicePartnerShort}</span>
              </>
            )}
          </button>

          {statusNote && (
            <p
              aria-live="polite"
              className="rounded-xl px-3 py-2 text-[12px] font-semibold"
              style={{
                backgroundColor:
                  phase === 'error' ? 'var(--state-warning-bg)' : 'var(--brand-primary-soft)',
                color: phase === 'error' ? 'var(--state-warning-ink)' : 'var(--brand-primary)',
              }}
            >
              {statusNote}
            </p>
          )}
        </div>

        {/* 1-Tap Quick Reflection Prompts */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
            Quick Reflection Prompts
          </span>
          <div className="flex flex-col gap-1.5">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={phase === 'thinking' || phase === 'recording'}
                onClick={() => void sendCheckIn(prompt)}
                className="larch-flow-btn flex min-h-[44px] w-full items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 py-2 text-left text-[13px] font-semibold text-[var(--ink-primary)]"
              >
                <ArrowRight size={14} className="shrink-0 text-[var(--brand-primary)]" />
                <span>{prompt}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Conversation Transcript */}
        <div className="flex flex-col divide-y divide-[var(--border-subtle)] rounded-2xl bg-[var(--bg-surface-alt)] px-3.5 py-1">
          {turns.length === 0 ? (
            <p className="py-4 text-center text-[13px] font-medium text-[var(--ink-muted)]">
              Quiet check-in space for {profile.name}. Speak, tap a prompt, or type a note below.
            </p>
          ) : (
            turns.map((turn) => (
              <div key={turn.id} className="flex flex-col gap-1.5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
                    {turn.role === 'user' ? profile.name : 'Larch Partner'}
                  </span>
                  {turn.role === 'assistant' && typeof turn.latencyMs === 'number' && (
                    <span className="num-tabular text-[11px] font-semibold text-[var(--ink-muted)]">
                      Sarvam Voice Agent · {turn.latencyMs}ms
                    </span>
                  )}
                </div>

                <p className="text-[14px] leading-relaxed font-medium text-[var(--ink-primary)]">
                  {turn.content}
                </p>

                {turn.role === 'assistant' && turn.audioBase64 && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        void playTurnAudio(turn.id, turn.audioBase64 as string, turn.mimeType)
                      }
                      className="larch-flow-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--brand-primary-soft)] px-3.5 text-[12px] font-bold text-[var(--brand-primary)]"
                    >
                      {playingTurnId === turn.id ? <VolumeX size={15} /> : <Volume2 size={15} />}
                      <span>{playingTurnId === turn.id ? 'Stop Audio' : 'Replay Voice'}</span>
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Typed Message Input */}
        <form onSubmit={handleFormSubmit} className="flex items-center gap-2 pt-1">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={180}
            disabled={phase === 'thinking' || phase === 'recording'}
            placeholder={copy.askPartnerPlaceholder}
            aria-label={copy.askPartnerPlaceholder}
            className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-4 text-[13px] font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
          />
          <button
            type="submit"
            disabled={!draft.trim() || phase === 'thinking' || phase === 'recording'}
            aria-label={copy.sendBtn}
            className="larch-flow-btn flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-[13px] font-bold"
            style={{
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--brand-primary-ink)',
            }}
          >
            <Send size={15} />
            <span>{copy.sendBtn}</span>
          </button>
        </form>
      </div>
    </ModalShell>
  );
};
