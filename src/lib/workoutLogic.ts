import {
  ALL_MUSCLE_GROUPS,
  type ExerciseBlock,
  type MuscleGroup,
  type MuscleIntensityMap,
  type ParsedExerciseAction,
  type ParsedExerciseDraft,
} from '../contracts/types.js';
import { normalizeGymTranscript, sanitizeUserText } from './sanitizer.js';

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

const ENGLISH_UNIT_NUMBERS: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};

const ENGLISH_TENS_NUMBERS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fourty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

const REGIONAL_DIRECT_NUMBERS: Record<string, number> = {
  ek: 1,
  onnu: 1,
  rendu: 2,
  teen: 3,
  moonu: 3,
  chaar: 4,
  char: 4,
  naalu: 4,
  paanch: 5,
  panch: 5,
  anju: 5,
  chhe: 6,
  che: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  das: 10,
  dus: 10,
  gyarah: 11,
  barah: 12,
  bara: 12,
  pandrah: 15,
  pandra: 15,
  bees: 20,
  bis: 20,
  pachees: 25,
  pachis: 25,
  tees: 30,
  tis: 30,
  chalis: 40,
  pachaas: 50,
  pachas: 50,
  saath: 60,
  sattar: 70,
  assi: 80,
  nabbe: 90,
  sau: 100,
};

const WORKOUT_UNIT_NEXT_WORDS = new Set([
  'set',
  'sets',
  'sat',
  'sats',
  'rep',
  'reps',
  'wrap',
  'wraps',
  'rap',
  'raps',
  'reb',
  'rebs',
  'repetition',
  'repetitions',
  'kg',
  'kgs',
  'kilo',
  'kilos',
  'kilogram',
  'kilograms',
  'lb',
  'lbs',
  'pound',
  'pounds',
  'more',
  'extra',
  'additional',
  'aur',
  'x',
  'by',
  'into',
  'point',
]);

const PROTECTED_ANATOMY_NEXT_WORDS = new Set([
  'arm',
  'arms',
  'leg',
  'legs',
  'hand',
  'hands',
  'foot',
  'feet',
  'side',
  'sided',
  'way',
]);

const CONTEXT_HOMOPHONE_NUMBERS: Record<string, number> = {
  do: 2,
  to: 2,
  too: 2,
  for: 4,
  ate: 8,
  won: 1,
};

const WEIGHT_UNIT_WORDS = new Set([
  'kg',
  'kgs',
  'kilo',
  'kilos',
  'kilogram',
  'kilograms',
  'lb',
  'lbs',
  'pound',
  'pounds',
]);

const TO_HOMOPHONE_NEXT_WORDS = new Set([
  'sets',
  'sats',
  'reps',
  'wraps',
  'raps',
  'rebs',
  'repetitions',
  'kg',
  'kgs',
  'kilo',
  'kilos',
  'kilogram',
  'kilograms',
  'lb',
  'lbs',
  'pound',
  'pounds',
  'x',
  'by',
  'into',
  'point',
]);

const FOR_HOMOPHONE_NEXT_WORDS = new Set([
  'sets',
  'sats',
  'kg',
  'kgs',
  'kilo',
  'kilos',
  'kilogram',
  'kilograms',
  'lb',
  'lbs',
  'pound',
  'pounds',
  'x',
  'by',
  'into',
  'point',
]);

const SET_OR_REP_NEXT_WORDS = new Set([
  'set',
  'sets',
  'sat',
  'sats',
  'rep',
  'reps',
  'wrap',
  'wraps',
  'rap',
  'raps',
  'reb',
  'rebs',
  'repetition',
  'repetitions',
  'more',
  'extra',
  'additional',
  'working',
  'warmup',
  'warm',
  'drop',
  'top',
  'back',
  'heavy',
  'light',
  'easy',
  'hard',
  'final',
  'single',
  'x',
  'by',
  'into',
]);

const DO_VERB_PRECEDING_WORDS = new Set([
  'kar',
  'badal',
  'hata',
  'nikal',
  'please',
  'to',
  'lets',
  'just',
  'will',
  'can',
  'should',
  'gonna',
  'going',
  'dont',
  'didnt',
  'wont',
  'cannot',
  'must',
  'would',
  'could',
  'go',
]);

const DO_OF_GUARD_NEXT_WORDS = new Set([
  'sets',
  'sats',
  'reps',
  'wraps',
  'raps',
  'rebs',
  'repetitions',
]);

function isWordToken(token: string): boolean {
  return /^[a-zA-Z0-9-]+$/.test(token);
}

function nextWordAfter(tokens: string[], fromIndex: number): { word: string; index: number } | null {
  for (let i = fromIndex + 1; i < tokens.length; i += 1) {
    const t = tokens[i];
    if (/^\s+$/.test(t)) continue;
    if (isWordToken(t)) return { word: t.toLowerCase(), index: i };
    return null;
  }
  return null;
}

function prevWordBefore(tokens: string[], fromIndex: number): { word: string; index: number } | null {
  for (let i = fromIndex - 1; i >= 0; i -= 1) {
    const t = tokens[i];
    if (/^\s+$/.test(t)) continue;
    if (isWordToken(t)) return { word: t.toLowerCase(), index: i };
    return null;
  }
  return null;
}

function parseCompoundHyphenNumber(word: string): number | null {
  if (!word.includes('-')) return null;
  const parts = word.split('-').filter(Boolean);
  if (parts.length !== 2) return null;
  const tens = ENGLISH_TENS_NUMBERS[parts[0]];
  const unit = ENGLISH_UNIT_NUMBERS[parts[1]];
  if (tens !== undefined && unit !== undefined && unit >= 1 && unit <= 9) {
    return tens + unit;
  }
  return null;
}

function normalizeDevanagariWorkoutTokens(text: string): string {
  // Fast exit if there are no Devanagari characters (U+0900..U+097F)
  if (!/[\u0900-\u097F]/.test(text)) {
    return text;
  }
  return text
    .replace(/[\u0966-\u096F]/g, (ch) => String(ch.charCodeAt(0) - 0x0966))
    .replace(/\u0964/g, '. ')
    .replace(/कर\s*दो|करदो/g, ' kar do ')
    .replace(/बदल\s*दो|बदलो|बदल/g, ' badal do ')
    .replace(/हटा\s*दो|हटाओ|हटा/g, ' hatao ')
    .replace(/निकाल\s*दो|निकालो|निकाल/g, ' nikal ')
    .replace(/जोड़\s*दो|जोड़ो|जोड़/g, ' add ')
    .replace(/(\d+)\s+और\s+(?:sets?|सेट(?:्स)?)/gi, '$1 more sets')
    .replace(/(?:एक\s+और|और\s+एक)/g, ' 1 more ')
    .replace(/और/g, ' aur ')
    .replace(/फिर/g, ' phir ')
    .replace(/को/g, ' ko ')
    .replace(/का/g, ' ka ')
    .replace(/की/g, ' ki ')
    .replace(/के/g, ' ke ')
    .replace(/में/g, ' in ')
    .replace(/पर/g, ' at ')
    .replace(/सेट्स|सेट/g, ' sets ')
    .replace(/रेप्स|रेप/g, ' reps ')
    .replace(/किलोग्राम|किलो/g, ' kg ')
    .replace(/एक/g, ' 1 ')
    .replace(/दो/g, ' 2 ')
    .replace(/तीन/g, ' 3 ')
    .replace(/चार/g, ' 4 ')
    .replace(/पाँच|पांच/g, ' 5 ')
    .replace(/छह/g, ' 6 ')
    .replace(/सात/g, ' 7 ')
    .replace(/आठ/g, ' 8 ')
    .replace(/नौ/g, ' 9 ')
    .replace(/दस/g, ' 10 ')
    .replace(/बारह/g, ' 12 ')
    .replace(/पंद्रह/g, ' 15 ')
    .replace(/बीस/g, ' 20 ');
}

