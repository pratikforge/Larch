import {
  ALL_MUSCLE_GROUPS,
  type ExerciseBlock,
  type MuscleGroup,
  type MuscleIntensityMap,
  type ParsedExerciseDraft,
} from '../contracts/types.js';
import { sanitizeUserText } from './sanitizer.js';

export function createEmptyMuscleMap(): MuscleIntensityMap {
  return {
    chest: 0,
    back: 0,
    shoulders: 0,
    biceps: 0,
    triceps: 0,
    quads: 0,
    hamstrings: 0,
    glutes: 0,
    calves: 0,
    core: 0,
  };
}

/**
 * Computes smooth sinusoidal S-curve node coordinates in O(N).
 * Oscillates cleanly: 50% -> 70% -> 50% -> 30% -> 50% of container width.
 */
export function computeSCurveNodes(
  count: number,
  width: number,
  stepY: number,
): Array<{ index: number; x: number; y: number }> {
  const safeCount = Math.max(0, Math.floor(count));
  const safeWidth = Math.max(120, width);
  const safeStepY = Math.max(24, stepY);
  const nodes: Array<{ index: number; x: number; y: number }> = [];

  for (let i = 0; i < safeCount; i++) {
    const ratio = 0.5 + 0.2 * Math.sin((i * Math.PI) / 2);
    nodes.push({
      index: i,
      x: Math.round(safeWidth * ratio),
      y: Math.round(safeStepY * (i + 0.5)),
    });
  }

  return nodes;
}

/**
 * Aggregates set counts per muscle group into 0..3 heatmap levels in O(N).
 * Levels: 0 sets -> 0, 1-3 sets -> 1, 4-8 sets -> 2, 9+ sets -> 3.
 */
export function aggregateMuscleIntensity(exercises: ExerciseBlock[]): MuscleIntensityMap {
  const counts: Record<MuscleGroup, number> = {
    chest: 0,
    back: 0,
    shoulders: 0,
    biceps: 0,
    triceps: 0,
    quads: 0,
    hamstrings: 0,
    glutes: 0,
    calves: 0,
    core: 0,
  };

  for (let i = 0; i < exercises.length; i++) {
    const ex = exercises[i];
    let completedCount = 0;
    for (let j = 0; j < ex.sets.length; j++) {
      if (ex.sets[j].completed) {
        completedCount++;
      }
    }
    const effectiveSets = completedCount > 0 ? completedCount : ex.sets.length;
    for (let k = 0; k < ex.muscleGroups.length; k++) {
      const muscle = ex.muscleGroups[k];
      counts[muscle] += effectiveSets;
    }
  }

  const map = createEmptyMuscleMap();
  for (let i = 0; i < ALL_MUSCLE_GROUPS.length; i++) {
    const muscle = ALL_MUSCLE_GROUPS[i];
    const total = counts[muscle];
    if (total >= 9) {
      map[muscle] = 3;
    } else if (total >= 4) {
      map[muscle] = 2;
    } else if (total >= 1) {
      map[muscle] = 1;
    } else {
      map[muscle] = 0;
    }
  }

  return map;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/**
 * O(1) bounded LRU cache with TTL backed by Map insertion ordering.
 */
export class BoundedLruCache<T> {
  private readonly maxSize: number;
  private readonly ttlMs: number;
  private readonly store = new Map<string, CacheEntry<T>>();

  constructor(maxSize: number, ttlMs: number) {
    this.maxSize = Math.max(1, maxSize);
    this.ttlMs = Math.max(1000, ttlMs);
  }

  get size(): number {
    return this.store.size;
  }

  get(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      return undefined;
    }
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxSize) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, {
      value,
      expiresAt: Date.now() + this.ttlMs,
    });
  }
}

export function computeTotalVolume(exercises: ExerciseBlock[]): number {
  let total = 0;
  for (let i = 0; i < exercises.length; i++) {
    const ex = exercises[i];
    let hasCompleted = false;
    for (let j = 0; j < ex.sets.length; j++) {
      if (ex.sets[j].completed) {
        hasCompleted = true;
        break;
      }
    }
    for (let j = 0; j < ex.sets.length; j++) {
      const set = ex.sets[j];
      if (!hasCompleted || set.completed) {
        total += Math.max(0, set.kg) * Math.max(0, set.reps);
      }
    }
  }
  return Math.round(total);
}

/**
 * Celebrates consistency and relative progress without exposing raw weight numbers.
 */
