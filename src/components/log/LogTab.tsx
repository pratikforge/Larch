import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  Check,
  FileSpreadsheet,
  Flag,
  Loader2,
  Lock,
  MessageSquareText,
  Mic,
  Plus,
  Sparkles,
  Square,
  Trash2,
  UserPlus,
  Wand2,
} from 'lucide-react';
import type {
  CoworkPlannedSession,
  ExerciseBlock,
  ImportSplitResponse,
  MuscleGroup,
  ParsedExerciseDraft,
  ReadinessRequest,
  ReadinessResponse,
  UserProfile,
  WorkoutCheckpoint,
} from '../../contracts/types';
import { getCopy, normalizeLanguageCode } from '../../lib/i18n';
import { triggerHaptic } from '../../lib/nativeBridge';
import { validateMagicBytes } from '../../lib/sanitizer';
import {
  dictateGymNote,
  fetchReadiness,
  importTrainerSplit,
  parseWorkoutTranscript,
  transcribeAudio,
} from '../../lib/sarvamClient';
import { SAMPLE_VOICE_CLIPS } from '../../lib/seedData';
import { aggregateMuscleIntensity, computeRelativeMilestone } from '../../lib/workoutLogic';
import { ModalShell } from '../common/ModalShell';

export interface LogTabProps {
  profile: UserProfile;
  checkpoints: WorkoutCheckpoint[];
  onFinishCheckpoint: (cp: WorkoutCheckpoint, photoFile?: File | null) => Promise<void>;
  onOpenVoicePartner?: () => void;
  pendingCoworkSession?: CoworkPlannedSession | null;
  onConsumeCoworkSession?: () => void;
}

const SAMPLE_SPOKEN_REFLECTION =
  'uhh felt kinda heavy on set 3 of incline press tbh but like we still showed up and locked it in';

const QUICK_ADD_EXERCISES: Array<{
  name: string;
  muscleGroups: MuscleGroup[];
  defaultKg: number;
  defaultReps: number;
}> = [
  { name: 'Incline Dumbbell Press', muscleGroups: ['chest', 'shoulders', 'triceps'], defaultKg: 22.5, defaultReps: 10 },
  { name: 'Lat Pulldown', muscleGroups: ['back', 'biceps'], defaultKg: 55, defaultReps: 8 },
  { name: 'Back Squat', muscleGroups: ['quads', 'glutes', 'core'], defaultKg: 70, defaultReps: 6 },
  { name: 'Cable Lateral Raise', muscleGroups: ['shoulders'], defaultKg: 7.5, defaultReps: 14 },
  { name: 'Sled Push', muscleGroups: ['quads', 'glutes', 'core'], defaultKg: 100, defaultReps: 15 },
];

const READINESS_PRESETS: Array<{ label: string; req: Omit<ReadinessRequest, 'sessionsThisWeek'> }> = [
  { label: 'Fresh & Rested', req: { energy: 'high', soreness: 'fresh', sleep: 'good' } },
  { label: 'Mild Soreness', req: { energy: 'medium', soreness: 'mild', sleep: 'good' } },
  { label: 'Short Sleep', req: { energy: 'low', soreness: 'mild', sleep: 'short' } },
];

function createDefaultExercises(): ExerciseBlock[] {
  return [
    {
      id: 'ex-init-1',
      name: 'Incline Dumbbell Press',
      muscleGroups: ['chest', 'shoulders', 'triceps'],
      sets: [
        { id: 's-1', setNumber: 1, kg: 22.5, reps: 10, completed: false, prevLabel: '20 x 10' },
        { id: 's-2', setNumber: 2, kg: 22.5, reps: 10, completed: false, prevLabel: '20 x 10' },
        { id: 's-3', setNumber: 3, kg: 25, reps: 8, completed: false, prevLabel: '22.5 x 8' },
      ],
    },
    {
      id: 'ex-init-2',
      name: 'Lat Pulldown',
      muscleGroups: ['back', 'biceps'],
      sets: [
        { id: 's-4', setNumber: 1, kg: 55, reps: 8, completed: false, prevLabel: '52.5 x 8' },
        { id: 's-5', setNumber: 2, kg: 55, reps: 8, completed: false, prevLabel: '52.5 x 8' },
      ],
    },
  ];
}

function buildExercisesFromDrafts(drafts: ParsedExerciseDraft[]): ExerciseBlock[] {
  const stamp = Date.now();
  return drafts.map((draft, idx) => ({
    id: `ex-voice-${stamp}-${idx}`,
    name: draft.name,
    muscleGroups: draft.muscleGroups,
    sets: draft.sets.map((s, sIdx) => ({
      id: `s-voice-${stamp}-${idx}-${sIdx}`,
      setNumber: sIdx + 1,
      kg: s.kg,
      reps: s.reps,
      completed: true,
      prevLabel: '-',
    })),
  }));
}

