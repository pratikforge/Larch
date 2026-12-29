import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Disc,
  FileSpreadsheet,
  Link2,
  Loader2,
  Maximize2,
  MessageSquareText,
  Mic,
  Minimize2,
  Minus,
  Plus,
  Repeat2,
  Search,
  Send,
  Square,
  Trash2,
  Undo2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  ALL_MUSCLE_GROUPS,
  type CatalogExercise,
  type CoworkPlannedSession,
  type ExerciseBlock,
  type ImportSplitResponse,
  type MuscleGroup,
  type ParsedExerciseDraft,
  type SetEntry,
  type SetTag,
  type TrackingMode,
  type UserProfile,
  type WorkoutCheckpoint,
  type WorkoutLayoutMode,
  type WorkoutRoutine,
} from '../../contracts/types';
import { getCopy, normalizeLanguageCode } from '../../lib/i18n';
import {
  createVoiceCaptureSession,
  type VoiceCaptureResult,
  type VoiceCaptureSession,
} from '../../lib/audioEncoder';
import { triggerHaptic } from '../../lib/nativeBridge';
import {
  DEFAULT_EQUIPMENT_PROFILE,
  calculateBarbellPlates,
  computeExerciseHistoryStats,
  estimateEpley1RM,
} from '../../lib/proLifter';
import { validateMagicBytes } from '../../lib/sanitizer';
import {
  dictateGymNote,
  importTrainerSplit,
  parseWorkoutTranscript,
  transcribeAudio,
} from '../../lib/sarvamClient';
import { SAMPLE_VOICE_CLIPS, SEED_CLUB_PROFILES } from '../../lib/seedData';
import {
  aggregateMuscleIntensity,
  computeRelativeMilestone,
  createEmptyMuscleMap,
  mergeLiveSpeechResults,
  mergeParsedDraftsIntoExercises,
} from '../../lib/workoutLogic';
import { ModalShell } from '../common/ModalShell';
import { FlowButton } from '../fcore';
import { MuscleHeatmap } from '../common/MuscleHeatmap';
import { ExerciseLibraryModal } from './ExerciseLibraryModal';
import { PlateCalculatorSheet, type LoadCalculatorMode } from './PlateCalculatorSheet';

export interface LogTabProps {
  profile: UserProfile;
  checkpoints: WorkoutCheckpoint[];
  routines?: WorkoutRoutine[];
  customExercises?: CatalogExercise[];
  onSaveCustomExercise?: (ex: CatalogExercise) => Promise<void>;
  onFinishCheckpoint: (cp: WorkoutCheckpoint, photoFile?: File | null) => Promise<void>;
  onOpenVoicePartner?: () => void;
  pendingCoworkSession?: CoworkPlannedSession | null;
  onConsumeCoworkSession?: () => void;
  pendingRoutine?: WorkoutRoutine | null;
  onConsumeRoutine?: () => void;
  openSplitImportOnMount?: boolean;
  onConsumeOpenSplitImport?: () => void;
}

const LAYOUT_MODES: Array<{ id: WorkoutLayoutMode; label: string }> = [
  { id: 'cards', label: 'Cards' },
  { id: 'list', label: 'List' },
  { id: 'compact', label: 'Compact' },
  { id: 'focus', label: 'Focus' },
];

const VOICE_BAR_SHAPES = [0.45, 0.72, 0.92, 0.65, 1, 0.8, 0.95, 0.6, 0.85, 0.68, 0.45] as const;

const SET_TAG_CYCLE: readonly SetTag[] = ['normal', 'warmup', 'drop', 'failure'] as const;

const RIR_CHOICES: Array<{ value: number | undefined; label: string }> = [
  { value: 0, label: '0 Fail' },
  { value: 1, label: '1' },
  { value: 2, label: '2' },
  { value: 3, label: '3' },
  { value: 4, label: '4+ Easy' },
  { value: undefined, label: 'Clear' },
];

const BARBELL_EQUIPMENTS = new Set(['barbell', 'ez bar', 'smith machine']);

export function isMobileVoiceBrowser(
  userAgent?: string,
  maxTouchPoints?: number,
): boolean {
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const touchPoints =
    maxTouchPoints ?? (typeof navigator !== 'undefined' ? (navigator.maxTouchPoints ?? 0) : 0);
  if (/Android|iPhone|iPad|iPod/i.test(ua)) {
    return true;
  }
  // iPadOS 13+ Safari reports a Macintosh user agent alongside multi-touch capability
  if (/Macintosh/i.test(ua) && touchPoints > 1) {
    return true;
  }
  // Respect User-Agent Client Hints mobile flag when UA was not explicitly overridden
  if (
    userAgent === undefined &&
    typeof navigator !== 'undefined' &&
    Boolean((navigator as unknown as { userAgentData?: { mobile?: boolean } }).userAgentData?.mobile)
  ) {
    return true;
  }
  return false;
}

function isBarbellEquipment(equipment?: string): boolean {
  if (!equipment) return false;
  return BARBELL_EQUIPMENTS.has(equipment.trim().toLowerCase());
}

function getNextSetTag(current?: SetTag): SetTag {
  const idx = SET_TAG_CYCLE.indexOf(current ?? 'normal');
  return SET_TAG_CYCLE[(idx + 1) % SET_TAG_CYCLE.length];
}

function getSetBadgeDisplay(
  setEntry: SetEntry,
  workingIndex: number,
): { text: string; ariaTag: string; bg: string; ink: string } {
  const tag = setEntry.setType ?? 'normal';
  if (tag === 'warmup') {
    return {
      text: 'W',
      ariaTag: 'Warm-up set',
      bg: 'var(--state-warning-bg)',
      ink: 'var(--state-warning-ink)',
    };
  }
  if (tag === 'drop') {
    return {
      text: 'D',
      ariaTag: 'Drop set',
      bg: 'var(--brand-accent-soft)',
      ink: 'var(--brand-accent)',
    };
  }
  if (tag === 'failure') {
    return {
      text: 'F',
      ariaTag: 'Failure set',
      bg: 'var(--state-danger-bg)',
      ink: 'var(--state-danger-ink)',
    };
  }
  return {
    text: String(workingIndex),
    ariaTag: `Working set ${workingIndex}`,
    bg: 'var(--bg-surface)',
    ink: 'var(--ink-primary)',
  };
}

function createDefaultExercises(): ExerciseBlock[] {
  return [
    {
      id: 'ex-init-1',
      name: 'Incline Dumbbell Press',
      muscleGroups: ['chest', 'shoulders', 'triceps'],
      equipment: 'Dumbbell',
      trackingMode: 'weighted',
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
      equipment: 'Cable',
      trackingMode: 'weighted',
      sets: [
        { id: 's-4', setNumber: 1, kg: 55, reps: 8, completed: false, prevLabel: '52.5 x 8' },
        { id: 's-5', setNumber: 2, kg: 55, reps: 8, completed: false, prevLabel: '52.5 x 8' },
      ],
    },
  ];
}

function renumberSets(sets: SetEntry[]): SetEntry[] {
  return sets.map((s, idx) => ({ ...s, setNumber: idx + 1 }));
}