export function computeRelativeMilestone(
  checkpointNumber: number,
  muscles: MuscleGroup[],
  currentVolume: number,
  previousVolume: number,
): string {
  const cp = Math.max(1, Math.floor(checkpointNumber));
  if (previousVolume > 0 && currentVolume > previousVolume) {
    const rawPct = Math.round(((currentVolume - previousVolume) / previousVolume) * 100);
    const clampedPct = Math.min(45, Math.max(2, rawPct));
    return `Stronger +${clampedPct}% session output on Checkpoint #${cp}`;
  }
  if (muscles.length > 0) {
    const focus = muscles
      .slice(0, 2)
      .map((m) => m.charAt(0).toUpperCase() + m.slice(1))
      .join(' & ');
    return `Checkpoint #${cp} locked in (${focus} focus)`;
  }
  return `Checkpoint #${cp} complete. Showing up always counts.`;
}

function parseIsoDayUtc(iso: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) {
    const fallback = Date.parse(iso);
    return Number.isNaN(fallback) ? Date.now() : fallback;
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return Date.UTC(year, month, day);
}

export function computeDaysOut(targetDateISO: string, fromDateISO?: string): number {
  const targetMs = parseIsoDayUtc(targetDateISO);
  const fromMs = fromDateISO
    ? parseIsoDayUtc(fromDateISO)
    : parseIsoDayUtc(new Date().toISOString().slice(0, 10));
  const diffDays = Math.round((targetMs - fromMs) / 86_400_000);
  return Math.max(0, diffDays);
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [43, 93, 71];
  }
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function toHexByte(value: number): string {
  return Math.max(0, Math.min(255, Math.round(value)))
    .toString(16)
    .padStart(2, '0');
}

export function blendHexColors(hexA: string, hexB: string, ratioA: number): string {
  const r = Math.max(0, Math.min(1, ratioA));
  const [rA, gA, bA] = parseHexRgb(hexA);
  const [rB, gB, bB] = parseHexRgb(hexB);
  const red = rA * r + rB * (1 - r);
  const green = gA * r + gB * (1 - r);
  const blue = bA * r + bB * (1 - r);
  return `#${toHexByte(red)}${toHexByte(green)}${toHexByte(blue)}`;
}

export function inferMuscleGroups(exerciseName: string): MuscleGroup[] {
  const lower = exerciseName.toLowerCase();
  const matched = new Set<MuscleGroup>();

  if (/(bench|incline|chest|pec|pushup|push-up|fly|dip)/.test(lower)) {
    matched.add('chest');
    matched.add('triceps');
  }
  if (/(incline|shoulder|overhead|ohp|military|lateral|delt|arnold)/.test(lower)) {
    matched.add('shoulders');
  }
  if (/(row|pulldown|pull-down|pullup|pull-up|chinup|lat|deadlift|back|face pull)/.test(lower)) {
    matched.add('back');
    matched.add('biceps');
  }
  if (/(curl|bicep|hammer)/.test(lower)) {
    matched.add('biceps');
  }
  if (/(tricep|pushdown|skullcrusher|extension)/.test(lower)) {
    matched.add('triceps');
  }
  if (/(squat|leg press|lunge|split squat|quad|sled|wall ball|burpee|run|ski)/.test(lower)) {
    matched.add('quads');
    matched.add('glutes');
  }
  if (/(rdl|romanian|hamstring|leg curl|deadlift|hip thrust)/.test(lower)) {
    matched.add('hamstrings');
    matched.add('glutes');
  }
  if (/(calf|calves)/.test(lower)) {
    matched.add('calves');
  }
  if (/(plank|crunch|ab|core|carry|farmer|woodchop)/.test(lower)) {
    matched.add('core');
  }

  if (matched.size === 0) {
    return ['chest', 'core'];
  }
  return Array.from(matched).slice(0, 4);
}

function titleCaseExercise(raw: string): string {
  const cleaned = sanitizeUserText(raw, 80)
    .replace(/\b(aaj|maine|kiya|kiye|kara|kare|did|today|then|phir|aur)\b/gi, ' ')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length < 2) {
    return 'Strength Movement';
  }

  return cleaned
    .split(' ')
    .map((word) => (word.length > 0 ? word[0].toUpperCase() + word.slice(1).toLowerCase() : ''))
    .join(' ')
    .slice(0, 80);
}

