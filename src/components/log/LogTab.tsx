import React, { useMemo, useState } from 'react';
import { Check, Lock, ShieldCheck, Sparkles, Wand2 } from 'lucide-react';
import type {
  ExerciseBlock,
  ReadinessRequest,
  ReadinessResponse,
  UserProfile,
  WorkoutCheckpoint,
} from '../../contracts/types';
import { sanitizeUserText } from '../../lib/sanitizer';
import { fetchReadiness, parseWorkoutTranscript } from '../../lib/sarvamClient';
import { SAMPLE_VOICE_CLIPS } from '../../lib/seedData';
import {
  aggregateMuscleIntensity,
  computeRelativeMilestone,
  computeTotalVolume,
} from '../../lib/workoutLogic';
import { MuscleHeatmap } from '../common/MuscleHeatmap';

export interface LogTabProps {
  profile: UserProfile;
  checkpoints: WorkoutCheckpoint[];
  onFinishCheckpoint: (checkpoint: WorkoutCheckpoint) => Promise<void>;
}

const READINESS_LABELS: Record<ReadinessResponse['decision'], { label: string; bg: string; ink: string }> = {
  push: {
    label: 'Push Cleanly',
    bg: 'var(--state-success-bg)',
    ink: 'var(--state-success-ink)',
  },
  steady: {
    label: 'Steady Rhythm',
    bg: 'var(--brand-primary-soft)',
    ink: 'var(--brand-primary)',
  },
  go_easy: {
    label: 'Go Easy & Recover',
    bg: 'var(--state-warning-bg)',
    ink: 'var(--state-warning-ink)',
  },
};