function convertSpokenNumberWordsToDigits(text: string): string {
  // Split into alternating word tokens and non-word delimiters in linear time
  const tokens = text.match(/[a-zA-Z0-9]+(?:-[a-zA-Z0-9]+)*|[^a-zA-Z0-9]+/g);
  if (!tokens) return text;

  const out: string[] = [];
  let i = 0;

  const skipSpacesIndex = (idx: number): number => {
    let cursor = idx;
    while (cursor < tokens.length && /^\s+$/.test(tokens[cursor])) {
      cursor += 1;
    }
    return cursor;
  };

  const consumeHundredsRemainder = (startCursor: number): { delta: number; nextCursor: number } => {
    let cursor = skipSpacesIndex(startCursor);
    if (cursor < tokens.length && tokens[cursor].toLowerCase() === 'and') {
      cursor = skipSpacesIndex(cursor + 1);
    }
    if (cursor < tokens.length && isWordToken(tokens[cursor])) {
      const w = tokens[cursor].toLowerCase();
      const hy = parseCompoundHyphenNumber(w);
      if (hy !== null) {
        return { delta: hy, nextCursor: cursor + 1 };
      }
      if (ENGLISH_TENS_NUMBERS[w] !== undefined) {
        let delta = ENGLISH_TENS_NUMBERS[w];
        let nextCursor = cursor + 1;
        const afterTens = skipSpacesIndex(nextCursor);
        if (afterTens < tokens.length && isWordToken(tokens[afterTens])) {
          const u2 = ENGLISH_UNIT_NUMBERS[tokens[afterTens].toLowerCase()];
          if (u2 !== undefined && u2 >= 1 && u2 <= 9) {
            delta += u2;
            nextCursor = afterTens + 1;
          }
        }
        return { delta, nextCursor };
      }
      if (ENGLISH_UNIT_NUMBERS[w] !== undefined) {
        return { delta: ENGLISH_UNIT_NUMBERS[w], nextCursor: cursor + 1 };
      }
    }
    return { delta: 0, nextCursor: startCursor };
  };

  while (i < tokens.length) {
    const raw = tokens[i];
    if (!isWordToken(raw)) {
      out.push(raw);
      i += 1;
      continue;
    }

    const lower = raw.toLowerCase();
    const nextInfo = nextWordAfter(tokens, i);
    const nextWord = nextInfo?.word ?? null;

    // Protect movement modifiers like "one arm dumbbell row" or "two hand swing"
    if (
      (lower === 'one' || lower === 'two') &&
      nextWord !== null &&
      PROTECTED_ANATOMY_NEXT_WORDS.has(nextWord)
    ) {
      out.push(raw);
      i += 1;
      continue;
    }

    // Handle "a set" / "a single set" -> "1 set"
    if (lower === 'a' && nextWord === 'set') {
      out.push('1');
      i += 1;
      continue;
    }
    if (lower === 'a' && nextWord === 'single' && nextInfo) {
      const afterSingle = nextWordAfter(tokens, nextInfo.index);
      if (afterSingle?.word === 'set') {
        out.push('1');
        i = nextInfo.index + 1;
        continue;
      }
    }

    // Handle "half kg" / "half kilo" -> "0.5 kg"
    if (lower === 'half' && nextWord !== null && WEIGHT_UNIT_WORDS.has(nextWord)) {
      out.push('0.5');
      i += 1;
      continue;
    }

    // Context-gated ASR homophones: prevent false triggers like "for reps", "for sets of 10", "to set 2"
    const homophoneVal = CONTEXT_HOMOPHONE_NUMBERS[lower];
    if (homophoneVal !== undefined) {
      let allowConvert = false;
      if (nextWord !== null && nextInfo) {
        if (lower === 'to' || lower === 'too') {
          allowConvert = TO_HOMOPHONE_NEXT_WORDS.has(nextWord);
        } else if (lower === 'for') {
          if (nextWord === 'sets' || nextWord === 'sats') {
            const afterSets = nextWordAfter(tokens, nextInfo.index);
            allowConvert = afterSets?.word !== 'of';
          } else {
            allowConvert = FOR_HOMOPHONE_NEXT_WORDS.has(nextWord);
          }
        } else if (lower === 'do') {
          const prevWord = prevWordBefore(tokens, i)?.word ?? null;
          if (prevWord !== null && DO_VERB_PRECEDING_WORDS.has(prevWord)) {
            allowConvert = false;
          } else if (DO_OF_GUARD_NEXT_WORDS.has(nextWord)) {
            const afterUnit = nextWordAfter(tokens, nextInfo.index);
            allowConvert = afterUnit?.word !== 'of';
          } else if (nextWord === 'set' || nextWord === 'sat') {
            const afterSet = nextWordAfter(tokens, nextInfo.index);
            const afterIsSetNumber =
              afterSet !== null &&
              (/^\d{1,2}$/.test(afterSet.word) ||
                afterSet.word === 'number' ||
                ENGLISH_UNIT_NUMBERS[afterSet.word] !== undefined);
            allowConvert = !afterIsSetNumber;
          } else {
            allowConvert =
              nextWord !== 'more' &&
              nextWord !== 'extra' &&
              nextWord !== 'additional' &&
              WORKOUT_UNIT_NEXT_WORDS.has(nextWord);
          }
        } else {
          // 'ate' (8) and 'won' (1)
          allowConvert = WORKOUT_UNIT_NEXT_WORDS.has(nextWord);
        }
      }
      out.push(allowConvert ? String(homophoneVal) : raw);
      i += 1;
      continue;
    }

    // Standard English & regional cardinal number phrase (e.g. "twenty two point five",
    // "one point two five", "ek point do paanch", "one hundred twenty", "one twenty point five kg").
    // Also supports digit integers directly before "point" (e.g. "1 point two five kg").
    const regionalVal = REGIONAL_DIRECT_NUMBERS[lower];
    const hyphenVal = parseCompoundHyphenNumber(lower);
    const isDigitBeforePoint = /^\d+$/.test(raw) && nextWord === 'point';
    const isStartEnglishNum =
      regionalVal !== undefined ||
      hyphenVal !== null ||
      isDigitBeforePoint ||
      ENGLISH_UNIT_NUMBERS[lower] !== undefined ||
      ENGLISH_TENS_NUMBERS[lower] !== undefined ||
      lower === 'hundred';

    if (!isStartEnglishNum) {
      out.push(raw);
      i += 1;
      continue;
    }

    let total = 0;
    let cursor = i;
    let consumed = false;

    const firstLower = tokens[cursor].toLowerCase();
    if (regionalVal !== undefined) {
      total = regionalVal;
      cursor += 1;
      consumed = true;
    } else if (hyphenVal !== null) {
      total = hyphenVal;
      cursor += 1;
      consumed = true;
    } else if (isDigitBeforePoint) {
      total = Number(raw);
      cursor += 1;
      consumed = true;
    } else if (firstLower === 'hundred') {
      total = 100;
      cursor += 1;
      consumed = true;
      const rem = consumeHundredsRemainder(cursor);
      total += rem.delta;
      cursor = rem.nextCursor;
    } else if (ENGLISH_TENS_NUMBERS[firstLower] !== undefined) {
      total = ENGLISH_TENS_NUMBERS[firstLower];
      cursor += 1;
      consumed = true;
      const afterTens = skipSpacesIndex(cursor);
      if (afterTens < tokens.length && isWordToken(tokens[afterTens])) {
        const unit = ENGLISH_UNIT_NUMBERS[tokens[afterTens].toLowerCase()];
        if (unit !== undefined && unit >= 1 && unit <= 9) {
          total += unit;
          cursor = afterTens + 1;
        }
      }
    } else if (ENGLISH_UNIT_NUMBERS[firstLower] !== undefined) {
      total = ENGLISH_UNIT_NUMBERS[firstLower];
      cursor += 1;
      consumed = true;
      const afterUnit = skipSpacesIndex(cursor);
      if (
        afterUnit < tokens.length &&
        tokens[afterUnit].toLowerCase() === 'hundred' &&
        total >= 1 &&
        total <= 9
      ) {
        total *= 100;
        cursor = afterUnit + 1;
        const rem = consumeHundredsRemainder(cursor);
        total += rem.delta;
        cursor = rem.nextCursor;
      } else if (
        total >= 1 &&
        total <= 9 &&
        afterUnit < tokens.length &&
        isWordToken(tokens[afterUnit]) &&
        ENGLISH_TENS_NUMBERS[tokens[afterUnit].toLowerCase()] !== undefined
      ) {
        // Spoken gym hundreds shorthand: "one twenty kg" -> 120 kg, "one twenty point five kg" -> 120.5 kg
        // Strictly gated on a trailing weight unit (direct or right after decimal) so "one set twenty reps" never misfires.
        let subVal = ENGLISH_TENS_NUMBERS[tokens[afterUnit].toLowerCase()];
        let subCursor = afterUnit + 1;
        const afterSubTens = skipSpacesIndex(subCursor);
        if (afterSubTens < tokens.length && isWordToken(tokens[afterSubTens])) {
          const u2 = ENGLISH_UNIT_NUMBERS[tokens[afterSubTens].toLowerCase()];
          if (u2 !== undefined && u2 >= 1 && u2 <= 9) {
            subVal += u2;
            subCursor = afterSubTens + 1;
          }
        }
        const afterShorthand = skipSpacesIndex(subCursor);
        let hasWeightAfterShorthand =
          afterShorthand < tokens.length &&
          isWordToken(tokens[afterShorthand]) &&
          WEIGHT_UNIT_WORDS.has(tokens[afterShorthand].toLowerCase());
        if (
          !hasWeightAfterShorthand &&
          afterShorthand < tokens.length &&
          tokens[afterShorthand].toLowerCase() === 'point'
        ) {
          // Peek past "point <1-2 decimal tokens>" to confirm a weight unit follows
          let peek = skipSpacesIndex(afterShorthand + 1);
          for (let d = 0; d < 2 && peek < tokens.length && isWordToken(tokens[peek]); d += 1) {
            const pLower = tokens[peek].toLowerCase();
            if (
              /^\d{1,2}$/.test(pLower) ||
              ENGLISH_UNIT_NUMBERS[pLower] !== undefined ||
              ENGLISH_TENS_NUMBERS[pLower] !== undefined ||
              parseCompoundHyphenNumber(pLower) !== null
            ) {
              peek = skipSpacesIndex(peek + 1);
            } else {
              break;
            }
          }
          if (
            peek < tokens.length &&
            isWordToken(tokens[peek]) &&
            WEIGHT_UNIT_WORDS.has(tokens[peek].toLowerCase())
          ) {
            hasWeightAfterShorthand = true;
          }
        }
        if (hasWeightAfterShorthand) {
          total = total * 100 + subVal;
          cursor = subCursor;
        }
      }
    }

    if (!consumed) {
      out.push(raw);
      i += 1;
      continue;
    }

    // Check for decimal suffix: "point five", "point two five", "point do paanch",
    // "point twenty five", "point 5", or "and a half"
    let rendered = String(total);
    const afterNum = skipSpacesIndex(cursor);
    if (afterNum < tokens.length && tokens[afterNum].toLowerCase() === 'point') {
      const afterPoint = skipSpacesIndex(afterNum + 1);
      if (afterPoint < tokens.length && isWordToken(tokens[afterPoint])) {
        const decTok = tokens[afterPoint].toLowerCase();
        const parseSingleDecimalDigit = (tok: string): string | null => {
          if (/^\d$/.test(tok)) return tok;
          if (ENGLISH_UNIT_NUMBERS[tok] !== undefined && ENGLISH_UNIT_NUMBERS[tok] <= 9) {
            return String(ENGLISH_UNIT_NUMBERS[tok]);
          }
          if (REGIONAL_DIRECT_NUMBERS[tok] !== undefined && REGIONAL_DIRECT_NUMBERS[tok] <= 9) {
            return String(REGIONAL_DIRECT_NUMBERS[tok]);
          }
          if (tok === 'do') return '2';
          return null;
        };
        const trySecondDigit = (
          firstDigit: string,
          firstIdx: number,
        ): { digits: string; nextCursor: number } => {
          const secondIdx = skipSpacesIndex(firstIdx + 1);
          if (secondIdx < tokens.length && isWordToken(tokens[secondIdx])) {
            const secondTok = tokens[secondIdx].toLowerCase();
            const secondDigit = parseSingleDecimalDigit(secondTok);
            if (secondDigit !== null) {
              const afterSecondWord = nextWordAfter(tokens, secondIdx)?.word ?? null;
              if (afterSecondWord === null || !SET_OR_REP_NEXT_WORDS.has(afterSecondWord)) {
                return { digits: `${firstDigit}${secondDigit}`, nextCursor: secondIdx + 1 };
              }
            }
          }
          return { digits: firstDigit, nextCursor: firstIdx + 1 };
        };

        const hyphenDec = parseCompoundHyphenNumber(decTok);
        const firstSingleDigit = parseSingleDecimalDigit(decTok);
        if (/^\d{2}$/.test(decTok)) {
          rendered = `${total}.${decTok}`;
          cursor = afterPoint + 1;
        } else if (firstSingleDigit !== null) {
          const resolved = trySecondDigit(firstSingleDigit, afterPoint);
          rendered = `${total}.${resolved.digits}`;
          cursor = resolved.nextCursor;
        } else if (hyphenDec !== null) {
          rendered = `${total}.${hyphenDec}`;
          cursor = afterPoint + 1;
        } else if (ENGLISH_TENS_NUMBERS[decTok] !== undefined) {
          let decVal = ENGLISH_TENS_NUMBERS[decTok];
          let nextCursor = afterPoint + 1;
          const afterDecTens = skipSpacesIndex(nextCursor);
          if (afterDecTens < tokens.length && isWordToken(tokens[afterDecTens])) {
            const u2 = ENGLISH_UNIT_NUMBERS[tokens[afterDecTens].toLowerCase()];
            if (u2 !== undefined && u2 >= 1 && u2 <= 9) {
              const afterU2Word = nextWordAfter(tokens, afterDecTens)?.word ?? null;
              if (afterU2Word === null || !SET_OR_REP_NEXT_WORDS.has(afterU2Word)) {
                decVal += u2;
                nextCursor = afterDecTens + 1;
              }
            }
          }
          rendered = `${total}.${decVal}`;
          cursor = nextCursor;
        } else if (ENGLISH_UNIT_NUMBERS[decTok] !== undefined) {
          rendered = `${total}.${ENGLISH_UNIT_NUMBERS[decTok]}`;
          cursor = afterPoint + 1;
        } else if (REGIONAL_DIRECT_NUMBERS[decTok] !== undefined && REGIONAL_DIRECT_NUMBERS[decTok] <= 99) {
          rendered = `${total}.${REGIONAL_DIRECT_NUMBERS[decTok]}`;
          cursor = afterPoint + 1;
        }
      }
    } else if (afterNum < tokens.length && tokens[afterNum].toLowerCase() === 'and') {
      const aIdx = skipSpacesIndex(afterNum + 1);
      const halfIdx =
        aIdx < tokens.length && tokens[aIdx].toLowerCase() === 'a'
          ? skipSpacesIndex(aIdx + 1)
          : aIdx;
      if (halfIdx < tokens.length && tokens[halfIdx].toLowerCase() === 'half') {
        rendered = `${total}.5`;
        cursor = halfIdx + 1;
      }
    }

    out.push(rendered);
    i = cursor;
  }

  return out.join('');
}