function isAttributeOnlyClause(clause: string): boolean {
  const stripped = clause
    .replace(/\b\d+(?:\.\d+)?\s*(?:kg|kgs|kilo|kilos|lbs?|reps?|sets?|secs?|seconds?|mins?|minutes?)\b/gi, ' ')
    .replace(/\b\d{1,2}\s*[xX*]\s*\d{1,3}\b/g, ' ')
    .replace(/\b(?:of|at|with|for|each|total|only|ke|ka|ki|pe|par)\b/gi, ' ')
    .replace(/[^a-zA-Z]/g, '')
    .trim();
  return stripped.length < 2;
}

/**
 * Deterministic offline parser for English & Hinglish gym voice transcripts.
 * Never throws; always returns schema-valid exercise drafts.
 */
export function parseWorkoutFallback(transcript: string): {
  exercises: ParsedExerciseDraft[];
  relativeMilestoneHint: string;
} {
  const safeTranscript = sanitizeUserText(transcript, 800);
  const rawTokens = safeTranscript
    .split(/[,;\n]+|\b(?:and then|then|aur|phir)\b/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  // Merge comma-separated numeric attribute clauses (e.g. "Chest press, 3 kgs, 10 reps, 5 sets.")
  // back into the preceding exercise instead of splitting one movement into multiple entries.
  const rawSegments: string[] = [];
  for (const token of rawTokens) {
    if (rawSegments.length > 0 && isAttributeOnlyClause(token)) {
      rawSegments[rawSegments.length - 1] = `${rawSegments[rawSegments.length - 1]} ${token}`;
    } else {
      rawSegments.push(token);
    }
  }

  const segments = rawSegments.length > 0 ? rawSegments : [safeTranscript || 'Strength Circuit'];
  const exercises: ParsedExerciseDraft[] = [];

  for (const segment of segments.slice(0, 10)) {
    // Extract weight: "20 kilo", "55 kg", "60kg", "20kgs"
    const weightMatch = /(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilo|kilos)\b/i.exec(segment);
    const isLikelyBodyweight =
      !weightMatch && /\b(push[\s-]?ups?|pull[\s-]?ups?|chin[\s-]?ups?|plank|dips?|crunch|burpees?|sit[\s-]?ups?)\b/i.test(segment);
    const kg = weightMatch
      ? Math.max(0, Math.min(600, Math.round(Number(weightMatch[1]) * 2) / 2))
      : isLikelyBodyweight
        ? 0
        : 20;

    // Extract sets x reps: "3 sets of 10", "4 sets 6 reps", "10 reps 5 sets", "3x8", "3 x 10"
    let setCount = 3;
    let reps = 10;

    const setsOfMatch = /(\d{1,2})\s*sets?\s*(?:of\s*)?(\d{1,3})(?:\s*reps?)?/i.exec(segment);
    const xMatch = /(\d{1,2})\s*[xX*]\s*(\d{1,3})/.exec(segment);
    const separateSetsMatch = /(\d{1,2})\s*sets?\b/i.exec(segment);
    const separateRepsMatch = /(\d{1,3})\s*reps?\b/i.exec(segment);

    if (setsOfMatch) {
      setCount = Math.max(1, Math.min(12, Number(setsOfMatch[1])));
      reps = Math.max(1, Math.min(200, Number(setsOfMatch[2])));
    } else if (xMatch) {
      setCount = Math.max(1, Math.min(12, Number(xMatch[1])));
      reps = Math.max(1, Math.min(200, Number(xMatch[2])));
    } else if (separateSetsMatch || separateRepsMatch) {
      setCount = separateSetsMatch ? Math.max(1, Math.min(12, Number(separateSetsMatch[1]))) : 1;
      reps = separateRepsMatch ? Math.max(1, Math.min(200, Number(separateRepsMatch[1]))) : 10;
    }

    // Derive exercise name by stripping numeric weight/set/rep clauses
    const strippedName = segment
      .replace(/(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilo|kilos)\b/gi, ' ')
      .replace(/(\d{1,2})\s*sets?\s*(?:of\s*)?(\d{1,3})(?:\s*reps?)?/gi, ' ')
      .replace(/(\d{1,2})\s*[xX*]\s*(\d{1,3})/g, ' ')
      .replace(/(\d{1,2})\s*sets?\b/gi, ' ')
      .replace(/(\d{1,3})\s*reps?\b/gi, ' ')
      .replace(/\b(at|with|for|of|ke|ka|ki|pe|par)\b/gi, ' ');

    const name = titleCaseExercise(strippedName);
    const muscleGroups = inferMuscleGroups(name);
    const sets = Array.from({ length: setCount }, () => ({ kg, reps }));

    exercises.push({
      name,
      muscleGroups,
      sets,
    });
  }

  if (exercises.length === 0) {
    exercises.push({
      name: 'Strength Session',
      muscleGroups: ['chest', 'core'],
      sets: [
        { kg: 20, reps: 10 },
        { kg: 20, reps: 10 },
        { kg: 20, reps: 10 },
      ],
    });
  }

  const totalSets = exercises.reduce((acc, ex) => acc + ex.sets.length, 0);
  const relativeMilestoneHint = `${exercises.length} movements logged (${totalSets} solid sets). Showing up always counts.`;

  return {
    exercises,
    relativeMilestoneHint,
  };
}

function normalizeExerciseKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ');
}