function parseNudgeBumpKg(nudge?: string): number | null {
  if (!nudge) return null;
  const match = nudge.match(/\+(\d+(?:\.\d+)?)\s*kg/i);
  if (!match) return null;
  const val = Number.parseFloat(match[1]);
  return Number.isFinite(val) && val > 0 ? val : null;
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

interface DeletedSetUndoState {
  exerciseId: string;
  exerciseName: string;
  index: number;
  setEntry: SetEntry;
}

const WEEKDAY_SHORT_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

function buildCurrentWeekStrip(): Array<{ idx: number; label: string; dayNum: number; isToday: boolean }> {
  const now = new Date();
  const jsDay = now.getDay();
  const todayIdx = jsDay === 0 ? 6 : jsDay - 1;
  const monday = new Date(now);
  monday.setDate(now.getDate() - todayIdx);
  return WEEKDAY_SHORT_LABELS.map((label, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    return {
      idx,
      label,
      dayNum: d.getDate(),
      isToday: idx === todayIdx,
    };
  });
}

export const LogTab: React.FC<LogTabProps> = ({
  profile,
  checkpoints,
  routines = [],
  customExercises = [],
  onSaveCustomExercise,
  onFinishCheckpoint,
  onOpenVoicePartner,
  pendingCoworkSession,
  onConsumeCoworkSession,
  pendingRoutine,
  onConsumeRoutine,
  openSplitImportOnMount,
  onConsumeOpenSplitImport,
}) => {
  const activeLanguage = normalizeLanguageCode(profile.voiceLanguage);
  const copy = getCopy(activeLanguage);
  const defaultTitle = profile.activeEventPrep ? 'HYROX Strength' : 'Upper Push';
  const [title, setTitle] = useState(() =>
    persistedLogDraft && persistedLogDraft.profileId === profile.id
      ? persistedLogDraft.title
      : defaultTitle,
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('custom');
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const templateMenuRef = useRef<HTMLDivElement | null>(null);
  const [dismissedNudges, setDismissedNudges] = useState<Record<string, boolean>>({});
  const [manuallyExpandedIds, setManuallyExpandedIds] = useState<Record<string, boolean>>({});
  const [voicePanelOpen, setVoicePanelOpen] = useState(false);
  const [assistantPlusOpen, setAssistantPlusOpen] = useState(false);
  const [partnerSuggestionsOpen, setPartnerSuggestionsOpen] = useState(false);
  const weekStrip = useMemo(() => buildCurrentWeekStrip(), []);
  const [exercises, setExercises] = useState<ExerciseBlock[]>(() =>
    persistedLogDraft && persistedLogDraft.profileId === profile.id
      ? persistedLogDraft.exercises
      : createDefaultExercises(),
  );

  // Pro Logger UI state
  const [layoutMode, setLayoutMode] = useState<WorkoutLayoutMode>(
    profile.workoutLayout ?? 'cards',
  );
  const [focusedExIdx, setFocusedExIdx] = useState(0);
  const pendingFocusExerciseIdRef = useRef<string | null>(null);
  const [sessionMusclePopoverOpen, setSessionMusclePopoverOpen] = useState(false);
  const [libraryModalState, setLibraryModalState] = useState<
    | null
    | { mode: 'add' }
    | { mode: 'swap'; exerciseId: string; sourceName: string; primaryMuscle: MuscleGroup }
  >(null);
  const [plateSheetState, setPlateSheetState] = useState<null | {
    exerciseId: string;
    setId: string;
    initialKg: number;
    barWeightKg: number;
    initialMode: LoadCalculatorMode;
  }>(null);
  const [activeRirPicker, setActiveRirPicker] = useState<{ exId: string; setId: string } | null>(
    null,
  );
  const [deletedSetUndo, setDeletedSetUndo] = useState<DeletedSetUndoState | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const exerciseCardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const lastConsumedCoworkRef = useRef<CoworkPlannedSession | null>(null);
  const lastConsumedRoutineRef = useRef<WorkoutRoutine | null>(null);

  const equipmentProfile = profile.equipmentProfile ?? DEFAULT_EQUIPMENT_PROFILE;
  const showRirColumn = profile.showRirColumn !== false;
  const showPlateMath = profile.showPlateMath !== false;

  useEffect(() => {
    persistedLogDraft = { profileId: profile.id, title, exercises };
  }, [profile.id, title, exercises]);

  useEffect(() => {
    const targetId = pendingFocusExerciseIdRef.current;
    if (!targetId) return;
    const idx = exercises.findIndex((ex) => ex.id === targetId);
    if (idx >= 0) {
      pendingFocusExerciseIdRef.current = null;
      setFocusedExIdx(idx);
    }
  }, [exercises]);

  useEffect(() => {
    if (focusedExIdx >= exercises.length && exercises.length > 0) {
      setFocusedExIdx(exercises.length - 1);
    }
  }, [exercises.length, focusedExIdx]);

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
      const hist = computeExerciseHistoryStats(checkpoints, ex.name, reps);
      return {
        id: `ex-cowork-${stamp}-${idx}`,
        name: ex.name,
        muscleGroups: ex.muscleGroups,
        trackingMode: 'weighted',
        sets: Array.from({ length: setCount }, (_, sIdx) => {
          const prevSet = hist.lastWorkingSets[sIdx] ?? hist.lastWorkingSets[0];
          return {
            id: `s-cowork-${stamp}-${idx}-${sIdx}`,
            setNumber: sIdx + 1,
            kg: prevSet?.kg ?? 20,
            reps: prevSet?.reps ?? reps,
            completed: false,
            prevLabel: prevSet ? `${prevSet.kg} x ${prevSet.reps}` : ex.reps,
          };
        }),
      };
    });
    setTitle(pendingCoworkSession.focus);
    lastTouchedExerciseIdRef.current = undefined;
    setVoiceConfirmation(null);
    setDeletedSetUndo(null);
    setExercises(mapped);
    setFocusedExIdx(0);
    onConsumeCoworkSession?.();
  }, [pendingCoworkSession, onConsumeCoworkSession, checkpoints]);

  const applyRoutineTemplate = (routine: WorkoutRoutine) => {
    const stamp = Date.now();
    const mapped: ExerciseBlock[] = routine.exercises.map((ex, idx) => {
      const numericReps = Number.parseInt(ex.targetReps, 10);
      const reps = Number.isFinite(numericReps) && numericReps > 0 ? numericReps : 10;
      const setCount = Math.max(1, ex.targetSets || 3);
      const hist = computeExerciseHistoryStats(checkpoints, ex.name, reps);
      const mode: TrackingMode = ex.trackingMode ?? 'weighted';

      return {
        id: `ex-routine-${stamp}-${idx}`,
        name: ex.name,
        muscleGroups: ex.muscleGroups,
        equipment: ex.equipment,
        trackingMode: mode,
        supersetGroup: ex.supersetGroup,
        sets: Array.from({ length: setCount }, (_, sIdx) => {
          const prevSet = hist.lastWorkingSets[sIdx] ?? hist.lastWorkingSets[0];
          const defaultKg = mode === 'bodyweight' ? 0 : (prevSet?.kg ?? 20);
          const defaultReps = prevSet?.reps ?? reps;
          const prevLabel = prevSet
            ? prevSet.kg > 0
              ? `${prevSet.kg} x ${prevSet.reps}`
              : `${prevSet.reps} reps`
            : ex.targetReps;
          return {
            id: `s-routine-${stamp}-${idx}-${sIdx}`,
            setNumber: sIdx + 1,
            kg: defaultKg,
            reps: defaultReps,
            completed: false,
            prevLabel,
            durationSec: mode === 'timed' ? defaultReps : undefined,
            distanceMeters: mode === 'distance' ? defaultReps : undefined,
          };
        }),
      };
    });
    setTitle(routine.name);
    setSelectedTemplateId(routine.id);
    lastTouchedExerciseIdRef.current = undefined;
    setVoiceConfirmation(null);
    setDeletedSetUndo(null);
    setExercises(mapped);
    setFocusedExIdx(0);
    void triggerHaptic('light');
  };

  useEffect(() => {
    if (!pendingRoutine || lastConsumedRoutineRef.current === pendingRoutine) {
      return;
    }
    lastConsumedRoutineRef.current = pendingRoutine;
    applyRoutineTemplate(pendingRoutine);
    onConsumeRoutine?.();
  }, [pendingRoutine, onConsumeRoutine, checkpoints]);

  useEffect(() => {
    if (openSplitImportOnMount) {
      setSplitError(null);
      setSplitModalOpen(true);
      onConsumeOpenSplitImport?.();
    }
  }, [openSplitImportOnMount, onConsumeOpenSplitImport]);

  useEffect(() => {
    if (!templateMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (templateMenuRef.current && !templateMenuRef.current.contains(event.target as Node)) {
        setTemplateMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setTemplateMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [templateMenuOpen]);

  // Voice Logger (Saaras v4 -> Sarvam 105B)
  const [voicePhase, setVoicePhase] = useState<
    'idle' | 'recording' | 'transcribing' | 'parsing' | 'error'
  >('idle');
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);
  const [voiceHeardTranscript, setVoiceHeardTranscript] = useState<string | null>(null);
  const [voiceLiveTranscript, setVoiceLiveTranscript] = useState<string>('');
  const [voiceTextDraft, setVoiceTextDraft] = useState('');
  const [voiceConfirmation, setVoiceConfirmation] = useState<{
    previousExercises: ExerciseBlock[];
    previousLastTouchedId?: string;
    exerciseIds: string[];
    summary: string;
    heardTranscript?: string;
    latencyMs: number;
  } | null>(null);
  const exercisesRef = useRef(exercises);
  exercisesRef.current = exercises;
  const lastTouchedExerciseIdRef = useRef<string | undefined>(undefined);
  const voiceSessionRef = useRef<VoiceCaptureSession | null>(null);
  const speechPreviewRef = useRef<{ stop: () => void; abort: () => void } | null>(null);
  const liveTranscriptRef = useRef<string>('');
  const voiceElapsedRef = useRef<HTMLSpanElement | null>(null);
  const voiceBarRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const isMountedRef = useRef(true);
  const voicePanelOpenRef = useRef(voicePanelOpen);
  voicePanelOpenRef.current = voicePanelOpen;
  const recordingStartingRef = useRef(false);
  const sampleClipInFlightRef = useRef(false);
  const sampleSplitInFlightRef = useRef(false);

  const updateVoiceElapsedText = (sec: number) => {
    if (voiceElapsedRef.current) {
      voiceElapsedRef.current.textContent = `0:${String(Math.max(0, sec)).padStart(2, '0')}`;
    }
  };

  const stopLiveSpeechPreview = () => {
    const rec = speechPreviewRef.current;
    speechPreviewRef.current = null;
    if (!rec) return;
    try {
      rec.stop();
    } catch {
      try {
        rec.abort();
      } catch {
        // Ignore teardown errors
      }
    }
  };

  const startLiveSpeechPreview = (langCode: string) => {
    stopLiveSpeechPreview();
    if (typeof window === 'undefined' || isMobileVoiceBrowser()) return;
    type SpeechRecEvent = {
      results: ArrayLike<{ 0?: { transcript?: string }; isFinal?: boolean }>;
    };
    type SpeechRecInstance = {
      lang: string;
      continuous: boolean;
      interimResults: boolean;
      onresult: ((ev: SpeechRecEvent) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
      stop: () => void;
      abort: () => void;
    };
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecInstance;
      webkitSpeechRecognition?: new () => SpeechRecInstance;
    };
    const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!Ctor) return;
    try {
      const rec = new Ctor();
      rec.lang = langCode || 'en-IN';
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (event) => {
        if (!isMountedRef.current) return;
        const combined = mergeLiveSpeechResults(event.results);
        if (combined && combined !== liveTranscriptRef.current) {
          liveTranscriptRef.current = combined;
          setVoiceLiveTranscript(combined);
        }
      };
      rec.onerror = () => {
        // Silent fallback: authoritative Sarvam Saaras WAV capture continues undisturbed
      };
      rec.onend = () => {
        if (speechPreviewRef.current === rec) {
          speechPreviewRef.current = null;
        }
      };
      speechPreviewRef.current = rec;
      rec.start();
    } catch {
      speechPreviewRef.current = null;
    }
  };

  const updateVoiceBarHeights = (level: number, active: boolean) => {
    for (let idx = 0; idx < VOICE_BAR_SHAPES.length; idx += 1) {
      const el = voiceBarRefs.current[idx];
      if (!el) continue;
      const shape = VOICE_BAR_SHAPES[idx];
      const px = active
        ? Math.max(8, Math.round((8 + level * 24) * shape))
        : Math.round(10 + shape * 14);
      el.style.height = `${px}px`;
    }
  };

  // Document AI Trainer Split Importer
  const [splitModalOpen, setSplitModalOpen] = useState(false);
  const [splitLoading, setSplitLoading] = useState(false);
  const [splitResult, setSplitResult] = useState<ImportSplitResponse | null>(null);
  const [splitError, setSplitError] = useState<string | null>(null);
  const splitFileInputRef = useRef<HTMLInputElement | null>(null);

  // Local Photo + Partner Tag + Human Note
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [partnerTag, setPartnerTag] = useState('');
  const [humanNote, setHumanNote] = useState('');
  const humanNoteRef = useRef(humanNote);
  humanNoteRef.current = humanNote;
  const [dictatingNote, setDictatingNote] = useState(false);
  const [dictateRecording, setDictateRecording] = useState(false);
  const [dictateStatus, setDictateStatus] = useState<string | null>(null);
  const dictateSessionRef = useRef<VoiceCaptureSession | null>(null);
  const [finishing, setFinishing] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const processDictateCapture = async (capture: VoiceCaptureResult) => {
    if (!isMountedRef.current) return;
    setDictateRecording(false);
    dictateSessionRef.current = null;
    if (!capture.hasAudio || capture.isSilent || capture.blob.size < 1000) {
      setDictateStatus('No speech detected. Hold mic closer or type your note.');
      return;
    }
    const noteBeforeDictate = humanNoteRef.current;
    setDictatingNote(true);
    setDictateStatus(null);
    try {
      const res = await dictateGymNote({
        audioBlob: capture.blob,
        languageCode: activeLanguage,
      });
      if (!isMountedRef.current) return;
      if (res.cleanNote && humanNoteRef.current === noteBeforeDictate) {
        setHumanNote(res.cleanNote.slice(0, 140));
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      setDictateStatus(
        err instanceof Error
          ? err.message
          : 'Could not transcribe that note. Try speaking again or type it directly.',
      );
    } finally {
      if (isMountedRef.current) {
        setDictatingNote(false);
      }
    }
  };

  const handleDictateReflection = async () => {
    if (dictatingNote) return;
    setDictateStatus(null);

    if (dictateRecording && dictateSessionRef.current) {
      const session = dictateSessionRef.current;
      dictateSessionRef.current = null;
      try {
        const capture = await session.stop();
        await processDictateCapture(capture);
      } catch {
        if (isMountedRef.current) {
          setDictateRecording(false);
          setDictateStatus('Could not finish recording. Try speaking again or type your note.');
        }
      }
      return;
    }

    const noteBeforeDictate = humanNoteRef.current;
    if (noteBeforeDictate.trim().length >= 4) {
      setDictatingNote(true);
      try {
        const res = await dictateGymNote({
          rawText: noteBeforeDictate,
          languageCode: activeLanguage,
        });
        if (!isMountedRef.current) return;
        if (res.cleanNote && humanNoteRef.current === noteBeforeDictate) {
          setHumanNote(res.cleanNote.slice(0, 140));
        }
      } finally {
        if (isMountedRef.current) {
          setDictatingNote(false);
        }
      }
      return;
    }

    try {
      const session = await createVoiceCaptureSession({
        maxDurationMs: 25_000,
        onAutoStop: (capture) => {
          void processDictateCapture(capture);
        },
      });
      if (!isMountedRef.current) {
        session.cancel();
        return;
      }
      dictateSessionRef.current = session;
      setDictateRecording(true);
    } catch (err) {
      if (!isMountedRef.current) return;
      setDictateRecording(false);
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setDictateStatus('Microphone access blocked. Allow mic permission or type your note.');
      } else if (errName === 'NotFoundError') {
        setDictateStatus('No microphone detected. Type your reflection note directly.');
      } else {
        setDictateStatus('Microphone unavailable. Type your reflection note directly.');
      }
    }
  };

  const filteredPartnerSuggestions = useMemo(() => {
    const q = partnerTag.trim().replace(/^@+/, '').toLowerCase();
    if (!q) return SEED_CLUB_PROFILES;
    return SEED_CLUB_PROFILES.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.handle.toLowerCase().replace(/^@+/, '').includes(q) ||
        m.city.toLowerCase().includes(q),
    );
  }, [partnerTag]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
        undoTimerRef.current = null;
      }
      voiceSessionRef.current?.cancel();
      voiceSessionRef.current = null;
      stopLiveSpeechPreview();
      dictateSessionRef.current?.cancel();
      dictateSessionRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!voicePanelOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        voiceSessionRef.current?.cancel();
        voiceSessionRef.current = null;
        stopLiveSpeechPreview();
        updateVoiceBarHeights(0, false);
        updateVoiceElapsedText(0);
        liveTranscriptRef.current = '';
        setVoiceLiveTranscript('');
        if (voicePhase === 'recording') {
          setVoicePhase('idle');
        }
        setAssistantPlusOpen(false);
        setVoicePanelOpen(false);
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [voicePanelOpen, voicePhase]);

  // Session HUD metrics
  const sessionMetrics = useMemo(() => {
    let totalSets = 0;
    let completedSets = 0;
    let tonnageKg = 0;
    const workedByMuscle = createEmptyMuscleMap() as Record<MuscleGroup, number>;
    const plannedByMuscle = createEmptyMuscleMap() as Record<MuscleGroup, number>;

    for (const ex of exercises) {
      const exTotal = ex.sets.length;
      let exCompleted = 0;
      for (const s of ex.sets) {
        totalSets += 1;
        if (s.completed) {
          completedSets += 1;
          exCompleted += 1;
          if ((ex.trackingMode ?? 'weighted') === 'weighted' && s.kg > 0 && s.reps > 0) {
            tonnageKg += s.kg * s.reps;
          }
        }
      }
      for (const m of ex.muscleGroups) {
        plannedByMuscle[m] += exTotal;
        workedByMuscle[m] += exCompleted;
      }
    }

    const sessionIntensity = aggregateMuscleIntensity(
      exercises.map((ex) => ({
        ...ex,
        sets:
          completedSets > 0
            ? ex.sets
            : ex.sets.map((s) => ({ ...s, completed: true })),
      })),
    );

    return {
      totalSets,
      completedSets,
      tonnageKg: Math.round(tonnageKg),
      progressPct: totalSets > 0 ? Math.round((completedSets / totalSets) * 100) : 0,
      workedByMuscle,
      plannedByMuscle,
      sessionIntensity,
    };
  }, [exercises]);

  const exerciseNamesKey = JSON.stringify(exercises.map((e) => e.name));
  const exerciseHistoryByName = useMemo(() => {
    const map: Record<string, ReturnType<typeof computeExerciseHistoryStats>> = {};
    const names = JSON.parse(exerciseNamesKey) as string[];
    for (const name of names) {
      if (name && !map[name]) {
        map[name] = computeExerciseHistoryStats(checkpoints, name);
      }
    }
    return map;
  }, [exerciseNamesKey, checkpoints]);

  const closeVoicePanel = () => {
    voiceSessionRef.current?.cancel();
    voiceSessionRef.current = null;
    stopLiveSpeechPreview();
    updateVoiceBarHeights(0, false);
    updateVoiceElapsedText(0);
    liveTranscriptRef.current = '';
    setVoiceLiveTranscript('');
    if (voicePhase === 'recording') {
      setVoicePhase('idle');
    }
    setAssistantPlusOpen(false);
    setVoicePanelOpen(false);
  };

  const applyParsedDrafts = (
    drafts: ParsedExerciseDraft[],
    latencyMs: number,
    hint: string,
    heardTranscript?: string,
  ) => {
    const previousExercises = exercisesRef.current.map((ex) => ({
      ...ex,
      sets: ex.sets.map((s) => ({ ...s })),
    }));
    const previousLastTouchedId = lastTouchedExerciseIdRef.current;
    const { nextExercises, touchedIds, updatedCount, addedCount, removedCount, appliedSummaries } =
      mergeParsedDraftsIntoExercises(
        previousExercises,
        drafts,
        Date.now(),
        previousLastTouchedId,
      );
    if (touchedIds.length === 0 && removedCount === 0) {
      setVoicePhase('error');
      setVoiceMessage(
        'Could not apply that change to your log. Name an exercise, sets, kg, and reps.',
      );
      return;
    }

    if (touchedIds[0]) {
      pendingFocusExerciseIdRef.current = touchedIds[0];
      lastTouchedExerciseIdRef.current = touchedIds[touchedIds.length - 1];
    } else if (
      lastTouchedExerciseIdRef.current &&
      !nextExercises.some((ex) => ex.id === lastTouchedExerciseIdRef.current)
    ) {
      lastTouchedExerciseIdRef.current = undefined;
    }
    setExercises(nextExercises);
    // Keep newly added or voice-updated exercises expanded so sets are immediately visible and editable
    setManuallyExpandedIds((prev) => {
      const next = { ...prev };
      for (const id of touchedIds) {
        next[id] = true;
      }
      return next;
    });
    const summary = appliedSummaries.join(', ');
    setVoiceConfirmation({
      previousExercises,
      previousLastTouchedId,
      exerciseIds: touchedIds,
      summary,
      heardTranscript,
      latencyMs,
    });
    setVoicePhase('idle');
    updateVoiceBarHeights(0, false);
    updateVoiceElapsedText(0);
    liveTranscriptRef.current = '';
    setVoiceHeardTranscript(null);
    setVoiceLiveTranscript('');
    setVoiceTextDraft('');
    const parts: string[] = [];
    if (updatedCount > 0) parts.push(`Updated ${updatedCount}`);
    if (addedCount > 0) parts.push(`Added ${addedCount}`);
    if (removedCount > 0) parts.push(`Removed ${removedCount}`);
    const actionLabel = parts.length > 0 ? parts.join(' · ') : 'Updated log';
    setVoiceMessage(`${actionLabel} (${latencyMs}ms). ${hint}`);
    setAssistantPlusOpen(false);
    setVoicePanelOpen(false);
    void triggerHaptic('light');

    const firstId = touchedIds[0];
    if (firstId && typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        exerciseCardRefs.current[firstId]?.scrollIntoView?.({
          behavior: 'smooth',
          block: 'center',
        });
      });
    }
  };

  const handleUndoVoiceLog = () => {
    if (!voiceConfirmation) return;
    setExercises(voiceConfirmation.previousExercises);
    lastTouchedExerciseIdRef.current = voiceConfirmation.previousLastTouchedId;
    setVoiceConfirmation(null);
  };

  const handleEditHeardTranscript = () => {
    if (!voiceConfirmation) return;
    const textToEdit = voiceConfirmation.heardTranscript ?? '';
    setExercises(voiceConfirmation.previousExercises);
    lastTouchedExerciseIdRef.current = voiceConfirmation.previousLastTouchedId;
    setVoiceConfirmation(null);
    setVoiceTextDraft(textToEdit);
    setVoiceHeardTranscript(null);
    setVoiceMessage('Fix any misheard words below and tap Log.');
    setVoicePhase('idle');
    setVoicePanelOpen(true);
  };

  const handleSampleVoiceClip = async (clip: (typeof SAMPLE_VOICE_CLIPS)[number]) => {
    if (
      sampleClipInFlightRef.current ||
      voicePhase === 'recording' ||
      voicePhase === 'transcribing' ||
      voicePhase === 'parsing'
    ) {
      return;
    }
    sampleClipInFlightRef.current = true;
    setVoicePhase('parsing');
    setVoiceHeardTranscript(clip.transcript);
    setVoiceMessage(`Parsing "${clip.label}" with Sarvam 105B...`);
    try {
      const parsed = await parseWorkoutTranscript({
        transcript: clip.transcript,
        languageHint: activeLanguage,
        existingExercises: exercises.map((e) => e.name),
      });
      if (!isMountedRef.current) return;
      applyParsedDrafts(
        parsed.exercises,
        parsed.latencyMs,
        parsed.relativeMilestoneHint,
        clip.transcript,
      );
    } catch {
      if (!isMountedRef.current) return;
      setVoicePhase('error');
      setVoiceMessage('Could not parse that sample cleanly. You can keep logging manually below.');
    } finally {
      sampleClipInFlightRef.current = false;
    }
  };

  const handleTypedVoiceFallback = async (event: React.FormEvent) => {
    event.preventDefault();
    const clean = voiceTextDraft.trim();
    if (clean.length < 2 || voicePhase === 'transcribing' || voicePhase === 'parsing') return;
    setVoicePhase('parsing');
    setVoiceHeardTranscript(clean);
    setVoiceMessage('Structuring your sets with Sarvam 105B...');
    try {
      const parsed = await parseWorkoutTranscript({
        transcript: clean,
        languageHint: activeLanguage,
        existingExercises: exercises.map((e) => e.name),
      });
      applyParsedDrafts(
        parsed.exercises,
        parsed.latencyMs,
        parsed.relativeMilestoneHint,
        clean,
      );
    } catch {
      setVoicePhase('error');
      setVoiceMessage('Could not parse that text cleanly. Try e.g. "Bench press 60kg 3 sets of 8".');
    }
  };

  const processVoiceCapture = async (capture: VoiceCaptureResult) => {
    if (!isMountedRef.current) return;
    voiceSessionRef.current = null;
    stopLiveSpeechPreview();
    updateVoiceBarHeights(0, false);
    updateVoiceElapsedText(0);

    const liveFallback = liveTranscriptRef.current.trim();
    liveTranscriptRef.current = '';

    const parseAndApply = async (transcriptText: string, detectedLang: string) => {
      setVoiceHeardTranscript(transcriptText);
      setVoiceLiveTranscript('');
      setVoicePhase('parsing');
      setVoiceMessage('Structuring your sets with Sarvam 105B...');
      const parsed = await parseWorkoutTranscript({
        transcript: transcriptText,
        languageHint: detectedLang || activeLanguage,
        existingExercises: exercisesRef.current.map((e) => e.name),
      });
      if (!isMountedRef.current) return;
      applyParsedDrafts(
        parsed.exercises,
        parsed.latencyMs,
        parsed.relativeMilestoneHint,
        transcriptText,
      );
    };

    if (!capture.hasAudio || capture.isSilent || capture.blob.size < 1000) {
      if (liveFallback.length >= 3) {
        try {
          await parseAndApply(liveFallback, activeLanguage);
          return;
        } catch {
          // Fall through cleanly to error state below
        }
      }
      if (!isMountedRef.current) return;
      setVoiceLiveTranscript('');
      setVoicePhase('error');
      setVoiceMessage(
        'No speech heard. Speak closer to the mic, type your sets below, or tap a sample.',
      );
      return;
    }

    setVoicePhase('transcribing');
    setVoiceMessage('Transcribing with Sarvam Saaras...');
    try {
      const tx = await transcribeAudio({
        audioBlob: capture.blob,
        languageCode: activeLanguage,
        existingExercises: exercisesRef.current.map((e) => e.name),
      });
      if (!isMountedRef.current) return;
      await parseAndApply(tx.transcript, tx.detectedLanguage || activeLanguage);
    } catch (err) {
      if (!isMountedRef.current) return;
      const errMsg = err instanceof Error ? err.message : '';
      const isDailyCap = /daily/i.test(errMsg) && /limit/i.test(errMsg);
      if (!isDailyCap && liveFallback.length >= 3) {
        try {
          await parseAndApply(liveFallback, activeLanguage);
          return;
        } catch {
          // Fall through cleanly to error message below
        }
      }
      if (!isMountedRef.current) return;
      setVoiceLiveTranscript('');
      setVoicePhase('error');
      setVoiceMessage(
        errMsg ||
          'Could not catch that cleanly. Try speaking again, type below, or pick a sample.',
      );
    }
  };

  const handleToggleRecording = async () => {
    if (voicePhase === 'transcribing' || voicePhase === 'parsing' || recordingStartingRef.current) {
      return;
    }

    if (voicePhase === 'recording' && voiceSessionRef.current) {
      const session = voiceSessionRef.current;
      voiceSessionRef.current = null;
      stopLiveSpeechPreview();
      try {
        const capture = await session.stop();
        await processVoiceCapture(capture);
      } catch {
        if (isMountedRef.current) {
          updateVoiceBarHeights(0, false);
          updateVoiceElapsedText(0);
          liveTranscriptRef.current = '';
          setVoiceLiveTranscript('');
          setVoicePhase('error');
          setVoiceMessage('Could not stop recording cleanly. Try again or type your sets below.');
        }
      }
      return;
    }

    recordingStartingRef.current = true;
    try {
      setVoiceHeardTranscript(null);
      liveTranscriptRef.current = '';
      setVoiceLiveTranscript('');
      updateVoiceElapsedText(0);
      const session = await createVoiceCaptureSession({
        maxDurationMs: 30_000,
        onLevel: (lvl) => updateVoiceBarHeights(lvl, true),
        onTick: (sec) => {
          if (isMountedRef.current) updateVoiceElapsedText(sec);
        },
        onAutoStop: (capture) => {
          void processVoiceCapture(capture);
        },
      });
      if (!isMountedRef.current || !voicePanelOpenRef.current) {
        session.cancel();
        return;
      }
      voiceSessionRef.current?.cancel();
      voiceSessionRef.current = session;
      const mobileBrowser = isMobileVoiceBrowser();
      if (!mobileBrowser) {
        startLiveSpeechPreview(activeLanguage);
      }
      setVoicePhase('recording');
      setVoiceMessage(
        mobileBrowser
          ? 'Recording audio... Speak clearly, then tap Stop to transcribe.'
          : 'Listening... Speak your sets naturally, then tap Stop.',
      );
    } catch (err) {
      if (!isMountedRef.current) return;
      setVoicePhase('error');
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setVoiceMessage(
          'Microphone permission blocked. Allow mic access, type your sets below, or tap a sample.',
        );
      } else if (errName === 'NotFoundError') {
        setVoiceMessage('No microphone found. Type your sets below or tap a sample.');
      } else {
        setVoiceMessage(
          'Microphone unavailable in this browser. Type your sets below or tap a sample.',
        );
      }
    } finally {
      recordingStartingRef.current = false;
    }
  };

  const handleImportSampleSplit = async () => {
    if (sampleSplitInFlightRef.current || splitLoading) return;
    sampleSplitInFlightRef.current = true;
    setSplitLoading(true);
    setSplitError(null);
    try {
      const res = await importTrainerSplit({
        sampleId: 'sample-trainer-split',
        languageCode: activeLanguage,
      });
      if (!isMountedRef.current) return;
      setSplitResult(res);
    } catch {
      if (!isMountedRef.current) return;
      setSplitError('Could not read trainer sheet right now.');
    } finally {
      sampleSplitInFlightRef.current = false;
      if (isMountedRef.current) {
        setSplitLoading(false);
      }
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

  const handleLoadSplitDay = (day: ImportSplitResponse['days'][number]) => {
    const stamp = Date.now();
    const mapped: ExerciseBlock[] = day.exercises.map((ex, idx) => {
      const numericReps = Number.parseInt(ex.targetReps, 10);
      const reps = Number.isFinite(numericReps) && numericReps > 0 ? numericReps : 10;
      const hist = computeExerciseHistoryStats(checkpoints, ex.name, reps);
      return {
        id: `ex-split-${stamp}-${idx}`,
        name: ex.name,
        muscleGroups: ex.muscleGroups,
        trackingMode: 'weighted',
        sets: Array.from({ length: ex.targetSets }, (_, sIdx) => {
          const prevSet = hist.lastWorkingSets[sIdx] ?? hist.lastWorkingSets[0];
          return {
            id: `s-split-${stamp}-${idx}-${sIdx}`,
            setNumber: sIdx + 1,
            kg: prevSet?.kg ?? 20,
            reps: prevSet?.reps ?? reps,
            completed: false,
            prevLabel: prevSet ? `${prevSet.kg} x ${prevSet.reps}` : ex.targetReps,
          };
        }),
      };
    });
    setTitle(day.dayLabel);
    lastTouchedExerciseIdRef.current = undefined;
    setVoiceConfirmation(null);
    setDeletedSetUndo(null);
    setExercises(mapped);
    setFocusedExIdx(0);
    setSplitModalOpen(false);
  };

  // Set & Exercise mutation handlers
  const updateSetField = (
    exId: string,
    setId: string,
    field: 'kg' | 'reps',
    rawValue: string,
    trackingMode: TrackingMode = 'weighted',
  ) => {
    lastTouchedExerciseIdRef.current = exId;
    const parsed = field === 'kg' ? Number.parseFloat(rawValue) : Number.parseInt(rawValue, 10);
    const safeVal = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id !== exId
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s) => {
                if (s.id !== setId) return s;
                if (field === 'reps') {
                  return {
                    ...s,
                    reps: safeVal,
                    durationSec: trackingMode === 'timed' ? safeVal : s.durationSec,
                    distanceMeters: trackingMode === 'distance' ? safeVal : s.distanceMeters,
                  };
                }
                return { ...s, kg: safeVal };
              }),
            },
      ),
    );
  };

  const stepSetField = (
    exId: string,
    setId: string,
    field: 'kg' | 'reps',
    delta: number,
    trackingMode: TrackingMode = 'weighted',
  ) => {
    lastTouchedExerciseIdRef.current = exId;
    void triggerHaptic('light');
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id !== exId
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s) => {
                if (s.id !== setId) return s;
                const current = field === 'kg' ? s.kg : s.reps;
                const next = Math.max(0, Math.round((current + delta) * 100) / 100);
                if (field === 'reps') {
                  return {
                    ...s,
                    reps: next,
                    durationSec: trackingMode === 'timed' ? next : s.durationSec,
                    distanceMeters: trackingMode === 'distance' ? next : s.distanceMeters,
                  };
                }
                return { ...s, kg: next };
              }),
            },
      ),
    );
  };

  const cycleSetType = (exId: string, setId: string) => {
    lastTouchedExerciseIdRef.current = exId;
    void triggerHaptic('light');
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id !== exId
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s) =>
                s.id === setId ? { ...s, setType: getNextSetTag(s.setType) } : s,
              ),
            },
      ),
    );
  };

  const updateSetRir = (exId: string, setId: string, rir: number | undefined) => {
    lastTouchedExerciseIdRef.current = exId;
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id !== exId
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s) => (s.id === setId ? { ...s, rir } : s)),
            },
      ),
    );
    setActiveRirPicker(null);
  };

  const toggleSetCompleted = (exId: string, setId: string) => {
    lastTouchedExerciseIdRef.current = exId;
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
    lastTouchedExerciseIdRef.current = exId;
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
              kg: last?.kg ?? (ex.trackingMode === 'bodyweight' ? 0 : 20),
              reps: last?.reps ?? 10,
              completed: false,
              prevLabel: last ? `${last.kg} x ${last.reps}` : '-',
              setType: 'normal',
              durationSec: last?.durationSec,
              distanceMeters: last?.distanceMeters,
            },
          ],
        };
      }),
    );
  };

  const copySetInExercise = (exId: string, setId: string) => {
    lastTouchedExerciseIdRef.current = exId;
    void triggerHaptic('light');
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== exId) return ex;
        const idx = ex.sets.findIndex((s) => s.id === setId);
        if (idx === -1) return ex;
        const target = ex.sets[idx];
        const copyEntry: SetEntry = {
          ...target,
          id: `s-copy-${Date.now()}-${idx}`,
          completed: false,
        };
        const nextSets = [...ex.sets.slice(0, idx + 1), copyEntry, ...ex.sets.slice(idx + 1)];
        return { ...ex, sets: renumberSets(nextSets) };
      }),
    );
  };

  const deleteSetWithUndo = (exId: string, setId: string) => {
    const ex = exercises.find((item) => item.id === exId);
    if (!ex || ex.sets.length <= 1) return;
    const idx = ex.sets.findIndex((s) => s.id === setId);
    if (idx === -1) return;
    const removed = ex.sets[idx];
    lastTouchedExerciseIdRef.current = exId;

    setExercises((prev) =>
      prev.map((item) =>
        item.id !== exId
          ? item
          : { ...item, sets: renumberSets(item.sets.filter((s) => s.id !== setId)) },
      ),
    );

    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    setDeletedSetUndo({
      exerciseId: exId,
      exerciseName: ex.name,
      index: idx,
      setEntry: removed,
    });
    undoTimerRef.current = window.setTimeout(() => {
      setDeletedSetUndo(null);
      undoTimerRef.current = null;
    }, 5000);
  };

  const handleUndoDeleteSet = () => {
    if (!deletedSetUndo) return;
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    const { exerciseId, index, setEntry } = deletedSetUndo;
    if (exercisesRef.current.some((ex) => ex.id === exerciseId)) {
      lastTouchedExerciseIdRef.current = exerciseId;
    }
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== exerciseId) return ex;
        const clampedIdx = Math.min(index, ex.sets.length);
        const restored = [
          ...ex.sets.slice(0, clampedIdx),
          setEntry,
          ...ex.sets.slice(clampedIdx),
        ];
        return { ...ex, sets: renumberSets(restored) };
      }),
    );
    setDeletedSetUndo(null);
  };

  const applyProgressionBump = (exId: string, bumpKg: number) => {
    lastTouchedExerciseIdRef.current = exId;
    void triggerHaptic('light');
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id !== exId
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s) =>
                s.completed ? s : { ...s, kg: Math.round((s.kg + bumpKg) * 100) / 100 },
              ),
            },
      ),
    );
  };

  const toggleLinkSuperset = (exIndex: number) => {
    const current = exercises[exIndex];
    const next = exercises[exIndex + 1];
    if (!current || !next) return;
    void triggerHaptic('light');

    const alreadyLinked =
      Boolean(current.supersetGroup) && current.supersetGroup === next.supersetGroup;
    const label = current.supersetGroup ?? next.supersetGroup ?? String.fromCharCode(65 + (exIndex % 6));

    setExercises((prev) =>
      prev.map((ex, idx) => {
        if (idx !== exIndex && idx !== exIndex + 1) return ex;
        return {
          ...ex,
          supersetGroup: alreadyLinked ? undefined : label,
        };
      }),
    );
  };

  const handleSelectCatalogExercise = (catalogEx: CatalogExercise) => {
    if (!libraryModalState) return;
    const hist = computeExerciseHistoryStats(checkpoints, catalogEx.n);

    if (libraryModalState.mode === 'swap') {
      const targetId = libraryModalState.exerciseId;
      lastTouchedExerciseIdRef.current = targetId;
      setExercises((prev) =>
        prev.map((ex) => {
          if (ex.id !== targetId) return ex;
          return {
            ...ex,
            name: catalogEx.n,
            muscleGroups: catalogEx.m,
            equipment: catalogEx.e,
            trackingMode: catalogEx.t,
            sets: ex.sets.map((s, idx) => {
              const prevHist = hist.lastWorkingSets[idx] ?? hist.lastWorkingSets[0];
              return {
                ...s,
                kg: catalogEx.t === 'bodyweight' ? 0 : (prevHist?.kg ?? s.kg),
                prevLabel: prevHist
                  ? prevHist.kg > 0
                    ? `${prevHist.kg} x ${prevHist.reps}`
                    : `${prevHist.reps} reps`
                  : '-',
              };
            }),
          };
        }),
      );
      setLibraryModalState(null);
      return;
    }

    const stamp = Date.now();
    const defaultKg =
      catalogEx.t === 'bodyweight' ? 0 : (hist.lastWorkingSets[0]?.kg ?? 20);
    const defaultReps =
      catalogEx.t === 'timed'
        ? 45
        : catalogEx.t === 'distance'
          ? 25
          : (hist.lastWorkingSets[0]?.reps ?? 10);

    const added: ExerciseBlock = {
      id: `ex-lib-${stamp}`,
      name: catalogEx.n,
      muscleGroups: catalogEx.m,
      equipment: catalogEx.e,
      trackingMode: catalogEx.t,
      sets: [1, 2, 3].map((num, idx) => {
        const prevHist = hist.lastWorkingSets[idx] ?? hist.lastWorkingSets[0];
        return {
          id: `s-lib-${stamp}-${num}`,
          setNumber: num,
          kg: catalogEx.t === 'bodyweight' ? 0 : (prevHist?.kg ?? defaultKg),
          reps: prevHist?.reps ?? defaultReps,
          completed: false,
          prevLabel: prevHist
            ? prevHist.kg > 0
              ? `${prevHist.kg} x ${prevHist.reps}`
              : `${prevHist.reps} reps`
            : '-',
          setType: 'normal',
          durationSec: catalogEx.t === 'timed' ? defaultReps : undefined,
          distanceMeters: catalogEx.t === 'distance' ? defaultReps : undefined,
        };
      }),
    };

    pendingFocusExerciseIdRef.current = added.id;
    lastTouchedExerciseIdRef.current = added.id;
    setExercises((prev) => [...prev, added]);
    setLibraryModalState(null);
  };

  const removeExercise = (exId: string) => {
    if (lastTouchedExerciseIdRef.current === exId) {
      lastTouchedExerciseIdRef.current = undefined;
    }
    setDeletedSetUndo((prev) => (prev?.exerciseId === exId ? null : prev));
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
          sessionMetrics.completedSets === 0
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
        eventPrepId: profile.activeEventPrep?.id,
        eventPrepLabel: profile.activeEventPrep?.name,
        humanNote: humanNote.trim() || undefined,
        sharedVisibility: 'private',
        createdAt: Date.now(),
      };

      await onFinishCheckpoint(cp, photoFile);
      persistedLogDraft = null;
      lastTouchedExerciseIdRef.current = undefined;
    } finally {
      setFinishing(false);
    }
  };

  const jumpToExercise = (index: number, exId: string) => {
    setFocusedExIdx(index);
    if (layoutMode !== 'focus') {
      exerciseCardRefs.current[exId]?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const displayedExercises =
    layoutMode === 'focus' && exercises[focusedExIdx]
      ? [{ exercise: exercises[focusedExIdx], exIndex: focusedExIdx }]
      : exercises.map((exercise, exIndex) => ({ exercise, exIndex }));

  return (
    <div className="flex flex-col gap-4 px-5 pt-4 pb-8">
      {/* Header: Compact Calendar Strip + 1-Tap Template Switcher + Single Voice Trigger */}
      <header className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="font-display text-[22px] leading-tight font-bold tracking-[-0.025em] text-[var(--ink-primary)]">
              {copy.logTitle}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setVoicePanelOpen((prev) => !prev)}
              aria-expanded={voicePanelOpen}
              aria-label={copy.speakYourSetsBtn}
              className="larch-flow-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 text-[12px] font-bold transition-colors"
              style={{
                backgroundColor:
                  voicePanelOpen || voicePhase === 'recording'
                    ? 'var(--brand-primary)'
                    : 'var(--bg-surface-alt)',
                color:
                  voicePanelOpen || voicePhase === 'recording'
                    ? 'var(--brand-primary-ink)'
                    : 'var(--ink-primary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <Mic size={14} className="shrink-0" />
              <span>Voice</span>
            </button>

            {onOpenVoicePartner && (
              <button
                type="button"
                onClick={onOpenVoicePartner}
                aria-label={copy.voicePartnerBtn}
                title={copy.voicePartnerBtn}
                className="flex h-[38px] w-[38px] items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--ink-primary)]"
              >
                <MessageSquareText size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Compact 7-Day Split Calendar Strip */}
        <div
          aria-label="Weekly split calendar"
          className="grid grid-cols-7 gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-1.5"
        >
          {weekStrip.map((d) => {
            const assignedRoutine =
              routines.find((r) => r.weekday === d.idx) ??
              (routines.length > 0 && d.idx < routines.length ? routines[d.idx] : undefined);
            const shortSplit = assignedRoutine
              ? assignedRoutine.name.split(' ')[0].slice(0, 4)
              : 'Rest';
            const isSelectedRoutine = assignedRoutine && selectedTemplateId === assignedRoutine.id;
            return (
              <button
                key={d.label}
                type="button"
                disabled={!assignedRoutine}
                onClick={() => {
                  if (assignedRoutine) applyRoutineTemplate(assignedRoutine);
                }}
                className="flex flex-col items-center justify-center rounded-xl py-1.5 transition-colors disabled:opacity-60"
                style={{
                  backgroundColor: d.isToday
                    ? 'var(--brand-primary)'
                    : isSelectedRoutine
                      ? 'var(--brand-primary-soft)'
                      : 'transparent',
                  color: d.isToday ? 'var(--brand-primary-ink)' : 'var(--ink-primary)',
                }}
              >
                <span className="text-[9.5px] font-bold uppercase opacity-80">{d.label}</span>
                <span className="num-tabular text-[12px] leading-tight font-extrabold">
                  {d.dayNum}
                </span>
                <span className="mt-0.5 max-w-full truncate px-0.5 text-[9px] font-bold opacity-85">
                  {shortSplit}
                </span>
              </button>
            );
          })}
        </div>

        {/* 1-Tap Workout Template Switcher (Custom Styled Dropdown) */}
        <div className="flex items-center gap-2">
          {routines.length > 0 ? (
            <div ref={templateMenuRef} className="relative flex-1 min-w-0">
              <button
                type="button"
                role="combobox"
                aria-label="Choose workout template"
                aria-expanded={templateMenuOpen}
                aria-haspopup="listbox"
                onClick={() => setTemplateMenuOpen((prev) => !prev)}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 py-2 text-left transition-colors hover:border-[var(--brand-primary)]"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[14.5px] leading-tight font-bold text-[var(--ink-primary)]">
                    {selectedTemplateId === 'custom'
                      ? title || 'Free Session'
                      : routines.find((r) => r.id === selectedTemplateId)?.name ?? title}
                  </p>
                  <p className="num-tabular mt-0.5 text-[11px] font-semibold text-[var(--ink-muted)]">
                    {selectedTemplateId === 'custom'
                      ? `Custom · ${exercises.length} exercises`
                      : `${routines.find((r) => r.id === selectedTemplateId)?.exercises.length ?? exercises.length} exercises · Tap to switch split`}
                  </p>
                </div>
                <ChevronDown
                  size={16}
                  className={`shrink-0 text-[var(--ink-muted)] transition-transform duration-150 ${
                    templateMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {templateMenuOpen && (
                <div
                  role="listbox"
                  aria-label="Workout templates"
                  className="absolute right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-1.5"
                  style={{ boxShadow: 'var(--shadow-float)' }}
                >
                  {routines.map((r) => {
                    const active = selectedTemplateId === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          applyRoutineTemplate(r);
                          setTemplateMenuOpen(false);
                        }}
                        className="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--brand-primary-soft)' : 'transparent',
                          color: active ? 'var(--brand-primary)' : 'var(--ink-primary)',
                        }}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-display text-[13.5px] font-bold">
                            {r.name}
                          </p>
                          <p className="num-tabular text-[11px] font-semibold text-[var(--ink-muted)]">
                            {r.exercises.length} exercises
                            {r.focusTag ? ` · ${r.focusTag}` : ''}
                          </p>
                        </div>
                        {active && <Check size={15} className="shrink-0 text-[var(--brand-primary)]" />}
                      </button>
                    );
                  })}

                  <div className="my-1 h-px bg-[var(--border-subtle)]" />

                  <button
                    type="button"
                    role="option"
                    aria-selected={selectedTemplateId === 'custom'}
                    onClick={() => {
                      setSelectedTemplateId('custom');
                      setTemplateMenuOpen(false);
                    }}
                    className="flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors"
                    style={{
                      backgroundColor:
                        selectedTemplateId === 'custom'
                          ? 'var(--brand-primary-soft)'
                          : 'transparent',
                      color:
                        selectedTemplateId === 'custom'
                          ? 'var(--brand-primary)'
                          : 'var(--ink-primary)',
                    }}
                  >
                    <span className="font-display text-[13px] font-bold">
                      Custom / Free Session
                    </span>
                    {selectedTemplateId === 'custom' && (
                      <Check size={15} className="shrink-0 text-[var(--brand-primary)]" />
                    )}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={48}
              aria-label="Workout title"
              placeholder="Upper Push"
              className="min-h-[44px] flex-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 font-display text-[15px] font-bold text-[var(--ink-primary)]"
            />
          )}
        </div>
      </header>

      {/* Pro Session HUD: Progress Bar, Live Tonnage, Layout Switcher, Exercise Stepper & Mini Heatmap */}
      <section
        aria-label="Session progress and layout controls"
        className="flex flex-col gap-3 rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-3.5"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="num-tabular text-[13px] font-bold text-[var(--ink-primary)]">
                {sessionMetrics.completedSets} / {sessionMetrics.totalSets} sets done
              </span>
              <span className="num-tabular text-[12px] font-bold text-[var(--brand-primary)]">
                {sessionMetrics.tonnageKg.toLocaleString()} kg moved
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-xs bg-[var(--bg-surface)]">
              <div
                className="h-full rounded-xs transition-all duration-300"
                style={{
                  width: `${sessionMetrics.progressPct}%`,
                  backgroundColor: 'var(--brand-primary)',
                }}
              />
            </div>
          </div>

          {/* Mini Anatomical Muscle Heatmap Popover Trigger */}
          <button
            type="button"
            onClick={() => setSessionMusclePopoverOpen((prev) => !prev)}
            aria-expanded={sessionMusclePopoverOpen}
            aria-label="What this session hits"
            className="larch-flow-btn flex shrink-0 flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1"
          >
            <MuscleHeatmap
              intensity={sessionMetrics.sessionIntensity}
              gender={profile.bodyDiagramGender ?? 'male'}
              compact
            />
          </button>
        </div>

        {/* Collapsible "What this session hits" Popover */}
        {sessionMusclePopoverOpen && (
          <div className="flex flex-col gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
            <div className="flex items-center justify-between">
              <p className="font-display text-[13px] font-bold text-[var(--ink-primary)]">
                What this session hits
              </p>
              <button
                type="button"
                onClick={() => setSessionMusclePopoverOpen(false)}
                className="text-[11px] font-bold text-[var(--brand-primary)]"
              >
                Hide
              </button>
            </div>
            <div className="flex justify-center">
              <MuscleHeatmap
                intensity={sessionMetrics.sessionIntensity}
                gender={profile.bodyDiagramGender ?? 'male'}
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {ALL_MUSCLE_GROUPS.filter((m) => sessionMetrics.plannedByMuscle[m] > 0).map((m) => (
                <div
                  key={m}
                  className="flex items-center justify-between rounded-xl bg-[var(--bg-surface-alt)] px-2.5 py-1.5 text-[11px]"
                >
                  <span className="font-bold text-[var(--ink-primary)] capitalize">{m}</span>
                  <span className="num-tabular font-semibold text-[var(--ink-muted)]">
                    {sessionMetrics.workedByMuscle[m]} / {sessionMetrics.plannedByMuscle[m]} sets
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Layout Mode Switcher + Exercise Stepper Strip */}
        <div className="flex flex-col gap-2">
          <div
            role="tablist"
            aria-label="Workout layout mode"
            className="grid grid-cols-4 gap-1 rounded-xl bg-[var(--bg-surface)] p-1"
          >
            {LAYOUT_MODES.map((m) => {
              const active = layoutMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setLayoutMode(m.id)}
                  className="min-h-[34px] rounded-lg text-[11px] font-bold transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--brand-primary)' : 'transparent',
                    color: active ? '#FFFFFF' : 'var(--ink-muted)',
                  }}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {exercises.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <span className="shrink-0 text-[10px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
                Jump
              </span>
              {exercises.map((ex, idx) => {
                const allDone = ex.sets.length > 0 && ex.sets.every((s) => s.completed);
                const isFocused = layoutMode === 'focus' && idx === focusedExIdx;
                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => jumpToExercise(idx, ex.id)}
                    aria-label={`Jump to exercise ${idx + 1}: ${ex.name}`}
                    className="num-tabular flex h-8 min-w-[32px] shrink-0 items-center justify-center rounded-lg border px-2 text-[12px] font-bold transition-colors"
                    style={{
                      backgroundColor: allDone
                        ? 'var(--brand-primary)'
                        : isFocused
                          ? 'var(--brand-primary-soft)'
                          : 'var(--bg-surface)',
                      borderColor:
                        allDone || isFocused ? 'var(--brand-primary)' : 'var(--border-subtle)',
                      color: allDone
                        ? '#FFFFFF'
                        : isFocused
                          ? 'var(--brand-primary)'
                          : 'var(--ink-primary)',
                    }}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Voice Logged Confirmation Banner */}
      {voiceConfirmation && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col gap-2 rounded-2xl border border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] px-3.5 py-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-extrabold text-[var(--brand-primary)]">
                Voice logged ({voiceConfirmation.latencyMs}ms)
              </p>
              <p className="mt-0.5 text-[12px] font-semibold text-[var(--ink-primary)]">
                {voiceConfirmation.summary}
              </p>
              {voiceConfirmation.heardTranscript && (
                <p className="mt-0.5 break-words text-[11px] leading-snug font-medium text-[var(--ink-muted)]">
                  Heard: &ldquo;{voiceConfirmation.heardTranscript}&rdquo;
                </p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {voiceConfirmation.heardTranscript && (
                <button
                  type="button"
                  onClick={handleEditHeardTranscript}
                  className="flex min-h-[32px] items-center rounded-lg border border-[var(--brand-primary)] bg-[var(--bg-surface)] px-2 text-[11px] font-bold text-[var(--brand-primary)]"
                >
                  Fix
                </button>
              )}
              <button
                type="button"
                onClick={handleUndoVoiceLog}
                className="flex min-h-[32px] items-center gap-1 rounded-lg bg-[var(--brand-primary)] px-2.5 text-[11px] font-bold text-white"
              >
                <Undo2 size={12} />
                <span>Undo</span>
              </button>
              <button
                type="button"
                aria-label="Dismiss voice log summary"
                onClick={() => setVoiceConfirmation(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--brand-primary)]"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Undo Deleted Set Banner */}
      {deletedSetUndo && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] px-3.5 py-2.5"
        >
          <span className="text-[12px] font-bold text-[var(--brand-primary)]">
            Set removed from {deletedSetUndo.exerciseName}
          </span>
          <button
            type="button"
            onClick={handleUndoDeleteSet}
            className="flex min-h-[34px] items-center gap-1 rounded-lg bg-[var(--brand-primary)] px-3 text-[12px] font-bold text-white"
          >
            <Undo2 size={13} />
            <span>Undo</span>
          </button>
        </div>
      )}

      {/* Focus Mode Prev/Next Navigation Bar */}
      {layoutMode === 'focus' && exercises.length > 1 && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 py-2">
          <button
            type="button"
            disabled={focusedExIdx <= 0}
            onClick={() => setFocusedExIdx((prev) => Math.max(0, prev - 1))}
            className="flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px] font-bold text-[var(--ink-primary)] disabled:opacity-40"
          >
            <ChevronLeft size={14} />
            <span>Prev</span>
          </button>
          <span className="num-tabular text-[12px] font-bold text-[var(--ink-muted)]">
            Exercise {focusedExIdx + 1} of {exercises.length}
          </span>
          <button
            type="button"
            disabled={focusedExIdx >= exercises.length - 1}
            onClick={() => setFocusedExIdx((prev) => Math.min(exercises.length - 1, prev + 1))}
            className="flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px] font-bold text-[var(--ink-primary)] disabled:opacity-40"
          >
            <span>Next</span>
            <ChevronRight size={14} />
          </button>
        </div>
      )}

      {/* Pro Exercise Set Table */}
      <section aria-label="Exercise Set Table" className="flex flex-col gap-3">
        {displayedExercises.map(({ exercise, exIndex }) => {
          const hist = exerciseHistoryByName[exercise.name];
          const trackingMode: TrackingMode = exercise.trackingMode ?? 'weighted';
          const nudgeBump = parseNudgeBumpKg(hist?.progressionNudge);
          const isCompact = layoutMode === 'compact';
          const isList = layoutMode === 'list';
          const canShowPlates = trackingMode === 'weighted';
          const showInlinePlateMath =
            showPlateMath && isBarbellEquipment(exercise.equipment) && trackingMode === 'weighted';
          const exBarWeight =
            exercise.equipment?.toLowerCase() === 'ez bar'
              ? 10
              : equipmentProfile.barWeightKg;

          const allSetsDone =
            exercise.sets.length > 0 && exercise.sets.every((s) => s.completed);
          const isCollapsedCompleted = allSetsDone && !manuallyExpandedIds[exercise.id];
          const topCompletedSet = allSetsDone
            ? exercise.sets.reduce((best, s) => (s.kg > best.kg ? s : best), exercise.sets[0])
            : null;

          let workingCounter = 0;

          if (isCollapsedCompleted) {
            return (
              <div
                key={exercise.id}
                ref={(el) => {
                  exerciseCardRefs.current[exercise.id] = el;
                }}
                className="flex items-center justify-between gap-3 rounded-[18px] border border-[var(--state-success-ink)]/30 bg-[var(--bg-surface-alt)] px-3.5 py-3 transition-all"
                style={{ boxShadow: 'var(--shadow-card)' }}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                    style={{
                      backgroundColor: 'var(--state-success-bg)',
                      color: 'var(--state-success-ink)',
                    }}
                  >
                    <Check size={22} strokeWidth={2.8} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-display text-[15px] font-bold text-[var(--ink-primary)]">
                      {exercise.name}
                    </h3>
                    <p className="num-tabular mt-0.5 text-[11.5px] font-semibold text-[var(--state-success-ink)]">
                      {exercise.sets.length} sets done
                      {topCompletedSet && topCompletedSet.kg > 0
                        ? ` · Top ${topCompletedSet.kg} kg x ${topCompletedSet.reps}`
                        : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setManuallyExpandedIds((prev) => ({ ...prev, [exercise.id]: true }))
                  }
                  aria-label={`Expand ${exercise.name}`}
                  title="Expand sets"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)] transition-colors hover:border-[var(--brand-primary)]"
                >
                  <Maximize2 size={14} />
                </button>
              </div>
            );
          }

          return (
            <div
              key={exercise.id}
              ref={(el) => {
                exerciseCardRefs.current[exercise.id] = el;
              }}
              className={`flex flex-col ${isCompact ? 'gap-2 p-2.5' : 'gap-2.5 p-3.5'} ${
                isList
                  ? 'rounded-none border-b border-[var(--border-subtle)] bg-transparent px-1'
                  : 'rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]'
              }`}
              style={isList ? undefined : { boxShadow: 'var(--shadow-card)' }}
            >
              {/* Exercise Header */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="truncate font-display text-[15px] font-bold text-[var(--ink-primary)]">
                      {exercise.name}
                    </h3>
                    {exercise.supersetGroup && (
                      <span className="text-[10px] font-bold tracking-wider text-[var(--brand-accent)] uppercase">
                        Superset {exercise.supersetGroup}
                      </span>
                    )}
                  </div>

                  {/* Last time / Best set real history line */}
                  {!isCompact && (hist?.lastSetsSummary || hist?.bestSetLabel) && (
                    <p className="num-tabular mt-1 text-[11px] font-semibold text-[var(--ink-muted)]">
                      {hist.lastSetsSummary ? `Last: ${hist.lastSetsSummary}` : ''}
                      {hist.lastSetsSummary && hist.bestSetLabel ? ' · ' : ''}
                      {hist.bestSetLabel ? `Best: ${hist.bestSetLabel}` : ''}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {allSetsDone && (
                    <button
                      type="button"
                      onClick={() =>
                        setManuallyExpandedIds((prev) => ({ ...prev, [exercise.id]: false }))
                      }
                      aria-label={`Collapse ${exercise.name}`}
                      title="Minimize completed exercise"
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--state-success-ink)] hover:bg-[var(--state-success-bg)]"
                    >
                      <Minimize2 size={14} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeExercise(exercise.id)}
                    aria-label={`Remove ${exercise.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--ink-muted)]"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              {/* Linear Progression Nudge */}
              {!isCompact && hist?.progressionNudge && !dismissedNudges[exercise.id] && (
                <div className="flex items-start justify-between gap-2 rounded-xl bg-[var(--brand-primary-soft)] px-3 py-2.5">
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    <p className="text-[11.5px] leading-snug font-bold text-[var(--brand-primary)]">
                      {hist.progressionNudge}
                    </p>
                    {nudgeBump && trackingMode === 'weighted' && (
                      <button
                        type="button"
                        onClick={() => applyProgressionBump(exercise.id, nudgeBump)}
                        className="num-tabular shrink-0 rounded-full bg-[var(--brand-primary)] px-3 py-1 text-[11px] font-bold text-[var(--brand-primary-ink)]"
                      >
                        Apply +{nudgeBump} kg
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss suggestion"
                    onClick={() =>
                      setDismissedNudges((prev) => ({ ...prev, [exercise.id]: true }))
                    }
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[var(--brand-primary)] opacity-80 transition-opacity hover:opacity-100"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* Card Action Bar: Swap, Plates / DB, Link Superset */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setLibraryModalState({
                      mode: 'swap',
                      exerciseId: exercise.id,
                      sourceName: exercise.name,
                      primaryMuscle: exercise.muscleGroups[0] ?? 'chest',
                    })
                  }
                  className="larch-flow-btn flex min-h-[34px] items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[11px] font-bold text-[var(--ink-primary)]"
                >
                  <Repeat2 size={12} />
                  <span>Swap</span>
                </button>

                {canShowPlates && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetSet =
                        exercise.sets.find((s) => !s.completed) ?? exercise.sets[0];
                      if (!targetSet) return;
                      const barbell = isBarbellEquipment(exercise.equipment);
                      setPlateSheetState({
                        exerciseId: exercise.id,
                        setId: targetSet.id,
                        initialKg: targetSet.kg,
                        barWeightKg: !barbell || targetSet.kg < 20 ? 0 : exBarWeight,
                        initialMode: barbell ? 'barbell' : 'dumbbell',
                      });
                    }}
                    className="larch-flow-btn flex min-h-[34px] items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[11px] font-bold text-[var(--ink-primary)]"
                  >
                    <Disc size={12} />
                    <span>Plates / DB</span>
                  </button>
                )}

                {exIndex < exercises.length - 1 && (
                  <button
                    type="button"
                    onClick={() => toggleLinkSuperset(exIndex)}
                    className="larch-flow-btn flex min-h-[34px] items-center gap-1 rounded-full border px-3 text-[11px] font-bold"
                    style={{
                      backgroundColor:
                        exercise.supersetGroup &&
                        exercise.supersetGroup === exercises[exIndex + 1]?.supersetGroup
                          ? 'var(--brand-accent-soft)'
                          : 'var(--bg-surface)',
                      borderColor:
                        exercise.supersetGroup &&
                        exercise.supersetGroup === exercises[exIndex + 1]?.supersetGroup
                          ? 'var(--brand-accent)'
                          : 'var(--border-subtle)',
                      color:
                        exercise.supersetGroup &&
                        exercise.supersetGroup === exercises[exIndex + 1]?.supersetGroup
                          ? 'var(--brand-accent)'
                          : 'var(--ink-muted)',
                    }}
                  >
                    <Link2 size={12} />
                    <span>
                      {exercise.supersetGroup &&
                      exercise.supersetGroup === exercises[exIndex + 1]?.supersetGroup
                        ? 'Unlink'
                        : 'Link Superset'}
                    </span>
                  </button>
                )}
              </div>

              {/* Table Column Headers */}
              <div
                className={`grid items-center gap-1.5 px-1 text-[10px] font-bold tracking-wider text-[var(--ink-muted)] uppercase ${
                  showRirColumn
                    ? 'grid-cols-[32px_1fr_1fr_38px_40px]'
                    : 'grid-cols-[32px_1fr_1fr_40px]'
                }`}
              >
                <span className="text-center">SET</span>
                <span className="text-center">
                  {trackingMode === 'bodyweight' ? 'LOAD' : 'KG'}
                </span>
                <span className="text-center">
                  {trackingMode === 'timed'
                    ? 'SEC'
                    : trackingMode === 'distance'
                      ? 'M'
                      : 'REPS'}
                </span>
                {showRirColumn && <span className="text-center">RIR</span>}
                <span className="text-center">OK</span>
              </div>

              {/* Tactile Set Rows */}
              <div className="flex flex-col gap-1.5">
                {exercise.sets.map((setEntry) => {
                  const isWorking = (setEntry.setType ?? 'normal') !== 'warmup';
                  if (isWorking) {
                    workingCounter += 1;
                  }
                  const badge = getSetBadgeDisplay(setEntry, workingCounter || setEntry.setNumber);
                  const isPrRow =
                    trackingMode === 'weighted' &&
                    isWorking &&
                    setEntry.completed &&
                    (hist?.bestE1rm ?? 0) > 0 &&
                    estimateEpley1RM(setEntry.kg, setEntry.reps) > (hist?.bestE1rm ?? 0);
                  const isRirOpen =
                    activeRirPicker?.exId === exercise.id &&
                    activeRirPicker?.setId === setEntry.id;
                  const plateBreakdown =
                    showInlinePlateMath && isWorking && setEntry.kg > exBarWeight
                      ? calculateBarbellPlates(
                          setEntry.kg,
                          exBarWeight,
                          equipmentProfile.availablePlatesKg,
                        )
                      : null;
                  const repStep = trackingMode === 'timed' || trackingMode === 'distance' ? 5 : 1;

                  return (
                    <div
                      key={setEntry.id}
                      className="flex flex-col gap-1 rounded-xl px-1 py-1 transition-colors"
                      style={{
                        backgroundColor: setEntry.completed
                          ? 'var(--set-checked-bg)'
                          : 'transparent',
                      }}
                    >
                      <div
                        className={`grid items-center gap-1.5 ${
                          isCompact ? 'min-h-[40px]' : 'min-h-[46px]'
                        } ${
                          showRirColumn
                            ? 'grid-cols-[32px_1fr_1fr_38px_40px]'
                            : 'grid-cols-[32px_1fr_1fr_40px]'
                        }`}
                      >
                        {/* Tap to cycle set tag (W / 1..N / D / F) */}
                        <button
                          type="button"
                          onClick={() => cycleSetType(exercise.id, setEntry.id)}
                          aria-label={`${exercise.name} set ${setEntry.setNumber} type: ${badge.ariaTag}. Tap to change`}
                          className="num-tabular flex h-9 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[12px] font-extrabold"
                          style={{ backgroundColor: badge.bg, color: badge.ink }}
                        >
                          {badge.text}
                        </button>

                        {/* KG Stepper + Input (or BW chip for bodyweight) */}
                        {trackingMode === 'bodyweight' ? (
                          <div className="flex h-10 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[12px] font-bold text-[var(--ink-muted)]">
                            BW
                          </div>
                        ) : (
                          <div className="flex items-center gap-0.5 rounded-[10px] bg-[var(--bg-surface)] px-0.5">
                            {!isCompact && (
                              <button
                                type="button"
                                aria-label={`Decrease ${exercise.name} set ${setEntry.setNumber} kg`}
                                onClick={() =>
                                  stepSetField(exercise.id, setEntry.id, 'kg', -2.5, trackingMode)
                                }
                                className="flex h-9 w-6 shrink-0 items-center justify-center rounded-md text-[var(--ink-muted)]"
                              >
                                <Minus size={12} />
                              </button>
                            )}
                            <input
                              type="text"
                              inputMode="decimal"
                              aria-label={`${exercise.name} set ${setEntry.setNumber} kg`}
                              value={String(setEntry.kg)}
                              onChange={(e) =>
                                updateSetField(
                                  exercise.id,
                                  setEntry.id,
                                  'kg',
                                  e.target.value,
                                  trackingMode,
                                )
                              }
                              className="num-tabular h-10 w-full min-w-0 bg-transparent text-center text-[14px] font-bold text-[var(--ink-primary)] focus:outline-none"
                            />
                            {!isCompact && (
                              <button
                                type="button"
                                aria-label={`Increase ${exercise.name} set ${setEntry.setNumber} kg`}
                                onClick={() =>
                                  stepSetField(exercise.id, setEntry.id, 'kg', 2.5, trackingMode)
                                }
                                className="flex h-9 w-6 shrink-0 items-center justify-center rounded-md text-[var(--ink-muted)]"
                              >
                                <Plus size={12} />
                              </button>
                            )}
                          </div>
                        )}

                        {/* REPS / SEC / M Stepper + Input */}
                        <div className="flex items-center gap-0.5 rounded-[10px] bg-[var(--bg-surface)] px-0.5">
                          {!isCompact && (
                            <button
                              type="button"
                              aria-label={`Decrease ${exercise.name} set ${setEntry.setNumber} reps`}
                              onClick={() =>
                                stepSetField(
                                  exercise.id,
                                  setEntry.id,
                                  'reps',
                                  -repStep,
                                  trackingMode,
                                )
                              }
                              className="flex h-9 w-6 shrink-0 items-center justify-center rounded-md text-[var(--ink-muted)]"
                            >
                              <Minus size={12} />
                            </button>
                          )}
                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label={`${exercise.name} set ${setEntry.setNumber} reps`}
                            value={String(setEntry.reps)}
                            onChange={(e) =>
                              updateSetField(
                                exercise.id,
                                setEntry.id,
                                'reps',
                                e.target.value,
                                trackingMode,
                              )
                            }
                            className="num-tabular h-10 w-full min-w-0 bg-transparent text-center text-[14px] font-bold text-[var(--ink-primary)] focus:outline-none"
                          />
                          {!isCompact && (
                            <button
                              type="button"
                              aria-label={`Increase ${exercise.name} set ${setEntry.setNumber} reps`}
                              onClick={() =>
                                stepSetField(
                                  exercise.id,
                                  setEntry.id,
                                  'reps',
                                  repStep,
                                  trackingMode,
                                )
                              }
                              className="flex h-9 w-6 shrink-0 items-center justify-center rounded-md text-[var(--ink-muted)]"
                            >
                              <Plus size={12} />
                            </button>
                          )}
                        </div>

                        {/* Optional RIR Cell */}
                        {showRirColumn && (
                          <button
                            type="button"
                            onClick={() =>
                              setActiveRirPicker((prev) =>
                                prev?.exId === exercise.id && prev?.setId === setEntry.id
                                  ? null
                                  : { exId: exercise.id, setId: setEntry.id },
                              )
                            }
                            aria-label={`Set RIR for ${exercise.name} set ${setEntry.setNumber}`}
                            className="num-tabular flex h-10 w-full items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[12px] font-bold"
                            style={{
                              color:
                                typeof setEntry.rir === 'number'
                                  ? 'var(--brand-primary)'
                                  : 'var(--ink-muted)',
                            }}
                          >
                            {typeof setEntry.rir === 'number' ? setEntry.rir : '-'}
                          </button>
                        )}

                        {/* Complete Check Button */}
                        <button
                          type="button"
                          aria-label={`Mark ${exercise.name} set ${setEntry.setNumber} complete`}
                          aria-pressed={setEntry.completed}
                          onClick={() => toggleSetCompleted(exercise.id, setEntry.id)}
                          className="flex h-10 w-10 items-center justify-center rounded-xl border transition-colors"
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
                          <Check size={17} strokeWidth={2.5} />
                        </button>
                      </div>

                      {/* Inline RIR Quick-Pick Row */}
                      {isRirOpen && (
                        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[var(--bg-surface)] p-1.5">
                          <span className="px-1 text-[10px] font-bold text-[var(--ink-muted)] uppercase">
                            Reps in reserve:
                          </span>
                          {RIR_CHOICES.map((choice) => (
                            <button
                              key={choice.label}
                              type="button"
                              onClick={() => updateSetRir(exercise.id, setEntry.id, choice.value)}
                              className="min-h-[30px] rounded-lg border px-2.5 text-[11px] font-bold"
                              style={{
                                backgroundColor:
                                  setEntry.rir === choice.value
                                    ? 'var(--brand-primary)'
                                    : 'var(--bg-surface-alt)',
                                borderColor:
                                  setEntry.rir === choice.value
                                    ? 'var(--brand-primary)'
                                    : 'var(--border-subtle)',
                                color:
                                  setEntry.rir === choice.value
                                    ? '#FFFFFF'
                                    : 'var(--ink-primary)',
                              }}
                            >
                              {choice.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Meta Row: Prev hint, Inline Plate Math, Live Private PR Chip, Copy & Delete Set */}
                      {!isCompact && (
                        <div className="flex flex-wrap items-center justify-between gap-1.5 px-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {setEntry.prevLabel && setEntry.prevLabel !== '-' && (
                              <span className="num-tabular text-[10px] font-semibold text-[var(--ink-muted)]">
                                Prev {setEntry.prevLabel}
                              </span>
                            )}
                            {plateBreakdown && plateBreakdown.perSide.length > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPlateSheetState({
                                    exerciseId: exercise.id,
                                    setId: setEntry.id,
                                    initialKg: setEntry.kg,
                                    barWeightKg: exBarWeight,
                                    initialMode: 'barbell',
                                  })
                                }
                                className="num-tabular rounded-lg bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-muted)] underline-offset-2 hover:underline"
                              >
                                {plateBreakdown.perSide.join(' + ')} kg/side ({exBarWeight} kg bar)
                              </button>
                            )}
                            {isPrRow && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wide text-[var(--brand-primary)] uppercase">
                                <Award size={11} />
                                <span>New Best e1RM</span>
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => copySetInExercise(exercise.id, setEntry.id)}
                              aria-label={`Copy ${exercise.name} set ${setEntry.setNumber}`}
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-surface)]"
                            >
                              <Copy size={12} />
                            </button>
                            {exercise.sets.length > 1 && (
                              <button
                                type="button"
                                onClick={() => deleteSetWithUndo(exercise.id, setEntry.id)}
                                aria-label={`Delete ${exercise.name} set ${setEntry.setNumber}`}
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--bg-surface)]"
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => addSetToExercise(exercise.id)}
                className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--bg-surface)] text-[13px] font-bold text-[var(--ink-primary)]"
              >
                <Plus size={15} />
                <span>Add Set</span>
              </button>
            </div>
          );
        })}

        {/* Browse 1,326 Exercises Library CTA */}
        <button
          type="button"
          onClick={() => setLibraryModalState({ mode: 'add' })}
          className="larch-flow-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[14px] font-bold text-[var(--ink-primary)]"
        >
          <Search size={16} className="text-[var(--brand-primary)]" />
          <span>Browse 1,326 Exercises</span>
        </button>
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
            className="larch-flow-btn flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-[12px] font-bold text-[var(--ink-primary)]"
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
          {/* Live Follower Autocomplete Partner Tag */}
          <div className="relative">
            <label className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3">
              <UserPlus size={15} className="shrink-0 text-[var(--ink-muted)]" />
              <input
                type="text"
                value={partnerTag}
                onFocus={() => setPartnerSuggestionsOpen(true)}
                onBlur={() => {
                  window.setTimeout(() => setPartnerSuggestionsOpen(false), 160);
                }}
                onChange={(e) => {
                  setPartnerTag(e.target.value);
                  setPartnerSuggestionsOpen(true);
                }}
                maxLength={30}
                placeholder="with @Partner (optional)"
                aria-label="Training partner tag"
                aria-autocomplete="list"
                className="min-h-[44px] w-full bg-transparent text-[13px] font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
              />
              {partnerTag && (
                <button
                  type="button"
                  aria-label="Clear partner tag"
                  onClick={() => setPartnerTag('')}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)]"
                >
                  <X size={13} />
                </button>
              )}
            </label>

            {partnerSuggestionsOpen && filteredPartnerSuggestions.length > 0 && (
              <div
                role="listbox"
                aria-label="Follower suggestions"
                className="absolute right-0 bottom-full left-0 z-30 mb-1.5 max-h-48 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-1.5"
                style={{ boxShadow: 'var(--shadow-float)' }}
              >
                {filteredPartnerSuggestions.map((follower) => (
                  <button
                    key={follower.id}
                    type="button"
                    role="option"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setPartnerTag(follower.handle);
                      setPartnerSuggestionsOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-surface)]"
                  >
                    {follower.avatarUrl ? (
                      <img
                        src={follower.avatarUrl}
                        alt={follower.name}
                        className="h-7 w-7 shrink-0 rounded-full object-cover object-top"
                      />
                    ) : (
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary-soft)] text-[11px] font-bold text-[var(--brand-primary)]">
                        {follower.initials}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-bold text-[var(--ink-primary)]">
                        {follower.name}
                      </p>
                      <p className="truncate text-[11px] font-semibold text-[var(--ink-muted)]">
                        {follower.handle} · {follower.city}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative flex items-center">
            <input
              type="text"
              value={humanNote}
              onChange={(e) => setHumanNote(e.target.value)}
              maxLength={140}
              placeholder="One-line note for future you (optional)"
              aria-label="Workout note"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2 pr-11 pl-3.5 text-[13px] font-semibold text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
            />
            <button
              type="button"
              onClick={() => void handleDictateReflection()}
              disabled={dictatingNote}
              aria-label={
                dictateRecording
                  ? 'Stop reflection dictation'
                  : humanNote.trim().length >= 4
                    ? 'Clean workout note with Dictate'
                    : 'Dictate workout note'
              }
              title={
                dictateRecording
                  ? 'Stop recording'
                  : humanNote.trim().length >= 4
                    ? 'Polish note with Sarvam Dictate'
                    : 'Speak note with Sarvam Dictate'
              }
              className={`absolute right-1.5 inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
                dictateRecording
                  ? 'bg-[#B91C1C] text-white'
                  : 'text-[var(--ink-muted)] hover:bg-[var(--bg-surface-alt)] hover:text-[var(--brand-primary)]'
              }`}
            >
              {dictatingNote ? (
                <Loader2 size={14} className="animate-spin" />
              ) : dictateRecording ? (
                <Square size={12} fill="currentColor" />
              ) : (
                <Mic size={15} />
              )}
            </button>
          </div>
          {dictateStatus && (
            <p
              role="status"
              aria-live="polite"
              className="rounded-xl bg-[var(--state-warning-bg)] px-3 py-1.5 text-[11.5px] font-semibold text-[var(--state-warning-ink)]"
            >
              {dictateStatus}
            </p>
          )}
        </div>
      </section>

      {/* Speak to Log Voice Assistant Overlay */}
      {voicePanelOpen && (
        <div
          role="dialog"
          aria-label="Speak to Log Assistant"
          className="fixed inset-0 z-50 flex flex-col justify-end"
        >
          <button
            type="button"
            aria-label="Close voice assistant"
            onClick={closeVoicePanel}
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          />

          <div className="relative z-10 mx-auto flex w-full max-w-[390px] flex-col items-stretch gap-2.5 px-3 pb-4">
            {/* Optional Quick Actions Menu from '+' */}
            {assistantPlusOpen && (
              <div className="w-full rounded-[22px] border border-white/12 bg-[#161310]/95 p-2 text-white shadow-2xl backdrop-blur-xl">
                <button
                  type="button"
                  onClick={() => {
                    closeVoicePanel();
                    setSplitError(null);
                    setSplitModalOpen(true);
                  }}
                  className="flex min-h-[42px] w-full items-center gap-2.5 rounded-2xl px-3 text-left text-[13px] font-bold text-white/95 hover:bg-white/10"
                >
                  <FileSpreadsheet size={15} className="text-[#F59E0B]" />
                  <span>Scan Trainer Split Sheet (Document AI)</span>
                </button>
                {SAMPLE_VOICE_CLIPS.map((clip) => (
                  <button
                    key={clip.id}
                    type="button"
                    disabled={voicePhase === 'transcribing' || voicePhase === 'parsing'}
                    onClick={() => {
                      setAssistantPlusOpen(false);
                      void handleSampleVoiceClip(clip);
                    }}
                    className="flex min-h-[40px] w-full items-center gap-2.5 rounded-2xl px-3 text-left text-[12.5px] font-semibold text-white/85 hover:bg-white/10"
                  >
                    <Mic size={14} className="text-[#F59E0B]" />
                    <span className="truncate">Try: {clip.label}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Status / Transcript / Quick Type & Sample Recovery Card */}
            <div className="flex flex-col gap-2 rounded-[22px] border border-white/12 bg-[#1D1813]/95 p-3 text-white shadow-xl backdrop-blur-xl">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-bold text-white/95" aria-live="polite">
                    {voicePhase === 'recording' ? (
                      <>
                        {isMobileVoiceBrowser() ? 'Recording' : 'Listening'} (
                        <span ref={voiceElapsedRef}>0:00</span>) · Tap Stop when done
                      </>
                    ) : voicePhase === 'transcribing' ? (
                      'Transcribing with Sarvam Saaras...'
                    ) : voicePhase === 'parsing' ? (
                      'Structuring sets with Sarvam 105B...'
                    ) : (
                      voiceMessage || 'Tap the red mic and speak your sets naturally'
                    )}
                  </p>
                  {voicePhase === 'recording' && isMobileVoiceBrowser() && (
                    <p className="mt-1 text-[11.5px] leading-snug font-medium text-white/70">
                      Capturing wideband audio for Sarvam Saaras. Transcript appears after you tap Stop.
                    </p>
                  )}
                  {(voiceHeardTranscript || voiceLiveTranscript) && (
                    <p
                      aria-live="polite"
                      className="mt-1.5 rounded-lg bg-white/8 px-2.5 py-1.5 text-[12px] leading-snug font-medium text-[#FCD34D]"
                    >
                      <span className="mr-1 font-bold text-white/75">
                        {voicePhase === 'recording' ? 'Hearing:' : 'Heard:'}
                      </span>
                      &ldquo;{voiceHeardTranscript || voiceLiveTranscript}&rdquo;
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="Dismiss voice sheet"
                  onClick={closeVoicePanel}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white"
                >
                  <X size={15} />
                </button>
              </div>

              {/* Quick Type Fallback (always available when mic is blocked or noisy gym) */}
              <form onSubmit={handleTypedVoiceFallback} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={voiceTextDraft}
                  onChange={(e) => setVoiceTextDraft(e.target.value)}
                  disabled={
                    voicePhase === 'recording' ||
                    voicePhase === 'transcribing' ||
                    voicePhase === 'parsing'
                  }
                  maxLength={280}
                  aria-label="Type sets to log"
                  placeholder="Or type: Bench press 60kg 3 sets of 8"
                  className="min-h-[38px] flex-1 rounded-xl border border-white/15 bg-white/8 px-3 text-[12.5px] font-medium text-white placeholder:text-white/50 focus:border-[#F59E0B] focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Parse typed sets"
                  disabled={
                    voiceTextDraft.trim().length < 2 ||
                    voicePhase === 'recording' ||
                    voicePhase === 'transcribing' ||
                    voicePhase === 'parsing'
                  }
                  className="flex h-[38px] shrink-0 items-center justify-center gap-1 rounded-xl bg-[#F59E0B] px-3 text-[12px] font-bold text-[#14110E] disabled:opacity-45"
                >
                  <Send size={13} />
                  <span>Log</span>
                </button>
              </form>

              {/* Quick 1-Tap Demo Clips when mic errors or idle */}
              {voicePhase === 'error' && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {SAMPLE_VOICE_CLIPS.slice(0, 2).map((clip) => (
                    <button
                      key={clip.id}
                      type="button"
                      onClick={() => void handleSampleVoiceClip(clip)}
                      className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/90 hover:bg-white/15"
                    >
                      Try: {clip.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Main Dark Glass Assistant Dock */}
            <div className="flex h-[62px] w-full items-center justify-between gap-3 rounded-[22px] border border-white/14 bg-[#181410]/95 px-2.5 shadow-[0_18px_48px_rgba(0,0,0,0.68)] backdrop-blur-xl">
              {/* Left '+' Trigger */}
              <button
                type="button"
                aria-label="More voice and scan options"
                onClick={() => setAssistantPlusOpen((prev) => !prev)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white/90 transition-colors hover:bg-white/10"
              >
                <Plus
                  size={22}
                  strokeWidth={1.8}
                  className={`transition-transform duration-200 ${assistantPlusOpen ? 'rotate-45' : ''}`}
                />
              </button>

              {/* Center Live Mic-Level Equalizer Bars (DOM-ref animated, zero React re-renders) */}
              <div
                aria-hidden="true"
                className="flex h-8 flex-1 items-center justify-center gap-[5px]"
              >
                {VOICE_BAR_SHAPES.map((shape, idx) => {
                  const baseHeight = Math.round(10 + shape * 14);
                  return (
                    <span
                      key={idx}
                      ref={(el) => {
                        voiceBarRefs.current[idx] = el;
                      }}
                      className={`w-[3px] rounded-[2px] transition-all duration-100 ${
                        voicePhase === 'recording'
                          ? 'bg-[#F59E0B]'
                          : voicePhase === 'transcribing' || voicePhase === 'parsing'
                            ? 'larch-wave-bar bg-white/90'
                            : 'bg-white/65'
                      }`}
                      style={{
                        height: `${baseHeight}px`,
                        animationDelay: `${idx * 85}ms`,
                      }}
                    />
                  );
                })}
              </div>

              {/* Right Circular Red Mic Action */}
              <button
                type="button"
                onClick={() => void handleToggleRecording()}
                disabled={voicePhase === 'transcribing' || voicePhase === 'parsing'}
                aria-label={voicePhase === 'recording' ? 'Stop listening' : 'Start voice logging'}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#B91C1C] text-white shadow-md transition-transform active:scale-95 disabled:opacity-60"
              >
                {voicePhase === 'recording' ? (
                  <Square size={16} fill="currentColor" />
                ) : voicePhase === 'transcribing' || voicePhase === 'parsing' ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <Mic size={19} strokeWidth={2.2} />
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sticky Finish CTA (fCore FlowButton) */}
      <FlowButton
        variant="primary"
        fullWidth
        disabled={finishing || exercises.length === 0}
        onClick={handleFinish}
        className="min-h-[54px] text-[16px]"
      >
        {finishing ? <Loader2 size={18} className="animate-spin" /> : <Check size={19} />}
        <span>{finishing ? copy.savingBtn : copy.finishCheckpointBtn}</span>
      </FlowButton>

      {/* 1,326-Exercise Library Modal (Add & Machine-Taken Swap) */}
      {libraryModalState && (
        <ExerciseLibraryModal
          mode={libraryModalState.mode}
          initialMuscle={
            libraryModalState.mode === 'swap' ? libraryModalState.primaryMuscle : 'all'
          }
          swapSourceName={
            libraryModalState.mode === 'swap' ? libraryModalState.sourceName : undefined
          }
          customExercises={customExercises}
          ownedEquipment={equipmentProfile.ownedEquipment}
          gender={profile.bodyDiagramGender ?? 'male'}
          onSelectExercise={handleSelectCatalogExercise}
          onCreateCustomExercise={onSaveCustomExercise}
          onClose={() => setLibraryModalState(null)}
        />
      )}

      {/* Barbell Plates & Dumbbell Load Calculator Sheet */}
      {plateSheetState && (
        <PlateCalculatorSheet
          initialKg={plateSheetState.initialKg}
          barWeightKg={plateSheetState.barWeightKg}
          initialMode={plateSheetState.initialMode}
          availablePlatesKg={equipmentProfile.availablePlatesKg}
          onApplyKg={(kg) =>
            updateSetField(plateSheetState.exerciseId, plateSheetState.setId, 'kg', String(kg))
          }
          onClose={() => setPlateSheetState(null)}
        />
      )}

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
                className="larch-flow-btn flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[14px] font-bold text-[var(--ink-primary)]"
              >
                <Camera size={17} />
                <span>Upload / Snap Trainer Sheet</span>
              </button>

              <button
                type="button"
                disabled={splitLoading}
                onClick={handleImportSampleSplit}
                className="larch-flow-btn flex min-h-[48px] items-center justify-center gap-2 rounded-xl text-[14px] font-bold"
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
                      className="larch-flow-btn mt-1 min-h-[44px] w-full rounded-xl bg-[var(--brand-primary-soft)] text-[13px] font-bold text-[var(--brand-primary)]"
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