/**
 * Normalizes a workout voice transcript for both LLM and deterministic parsing:
 * - Converts Devanagari digits/danda/code-mixed command tokens into clean Hinglish
 * - Fixes known ASR gym homophones ("dumb bell", "double press", "wraps" -> "reps")
 * - Converts ordinal set phrases ("second set" -> "set 2")
 * - Converts English & Hinglish spoken number words into numeric digits
 * - Normalizes unit spellings and Indian English shorthand ("3 by 10" -> "3x10")
 */
export function normalizeWorkoutTranscript(raw: string): string {
  const safe = normalizeGymTranscript(raw, 800);
  if (!safe) return '';

  const withHindi = normalizeDevanagariWorkoutTokens(safe);

  const withOrdinals = withHindi
    .replace(/\b(?:first|1st)\s+set\b/gi, 'set 1')
    .replace(/\b(?:second|2nd)\s+set\b/gi, 'set 2')
    .replace(/\b(?:third|3rd)\s+set\b/gi, 'set 3')
    .replace(/\b(?:fourth|4th)\s+set\b/gi, 'set 4')
    .replace(/\b(?:fifth|5th)\s+set\b/gi, 'set 5')
    .replace(/\b(?:sixth|6th)\s+set\b/gi, 'set 6')
    .replace(/\b(?:seventh|7th)\s+set\b/gi, 'set 7')
    .replace(/\b(?:eighth|8th)\s+set\b/gi, 'set 8')
    .replace(/\b(?:ninth|9th)\s+set\b/gi, 'set 9')
    .replace(/\b(?:tenth|10th)\s+set\b/gi, 'set 10')
    .replace(/\b(rir|rpe)\s*(\d{1,2})\b/gi, '$1 $2');

  const withDigits = convertSpokenNumberWordsToDigits(withOrdinals);

  return withDigits
    .replace(/(\d+)\s+point\s+(\d{1,2})\b/gi, '$1.$2')
    .replace(/(\d+)\s+and\s+(?:a\s+)?half\b/gi, '$1.5')
    .replace(/(\d+(?:\.\d+)?)\s*(?:wraps?|raps?|rebs?|repetitions?)\b/gi, '$1 reps')
    .replace(/\b(?:wraps?|raps?|rebs?|repetitions?)\s+of\s+(\d{1,3})\b/gi, 'reps of $1')
    .replace(/(\d+(?:\.\d+)?)\s*(?:kilograms?|kilos?|kgs?|k\.?\s*g\.?s?)\b/gi, '$1 kg')
    .replace(/(\d+(?:\.\d+)?)\s*(?:pounds?|lbs?)\b/gi, '$1 lb')
    .replace(/(\d{1,2})\s*(?:sats?)\b/gi, '$1 sets')
    .replace(/(\d{1,2})\s*(?:by|into)\s*(\d{1,3})\b/gi, '$1x$2')
    .replace(/\b(?:an\s+extra|one\s+more|1\s+more|another)\s+set\b/gi, '1 more set')
    .replace(/\s+/g, ' ')
    .trim();
}

const CONVERSATIONAL_FILLER_PHRASES = new Set([
  'ok',
  'okay',
  'hey',
  'hi',
  'hello',
  'alright',
  'all right',
  'done',
  'finished',
  'completed',
  'logged',
  'please',
  'thanks',
  'thank you',
  'bro',
  'man',
  'dude',
  'log it',
  'save it',
  'thats it',
  'that is it',
  'yeah',
  'yes',
  'yup',
  'nope',
  'um',
  'uh',
  'hmm',
  'so',
  'well',
  'cool',
  'great',
  'nice',
]);

const LEADING_COMMAND_FILLER_WORDS = new Set([
  'i',
  'ive',
  'just',
  'did',
  'done',
  'finished',
  'completed',
  'logged',
  'log',
  'record',
  'enter',
  'save',
  'put',
  'please',
  'hey',
  'hi',
  'ok',
  'okay',
  'alright',
  'um',
  'uh',
  'so',
  'well',
  'today',
  'aaj',
  'maine',
  'kiya',
  'kiye',
  'kara',
  'kare',
  'then',
  'phir',
  'aur',
]);

const SET_TYPE_ADJECTIVES =
  '(?:more|extra|additional|working|warm[\\s-]?up|drop|top|back[\\s-]?off|heavy|light|easy|hard|final|single)';

function stripGymModifierPhrases(text: string): string {
  return text
    .replace(/\b(?:rir|rpe)\s*\d{1,2}\b/gi, ' ')
    .replace(/\b\d{1,2}\s*(?:rir|rpe)\b/gi, ' ')
    .replace(/\b\d+(?:\.\d+)?\s*(?:secs?|seconds?|mins?|minutes?)\s*rest\b/gi, ' ')
    .replace(/\brest\s*\d+(?:\.\d+)?\s*(?:secs?|seconds?|mins?|minutes?)\b/gi, ' ')
    .replace(
      /\b(?:each|per|both)\s+(?:hand|hands|side|sides|arm|arms|leg|legs|dumbbell|dumbbells|db)\b/gi,
      ' ',
    )
    .replace(/\b(?:to|till|until)\s+failure\b/gi, ' ')
    .replace(/\btotal\s+weight\b/gi, ' ')
    .replace(/\bno\s+weight\b/gi, ' ')
    .replace(/\b(?:working|warm[\s-]?up|back[\s-]?off)\s+(sets?)\b/gi, '$1');
}

function isConversationalFillerClause(clause: string): boolean {
  const compact = clause
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return compact.length === 0 || CONVERSATIONAL_FILLER_PHRASES.has(compact);
}

/**
 * Returns true if a candidate exercise name is actually just a unit/number/filler fragment
 * (such as "Ten Reps", "Two Kgs", "One Set", "RIR 2", "Each Hand", "Working Sets", "Done")
 * and must never become an exercise card.
 */
export function isInvalidUnitOnlyExerciseName(name: string): boolean {
  if (isConversationalFillerClause(name)) {
    return true;
  }
  const normalized = stripGymModifierPhrases(normalizeWorkoutTranscript(name));
  const stripped = normalized
    .replace(/\b\d+(?:\.\d+)?\b/g, ' ')
    .replace(
      /\b(?:kg|kgs|kilo|kilos|kilogram|kilograms|lb|lbs|pound|pounds|rep|reps|set|sets|sec|secs|second|seconds|min|mins|minute|minutes|rir|rpe|rest|failure|working|warmup|each|per|both|hand|hands|side|sides|total|only|of|at|with|for|to|too|more|extra|additional|another|plus|and|the|my|a|an|in|on|by|into|number|last|first|second|third|fourth|fifth|change|update|edit|replace|modify|remove|delete|drop|clear|make|add|append|done|please|okay|ok|ke|ka|ki|ko|pe|par|kar|do|aur)\b/gi,
      ' ',
    )
    .replace(/[^a-zA-Z]/g, '')
    .trim();
  return stripped.length < 2;
}