export const LogTab: React.FC<LogTabProps> = ({
  profile,
  checkpoints,
  onFinishCheckpoint,
}) => {
  const [energy, setEnergy] = useState<ReadinessRequest['energy']>('medium');
  const [soreness, setSoreness] = useState<ReadinessRequest['soreness']>('mild');
  const [sleep, setSleep] = useState<ReadinessRequest['sleep']>('good');
  const [readinessLoading, setReadinessLoading] = useState(false);
  const [readiness, setReadiness] = useState<ReadinessResponse | null>(null);

  const [sessionTitle, setSessionTitle] = useState('Push & Core');
  const [logInput, setLogInput] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parseStatus, setParseStatus] = useState<string | null>(null);
  const [milestoneHint, setMilestoneHint] = useState<string | null>(null);
  const [exercises, setExercises] = useState<ExerciseBlock[]>([]);
  const [saving, setSaving] = useState(false);

  const weeklySessions = useMemo(() => {
    const sevenDaysAgo = Date.now() - 7 * 86_400_000;
    return checkpoints.filter((c) => c.createdAt >= sevenDaysAgo).length;
  }, [checkpoints]);

  const muscleIntensity = useMemo(
    () => aggregateMuscleIntensity(exercises),
    [exercises],
  );

  const handleCheckReadiness = async () => {
    setReadinessLoading(true);
    try {
      const res = await fetchReadiness({
        energy,
        soreness,
        sleep,
        sessionsThisWeek: weeklySessions,
      });
      setReadiness(res);
    } finally {
      setReadinessLoading(false);
    }
  };

  const handleParseLog = async (rawText?: string) => {
    const source = sanitizeUserText(rawText ?? logInput, 800);
    if (source.length < 3) {
      setParseStatus('Enter a quick gym note (English or Hinglish) first.');
      return;
    }
    setParsing(true);
    setParseStatus(null);
    try {
      const parsed = await parseWorkoutTranscript({
        transcript: source,
        languageHint: profile.voiceLanguage,
      });
      const mapped: ExerciseBlock[] = parsed.exercises.map((ex, idx) => ({
        id: `ex-${Date.now()}-${idx}`,
        name: ex.name,
        muscleGroups: ex.muscleGroups,
        sets: ex.sets.map((s, sIdx) => ({
          id: `set-${Date.now()}-${idx}-${sIdx}`,
          setNumber: sIdx + 1,
          kg: s.kg,
          reps: s.reps,
          completed: true,
        })),
      }));
      setExercises(mapped);
      setMilestoneHint(parsed.relativeMilestoneHint);
      setParseStatus(
        parsed.fallbackUsed
          ? `Parsed ${mapped.length} exercises offline.`
          : `Parsed ${mapped.length} exercises via Sarvam 105B (${parsed.latencyMs}ms).`,
      );
    } finally {
      setParsing(false);
    }
  };

  const handleSaveCheckpoint = async () => {
    if (exercises.length === 0 || saving) return;
    setSaving(true);
    try {
      const nextNum = checkpoints.length + 1;
      const totalVol = computeTotalVolume(exercises);
      const prevVol = checkpoints[checkpoints.length - 1]
        ? computeTotalVolume(checkpoints[checkpoints.length - 1].exercises)
        : 0;
      const muscles = Array.from(new Set(exercises.flatMap((e) => e.muscleGroups)));
      const milestone =
        milestoneHint || computeRelativeMilestone(nextNum, muscles, totalVol, prevVol);

      const cp: WorkoutCheckpoint = {
        id: `cp-${Date.now()}`,
        checkpointNumber: nextNum,
        dateISO: new Date().toISOString().slice(0, 10),
        title: sanitizeUserText(sessionTitle, 48) || `Checkpoint #${nextNum}`,
        exercises,
        muscleIntensity,
        relativeMilestone: milestone,
        sharedVisibility: 'private',
        createdAt: Date.now(),
      };
      await onFinishCheckpoint(cp);
      setExercises([]);
      setLogInput('');
      setMilestoneHint(null);
      setParseStatus(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 px-5 pt-4 pb-8">
      <header>
        <p className="text-[12px] font-bold uppercase tracking-[0.05em] text-[var(--brand-primary)]">
          Checkpoint #{checkpoints.length + 1}
        </p>
        <h1 className="mt-0.5 font-display text-[22px] leading-tight font-bold tracking-[-0.02em] text-[var(--ink-primary)]">
          Log Today&apos;s Session
        </h1>
        <p className="mt-1 text-[13px] font-medium text-[var(--ink-muted)]">
          No workout timers, no GPS pins, no calorie guilt. Just honest sets.
        </p>
      </header>

      {/* Sarvam Prism Readiness Cue */}
      <section
        className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-[var(--brand-primary)]" />
            <h2 className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
              Pre-Session Readiness
            </h2>
          </div>
          <span className="rounded-full bg-[var(--brand-primary-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--brand-primary)]">
            Sarvam Prism
          </span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div>
            <span className="text-[11px] font-bold text-[var(--ink-muted)]">Energy</span>
            <select
              aria-label="Energy level"
              value={energy}
              onChange={(e) => setEnergy(e.target.value as ReadinessRequest['energy'])}
              className="mt-1 min-h-[40px] w-full rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[12px] font-bold text-[var(--ink-primary)]"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
          <div>
            <span className="text-[11px] font-bold text-[var(--ink-muted)]">Soreness</span>
            <select
              aria-label="Muscle soreness"
              value={soreness}
              onChange={(e) => setSoreness(e.target.value as ReadinessRequest['soreness'])}
              className="mt-1 min-h-[40px] w-full rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[12px] font-bold text-[var(--ink-primary)]"
            >
              <option value="fresh">Fresh</option>
              <option value="mild">Mild</option>
              <option value="sore">Sore</option>
            </select>
          </div>
          <div>
            <span className="text-[11px] font-bold text-[var(--ink-muted)]">Sleep</span>
            <select
              aria-label="Sleep quality"
              value={sleep}
              onChange={(e) => setSleep(e.target.value as ReadinessRequest['sleep'])}
              className="mt-1 min-h-[40px] w-full rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[12px] font-bold text-[var(--ink-primary)]"
            >
              <option value="good">Good</option>
              <option value="okay">Okay</option>
              <option value="short">Short</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          disabled={readinessLoading}
          onClick={() => void handleCheckReadiness()}
          className="larch-flow-btn mt-3 flex min-h-[44px] w-full items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-[13px] font-bold text-[var(--ink-primary)]"
        >
          {readinessLoading ? 'Checking readiness...' : 'Get Readiness Cue'}
        </button>

        {readiness && (
          <div
            className="mt-3 rounded-[14px] p-3"
            style={{
              backgroundColor: READINESS_LABELS[readiness.decision].bg,
              color: READINESS_LABELS[readiness.decision].ink,
            }}
          >
            <div className="flex items-center justify-between text-[12px] font-extrabold">
              <span>{READINESS_LABELS[readiness.decision].label}</span>
              <span className="num-tabular">{Math.round(readiness.confidence * 100)}% fit</span>
            </div>
            <p className="mt-1 text-[12px] font-semibold text-[var(--ink-primary)]">
              {readiness.partnerNote}
            </p>
          </div>
        )}
      </section>

      {/* Sarvam 105B Hinglish / English Workout Parser */}
      <section
        className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-4"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wand2 size={16} className="text-[var(--brand-primary)]" />
            <h2 className="font-display text-[15px] font-bold text-[var(--ink-primary)]">
              Hinglish &amp; Natural Log Parser
            </h2>
          </div>
          <span className="rounded-full bg-[var(--brand-accent-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--brand-accent)]">
            Sarvam 105B
          </span>
        </div>

        <label className="mt-3 block text-[12px] font-bold text-[var(--ink-muted)]">
          Session title
          <input
            type="text"
            value={sessionTitle}
            onChange={(e) => setSessionTitle(e.target.value)}
            maxLength={48}
            className="mt-1 min-h-[42px] w-full rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13px] font-bold text-[var(--ink-primary)]"
          />
        </label>

        <label className="mt-3 block text-[12px] font-bold text-[var(--ink-muted)]">
          Describe what you lifted
          <textarea
            rows={3}
            value={logInput}
            onChange={(e) => setLogInput(e.target.value)}
            placeholder="e.g. Incline dumbbell press 22 kilo 3 sets of 10, lat pulldown 55 kg 4 sets of 8"
            className="mt-1 w-full rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-[13px] font-medium text-[var(--ink-primary)]"
          />
        </label>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {SAMPLE_VOICE_CLIPS.slice(0, 2).map((clip) => (
            <button
              key={clip.id}
              type="button"
              onClick={() => {
                setLogInput(clip.transcript);
                void handleParseLog(clip.transcript);
              }}
              className="min-h-[36px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[11px] font-bold text-[var(--ink-primary)]"
            >
              Try: {clip.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={parsing}
          onClick={() => void handleParseLog()}
          className="larch-flow-btn mt-3 flex min-h-[46px] w-full items-center justify-center rounded-full bg-[var(--brand-primary)] px-4 text-[14px] font-bold text-[var(--brand-primary-ink)]"
        >
          {parsing ? 'Parsing with Sarvam 105B...' : 'Parse Sets with Sarvam 105B'}
        </button>

        {parseStatus && (
          <p aria-live="polite" className="mt-2 text-center text-[12px] font-semibold text-[var(--ink-muted)]">
            {parseStatus}
          </p>
        )}

        {exercises.length > 0 && (
          <div className="mt-4 flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold text-[var(--ink-primary)]">
                Parsed Exercises ({exercises.length})
              </span>
              <MuscleHeatmap intensity={muscleIntensity} compact />
            </div>

            <ul className="divide-y divide-[var(--border-subtle)]">
              {exercises.map((ex) => (
                <li key={ex.id} className="py-2 first:pt-0 last:pb-0">
                  <p className="text-[13px] font-bold text-[var(--ink-primary)]">{ex.name}</p>
                  <p className="num-tabular mt-0.5 text-[12px] font-semibold text-[var(--ink-muted)]">
                    {ex.sets.length} sets · {ex.sets[0]?.kg ?? 0} kg x {ex.sets[0]?.reps ?? 0} reps
                  </p>
                </li>
              ))}
            </ul>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveCheckpoint()}
              className="larch-flow-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[var(--brand-primary)] px-5 text-[14px] font-bold text-[var(--brand-primary-ink)]"
            >
              <Check size={17} strokeWidth={2.6} />
              {saving ? 'Saving Checkpoint...' : 'Lock In Today’s Checkpoint'}
            </button>
          </div>
        )}
      </section>

      {/* Honest Private Weights & On-Device Storage Guarantee */}
      <footer className="flex flex-col gap-2 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-3.5 text-[12px] font-semibold text-[var(--ink-muted)]">
        <p className="flex items-center gap-2 text-[var(--ink-primary)]">
          <Lock size={14} className="shrink-0 text-[var(--brand-primary)]" />
          Weights stay private by default. Remember, you only fool yourself.
        </p>
        <p className="flex items-center gap-2">
          <ShieldCheck size={14} className="shrink-0 text-[var(--brand-primary)]" />
          Stored only on your device in IndexedDB. Voice &amp; Document AI split scan land in Day 2.
        </p>
      </footer>
    </div>
  );
};