export interface MergeVoiceDraftsResult {
  nextExercises: ExerciseBlock[];
  touchedIds: string[];
  updatedCount: number;
  addedCount: number;
}

/**
 * Merges voice-parsed exercises into the active workout log:
 * - Matches existing exercises case-insensitively and fills uncompleted sets in place first,
 *   then appends any extra logged sets cleanly without creating duplicate exercise cards.
 * - Appends brand-new exercises cleanly with bodyweight mode inferred when all sets have 0 kg.
 */
export function mergeParsedDraftsIntoExercises(
  existing: ExerciseBlock[],
  drafts: ParsedExerciseDraft[],
  stamp = Date.now(),
): MergeVoiceDraftsResult {
  const nextExercises: ExerciseBlock[] = existing.map((ex) => ({
    ...ex,
    sets: ex.sets.map((s) => ({ ...s })),
  }));
  const touchedIds: string[] = [];
  let updatedCount = 0;
  let addedCount = 0;

  for (let dIdx = 0; dIdx < drafts.length; dIdx += 1) {
    const draft = drafts[dIdx];
    const draftKey = normalizeExerciseKey(draft.name);
    if (!draftKey || draft.sets.length === 0) continue;

    const matchIndex = nextExercises.findIndex(
      (ex) => normalizeExerciseKey(ex.name) === draftKey,
    );

    if (matchIndex >= 0) {
      const target = nextExercises[matchIndex];
      const setsCopy = target.sets.map((s) => ({ ...s }));
      let cursor = 0;

      // Fill remaining uncompleted sets in order first so planned sets register cleanly
      for (let i = 0; i < setsCopy.length && cursor < draft.sets.length; i += 1) {
        if (!setsCopy[i].completed) {
          setsCopy[i] = {
            ...setsCopy[i],
            kg: draft.sets[cursor].kg,
            reps: draft.sets[cursor].reps,
            completed: true,
          };
          cursor += 1;
        }
      }

      // Append any remaining voice-logged sets beyond the planned uncompleted slots
      while (cursor < draft.sets.length) {
        setsCopy.push({
          id: `s-voice-${stamp}-${dIdx}-${cursor}`,
          setNumber: setsCopy.length + 1,
          kg: draft.sets[cursor].kg,
          reps: draft.sets[cursor].reps,
          completed: true,
          prevLabel: '-',
        });
        cursor += 1;
      }

      nextExercises[matchIndex] = {
        ...target,
        sets: setsCopy.map((s, idx) => ({ ...s, setNumber: idx + 1 })),
      };
      if (!touchedIds.includes(target.id)) {
        touchedIds.push(target.id);
        updatedCount += 1;
      }
    } else {
      const allZeroKg = draft.sets.every((s) => s.kg === 0);
      const newId = `ex-voice-${stamp}-${dIdx}`;
      nextExercises.push({
        id: newId,
        name: draft.name,
        muscleGroups: draft.muscleGroups,
        trackingMode: allZeroKg ? 'bodyweight' : 'weighted',
        sets: draft.sets.map((s, sIdx) => ({
          id: `s-voice-${stamp}-${dIdx}-${sIdx}`,
          setNumber: sIdx + 1,
          kg: s.kg,
          reps: s.reps,
          completed: true,
          prevLabel: '-',
        })),
      });
      touchedIds.push(newId);
      addedCount += 1;
    }
  }

  return {
    nextExercises,
    touchedIds,
    updatedCount,
    addedCount,
  };
}