function titleCaseExercise(raw: string): string {
  const cleaned = sanitizeUserText(raw, 80)
    .replace(/\b(aaj|maine|kiya|kiye|kara|kare|did|today|then|phir|aur)\b/gi, ' ')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const words = cleaned.split(' ').filter(Boolean);
  while (words.length > 1 && LEADING_COMMAND_FILLER_WORDS.has(words[0].toLowerCase())) {
    words.shift();
  }
  while (words.length > 1 && CONVERSATIONAL_FILLER_PHRASES.has(words[words.length - 1].toLowerCase())) {
    words.pop();
  }

  const trimmed = words.join(' ').trim();
  if (trimmed.length < 2 || isInvalidUnitOnlyExerciseName(trimmed)) {
    return 'Strength Movement';
  }

  return trimmed
    .split(' ')
    .map((word) => (word.length > 0 ? word[0].toUpperCase() + word.slice(1).toLowerCase() : ''))
    .join(' ')
    .slice(0, 80);
}

/**
 * Masks gym "drop set(s)" phrases (not "drop set 2") so they never misfire as a remove command.
 */
export function maskDropSetPhrases(text: string): string {
  return text.replace(
    /\bdrop\s+(sets?)(?!\s*(?:#|number\s*)?\d{1,2}\b(?!\s*(?:kg|kgs|kilo|kilos|kilograms?|lb|lbs|pounds?|reps?|sets?)\b))\b/gi,
    '$1',
  );
}

function isAttributeOnlyClause(clause: string): boolean {
  const stripped = stripGymModifierPhrases(maskDropSetPhrases(clause))
    .replace(
      /\b\d+(?:\.\d+)?\s*(?:kg|kgs|kilo|kilos|kilograms?|lbs?|pounds?|reps?|sets?|secs?|seconds?|mins?|minutes?)\b/gi,
      ' ',
    )
    .replace(/\b\d{1,2}\s*[xX*]\s*\d{1,3}\b/g, ' ')
    .replace(/\bset\s*(?:#|number\s*)?\d{1,2}\b/gi, ' ')
    .replace(/\blast\s+set\b/gi, ' ')
    .replace(/\b\d+(?:\.\d+)?\b/g, ' ')
    .replace(
      /\b(?:of|at|with|for|each|per|both|total|only|to|too|more|extra|additional|another|plus|and|bodyweight|bw|rest|rir|rpe|failure|working|warmup|sets?|reps?|is|was|were|be|do|did|ke|ka|ki|ko|pe|par|aur)\b/gi,
      ' ',
    )
    .replace(/[^a-zA-Z]/g, '')
    .trim();
  return stripped.length < 2;
}

const NON_EXERCISE_BOUNDARY_WORDS = new Set([
  'kg',
  'kgs',
  'kilo',
  'kilos',
  'kilogram',
  'kilograms',
  'lb',
  'lbs',
  'pound',
  'pounds',
  'set',
  'sets',
  'rep',
  'reps',
  'of',
  'at',
  'with',
  'for',
  'to',
  'from',
  'and',
  'or',
  'by',
  'into',
  'in',
  'on',
  'per',
  'each',
  'both',
  'hand',
  'hands',
  'side',
  'sides',
  'arm',
  'arms',
  'leg',
  'legs',
  'dumbbell',
  'db',
  'rir',
  'rpe',
  'rest',
  'min',
  'mins',
  'minute',
  'minutes',
  'sec',
  'secs',
  'second',
  'seconds',
  'more',
  'extra',
  'additional',
  'working',
  'warmup',
  'drop',
  'top',
  'failure',
  'ko',
  'ka',
  'ki',
  'ke',
  'kar',
  'do',
  'badal',
  'hatao',
  'nikal',
]);

function splitRunOnExercises(clause: string): string[] {
  // Never split explicit edit "from ... to ..." clauses or clauses with < 2 numeric groups
  if (/\bfrom\b.*\bto\b/i.test(clause)) {
    return [clause];
  }
  const hasWeightOrSet = (s: string): boolean =>
    /\b\d+(?:\.\d+)?\s*(?:kg|lb|sets?|reps?)\b|\b\d{1,2}\s*[xX*]\s*\d{1,3}\b/i.test(s);

  const words = clause.split(/\s+/).filter(Boolean);
  if (words.length < 7) return [clause];

  const segments: string[] = [];
  let startIdx = 0;

  for (let i = 3; i < words.length - 3; i += 1) {
    const prev = words[i - 1].toLowerCase().replace(/[^a-z0-9]/g, '');
    const curr = words[i].toLowerCase().replace(/[^a-z-]/g, '');
    const next = words[i + 1].toLowerCase().replace(/[^a-z-]/g, '');

    const prevEndsMetric =
      /^\d+(?:\.\d+)?$/.test(prev) ||
      /^(?:reps?|sets?|kg|kgs|lb|lbs|\d+x\d+)$/.test(prev);
    const currStartsLift =
      curr.length >= 2 &&
      /^[a-z]/.test(curr) &&
      !NON_EXERCISE_BOUNDARY_WORDS.has(curr) &&
      next.length >= 2 &&
      /^[a-z]/.test(next) &&
      !NON_EXERCISE_BOUNDARY_WORDS.has(next);

    if (prevEndsMetric && currStartsLift) {
      const left = words.slice(startIdx, i).join(' ');
      const right = words.slice(i).join(' ');
      if (hasWeightOrSet(left) && hasWeightOrSet(right) && !isAttributeOnlyClause(left)) {
        segments.push(left);
        startIdx = i;
        i += 2;
      }
    }
  }

  const tail = words.slice(startIdx).join(' ');
  if (tail) segments.push(tail);
  return segments.length > 0 ? segments : [clause];
}

function splitSentenceClauses(normalizedTranscript: string): string[] {
  // Protect decimal numbers (e.g. 22.5) while splitting on sentence periods, commas, semicolons, newlines, and conjunctions
  const protectedDecimals = normalizedTranscript.replace(/(\d)\.(\d)/g, '$1__DEC__$2');
  const coarse = protectedDecimals
    .split(/[,;.\n]+|\b(?:and then|then|aur|phir)\b/i)
    .map((s) => s.replace(/__DEC__/g, '.').trim())
    .filter((s) => s.length >= 2);

  // Also split on plain "and" ONLY when the left side already has numeric set/weight data
  // so "bench press 60 kg 3 sets of 8 and lat pulldown 55 kg 3 sets of 10" splits cleanly
  // without breaking exercise names like "clean and press" or "clean and jerk".
  const tokens: string[] = [];
  for (const chunk of coarse) {
    const andParts = chunk.split(/\s+\band\b\s+/i);
    if (andParts.length === 1) {
      for (const piece of splitRunOnExercises(chunk)) {
        tokens.push(piece);
      }
      continue;
    }
    let acc = andParts[0].trim();
    for (let idx = 1; idx < andParts.length; idx += 1) {
      const part = andParts[idx].trim();
      if (!part) continue;
      if (isAttributeOnlyClause(part)) {
        acc = `${acc} ${part}`;
      } else if (/\d/.test(acc)) {
        if (acc.length >= 2) {
          for (const piece of splitRunOnExercises(acc)) tokens.push(piece);
        }
        acc = part;
      } else {
        acc = `${acc} and ${part}`;
      }
    }
    if (acc.length >= 2) {
      for (const piece of splitRunOnExercises(acc)) tokens.push(piece);
    }
  }
  return tokens;
}

const OLD_FROM_SET_ADJECTIVES = new Set([
  'more',
  'extra',
  'additional',
  'working',
  'warmup',
  'warm-up',
  'drop',
  'top',
  'back-off',
  'heavy',
  'light',
  'easy',
  'hard',
  'final',
  'single',
]);

const OLD_FROM_CONNECTORS = new Set(['of', 'at', 'for', 'with', 'and', 'x', '*']);

/**
 * Strips the old-value clause in "from <old stats> to <new stats>" in strict O(N) linear time
 * (immune to ReDoS backtracking). When the old clause named a single unit kind (kg/lb, reps, or sets)
 * and the new target right after "to" is a bare number (e.g. "from 55 kg to 60"), propagates that
 * unit onto the bare target number so field presence and parsing preserve user intent.
 */
function stripOldFromClause(text: string): string {
  if (!/\bfrom\b/i.test(text)) return text;
  const tokens = text.match(
    /\d{1,2}\s*[xX*]\s*\d{1,3}|\d+(?:\.\d+)?|[a-zA-Z]+(?:-[a-zA-Z]+)*|[^a-zA-Z0-9]+/g,
  );
  if (!tokens) return text;

  const isSpaceOrComma = (tok: string): boolean => /^[\s,]+$/.test(tok);
  const nextNonSpace = (idx: number): number => {
    let k = idx;
    while (k < tokens.length && /^\s+$/.test(tokens[k])) k += 1;
    return k;
  };
  const nextNonSpaceComma = (idx: number): number => {
    let k = idx;
    while (k < tokens.length && isSpaceOrComma(tokens[k])) k += 1;
    return k;
  };

  const out: string[] = [];
  let i = 0;

  while (i < tokens.length) {
    if (tokens[i].toLowerCase() !== 'from') {
      out.push(tokens[i]);
      i += 1;
      continue;
    }

    let j = nextNonSpaceComma(i + 1);
    let sawWeight = false;
    let sawWeightUnit: 'kg' | 'lb' = 'kg';
    let sawReps = false;
    let sawSets = false;
    let sawCompound = false;
    let sawSubstantive = false;
    let matchedToIndex = -1;

    while (j < tokens.length) {
      const tok = tokens[j];
      const lower = tok.toLowerCase();

      if (lower === 'to') {
        if (sawSubstantive) {
          matchedToIndex = j;
        }
        break;
      }

      if (/^\d{1,2}\s*[xX*]\s*\d{1,3}$/.test(tok)) {
        sawSets = true;
        sawReps = true;
        sawCompound = true;
        sawSubstantive = true;
        j = nextNonSpaceComma(j + 1);
        continue;
      }
      if (/^\d+(?:\.\d+)?$/.test(tok)) {
        sawSubstantive = true;
        j = nextNonSpaceComma(j + 1);
        continue;
      }
      if (WEIGHT_UNIT_WORDS.has(lower)) {
        sawWeight = true;
        sawWeightUnit = /^(?:lb|lbs|pound|pounds)$/.test(lower) ? 'lb' : 'kg';
        j = nextNonSpaceComma(j + 1);
        continue;
      }
      if (lower === 'set' || lower === 'sets') {
        sawSets = true;
        j = nextNonSpaceComma(j + 1);
        continue;
      }
      if (lower === 'rep' || lower === 'reps') {
        sawReps = true;
        j = nextNonSpaceComma(j + 1);
        continue;
      }
      if (lower === 'bodyweight' || lower === 'bw') {
        sawWeight = true;
        sawSubstantive = true;
        j = nextNonSpaceComma(j + 1);
        continue;
      }
      if (lower === 'no') {
        const afterNo = nextNonSpace(j + 1);
        if (afterNo < tokens.length && tokens[afterNo].toLowerCase() === 'weight') {
          sawWeight = true;
          sawSubstantive = true;
          j = nextNonSpaceComma(afterNo + 1);
          continue;
        }
        break;
      }
      if (OLD_FROM_SET_ADJECTIVES.has(lower) || OLD_FROM_CONNECTORS.has(lower)) {
        j = nextNonSpaceComma(j + 1);
        continue;
      }
      // Unrecognized token terminates scan cleanly
      break;
    }

    if (matchedToIndex === -1) {
      out.push(tokens[i]);
      i += 1;
      continue;
    }

    // Drop "from <old stats>" up to "to"
    out.push(' ');

    // Propagate unit when old clause had a single unit kind and "to <bare number>" omitted the unit
    const kindCount = (sawWeight ? 1 : 0) + (sawReps ? 1 : 0) + (sawSets ? 1 : 0);
    if (kindCount === 1 && !sawCompound) {
      const afterTo = nextNonSpace(matchedToIndex + 1);
      if (afterTo < tokens.length && /^\d+(?:\.\d+)?$/.test(tokens[afterTo])) {
        const afterNum = nextNonSpace(afterTo + 1);
        const nextTokLower = afterNum < tokens.length ? tokens[afterNum].toLowerCase() : '';
        const alreadyHasUnit =
          WEIGHT_UNIT_WORDS.has(nextTokLower) ||
          nextTokLower === 'rep' ||
          nextTokLower === 'reps' ||
          nextTokLower === 'set' ||
          nextTokLower === 'sets' ||
          nextTokLower === 'x' ||
          nextTokLower === '*' ||
          OLD_FROM_SET_ADJECTIVES.has(nextTokLower);
        if (!alreadyHasUnit) {
          const inferredUnit = sawWeight ? sawWeightUnit : sawReps ? 'reps' : 'sets';
          out.push(tokens[matchedToIndex]); // "to"
          out.push(' ');
          out.push(tokens[afterTo]);
          out.push(` ${inferredUnit}`);
          i = afterTo + 1;
          continue;
        }
      }
    }

    i = matchedToIndex;
  }

  return out.join('');
}

function stripTargetSetLabels(text: string, replacement = ' '): string {
  return text.replace(
    new RegExp(
      `(\\b\\d{1,2}\\s+(?:${SET_TYPE_ADJECTIVES}\\s+)?sets?\\b)|\\bset\\s*(?:#|number\\s*)?\\d{1,2}\\b(?!\\s*(?:kg|kgs|kilo|kilos|kilograms?|lb|lbs|pounds?|reps?|sets?)\\b)`,
      'gi',
    ),
    (match, countPrefix: string | undefined) => (countPrefix ? match : replacement),
  );
}

function extractTargetSetNumbers(text: string): number[] {
  // Mask "<N> set(s)" counts first so phrases like "2 set 5 kg" or "1 set 10 reps" never misread as "set 5" / "set 10"
  const masked = text.replace(
    new RegExp(`\\b\\d{1,2}\\s+(?:${SET_TYPE_ADJECTIVES}\\s+)?sets?\\b`, 'gi'),
    ' ',
  );
  const regex =
    /\bset\s*(?:#|number\s*)?(\d{1,2})\b(?!\s*(?:kg|kgs|kilo|kilos|kilograms?|lb|lbs|pounds?|reps?|sets?)\b)/gi;
  return Array.from(masked.matchAll(regex), (m) => Number(m[1]));
}

function hasSingleSetEditVerb(text: string): boolean {
  const withoutSetTokens = stripTargetSetLabels(text).replace(
    new RegExp(`\\b\\d{1,2}\\s+(?:${SET_TYPE_ADJECTIVES}\\s+)?sets?\\b`, 'gi'),
    ' ',
  );
  return (
    /\b(change|update|edit|replace|modify|correct|fix|badal|kar\s*do)\b|\bmake\s+(?!sure\b)/i.test(
      withoutSetTokens,
    ) ||
    /^\s*(?:(?:ok|okay|please|hey|now)\s+)*set\b/i.test(withoutSetTokens) ||
    /\bset\b(?=.*\bto\b)/i.test(withoutSetTokens)
  );
}

function parseWeightKgFromSegment(segment: string): { kg: number | null; withoutWeight: string } {
  const kgMatch = /(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilo|kilos|kilograms?)\b/i.exec(segment);
  if (kgMatch) {
    const val = Math.max(0, Math.min(600, Math.round(Number(kgMatch[1]) * 100) / 100));
    return {
      kg: val,
      withoutWeight: segment.replace(/(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilo|kilos|kilograms?)\b/gi, ' '),
    };
  }
  const lbMatch = /(\d+(?:\.\d+)?)\s*(?:lb|lbs|pounds?)\b/i.exec(segment);
  if (lbMatch) {
    const converted = Number(lbMatch[1]) * 0.45359237;
    const val = Math.max(0, Math.min(600, Math.round(converted * 2) / 2));
    return {
      kg: val,
      withoutWeight: segment.replace(/(\d+(?:\.\d+)?)\s*(?:lb|lbs|pounds?)\b/gi, ' '),
    };
  }
  return { kg: null, withoutWeight: segment };
}

/**
 * Inspects a normalized workout transcript to determine whether weight, reps, or set count
 * were explicitly spoken (used by both offline fallback and server-side LLM post-validation
 * to preserve existing card values on partial voice edits).
 */
export function detectTranscriptFieldPresence(normalizedTranscript: string): {
  hasWeight: boolean;
  hasReps: boolean;
  hasSetCount: boolean;
} {
  const withoutModifiers = stripGymModifierPhrases(maskDropSetPhrases(normalizedTranscript));
  const withoutOldFrom = stripOldFromClause(withoutModifiers);
  const withoutTargetSet = stripTargetSetLabels(withoutOldFrom).replace(/\blast\s+set\b/gi, ' ');

  const hasWeight =
    /\b\d+(?:\.\d+)?\s*(?:kg|kgs|kilo|kilos|kilograms?|lb|lbs|pounds?)\b/i.test(withoutTargetSet) ||
    /\b(?:bodyweight|body\s+weight|bw|no\s+weight|zero\s+kg|0\s*(?:kg|kgs|kilo|kilos|lb|lbs))\b/i.test(
      withoutTargetSet,
    );

  const withoutWeight = withoutTargetSet.replace(
    /\b\d+(?:\.\d+)?\s*(?:kg|kgs|kilo|kilos|kilograms?|lb|lbs|pounds?)\b/gi,
    ' ',
  );
  const hasSetCount = new RegExp(
    `\\b\\d{1,2}\\s*(?:${SET_TYPE_ADJECTIVES}\\s+)?sets?\\b|\\b\\d{1,2}\\s*[xX*]\\s*\\d{1,3}\\b`,
    'i',
  ).test(withoutWeight);

  const weightRepsShorthandRegex = new RegExp(
    `\\b\\d+(?:\\.\\d+)?\\s*(?:kg|lb)\\s*(?:,\\s*)?(?:(?:[xX*]|\\bfor\\b|\\bof\\b|\\bat\\b)\\s*)?\\d{1,3}(?!\\s*(?:(?:${SET_TYPE_ADJECTIVES}\\s+)?sets?|kg|kgs|kilo|kilos|kilograms?|lb|lbs|pounds?)\\b)\\b`,
    'i',
  );

  const hasReps =
    /\b\d{1,3}\s*reps?\b/i.test(withoutWeight) ||
    /\b\d{1,2}\s*[xX*]\s*\d{1,3}\b/.test(withoutWeight) ||
    /\b(?:sets?|reps?)\s+of\s+\d{1,3}\b/i.test(withoutWeight) ||
    new RegExp(
      `\\b\\d{1,2}\\s*(?:${SET_TYPE_ADJECTIVES}\\s+)?sets?(?:\\s*,\\s*|\\s+)(?:of\\s+)?\\d{1,3}\\b`,
      'i',
    ).test(withoutWeight) ||
    weightRepsShorthandRegex.test(withoutTargetSet);

  return { hasWeight, hasReps, hasSetCount };
}

/**
 * Splits a normalized multi-exercise workout transcript into per-exercise segments,
 * merging attribute-only clauses (sets/reps/kg/modifiers) onto their owning exercise.
 */
export function splitWorkoutExerciseSegments(normalizedTranscript: string): string[] {
  const rawTokens = splitSentenceClauses(normalizedTranscript).filter(
    (token) => !isConversationalFillerClause(token),
  );

  // Merge attribute-only clauses both backward (e.g. "Incline dumbbell press, 1 set, 10 reps, 2 kg, RIR 2")
  // AND forward (e.g. "5 sets, 10 reps, 3 kg, chest press") so sets/reps/kg/modifiers never spawn fake exercises.
  const rawSegments: string[] = [];
  const pendingLeadingAttrs: string[] = [];
  for (const token of rawTokens) {
    if (isAttributeOnlyClause(token)) {
      if (rawSegments.length > 0) {
        rawSegments[rawSegments.length - 1] = `${rawSegments[rawSegments.length - 1]}, ${token}`;
      } else {
        pendingLeadingAttrs.push(token);
      }
    } else if (pendingLeadingAttrs.length > 0) {
      rawSegments.push(`${token}, ${pendingLeadingAttrs.join(', ')}`);
      pendingLeadingAttrs.length = 0;
    } else {
      rawSegments.push(token);
    }
  }
  if (pendingLeadingAttrs.length > 0) {
    if (rawSegments.length > 0) {
      rawSegments[rawSegments.length - 1] = `${rawSegments[rawSegments.length - 1]}, ${pendingLeadingAttrs.join(', ')}`;
    } else {
      rawSegments.push(pendingLeadingAttrs.join(', '));
    }
  }

  return rawSegments;
}

/**
 * Deterministic offline parser for English & Hinglish gym voice transcripts.
 * Never throws; always returns schema-valid exercise drafts.
 */
export function parseWorkoutFallback(transcript: string): {
  exercises: ParsedExerciseDraft[];
  relativeMilestoneHint: string;
} {
  const safeTranscript = normalizeWorkoutTranscript(transcript);
  const rawSegments = splitWorkoutExerciseSegments(safeTranscript);

  const segments = rawSegments.length > 0 ? rawSegments : [safeTranscript || 'Strength Circuit'];
  const exercises: ParsedExerciseDraft[] = [];
  const setsOfRegex = new RegExp(
    `(\\d{1,2})\\s*(?:${SET_TYPE_ADJECTIVES}\\s+)?sets?(?:\\s*,\\s*|\\s+)(?:of\\s+)?(\\d{1,3})(?:\\s*reps?)?`,
    'i',
  );
  const separateSetsRegex = new RegExp(
    `(\\d{1,2})\\s*(?:${SET_TYPE_ADJECTIVES}\\s+)?sets?\\b`,
    'i',
  );
  const setsOfGlobalRegex = new RegExp(
    `(\\d{1,2})\\s*(?:${SET_TYPE_ADJECTIVES}\\s+)?sets?(?:\\s*,\\s*|\\s+)(?:of\\s+)?(\\d{1,3})(?:\\s*reps?)?`,
    'gi',
  );
  const separateSetsGlobalRegex = new RegExp(
    `(\\d{1,2})\\s*(?:${SET_TYPE_ADJECTIVES}\\s+)?sets?\\b`,
    'gi',
  );

  for (const segment of segments.slice(0, 10)) {
    const lowerSeg = segment.toLowerCase();
    const maskedForRemove = maskDropSetPhrases(lowerSeg);
    const targetSetNumbers = extractTargetSetNumbers(lowerSeg);
    const targetSetNumber = targetSetNumbers.length === 1 ? targetSetNumbers[0] : undefined;
    const isRemove = /\b(remove|delete|drop|clear|hata|hatao|nikal)\b/i.test(maskedForRemove);
    const removeLastSet = isRemove && /\blast\s+set\b/i.test(lowerSeg);
    const isUpdateSet =
      !isRemove && targetSetNumbers.length === 1 && hasSingleSetEditVerb(lowerSeg);
    const isAppend =
      !isRemove &&
      !isUpdateSet &&
      /\b(add\s+\d*\s*more|add\s+\d+\s+(?:(?:drop|working|warm[\s-]?up|back[\s-]?off|top|final|extra|more)\s+)?sets?\s+(?:to|on|onto|for|of)|1\s+more\s+set|one\s+more\s+set|\d+\s+more\s+sets?|another\s+set|extra\s+set|ek\s+aur\s+set|plus\s+\d*\s*sets?|append)\b/i.test(
        lowerSeg,
      );
    const isReplace =
      !isRemove &&
      !isUpdateSet &&
      !isAppend &&
      (/\b(change|update|edit|replace|modify|correct|fix|overwrite|reset|instead|actually|badal\s*do|change\s*kar|kar\s*do)\b|\bmake\s+(?!sure\b)/i.test(
        lowerSeg,
      ) ||
        (targetSetNumbers.length === 0 &&
          /^\s*(?:(?:ok|okay|please|hey|now)\s+)*set\b(?=.*\bto\b)/i.test(
            stripTargetSetLabels(lowerSeg),
          )));
    const action: ParsedExerciseAction = isRemove
      ? 'remove'
      : isUpdateSet
        ? 'update_set'
        : isReplace
          ? 'replace'
          : isAppend
            ? 'append'
            : 'log';

    // Preserve "set N" boundaries with ";" when multiple numbered sets are present so intra-set commas
    // cannot pair set 1's weight with set 2's reps (e.g. "set 1 10 reps, 60 kg, set 2 8 reps, 70 kg").
    const setBoundaryReplacement = targetSetNumbers.length >= 2 ? '; ' : ' ';
    let segmentWithoutModifiers = stripGymModifierPhrases(
      maskDropSetPhrases(
        stripTargetSetLabels(segment, setBoundaryReplacement).replace(/\blast\s+set\b/gi, ' '),
      ),
    );
    if (isReplace || isUpdateSet) {
      segmentWithoutModifiers = stripOldFromClause(segmentWithoutModifiers);
    }

    // Detect progressive multi-set list or single-set shorthand ("27.5 kg 10" / "60 kg, 10 reps" / "set 1 10 reps, 60 kg, set 2 8 reps, 70 kg")
    const hasExplicitSetCount =
      separateSetsRegex.test(segmentWithoutModifiers) ||
      /\b\d{1,2}\s*[xX*]\s*\d{1,3}\b/i.test(segmentWithoutModifiers);
    const weightRepsPairRegex = new RegExp(
      `(\\d+(?:\\.\\d+)?)\\s*(kg|lb)\\s*(?:,\\s*)?(?:(?:[xX*]|\\bfor\\b|\\bof\\b|\\bat\\b)\\s*)?(\\d{1,3})(?:\\s*reps?)?(?!\\s*(?:(?:${SET_TYPE_ADJECTIVES}\\s+)?sets?|kg|kgs|kilo|kilos|kilograms?|lb|lbs|pounds?)\\b)\\b`,
      'gi',
    );
    const repsWeightPairRegex =
      /(\d{1,3})\s*reps?\s*(?:,\s*|\s+)(?:(?:at|with|@)\s*)?(\d+(?:\.\d+)?)\s*(kg|lb)\b/gi;
    const rawWeightFirst =
      !hasExplicitSetCount && !isRemove
        ? Array.from(segmentWithoutModifiers.matchAll(weightRepsPairRegex))
        : [];
    const rawRepsFirst =
      !hasExplicitSetCount && !isRemove
        ? Array.from(segmentWithoutModifiers.matchAll(repsWeightPairRegex))
        : [];
    const preferRepsFirst = rawRepsFirst.length > rawWeightFirst.length;
    const progressiveWeightFirst = preferRepsFirst ? [] : rawWeightFirst;
    const progressiveRepsFirst = preferRepsFirst ? rawRepsFirst : [];
    const sharedWeightRepMatches =
      !hasExplicitSetCount &&
      !isRemove &&
      !isUpdateSet &&
      targetSetNumbers.length >= 2 &&
      progressiveWeightFirst.length === 0 &&
      progressiveRepsFirst.length === 0
        ? Array.from(segmentWithoutModifiers.matchAll(/(\d{1,3})\s*reps?\b/gi))
        : [];

    let sets: Array<{ kg: number; reps: number }> = [];
    let strippedNameSource = segmentWithoutModifiers;
    let weightSpecified = true;
    let repsSpecified = true;
    let setsSpecified = true;

    const toRoundedKg = (rawWeight: number, unit: string): number => {
      if (unit.toLowerCase() === 'lb') {
        return Math.max(0, Math.min(600, Math.round(rawWeight * 0.45359237 * 2) / 2));
      }
      return Math.max(0, Math.min(600, Math.round(rawWeight * 100) / 100));
    };

    if (action === 'remove') {
      sets = [];
    } else if (progressiveWeightFirst.length >= 2 && !isUpdateSet) {
      sets = progressiveWeightFirst.slice(0, 12).map((m) => ({
        kg: toRoundedKg(Number(m[1]), m[2]),
        reps: Math.max(1, Math.min(200, Math.round(Number(m[3])))),
      }));
      strippedNameSource = segmentWithoutModifiers.replace(weightRepsPairRegex, ' ');
    } else if (progressiveRepsFirst.length >= 2 && !isUpdateSet) {
      sets = progressiveRepsFirst.slice(0, 12).map((m) => ({
        kg: toRoundedKg(Number(m[2]), m[3]),
        reps: Math.max(1, Math.min(200, Math.round(Number(m[1])))),
      }));
      strippedNameSource = segmentWithoutModifiers.replace(repsWeightPairRegex, ' ');
    } else if (sharedWeightRepMatches.length >= 2) {
      const { kg: sharedKg } = parseWeightKgFromSegment(segmentWithoutModifiers);
      const isLikelyBodyweight =
        sharedKg === null &&
        /\b(push[\s-]?ups?|pull[\s-]?ups?|chin[\s-]?ups?|plank|dips?|crunch|burpees?|sit[\s-]?ups?|bodyweight|bw)\b/i.test(
          segmentWithoutModifiers,
        );
      weightSpecified = sharedKg !== null || isLikelyBodyweight;
      const resolvedKg = sharedKg !== null ? sharedKg : isLikelyBodyweight ? 0 : 20;
      sets = sharedWeightRepMatches.slice(0, 12).map((m) => ({
        kg: resolvedKg,
        reps: Math.max(1, Math.min(200, Math.round(Number(m[1])))),
      }));
      strippedNameSource = segmentWithoutModifiers.replace(/(\d{1,3})\s*reps?\b/gi, ' ');
    } else if (progressiveWeightFirst.length === 1) {
      const m = progressiveWeightFirst[0];
      sets = [
        {
          kg: toRoundedKg(Number(m[1]), m[2]),
          reps: Math.max(1, Math.min(200, Math.round(Number(m[3])))),
        },
      ];
      setsSpecified = !isReplace;
      strippedNameSource = segmentWithoutModifiers.replace(weightRepsPairRegex, ' ');
    } else if (progressiveRepsFirst.length === 1) {
      const m = progressiveRepsFirst[0];
      sets = [
        {
          kg: toRoundedKg(Number(m[2]), m[3]),
          reps: Math.max(1, Math.min(200, Math.round(Number(m[1])))),
        },
      ];
      setsSpecified = !isReplace;
      strippedNameSource = segmentWithoutModifiers.replace(repsWeightPairRegex, ' ');
    } else {
      const { kg: parsedKg, withoutWeight: rawWithoutWeight } =
        parseWeightKgFromSegment(segmentWithoutModifiers);
      const segmentWithoutWeight = rawWithoutWeight.replace(/\s*,\s*(?:,\s*)+/g, ', ');
      const isLikelyBodyweight =
        parsedKg === null &&
        /\b(push[\s-]?ups?|pull[\s-]?ups?|chin[\s-]?ups?|plank|dips?|crunch|burpees?|sit[\s-]?ups?|bodyweight|bw)\b/i.test(
          segmentWithoutModifiers,
        );
      weightSpecified = parsedKg !== null || isLikelyBodyweight;
      const kg = parsedKg !== null ? parsedKg : isLikelyBodyweight ? 0 : 20;

      let setCount = isUpdateSet ? 1 : 3;
      let reps = 10;

      const setsOfMatch = setsOfRegex.exec(segmentWithoutWeight);
      const xMatch = /(\d{1,2})\s*[xX*]\s*(\d{1,3})/.exec(segmentWithoutWeight);
      const separateSetsMatch = separateSetsRegex.exec(segmentWithoutWeight);
      const separateRepsMatch = /(\d{1,3})\s*reps?\b/i.exec(segmentWithoutWeight);
      const bareSetsOfMatch = /\b(?:sets?|reps?)\s+of\s+(\d{1,3})\b/i.exec(segmentWithoutWeight);

      if (setsOfMatch && !isUpdateSet) {
        setCount = Math.max(1, Math.min(12, Number(setsOfMatch[1])));
        reps = Math.max(1, Math.min(200, Number(setsOfMatch[2])));
        setsSpecified = true;
        repsSpecified = true;
      } else if (xMatch && !isUpdateSet) {
        setCount = Math.max(1, Math.min(12, Number(xMatch[1])));
        reps = Math.max(1, Math.min(200, Number(xMatch[2])));
        setsSpecified = true;
        repsSpecified = true;
      } else if (separateSetsMatch || separateRepsMatch) {
        setCount = isUpdateSet
          ? 1
          : separateSetsMatch
            ? Math.max(1, Math.min(12, Number(separateSetsMatch[1])))
            : 1;
        reps = separateRepsMatch ? Math.max(1, Math.min(200, Number(separateRepsMatch[1]))) : 10;
        setsSpecified = Boolean(separateSetsMatch);
        repsSpecified = Boolean(separateRepsMatch);
      } else if (bareSetsOfMatch) {
        setCount = isUpdateSet || isAppend ? 1 : 3;
        reps = Math.max(1, Math.min(200, Number(bareSetsOfMatch[1])));
        setsSpecified = false;
        repsSpecified = true;
      } else {
        setsSpecified = false;
        repsSpecified = false;
        if (isAppend) {
          setCount = 1;
        }
      }

      sets = Array.from({ length: setCount }, () => ({ kg, reps }));
    }

    // Derive exercise name by stripping command verbs and numeric weight/set/rep clauses
    const strippedName = strippedNameSource
      .replace(/(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilo|kilos|kilograms?|lb|lbs|pounds?)\b/gi, ' ')
      .replace(/\s*,\s*(?:,\s*)+/g, ', ')
      .replace(setsOfGlobalRegex, ' ')
      .replace(/\b(?:sets?|reps?)\s+of\s+\d{1,3}(?:\s*reps?)?\b/gi, ' ')
      .replace(/(\d{1,2})\s*[xX*]\s*(\d{1,3})/g, ' ')
      .replace(separateSetsGlobalRegex, ' ')
      .replace(/(\d{1,3})\s*reps?\b/gi, ' ')
      .replace(
        /\b(change|update|edit|replace|modify|correct|fix|overwrite|reset|make|set|sets|remove|delete|drop|clear|add|more|another|extra|additional|plus|append|instead|actually|from|the|my|to|at|with|for|of|in|is|was|were|ke|ka|ki|ko|pe|par|kar|do|badal|hata|hatao|nikal)\b/gi,
        ' ',
      );

    const name = titleCaseExercise(strippedName);
    const muscleGroups = inferMuscleGroups(name);

    exercises.push({
      name,
      muscleGroups,
      sets,
      ...(action !== 'log' ? { action } : {}),
      ...(targetSetNumber && (action === 'update_set' || (action === 'remove' && !removeLastSet))
        ? { targetSetNumber }
        : {}),
      ...(removeLastSet ? { removeLastSet: true } : {}),
      ...(!weightSpecified ? { weightSpecified: false } : {}),
      ...(!repsSpecified ? { repsSpecified: false } : {}),
      ...(!setsSpecified ? { setsSpecified: false } : {}),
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

function compactExerciseKey(name: string): string {
  const joined = normalizeExerciseKey(name)
    .split(' ')
    .filter(Boolean)
    .map((w) => (w.length >= 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
    .join('');
  return joined.length >= 4 && joined.endsWith('s') && !joined.endsWith('ss')
    ? joined.slice(0, -1)
    : joined;
}

const GENERIC_EXERCISE_TARGETS = new Set([
  'current exercise',
  'this exercise',
  'that exercise',
  'last exercise',
  'previous exercise',
  'exercise',
  'strength movement',
  'strength session',
  'set',
  'it',
  'that',
  'current',
  'last',
  'previous',
]);

function findMatchingExerciseIndex(
  exercises: ExerciseBlock[],
  draftName: string,
  action: ParsedExerciseAction,
  lastTouchedExerciseId?: string,
): number {
  const draftKey = normalizeExerciseKey(draftName);
  if (!draftKey) return -1;

  // 1. Exact normalized (or compact hyphen/plural-equivalent, e.g. "Pushups" == "Push-Ups") match wins for every action
  const exactIdx = exercises.findIndex((ex) => normalizeExerciseKey(ex.name) === draftKey);
  if (exactIdx >= 0) return exactIdx;

  const draftCompact = compactExerciseKey(draftName);
  if (draftCompact.length >= 3) {
    const compactIdx = exercises.findIndex((ex) => compactExerciseKey(ex.name) === draftCompact);
    if (compactIdx >= 0) return compactIdx;
  }

  // 2. For normal 'log', never fuzzy-match so distinct exercises (e.g. "Chest Press" vs "Dumbbell Press") stay separate
  if (action === 'log') {
    return -1;
  }

  // 3. For explicit edit/remove/append commands with generic wording ("change set 2 to 15 kg", "remove last set", "change it to 2 sets")
  if (GENERIC_EXERCISE_TARGETS.has(draftKey) && exercises.length > 0) {
    if (lastTouchedExerciseId) {
      const touchedIdx = exercises.findIndex((ex) => ex.id === lastTouchedExerciseId);
      if (touchedIdx >= 0) return touchedIdx;
    }
    return exercises.length - 1;
  }

  // 4. For explicit edit/remove/append commands, allow unique token-subset match
  //    (e.g. hand-logged "Incline Dumbbell Press" targeted via "change incline press to 2 sets...")
  const draftTokens = draftKey.split(' ').filter((t) => t.length >= 2);
  if (draftTokens.length === 0) return -1;

  const subsetMatches: number[] = [];
  for (let i = 0; i < exercises.length; i += 1) {
    const exTokens = new Set(normalizeExerciseKey(exercises[i].name).split(' '));
    if (draftTokens.every((t) => exTokens.has(t))) {
      subsetMatches.push(i);
    }
  }
  return subsetMatches.length === 1 ? subsetMatches[0] : -1;
}

function formatAppliedSetSummary(
  prefix: string,
  name: string,
  sets: Array<{ kg: number; reps: number }>,
): string {
  if (sets.length === 0) return '';
  const first = sets[0];
  const allSame = sets.every((s) => s.kg === first.kg && s.reps === first.reps);
  if (allSame) {
    return `${prefix}${name} (${sets.length}x${first.reps}${first.kg > 0 ? ` @ ${first.kg}kg` : ''})`;
  }
  const detail = sets.map((s) => `${s.kg > 0 ? `${s.kg}kg` : 'BW'}x${s.reps}`).join(', ');
  return `${prefix}${name} (${detail})`;
}

export interface MergeVoiceDraftsResult {
  nextExercises: ExerciseBlock[];
  touchedIds: string[];
  updatedCount: number;
  addedCount: number;
  removedCount: number;
  appliedSummaries: string[];
}

/**
 * Merges voice-parsed workout commands into the active workout log (voice-logged OR hand-logged):
 * - `replace`: replaces sets on the matched exercise card (e.g. 4 sets -> 2 sets), preserving
 *              existing weight/reps/set-count for any fields omitted in the voice command.
 * - `update_set`: updates a single numbered set in place, preserving omitted kg or reps.
 * - `append`: explicitly appends new set(s) onto the matched exercise card, inheriting prior kg/reps if omitted.
 * - `remove`: deletes a specific set, last set, or the whole matched exercise card.
 * - `log`: creates a new card for unseen exercises; fills uncompleted planned sets on exact matches;
 *          on an already-all-completed exact match, 1 set appends naturally while 2+ sets replaces.
 */
export function mergeParsedDraftsIntoExercises(
  existing: ExerciseBlock[],
  drafts: ParsedExerciseDraft[],
  stamp = Date.now(),
  lastTouchedExerciseId?: string,
): MergeVoiceDraftsResult {
  const nextExercises: ExerciseBlock[] = existing.map((ex) => ({
    ...ex,
    sets: ex.sets.map((s) => ({ ...s })),
  }));
  const touchedIds: string[] = [];
  const appliedSummaries: string[] = [];
  let updatedCount = 0;
  let addedCount = 0;
  let removedCount = 0;

  for (let dIdx = 0; dIdx < drafts.length; dIdx += 1) {
    const draft = drafts[dIdx];
    const action: ParsedExerciseAction = draft.action ?? 'log';
    const draftKey = normalizeExerciseKey(draft.name);
    if (!draftKey) continue;
    if (action !== 'remove' && draft.sets.length === 0) continue;

    const matchIndex = findMatchingExerciseIndex(
      nextExercises,
      draft.name,
      action,
      lastTouchedExerciseId,
    );

    if (action === 'remove') {
      if (matchIndex < 0) continue;
      const target = nextExercises[matchIndex];
      if (draft.removeLastSet && target.sets.length > 1) {
        nextExercises[matchIndex] = {
          ...target,
          sets: target.sets.slice(0, -1).map((s, idx) => ({ ...s, setNumber: idx + 1 })),
        };
        if (!touchedIds.includes(target.id)) {
          touchedIds.push(target.id);
        }
        updatedCount += 1;
        appliedSummaries.push(`Removed last set of ${target.name}`);
      } else if (
        draft.targetSetNumber &&
        draft.targetSetNumber >= 1 &&
        draft.targetSetNumber <= target.sets.length &&
        target.sets.length > 1
      ) {
        const filtered = target.sets
          .filter((_, idx) => idx !== draft.targetSetNumber! - 1)
          .map((s, idx) => ({ ...s, setNumber: idx + 1 }));
        nextExercises[matchIndex] = {
          ...target,
          sets: filtered,
        };
        if (!touchedIds.includes(target.id)) {
          touchedIds.push(target.id);
        }
        updatedCount += 1;
        appliedSummaries.push(`Removed set #${draft.targetSetNumber} of ${target.name}`);
      } else {
        nextExercises.splice(matchIndex, 1);
        removedCount += 1;
        appliedSummaries.push(`Removed ${target.name}`);
      }
      continue;
    }

    if (matchIndex >= 0) {
      const target = nextExercises[matchIndex];
      const setsCopy = target.sets.map((s) => ({ ...s }));
      const targetHasWeight = setsCopy.some((s) => s.kg > 0);
      const preserveWeight = draft.weightSpecified === false && targetHasWeight;
      const preserveReps = draft.repsSpecified === false && setsCopy.length > 0;
      const fallbackKg = setsCopy[setsCopy.length - 1]?.kg ?? setsCopy[0]?.kg ?? 0;
      const fallbackReps = setsCopy[setsCopy.length - 1]?.reps ?? setsCopy[0]?.reps ?? 10;

      if (action === 'replace') {
        const targetCount =
          draft.setsSpecified === false && setsCopy.length > 0
            ? setsCopy.length
            : draft.sets.length;
        const replacedSets = Array.from({ length: targetCount }, (_, sIdx) => {
          const srcDraft = draft.sets[sIdx] ?? draft.sets[draft.sets.length - 1];
          const prevSet = setsCopy[sIdx];
          return {
            id: prevSet?.id ?? `s-voice-${stamp}-${dIdx}-${sIdx}`,
            setNumber: sIdx + 1,
            kg: preserveWeight ? (prevSet?.kg ?? fallbackKg) : srcDraft.kg,
            reps: preserveReps ? (prevSet?.reps ?? fallbackReps) : srcDraft.reps,
            completed: true,
            prevLabel: prevSet?.prevLabel ?? '-',
          };
        });
        const allZeroKg = replacedSets.every((s) => s.kg === 0);
        nextExercises[matchIndex] = {
          ...target,
          trackingMode:
            allZeroKg && !preserveWeight ? 'bodyweight' : (target.trackingMode ?? 'weighted'),
          sets: replacedSets,
        };
        appliedSummaries.push(formatAppliedSetSummary('Replaced ', target.name, replacedSets));
      } else if (action === 'update_set') {
        const firstDraftSet = draft.sets[0];
        const targetIdx = Math.max(0, (draft.targetSetNumber ?? 1) - 1);
        const existingSet = setsCopy[targetIdx];
        const nextKg = preserveWeight ? (existingSet?.kg ?? fallbackKg) : firstDraftSet.kg;
        const nextReps = preserveReps ? (existingSet?.reps ?? fallbackReps) : firstDraftSet.reps;
        if (targetIdx < setsCopy.length) {
          setsCopy[targetIdx] = {
            ...setsCopy[targetIdx],
            kg: nextKg,
            reps: nextReps,
            completed: true,
          };
        } else {
          setsCopy.push({
            id: `s-voice-${stamp}-${dIdx}-0`,
            setNumber: setsCopy.length + 1,
            kg: nextKg,
            reps: nextReps,
            completed: true,
            prevLabel: '-',
          });
        }
        const resolvedSetNum = targetIdx < setsCopy.length ? targetIdx + 1 : setsCopy.length;
        nextExercises[matchIndex] = {
          ...target,
          sets: setsCopy.map((s, idx) => ({ ...s, setNumber: idx + 1 })),
        };
        appliedSummaries.push(
          `Updated ${target.name} set #${resolvedSetNum} (${nextKg > 0 ? `${nextKg}kg` : 'BW'}x${nextReps})`,
        );
      } else if (action === 'append') {
        const addedSets: Array<{ kg: number; reps: number }> = [];
        for (let i = 0; i < draft.sets.length; i += 1) {
          const nextKg = preserveWeight ? fallbackKg : draft.sets[i].kg;
          const nextReps = preserveReps ? fallbackReps : draft.sets[i].reps;
          addedSets.push({ kg: nextKg, reps: nextReps });
          setsCopy.push({
            id: `s-voice-${stamp}-${dIdx}-${i}`,
            setNumber: setsCopy.length + 1,
            kg: nextKg,
            reps: nextReps,
            completed: true,
            prevLabel: '-',
          });
        }
        nextExercises[matchIndex] = {
          ...target,
          sets: setsCopy.map((s, idx) => ({ ...s, setNumber: idx + 1 })),
        };
        appliedSummaries.push(formatAppliedSetSummary('Added sets to ', target.name, addedSets));
      } else {
        // Default `log` action on an exact-matched existing card
        const hasUncompleted = setsCopy.some((s) => !s.completed);
        if (!hasUncompleted && draft.sets.length >= 2) {
          // All existing sets were already completed and user stated a full multi-set spec -> replace cleanly
          const replacedSets = draft.sets.map((s, sIdx) => ({
            id: setsCopy[sIdx]?.id ?? `s-voice-${stamp}-${dIdx}-${sIdx}`,
            setNumber: sIdx + 1,
            kg: preserveWeight ? (setsCopy[sIdx]?.kg ?? fallbackKg) : s.kg,
            reps: preserveReps ? (setsCopy[sIdx]?.reps ?? fallbackReps) : s.reps,
            completed: true,
            prevLabel: setsCopy[sIdx]?.prevLabel ?? '-',
          }));
          const allZeroKg = replacedSets.every((s) => s.kg === 0);
          nextExercises[matchIndex] = {
            ...target,
            trackingMode:
              allZeroKg && !preserveWeight ? 'bodyweight' : (target.trackingMode ?? 'weighted'),
            sets: replacedSets,
          };
          appliedSummaries.push(formatAppliedSetSummary('', target.name, replacedSets));
        } else {
          let cursor = 0;
          const loggedSets: Array<{ kg: number; reps: number }> = [];
          // Fill remaining uncompleted sets in order first so planned sets register cleanly
          for (let i = 0; i < setsCopy.length && cursor < draft.sets.length; i += 1) {
            if (!setsCopy[i].completed) {
              const nextKg = preserveWeight ? setsCopy[i].kg : draft.sets[cursor].kg;
              const nextReps = preserveReps ? setsCopy[i].reps : draft.sets[cursor].reps;
              setsCopy[i] = {
                ...setsCopy[i],
                kg: nextKg,
                reps: nextReps,
                completed: true,
              };
              loggedSets.push({ kg: nextKg, reps: nextReps });
              cursor += 1;
            }
          }
          // Append any remaining sets (e.g. logging 1 extra set on a completed card, or overflow sets)
          while (cursor < draft.sets.length) {
            const nextKg = preserveWeight ? fallbackKg : draft.sets[cursor].kg;
            const nextReps = preserveReps ? fallbackReps : draft.sets[cursor].reps;
            setsCopy.push({
              id: `s-voice-${stamp}-${dIdx}-${cursor}`,
              setNumber: setsCopy.length + 1,
              kg: nextKg,
              reps: nextReps,
              completed: true,
              prevLabel: '-',
            });
            loggedSets.push({ kg: nextKg, reps: nextReps });
            cursor += 1;
          }
          nextExercises[matchIndex] = {
            ...target,
            sets: setsCopy.map((s, idx) => ({ ...s, setNumber: idx + 1 })),
          };
          appliedSummaries.push(formatAppliedSetSummary('', target.name, loggedSets));
        }
      }

      if (!touchedIds.includes(target.id)) {
        touchedIds.push(target.id);
        updatedCount += 1;
      }
    } else {
      // Never spawn a garbage card for an unmatched edit command with a generic/unit-only placeholder name
      if (
        action !== 'log' &&
        (GENERIC_EXERCISE_TARGETS.has(draftKey) || isInvalidUnitOnlyExerciseName(draft.name))
      ) {
        continue;
      }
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
      appliedSummaries.push(formatAppliedSetSummary('', draft.name, draft.sets));
    }
  }

  return {
    nextExercises,
    touchedIds,
    updatedCount,
    addedCount,
    removedCount,
    appliedSummaries: appliedSummaries.filter(Boolean),
  };
}

/**
 * Deduplicates browser SpeechRecognition result chunks (preventing Android Chrome's
 * continuous-mode overlapping prefix/duplicate transcript bug).
 */
export function mergeLiveSpeechResults(
  results: ArrayLike<{ 0?: { transcript?: string }; isFinal?: boolean }>,
): string {
  const parts: string[] = [];
  for (let i = 0; i < results.length; i += 1) {
    const text = results[i]?.[0]?.transcript?.trim();
    if (!text) continue;
    const lower = text.toLowerCase();
    if (parts.length > 0) {
      const prev = parts[parts.length - 1];
      const prevLower = prev.toLowerCase();
      if (lower === prevLower || prevLower.endsWith(lower)) {
        continue;
      }
      if (lower.startsWith(prevLower)) {
        parts[parts.length - 1] = text;
        continue;
      }
    }
    parts.push(text);
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}