async function compressImageIfNeeded(file: File, maxBytes = 3_500_000): Promise<File> {
  if (file.size <= maxBytes || typeof document === 'undefined' || typeof Image === 'undefined') {
    return file;
  }
  return new Promise<File>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 1400 / Math.max(img.width, img.height, 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(file);
              return;
            }
            resolve(new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }));
          },
          'image/jpeg',
          0.82,
        );
      };
      img.onerror = () => resolve(file);
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      } else {
        resolve(file);
      }
    };
    reader.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}

let persistedLogDraft: {
  profileId: string;
  title: string;
  exercises: ExerciseBlock[];
} | null = null;

export const LogTab: React.FC<LogTabProps> = ({
  profile,
  checkpoints,
  onFinishCheckpoint,
  onOpenVoicePartner,
  pendingCoworkSession,
  onConsumeCoworkSession,
}) => {
  const activeLanguage = normalizeLanguageCode(profile.voiceLanguage);
  const copy = getCopy(activeLanguage);
  const defaultTitle = profile.activeEventPrep ? 'HYROX Strength' : 'Upper Push';
  const [title, setTitle] = useState(() =>
    persistedLogDraft && persistedLogDraft.profileId === profile.id
      ? persistedLogDraft.title
      : defaultTitle,
  );
  const [tagEventPrep, setTagEventPrep] = useState(Boolean(profile.activeEventPrep));
  const [exercises, setExercises] = useState<ExerciseBlock[]>(() =>
    persistedLogDraft && persistedLogDraft.profileId === profile.id
      ? persistedLogDraft.exercises
      : createDefaultExercises(),
  );
  const lastConsumedCoworkRef = useRef<CoworkPlannedSession | null>(null);

  useEffect(() => {
    persistedLogDraft = { profileId: profile.id, title, exercises };
  }, [profile.id, title, exercises]);

  useEffect(() => {
    if (!pendingCoworkSession || lastConsumedCoworkRef.current === pendingCoworkSession) {
      return;
    }
    lastConsumedCoworkRef.current = pendingCoworkSession;
    const stamp = Date.now();
    const mapped: ExerciseBlock[] = pendingCoworkSession.exercises.map((ex, idx) => {
      const numericReps = Number.parseInt(ex.reps, 10);
      const reps = Number.isFinite(numericReps) && numericReps > 0 ? numericReps : 10;
      const setCount = Math.max(1, ex.sets || 1);
      return {
        id: `ex-cowork-${stamp}-${idx}`,
        name: ex.name,
        muscleGroups: ex.muscleGroups,
        sets: Array.from({ length: setCount }, (_, sIdx) => ({
          id: `s-cowork-${stamp}-${idx}-${sIdx}`,
          setNumber: sIdx + 1,
          kg: 20,
          reps,
          completed: false,
          prevLabel: ex.reps,
        })),
      };
    });
    setTitle(pendingCoworkSession.focus);
    setExercises(mapped);
    onConsumeCoworkSession?.();
  }, [pendingCoworkSession, onConsumeCoworkSession]);

  // Readiness Check (Sarvam Prism)
  const [readinessOpen, setReadinessOpen] = useState(false);
  const [readinessLoading, setReadinessLoading] = useState(false);
  const [readinessResult, setReadinessResult] = useState<ReadinessResponse | null>(null);

  // Voice Logger (Saaras -> Sarvam 105B)
  const [voicePhase, setVoicePhase] = useState<
    'idle' | 'recording' | 'transcribing' | 'parsing' | 'error'
  >('idle');
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const stopTimeoutRef = useRef<number | null>(null);

  // Document AI Trainer Split Importer
  const [splitModalOpen, setSplitModalOpen] = useState(false);
  const [splitLoading, setSplitLoading] = useState(false);
  const [splitResult, setSplitResult] = useState<ImportSplitResponse | null>(null);
  const [splitError, setSplitError] = useState<string | null>(null);
  const splitFileInputRef = useRef<HTMLInputElement | null>(null);

  // Local Photo + Partner Tag + Human Note + Sarvam Dictate
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [partnerTag, setPartnerTag] = useState('');
  const [humanNote, setHumanNote] = useState('');
  const [dictateLoading, setDictateLoading] = useState(false);
  const [dictateStatus, setDictateStatus] = useState<string | null>(null);
  const [showAddExercise, setShowAddExercise] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (stopTimeoutRef.current !== null) {
        window.clearTimeout(stopTimeoutRef.current);
        stopTimeoutRef.current = null;
      }
      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.onstop = null;
        if (mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
        }
        mediaRecorderRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const completedSetsCount = useMemo(
    () =>
      exercises.reduce(
        (sum, ex) => sum + ex.sets.filter((setEntry) => setEntry.completed).length,
        0,
      ),
    [exercises],
  );

  const handleRunReadiness = async (preset: Omit<ReadinessRequest, 'sessionsThisWeek'>) => {
    setReadinessLoading(true);
    try {
      const res = await fetchReadiness({
        ...preset,
        sessionsThisWeek: Math.min(7, checkpoints.length),
      });
      setReadinessResult(res);
    } finally {
      setReadinessLoading(false);
    }
  };

  const applyParsedDrafts = (drafts: ParsedExerciseDraft[], latencyMs: number, hint: string) => {
    const built = buildExercisesFromDrafts(drafts);
    setExercises((prev) => [...prev, ...built]);
    setVoicePhase('idle');
    setVoiceMessage(`Added ${built.length} exercises (${latencyMs}ms). ${hint}`);
    void triggerHaptic('light');
  };

  const handleSampleVoiceClip = async (clip: (typeof SAMPLE_VOICE_CLIPS)[number]) => {
    setVoicePhase('parsing');
    setVoiceMessage(`Parsing "${clip.label}" with Sarvam 105B...`);
    try {
      const parsed = await parseWorkoutTranscript({
        transcript: clip.transcript,
        languageHint: activeLanguage,
        existingExercises: exercises.map((e) => e.name),
      });
      applyParsedDrafts(parsed.exercises, parsed.latencyMs, parsed.relativeMilestoneHint);
    } catch {
      setVoicePhase('error');
      setVoiceMessage('Could not parse that sample cleanly. You can keep logging manually below.');
    }
  };

  const handleToggleRecording = async () => {
    if (voicePhase === 'recording') {
      mediaRecorderRef.current?.stop();
      if (stopTimeoutRef.current) {
        window.clearTimeout(stopTimeoutRef.current);
        stopTimeoutRef.current = null;
      }
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setVoicePhase('error');
      setVoiceMessage('Microphone unavailable in this browser. Tap a Sample Voice chip below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        if (streamRef.current === stream) {
          streamRef.current = null;
        }
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setVoicePhase('transcribing');
        setVoiceMessage('Listening with Sarvam Saaras...');
        try {
          const tx = await transcribeAudio({
            audioBlob,
            languageCode: activeLanguage,
          });
          setVoicePhase('parsing');
          setVoiceMessage(`Heard: "${tx.transcript}" · Structuring sets...`);
          const parsed = await parseWorkoutTranscript({
            transcript: tx.transcript,
            languageHint: activeLanguage,
            existingExercises: exercises.map((e) => e.name),
          });
          applyParsedDrafts(parsed.exercises, parsed.latencyMs, parsed.relativeMilestoneHint);
        } catch {
          setVoicePhase('error');
          setVoiceMessage('Could not catch that cleanly. Edit manually or try a sample clip.');
        }
      };

      recorder.start();
      setVoicePhase('recording');
      setVoiceMessage('Listening (up to 30s)... Speak sets naturally, then tap Stop.');
      stopTimeoutRef.current = window.setTimeout(() => {
        if (recorder.state === 'recording') {
          recorder.stop();
        }
      }, 30_000);
    } catch {
      setVoicePhase('error');
      setVoiceMessage('Microphone permission declined. Tap a Sample Voice chip to try hands-free parsing.');
    }
  };

  const handleImportSampleSplit = async () => {
    setSplitLoading(true);
    setSplitError(null);
    try {
      const res = await importTrainerSplit({
        sampleId: 'sample-trainer-split',
        languageCode: activeLanguage,
      });
      setSplitResult(res);
    } catch {
      setSplitError('Could not read trainer sheet right now.');
    } finally {
      setSplitLoading(false);
    }
  };

  const handleImportSplitUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setSplitLoading(true);
    setSplitError(null);
    try {
      const compressed = await compressImageIfNeeded(file, 3_500_000);
      const res = await importTrainerSplit({
        imageFile: compressed,
        languageCode: activeLanguage,
      });
      setSplitResult(res);
    } catch {
      setSplitError('Could not process that image. Try a clearer photo or sample chart.');
    } finally {
      setSplitLoading(false);
    }
  };

  const handleDictateNote = async (useSamplePreset: boolean) => {
    if (dictateLoading) return;
    setDictateLoading(true);
    setDictateStatus(null);
    try {
      const rawText = useSamplePreset
        ? SAMPLE_SPOKEN_REFLECTION
        : humanNote.trim() || SAMPLE_SPOKEN_REFLECTION;
      const res = await dictateGymNote({
        rawText,
        languageCode: activeLanguage,
      });
      setHumanNote(res.cleanNote.slice(0, 140));
      setDictateStatus(`Polished with Sarvam Dictate · ${res.latencyMs}ms`);
      void triggerHaptic('light');
    } catch {
      setDictateStatus('Could not polish note right now. You can edit directly.');
    } finally {
      setDictateLoading(false);
    }
  };

  const handleLoadSplitDay = (day: ImportSplitResponse['days'][number]) => {
    const stamp = Date.now();
    const mapped: ExerciseBlock[] = day.exercises.map((ex, idx) => {
      const numericReps = Number.parseInt(ex.targetReps, 10);
      const reps = Number.isFinite(numericReps) && numericReps > 0 ? numericReps : 10;
      return {
        id: `ex-split-${stamp}-${idx}`,
        name: ex.name,
        muscleGroups: ex.muscleGroups,
        sets: Array.from({ length: ex.targetSets }, (_, sIdx) => ({
          id: `s-split-${stamp}-${idx}-${sIdx}`,
          setNumber: sIdx + 1,
          kg: 20,
          reps,
          completed: false,
          prevLabel: ex.targetReps,
        })),
      };
    });
    setTitle(day.dayLabel);
    setExercises(mapped);
    setSplitModalOpen(false);
  };

  const updateSetField = (
    exId: string,
    setId: string,
    field: 'kg' | 'reps',
    rawValue: string,
  ) => {
    const parsed = field === 'kg' ? Number.parseFloat(rawValue) : Number.parseInt(rawValue, 10);
    const safeVal = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id !== exId
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s) => (s.id === setId ? { ...s, [field]: safeVal } : s)),
            },
      ),
    );
  };

  const toggleSetCompleted = (exId: string, setId: string) => {
    void triggerHaptic('light');
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id !== exId
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s) => (s.id === setId ? { ...s, completed: !s.completed } : s)),
            },
      ),
    );
  };

  const addSetToExercise = (exId: string) => {
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== exId) return ex;
        const last = ex.sets[ex.sets.length - 1];
        const nextNum = ex.sets.length + 1;
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              id: `s-${Date.now()}-${nextNum}`,
              setNumber: nextNum,
              kg: last?.kg ?? 20,
              reps: last?.reps ?? 10,
              completed: false,
              prevLabel: last ? `${last.kg} x ${last.reps}` : '-',
            },
          ],
        };
      }),
    );
  };

  const addQuickExercise = (preset: (typeof QUICK_ADD_EXERCISES)[number]) => {
    const stamp = Date.now();
    setExercises((prev) => [
      ...prev,
      {
        id: `ex-quick-${stamp}`,
        name: preset.name,
        muscleGroups: preset.muscleGroups,
        sets: [
          {
            id: `s-quick-${stamp}-1`,
            setNumber: 1,
            kg: preset.defaultKg,
            reps: preset.defaultReps,
            completed: false,
            prevLabel: '-',
          },
          {
            id: `s-quick-${stamp}-2`,
            setNumber: 2,
            kg: preset.defaultKg,
            reps: preset.defaultReps,
            completed: false,
            prevLabel: '-',
          },
        ],
      },
    ]);
    setShowAddExercise(false);
  };

  const removeExercise = (exId: string) => {
    setExercises((prev) => prev.filter((ex) => ex.id !== exId));
  };

  const handlePhotoChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoError(null);

    if (file.size > 5 * 1024 * 1024) {
      setPhotoError('Please choose a photo under 5 MB.');
      event.target.value = '';
      return;
    }

    try {
      const headerBuffer = await file.slice(0, 12).arrayBuffer();
      const headerBytes = new Uint8Array(headerBuffer);
      if (!validateMagicBytes(headerBytes, 'image')) {
        setPhotoError('Unsupported image format. Please choose a JPEG, PNG, or WebP photo.');
        event.target.value = '';
        return;
      }
    } catch {
      setPhotoError('Could not read that photo file. Please try another image.');
      event.target.value = '';
      return;
    }

    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFinish = async () => {
    if (finishing || exercises.length === 0) return;
    setFinishing(true);
    try {
      const nextNumber = checkpoints.length + 1;
      const normalizedExercises = exercises.map((ex) => ({
        ...ex,
        sets:
          completedSetsCount === 0
            ? ex.sets.map((s, idx) => (idx === 0 ? { ...s, completed: true } : s))
            : ex.sets,
      }));
      const muscleIntensity = aggregateMuscleIntensity(normalizedExercises);
      const workedMuscles = (Object.keys(muscleIntensity) as MuscleGroup[]).filter(
        (m) => muscleIntensity[m] > 0,
      );

      const currentVolume = normalizedExercises.reduce(
        (acc, ex) =>
          acc +
          ex.sets
            .filter((s) => s.completed)
            .reduce((setSum, s) => setSum + Math.max(1, s.kg) * s.reps, 0),
        0,
      );
      const prevCheckpoint = checkpoints[checkpoints.length - 1];
      const prevVolume = prevCheckpoint
        ? prevCheckpoint.exercises.reduce(
            (acc, ex) =>
              acc +
              ex.sets
                .filter((s) => s.completed)
                .reduce((setSum, s) => setSum + Math.max(1, s.kg) * s.reps, 0),
            0,
          )
        : undefined;

      const relativeMilestone = computeRelativeMilestone(
        nextNumber,
        workedMuscles,
        currentVolume,
        prevVolume ?? 0,
      );

      // Detect highest weight exercise as optional private PR highlight
      let topSet = { name: '', kg: 0, reps: 0 };
      for (const ex of normalizedExercises) {
        for (const s of ex.sets) {
          if (s.completed && s.kg > topSet.kg) {
            topSet = { name: ex.name, kg: s.kg, reps: s.reps };
          }
        }
      }

      const cleanedPartner = partnerTag.trim().replace(/^@+/, '');
      const cp: WorkoutCheckpoint = {
        id: `cp-${Date.now()}`,
        checkpointNumber: nextNumber,
        dateISO: new Date().toISOString().slice(0, 10),
        title: title.trim() || defaultTitle,
        exercises: normalizedExercises,
        muscleIntensity,
        relativeMilestone,
        prHighlight: topSet.kg > 0 ? `${topSet.name} ${topSet.kg}kg x ${topSet.reps}` : undefined,
        partnerTag: cleanedPartner ? `@${cleanedPartner}` : undefined,
        eventPrepId: tagEventPrep ? profile.activeEventPrep?.id : undefined,
        eventPrepLabel: tagEventPrep ? profile.activeEventPrep?.name : undefined,
        humanNote: humanNote.trim() || undefined,
        sharedVisibility: 'private',
        createdAt: Date.now(),
      };

      await onFinishCheckpoint(cp, photoFile);
      persistedLogDraft = null;
    } finally {
      setFinishing(false);
    }
  };

  const decisionBadgeStyle = (decision: ReadinessResponse['decision']) => {
    if (decision === 'push') {
      return {
        label: 'Push',
        bg: 'var(--state-success-bg)',
        ink: 'var(--state-success-ink)',
      };
    }
    if (decision === 'go_easy') {
      return {
        label: 'Go Easy',
        bg: 'var(--state-warning-bg)',
        ink: 'var(--state-warning-ink)',
      };
    }
    return {
      label: 'Steady',
      bg: 'var(--brand-primary-soft)',
      ink: 'var(--brand-primary)',
    };
  };

  return (
    <div className="flex flex-col gap-4 px-5 pt-4 pb-8">
      {/* Header: Today's Checkpoint + Readiness Check pill */}
      <header className="flex flex-col gap-3">
        <div>
          <h1 className="font-display text-[24px] leading-tight font-bold tracking-[-0.025em] text-[var(--ink-primary)]">
            {copy.logTitle}
          </h1>
          <p className="mt-0.5 text-[12px] font-semibold text-[var(--ink-muted)]">
            {copy.logSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {onOpenVoicePartner && (
            <button
              type="button"
              onClick={onOpenVoicePartner}
              aria-label={copy.voicePartnerBtn}
              className="larch-flow-btn flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-2.5 py-2 text-center text-[12px] leading-tight font-bold text-[var(--ink-primary)]"
            >
              <MessageSquareText size={15} className="shrink-0 text-[var(--brand-primary)]" />
              <span className="min-w-0 break-words">{copy.voicePartnerShort}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setReadinessOpen((prev) => !prev)}
            aria-expanded={readinessOpen}
            className={`larch-flow-btn flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-2.5 py-2 text-center text-[12px] leading-tight font-bold text-[var(--brand-primary)] ${
              onOpenVoicePartner ? '' : 'col-span-2'
            }`}
          >
            <Activity size={15} className="shrink-0" />
            <span className="min-w-0 break-words">{copy.readinessCheckBtn}</span>
          </button>
        </div>

        {/* Workout Title Input + optional Event Prep tag */}
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={48}
            aria-label="Workout title"
            placeholder="Upper Push"
            className="min-h-[44px] flex-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 font-display text-[15px] font-bold text-[var(--ink-primary)]"
          />
          {profile.activeEventPrep && (
            <button
              type="button"
              onClick={() => setTagEventPrep((prev) => !prev)}
              aria-pressed={tagEventPrep}
              className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12px] font-bold transition-colors"
              style={{
                backgroundColor: tagEventPrep ? 'var(--brand-accent-soft)' : 'var(--bg-surface)',
                borderColor: tagEventPrep ? 'var(--brand-accent)' : 'var(--border-subtle)',
                color: tagEventPrep ? 'var(--brand-accent)' : 'var(--ink-muted)',
              }}
            >
              <Flag size={14} />
              <span>{profile.activeEventPrep.name.split(' ')[0]}</span>
            </button>
          )}
        </div>
      </header>

      {/* Expandable Readiness Check Card (Sarvam Prism) */}
      {readinessOpen && (
        <section
          aria-label="Readiness Check"
          className="flex flex-col gap-3 rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4"
        >
          <div className="flex items-center justify-between">
            <p className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
              How are we feeling today?
            </p>
            <span className="text-[11px] font-bold text-[var(--ink-muted)]">Sarvam Prism</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {READINESS_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={readinessLoading}
                onClick={() => handleRunReadiness(preset.req)}
                className="larch-flow-btn min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px] font-bold text-[var(--ink-primary)]"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div aria-live="polite">
            {readinessLoading ? (
              <p className="flex items-center gap-2 text-[13px] font-semibold text-[var(--ink-muted)]">
                <Loader2 size={14} className="animate-spin" />
                Checking readiness...
              </p>
            ) : readinessResult ? (
              <div className="flex flex-col gap-1.5 rounded-xl bg-[var(--bg-surface)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="rounded-full px-3 py-0.5 text-[12px] font-extrabold"
                    style={{
                      backgroundColor: decisionBadgeStyle(readinessResult.decision).bg,
                      color: decisionBadgeStyle(readinessResult.decision).ink,
                    }}
                  >
                    {decisionBadgeStyle(readinessResult.decision).label}
                  </span>
                  <span className="num-tabular text-[11px] font-bold text-[var(--ink-muted)]">
                    {readinessResult.latencyMs}ms · Sarvam Prism
                  </span>
                </div>
                <p className="text-[13px] font-semibold text-[var(--ink-primary)]">
                  {readinessResult.partnerNote}
                </p>
              </div>
            ) : (
              <p className="text-[12px] font-medium text-[var(--ink-muted)]">
                Tap a quick state above for a calibrated pacing cue.
              </p>
            )}
          </div>
        </section>
      )}

      {/* Hands-Free Voice Logger Card (Saaras -> Sarvam 105B) + Document AI Import */}
      <section
        aria-label="Hands-Free Voice Logger"
        className="flex flex-col gap-3 rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-[16px] leading-snug font-bold text-[var(--ink-primary)]">
              {copy.handsFreeVoiceLog}
            </h2>
            <span className="shrink-0 text-[12px] font-semibold text-[var(--ink-muted)]">
              {activeLanguage}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setSplitError(null);
              setSplitModalOpen(true);
            }}
            className="larch-flow-btn flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[12px] leading-tight font-bold text-[var(--ink-primary)]"
          >
            <FileSpreadsheet size={15} className="shrink-0" />
            <span className="break-words">{copy.importTrainerSheetBtn}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleToggleRecording}
          disabled={voicePhase === 'transcribing' || voicePhase === 'parsing'}
          className="larch-flow-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full text-[14px] font-bold"
          style={{
            backgroundColor:
              voicePhase === 'recording' ? 'var(--brand-accent)' : 'var(--brand-primary)',
            color: 'var(--brand-primary-ink)',
          }}
        >
          {voicePhase === 'recording' ? (
            <>
              <Square size={16} />
              <span>{copy.stopRecordingBtn}</span>
            </>
          ) : voicePhase === 'transcribing' || voicePhase === 'parsing' ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              <span>{copy.savingBtn}</span>
            </>
          ) : (
            <>
              <Mic size={17} />
              <span>{copy.speakYourSetsBtn}</span>
            </>
          )}
        </button>

        {/* 1-Click Judge Demo Chips */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
            {copy.quickDemoSamples}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_VOICE_CLIPS.map((clip) => (
              <button
                key={clip.id}
                type="button"
                disabled={voicePhase === 'transcribing' || voicePhase === 'parsing'}
                onClick={() => handleSampleVoiceClip(clip)}
                className="larch-flow-btn flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px] font-bold text-[var(--ink-primary)]"
              >
                <Sparkles size={13} className="text-[var(--brand-primary)]" />
                <span>Sample: {clip.label}</span>
              </button>
            ))}
          </div>
        </div>

        {voiceMessage && (
          <p
            aria-live="polite"
            className="rounded-xl px-3 py-2 text-[12px] font-semibold"
            style={{
              backgroundColor:
                voicePhase === 'error' ? 'var(--state-warning-bg)' : 'var(--brand-primary-soft)',
              color: voicePhase === 'error' ? 'var(--state-warning-ink)' : 'var(--brand-primary)',
            }}
          >
            {voiceMessage}
          </p>
        )}
      </section>

      {/* Quiet Private-Weights Honesty Strip */}
      <div className="flex items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5">
        <Lock size={15} className="shrink-0 text-[var(--ink-muted)]" />
        <p className="text-[12px] font-bold text-[var(--ink-primary)]">
          {copy.privateWeightsNote}
        </p>
      </div>

      {/* Manual Tap Set Table */}
      <section aria-label="Exercise Set Table" className="flex flex-col gap-3">
        {exercises.map((exercise) => (
          <div
            key={exercise.id}
            className="flex flex-col gap-2.5 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-3.5"
            style={{ boxShadow: 'var(--shadow-card)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate font-display text-[15px] font-bold text-[var(--ink-primary)]">
                  {exercise.name}
                </h3>
                <p className="text-[11px] font-semibold text-[var(--ink-muted)] capitalize">
                  {exercise.muscleGroups.join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => removeExercise(exercise.id)}
                aria-label={`Remove ${exercise.name}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)]"
              >
                <Trash2 size={16} />
              </button>
            </div>

            {/* Table Column Headers */}
            <div className="grid grid-cols-[32px_1fr_70px_60px_44px] items-center gap-2 px-1 text-[11px] font-bold tracking-wider text-[var(--ink-muted)] uppercase">
              <span className="text-center">SET</span>
              <span>PREV</span>
              <span className="text-center">KG</span>
              <span className="text-center">REPS</span>
              <span className="text-center">OK</span>
            </div>

            {/* Set Rows */}
            <div className="flex flex-col gap-1.5">
              {exercise.sets.map((setEntry) => (
                <div
                  key={setEntry.id}
                  className="grid min-h-[48px] grid-cols-[32px_1fr_70px_60px_44px] items-center gap-2 rounded-xl px-1 py-1 transition-colors"
                  style={{
                    backgroundColor: setEntry.completed ? 'var(--set-checked-bg)' : 'transparent',
                  }}
                >
                  <span className="num-tabular text-center text-[14px] font-bold text-[var(--ink-primary)]">
                    {setEntry.setNumber}
                  </span>
                  <span className="num-tabular truncate text-[12px] font-semibold text-[var(--ink-muted)]">
                    {setEntry.prevLabel ?? '-'}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label={`${exercise.name} set ${setEntry.setNumber} kg`}
                    value={String(setEntry.kg)}
                    onChange={(e) =>
                      updateSetField(exercise.id, setEntry.id, 'kg', e.target.value)
                    }
                    className="num-tabular h-11 w-full rounded-[10px] border border-transparent bg-[var(--bg-surface)] px-2 text-center text-[15px] font-bold text-[var(--ink-primary)]"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label={`${exercise.name} set ${setEntry.setNumber} reps`}
                    value={String(setEntry.reps)}
                    onChange={(e) =>
                      updateSetField(exercise.id, setEntry.id, 'reps', e.target.value)
                    }
                    className="num-tabular h-11 w-full rounded-[10px] border border-transparent bg-[var(--bg-surface)] px-2 text-center text-[15px] font-bold text-[var(--ink-primary)]"
                  />
                  <button
                    type="button"
                    aria-label={`Mark ${exercise.name} set ${setEntry.setNumber} complete`}
                    aria-pressed={setEntry.completed}
                    onClick={() => toggleSetCompleted(exercise.id, setEntry.id)}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border transition-colors"
                    style={{
                      backgroundColor: setEntry.completed
                        ? 'var(--brand-primary)'
                        : 'var(--bg-surface)',
                      borderColor: setEntry.completed
                        ? 'var(--brand-primary)'
                        : 'var(--border-subtle)',
                      color: setEntry.completed ? '#FFFFFF' : 'var(--ink-muted)',
                    }}
                  >
                    <Check size={18} strokeWidth={2.5} />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => addSetToExercise(exercise.id)}
              className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--bg-surface)] text-[13px] font-bold text-[var(--ink-primary)]"
            >
              <Plus size={15} />
              <span>Add Set</span>
            </button>
          </div>
        ))}

        {/* + Add Exercise Quick-Add */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setShowAddExercise((prev) => !prev)}
            className="larch-flow-btn flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[14px] font-bold text-[var(--ink-primary)]"
          >
            <Plus size={16} />
            <span>{copy.addExerciseBtn}</span>
          </button>

          {showAddExercise && (
            <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
              {QUICK_ADD_EXERCISES.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => addQuickExercise(preset)}
                  className="min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 text-[12px] font-bold text-[var(--ink-primary)]"
                >
                  + {preset.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Optional Local Photo Checkpoint & Partner Tag Card */}
      <section
        aria-label="Local Progress Photo and Partner Tag"
        className="flex flex-col gap-3 rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
              {copy.postWorkoutReflection}
            </p>
            <p className="mt-0.5 text-[12px] font-semibold text-[var(--brand-primary)]">
              {copy.onDevicePhotosNote}
            </p>
          </div>
          <input
            ref={photoInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handlePhotoChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            className="larch-flow-btn flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-[12px] font-bold text-[var(--ink-primary)]"
          >
            <Camera size={15} />
            <span>{photoPreviewUrl ? 'Change' : 'Choose'}</span>
          </button>
        </div>

        {photoError && (
          <p
            aria-live="polite"
            className="rounded-xl bg-[var(--state-warning-bg)] px-3 py-2 text-[12px] font-bold text-[var(--state-warning-ink)]"
          >
            {photoError}
          </p>
        )}

        {photoPreviewUrl && (
          <div className="flex items-center gap-3 rounded-2xl bg-[var(--bg-surface)] p-2.5">
            <img
              src={photoPreviewUrl}
              alt="Local progress preview"
              className="h-14 w-14 rounded-xl object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-bold text-[var(--ink-primary)]">
                {photoFile?.name ?? 'Local photo attached'}
              </p>
              <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
                Saved to on-device IndexedDB vault only
              </p>
            </div>
            <button
              type="button"
              aria-label="Remove local photo"
              onClick={() => {
                setPhotoFile(null);
                setPhotoPreviewUrl(null);
                setPhotoError(null);
              }}
              className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--ink-muted)]"
            >
              <Trash2 size={16} />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2.5">
          <label className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3">
            <UserPlus size={15} className="shrink-0 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={partnerTag}
              onChange={(e) => setPartnerTag(e.target.value)}
              maxLength={30}
              placeholder="with @Partner (optional)"
              aria-label="Training partner tag"
              className="min-h-[44px] w-full bg-transparent text-[13px] font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
            />
          </label>

          <div className="flex flex-col gap-2">
            <input
              type="text"
              value={humanNote}
              onChange={(e) => setHumanNote(e.target.value)}
              maxLength={140}
              placeholder="One-line note for future you (optional)"
              aria-label="Workout note"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-[13px] font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={dictateLoading}
                onClick={() => void handleDictateNote(false)}
                className="larch-flow-btn flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--brand-primary-soft)] px-3.5 text-[12px] font-bold text-[var(--brand-primary)]"
              >
                {dictateLoading ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Wand2 size={14} />
                )}
                <span>{copy.cleanWithDictateBtn}</span>
              </button>
              <button
                type="button"
                disabled={dictateLoading}
                onClick={() => void handleDictateNote(true)}
                className="larch-flow-btn flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px] font-bold text-[var(--ink-muted)]"
              >
                <Sparkles size={13} className="text-[var(--brand-primary)]" />
                <span>Try Spoken Reflection</span>
              </button>
            </div>
            {dictateStatus && (
              <p
                aria-live="polite"
                className="text-[11px] font-semibold text-[var(--brand-primary)]"
              >
                {dictateStatus}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Sticky Finish CTA */}
      <button
        type="button"
        disabled={finishing || exercises.length === 0}
        onClick={handleFinish}
        className="larch-flow-btn flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-bold"
        style={{
          backgroundColor: 'var(--brand-primary)',
          color: 'var(--brand-primary-ink)',
        }}
      >
        {finishing ? <Loader2 size={18} className="animate-spin" /> : <Check size={19} />}
        <span>{finishing ? copy.savingBtn : copy.finishCheckpointBtn}</span>
      </button>

      {/* Document AI Trainer Split Importer Sheet */}
      {splitModalOpen && (
        <ModalShell
          title={copy.importTrainerSheetBtn}
          subtitle="Powered by Sarvam Document AI (sarvam-vision-v1)"
          onClose={() => setSplitModalOpen(false)}
          variant="sheet"
        >
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-2.5">
              <input
                ref={splitFileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImportSplitUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={splitLoading}
                onClick={() => splitFileInputRef.current?.click()}
                className="larch-flow-btn flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[14px] font-bold text-[var(--ink-primary)]"
              >
                <Camera size={17} />
                <span>Upload / Snap Trainer Sheet</span>
              </button>

              <button
                type="button"
                disabled={splitLoading}
                onClick={handleImportSampleSplit}
                className="larch-flow-btn flex min-h-[48px] items-center justify-center gap-2 rounded-full text-[14px] font-bold"
                style={{
                  backgroundColor: 'var(--brand-primary)',
                  color: 'var(--brand-primary-ink)',
                }}
              >
                {splitLoading ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : (
                  <FileSpreadsheet size={17} />
                )}
                <span>{splitLoading ? 'Reading Trainer Chart...' : 'Try Sample Trainer Chart'}</span>
              </button>
            </div>

            {splitError && (
              <p className="rounded-xl bg-[var(--state-danger-bg)] px-3 py-2 text-[13px] font-bold text-[var(--state-danger-ink)]">
                {splitError}
              </p>
            )}

            {splitResult && (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
                    {splitResult.splitTitle}
                  </h3>
                  <span className="num-tabular text-[11px] font-bold text-[var(--ink-muted)]">
                    {splitResult.latencyMs}ms
                  </span>
                </div>
                <p className="text-[12px] font-semibold text-[var(--ink-muted)]">
                  Pick a day to load directly into today&apos;s set table:
                </p>

                {splitResult.days.map((day) => (
                  <div
                    key={day.dayLabel}
                    className="flex flex-col gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-3.5"
                  >
                    <p className="font-display text-[14px] font-bold text-[var(--ink-primary)]">
                      {day.dayLabel}
                    </p>
                    <ul className="flex flex-col gap-1 text-[12px] font-semibold text-[var(--ink-muted)]">
                      {day.exercises.map((ex) => (
                        <li key={ex.name}>
                          {ex.name} · {ex.targetSets} sets x {ex.targetReps}
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={() => handleLoadSplitDay(day)}
                      className="larch-flow-btn mt-1 min-h-[44px] w-full rounded-full bg-[var(--brand-primary-soft)] text-[13px] font-bold text-[var(--brand-primary)]"
                    >
                      Load {day.dayLabel.split('·')[0].trim()} into Today&apos;s Log
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </ModalShell>
      )}
    </div>
  );
};
