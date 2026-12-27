import { BRAND_INVITE_PREFIX } from '../config/brand.js';
import type {
  ClubMemberProfile,
  ClubPost,
  ExerciseBlock,
  ImportSplitResponse,
  MuscleGroup,
  MutualFriend,
  UserProfile,
  WorkoutCheckpoint,
} from '../contracts/types.js';
import { aggregateMuscleIntensity, createEmptyMuscleMap } from './workoutLogic.js';
import { SEED_POST_NOTES } from './seedTranslations.js';

function makeSets(
  prefix: string,
  specs: Array<{ kg: number; reps: number; prevLabel?: string }>,
) {
  return specs.map((s, idx) => ({
    id: `${prefix}-s${idx + 1}`,
    setNumber: idx + 1,
    kg: s.kg,
    reps: s.reps,
    completed: true,
    prevLabel: s.prevLabel,
  }));
}

function makeExercise(
  id: string,
  name: string,
  muscleGroups: MuscleGroup[],
  specs: Array<{ kg: number; reps: number; prevLabel?: string }>,
): ExerciseBlock {
  return {
    id,
    name,
    muscleGroups,
    sets: makeSets(id, specs),
  };
}

function makeCheckpoint(
  cpNum: number,
  dateISO: string,
  title: string,
  exercises: ExerciseBlock[],
  relativeMilestone: string,
  extra?: {
    prHighlight?: string;
    partnerTag?: string;
    eventPrepId?: string;
    eventPrepLabel?: string;
    humanNote?: string;
    sharedVisibility?: 'private' | 'friends' | 'public';
  },
): WorkoutCheckpoint {
  const createdAt = Date.parse(`${dateISO}T07:30:00Z`);
  return {
    id: `cp-demo-${cpNum}`,
    checkpointNumber: cpNum,
    dateISO,
    title,
    exercises,
    muscleIntensity: aggregateMuscleIntensity(exercises),
    relativeMilestone,
    prHighlight: extra?.prHighlight,
    partnerTag: extra?.partnerTag,
    eventPrepId: extra?.eventPrepId,
    eventPrepLabel: extra?.eventPrepLabel,
    humanNote: extra?.humanNote,
    sharedVisibility: extra?.sharedVisibility ?? 'private',
    createdAt: Number.isNaN(createdAt) ? Date.now() - (15 - cpNum) * 86_400_000 : createdAt,
  };
}

export function createFreshProfile(name: string, weeklyRhythm: 2 | 3 | 4 | 5): UserProfile {
  const cleanName = name.trim().slice(0, 30) || 'Friend';
  const suffix = String(1000 + Math.floor(Math.random() * 8999));
  return {
    id: 'local-user',
    name: cleanName,
    weeklyRhythm,
    stage1Completed: true,
    stage2Completed: false,
    voiceLanguage: 'en-IN',
    inviteCode: `${BRAND_INVITE_PREFIX}-${suffix}`,
    activeThemeId: 'winter_christmas',
    isDemoMode: false,
  };
}

export function createDemoProfile(
  name = 'Aarav',
  weeklyRhythm: 2 | 3 | 4 | 5 = 4,
): UserProfile {
  return {
    id: 'local-user',
    name: name.trim().slice(0, 30) || 'Aarav',
    handle: '@aarav.m',
    city: 'Mumbai',
    bio: 'Lifting 4 mornings a week. Steady progress over noise.',
    weightUnit: 'kg',
    profilePublic: true,
    weeklyRhythm,
    stage1Completed: true,
    stage2Completed: true,
    preferredSplit: 'Upper / Lower (4-Day)',
    voiceLanguage: 'en-IN',
    activeEventPrep: {
      id: 'hyrox-mumbai-2027',
      name: 'HYROX Mumbai Prep',
      targetDateISO: '2027-02-05',
      completedSessions: 8,
      targetSessions: 16,
    },
    inviteCode: `${BRAND_INVITE_PREFIX}-7429`,
    activeThemeId: 'winter_christmas',
    isDemoMode: true,
  };
}

export const SEED_DEMO_CHECKPOINTS: WorkoutCheckpoint[] = [
  makeCheckpoint(
    1,
    '2026-11-26',
    'Upper Push Foundation',
    [
      makeExercise('cp1-e1', 'Incline Dumbbell Press', ['chest', 'shoulders', 'triceps'], [
        { kg: 17.5, reps: 10 },
        { kg: 17.5, reps: 10 },
        { kg: 17.5, reps: 9 },
      ]),
      makeExercise('cp1-e2', 'Seated Overhead Press', ['shoulders', 'triceps'], [
        { kg: 12.5, reps: 10 },
        { kg: 12.5, reps: 10 },
        { kg: 12.5, reps: 10 },
      ]),
      makeExercise('cp1-e3', 'Cable Tricep Pushdown', ['triceps'], [
        { kg: 20, reps: 12 },
        { kg: 20, reps: 12 },
      ]),
    ],
    'Checkpoint #1 locked in. First brick on the trail.',
    { humanNote: 'Quiet 7 AM session before work. Felt good to start steady.' },
  ),
  makeCheckpoint(
    2,
    '2026-11-28',
    'Lower Strength & Core',
    [
      makeExercise('cp2-e1', 'Goblet Squat', ['quads', 'glutes'], [
        { kg: 24, reps: 10 },
        { kg: 24, reps: 10 },
        { kg: 24, reps: 10 },
      ]),
      makeExercise('cp2-e2', 'Romanian Deadlift', ['hamstrings', 'glutes'], [
        { kg: 50, reps: 8 },
        { kg: 50, reps: 8 },
        { kg: 50, reps: 8 },
      ]),
      makeExercise('cp2-e3', 'Forearm Plank', ['core'], [
        { kg: 0, reps: 45 },
        { kg: 0, reps: 45 },
      ]),
    ],
    'Checkpoint #2 complete (Quads & Glutes focus)',
    { partnerTag: '@Rohan' },
  ),
  makeCheckpoint(
    3,
    '2026-11-30',
    'Upper Pull & Posture',
    [
      makeExercise('cp3-e1', 'Lat Pulldown', ['back', 'biceps'], [
        { kg: 45, reps: 10 },
        { kg: 45, reps: 10 },
        { kg: 45, reps: 9 },
      ]),
      makeExercise('cp3-e2', 'Chest-Supported Row', ['back', 'biceps'], [
        { kg: 35, reps: 10 },
        { kg: 35, reps: 10 },
        { kg: 35, reps: 10 },
      ]),
      makeExercise('cp3-e3', 'Hammer Curl', ['biceps'], [
        { kg: 10, reps: 12 },
        { kg: 10, reps: 12 },
      ]),
    ],
    'Checkpoint #3 complete (Back & Biceps focus)',
    { humanNote: 'Focused on slow eccentrics, shoulders feel much looser.' },
  ),
  makeCheckpoint(
    4,
    '2026-12-02',
    'HYROX Engine Builder',
    [
      makeExercise('cp4-e1', 'Sled Push', ['quads', 'glutes', 'core'], [
        { kg: 80, reps: 15 },
        { kg: 80, reps: 15 },
        { kg: 80, reps: 15 },
        { kg: 80, reps: 15 },
      ]),
      makeExercise('cp4-e2', 'Wall Balls', ['quads', 'shoulders', 'core'], [
        { kg: 6, reps: 15 },
        { kg: 6, reps: 15 },
        { kg: 6, reps: 15 },
      ]),
      makeExercise('cp4-e3', 'Farmers Carry', ['core', 'shoulders'], [
        { kg: 24, reps: 20 },
        { kg: 24, reps: 20 },
      ]),
    ],
    'Checkpoint #4 locked in. First HYROX engine block.',
    {
      eventPrepId: 'hyrox-mumbai-2027',
      eventPrepLabel: 'HYROX Mumbai Prep',
      partnerTag: '@Riya',
    },
  ),
  makeCheckpoint(
    5,
    '2026-12-04',
    'Upper Push Progression',
    [
      makeExercise('cp5-e1', 'Incline Dumbbell Press', ['chest', 'shoulders', 'triceps'], [
        { kg: 20, reps: 10, prevLabel: '17.5kg x 10' },
        { kg: 20, reps: 10, prevLabel: '17.5kg x 10' },
        { kg: 20, reps: 8, prevLabel: '17.5kg x 9' },
      ]),
      makeExercise('cp5-e2', 'Flat Dumbbell Bench', ['chest', 'triceps'], [
        { kg: 20, reps: 10 },
        { kg: 20, reps: 10 },
        { kg: 20, reps: 10 },
      ]),
      makeExercise('cp5-e3', 'Lateral Raises', ['shoulders'], [
        { kg: 7.5, reps: 14 },
        { kg: 7.5, reps: 14 },
        { kg: 7.5, reps: 14 },
      ]),
    ],
    'Stronger +8% session output on Checkpoint #5',
    { humanNote: 'Bumped incline dumbbells cleanly with zero shoulder pinch.' },
  ),
  makeCheckpoint(
    6,
    '2026-12-06',
    'Lower Posterior & Calves',
    [
      makeExercise('cp6-e1', 'Back Squat', ['quads', 'glutes', 'core'], [
        { kg: 65, reps: 8 },
        { kg: 65, reps: 8 },
        { kg: 65, reps: 8 },
        { kg: 65, reps: 8 },
      ]),
      makeExercise('cp6-e2', 'Romanian Deadlift', ['hamstrings', 'glutes'], [
        { kg: 55, reps: 8, prevLabel: '50kg x 8' },
        { kg: 55, reps: 8, prevLabel: '50kg x 8' },
        { kg: 55, reps: 8, prevLabel: '50kg x 8' },
      ]),
      makeExercise('cp6-e3', 'Standing Calf Raise', ['calves'], [
        { kg: 40, reps: 15 },
        { kg: 40, reps: 15 },
        { kg: 40, reps: 15 },
      ]),
    ],
    'Stronger +11% session output on Checkpoint #6',
    {
      eventPrepId: 'hyrox-mumbai-2027',
      eventPrepLabel: 'HYROX Mumbai Prep',
    },
  ),
  makeCheckpoint(
    7,
    '2026-12-09',
    'Upper Pull Volume',
    [
      makeExercise('cp7-e1', 'Lat Pulldown', ['back', 'biceps'], [
        { kg: 50, reps: 10, prevLabel: '45kg x 10' },
        { kg: 50, reps: 10, prevLabel: '45kg x 10' },
        { kg: 50, reps: 10, prevLabel: '45kg x 9' },
        { kg: 50, reps: 8 },
      ]),
      makeExercise('cp7-e2', 'Seated Cable Row', ['back', 'biceps'], [
        { kg: 45, reps: 10 },
        { kg: 45, reps: 10 },
        { kg: 45, reps: 10 },
      ]),
      makeExercise('cp7-e3', 'Face Pulls', ['shoulders', 'back'], [
        { kg: 17.5, reps: 15 },
        { kg: 17.5, reps: 15 },
      ]),
    ],
    'Stronger +9% session output on Checkpoint #7',
    { partnerTag: '@Rohan' },
  ),
  makeCheckpoint(
    8,
    '2026-12-11',
    'HYROX Sled & Lunges',
    [
      makeExercise('cp8-e1', 'Sled Push', ['quads', 'glutes', 'core'], [
        { kg: 90, reps: 15 },
        { kg: 90, reps: 15 },
        { kg: 90, reps: 15 },
        { kg: 90, reps: 15 },
      ]),
      makeExercise('cp8-e2', 'Sandbag Walking Lunges', ['quads', 'glutes', 'hamstrings'], [
        { kg: 20, reps: 16 },
        { kg: 20, reps: 16 },
        { kg: 20, reps: 16 },
      ]),
      makeExercise('cp8-e3', 'Burpee Broad Jumps', ['quads', 'chest', 'core'], [
        { kg: 0, reps: 12 },
        { kg: 0, reps: 12 },
      ]),
    ],
    'Checkpoint #8 locked in (HYROX legs + grit)',
    {
      eventPrepId: 'hyrox-mumbai-2027',
      eventPrepLabel: 'HYROX Mumbai Prep',
      humanNote: 'Lunges burned in the best way. Pacing felt much calmer.',
    },
  ),
  makeCheckpoint(
    9,
    '2026-12-13',
    'Upper Push & Delts',
    [
      makeExercise('cp9-e1', 'Barbell Bench Press', ['chest', 'triceps', 'shoulders'], [
        { kg: 55, reps: 8 },
        { kg: 55, reps: 8 },
        { kg: 55, reps: 8 },
        { kg: 55, reps: 7 },
      ]),
      makeExercise('cp9-e2', 'Incline Dumbbell Press', ['chest', 'shoulders'], [
        { kg: 20, reps: 10 },
        { kg: 20, reps: 10 },
        { kg: 20, reps: 10 },
      ]),
      makeExercise('cp9-e3', 'Overhead Rope Extension', ['triceps'], [
        { kg: 22.5, reps: 12 },
        { kg: 22.5, reps: 12 },
        { kg: 22.5, reps: 12 },
      ]),
    ],
    'Stronger +6% session output on Checkpoint #9',
    { sharedVisibility: 'friends' },
  ),
  makeCheckpoint(
    10,
    '2026-12-15',
    'Lower Power & Hinge',
    [
      makeExercise('cp10-e1', 'Back Squat', ['quads', 'glutes', 'core'], [
        { kg: 70, reps: 6, prevLabel: '65kg x 8' },
        { kg: 70, reps: 6, prevLabel: '65kg x 8' },
        { kg: 70, reps: 6, prevLabel: '65kg x 8' },
        { kg: 70, reps: 6, prevLabel: '65kg x 8' },
      ]),
      makeExercise('cp10-e2', 'Bulgarian Split Squat', ['quads', 'glutes'], [
        { kg: 15, reps: 10 },
        { kg: 15, reps: 10 },
        { kg: 15, reps: 10 },
      ]),
      makeExercise('cp10-e3', 'Hamstring Curl', ['hamstrings'], [
        { kg: 35, reps: 12 },
        { kg: 35, reps: 12 },
        { kg: 35, reps: 12 },
      ]),
    ],
    'Checkpoint #10 milestone! Double digits this cycle.',
    {
      prHighlight: 'New steady working weight on Back Squat',
      eventPrepId: 'hyrox-mumbai-2027',
      eventPrepLabel: 'HYROX Mumbai Prep',
      partnerTag: '@Riya',
      sharedVisibility: 'friends',
    },
  ),
  makeCheckpoint(
    11,
    '2026-12-18',
    'Upper Pull & Grip',
    [
      makeExercise('cp11-e1', 'Lat Pulldown', ['back', 'biceps'], [
        { kg: 52.5, reps: 10, prevLabel: '50kg x 10' },
        { kg: 52.5, reps: 10, prevLabel: '50kg x 10' },
        { kg: 52.5, reps: 9, prevLabel: '50kg x 10' },
        { kg: 52.5, reps: 8, prevLabel: '50kg x 8' },
      ]),
      makeExercise('cp11-e2', 'Single-Arm Dumbbell Row', ['back', 'core'], [
        { kg: 22.5, reps: 10 },
        { kg: 22.5, reps: 10 },
        { kg: 22.5, reps: 10 },
      ]),
      makeExercise('cp11-e3', 'Farmers Carry', ['core', 'shoulders'], [
        { kg: 28, reps: 20 },
        { kg: 28, reps: 20 },
        { kg: 28, reps: 20 },
      ]),
    ],
    'Stronger +7% session output on Checkpoint #11',
    {
      eventPrepId: 'hyrox-mumbai-2027',
      eventPrepLabel: 'HYROX Mumbai Prep',
      humanNote: 'Grip held steady on all three carry lengths.',
    },
  ),
  makeCheckpoint(
    12,
    '2026-12-20',
    'HYROX Conditioning Sim',
    [
      makeExercise('cp12-e1', 'Sled Push', ['quads', 'glutes', 'core'], [
        { kg: 100, reps: 15 },
        { kg: 100, reps: 15 },
        { kg: 100, reps: 15 },
        { kg: 100, reps: 15 },
      ]),
      makeExercise('cp12-e2', 'Wall Balls', ['quads', 'shoulders', 'core'], [
        { kg: 6, reps: 20 },
        { kg: 6, reps: 20 },
        { kg: 6, reps: 20 },
      ]),
      makeExercise('cp12-e3', 'Ski Erg Intervals', ['back', 'triceps', 'core'], [
        { kg: 0, reps: 25 },
        { kg: 0, reps: 25 },
        { kg: 0, reps: 25 },
      ]),
    ],
    'Stronger +12% conditioning output on Checkpoint #12',
    {
      eventPrepId: 'hyrox-mumbai-2027',
      eventPrepLabel: 'HYROX Mumbai Prep',
      partnerTag: '@Rohan',
      humanNote: 'Simulated half race pace with Rohan. Breathing stayed controlled.',
      sharedVisibility: 'friends',
    },
  ),
  makeCheckpoint(
    13,
    '2026-12-22',
    'Lower Strength & Mobility',
    [
      makeExercise('cp13-e1', 'Back Squat', ['quads', 'glutes', 'core'], [
        { kg: 72.5, reps: 6, prevLabel: '70kg x 6' },
        { kg: 72.5, reps: 6, prevLabel: '70kg x 6' },
        { kg: 72.5, reps: 6, prevLabel: '70kg x 6' },
        { kg: 72.5, reps: 6, prevLabel: '70kg x 6' },
      ]),
      makeExercise('cp13-e2', 'Romanian Deadlift', ['hamstrings', 'glutes'], [
        { kg: 60, reps: 8, prevLabel: '55kg x 8' },
        { kg: 60, reps: 8, prevLabel: '55kg x 8' },
        { kg: 60, reps: 8, prevLabel: '55kg x 8' },
      ]),
      makeExercise('cp13-e3', 'Standing Calf Raise', ['calves'], [
        { kg: 45, reps: 15 },
        { kg: 45, reps: 15 },
        { kg: 45, reps: 15 },
      ]),
    ],
    'Stronger +5% session output on Checkpoint #13',
    {
      eventPrepId: 'hyrox-mumbai-2027',
      eventPrepLabel: 'HYROX Mumbai Prep',
      humanNote: 'Kept rest periods honest and hips felt smooth.',
    },
  ),
  makeCheckpoint(
    14,
    '2026-12-24',
    'Upper Push & Pull Mix',
    [
      makeExercise('cp14-e1', 'Incline Dumbbell Press', ['chest', 'shoulders', 'triceps'], [
        { kg: 22.5, reps: 10, prevLabel: '20kg x 10' },
        { kg: 22.5, reps: 10, prevLabel: '20kg x 10' },
        { kg: 22.5, reps: 9, prevLabel: '20kg x 10' },
      ]),
      makeExercise('cp14-e2', 'Lat Pulldown', ['back', 'biceps'], [
        { kg: 55, reps: 8, prevLabel: '52.5kg x 10' },
        { kg: 55, reps: 8, prevLabel: '52.5kg x 10' },
        { kg: 55, reps: 8, prevLabel: '52.5kg x 9' },
        { kg: 55, reps: 8, prevLabel: '52.5kg x 8' },
      ]),
      makeExercise('cp14-e3', 'Cable Lateral Raise', ['shoulders'], [
        { kg: 7.5, reps: 14 },
        { kg: 7.5, reps: 14 },
        { kg: 7.5, reps: 14 },
      ]),
    ],
    'Stronger +6% session output on Checkpoint #14',
    {
      eventPrepId: 'hyrox-mumbai-2027',
      eventPrepLabel: 'HYROX Mumbai Prep',
      partnerTag: '@Riya',
      humanNote: 'Christmas Eve morning lift before family brunch. Calm energy.',
      sharedVisibility: 'friends',
    },
  ),
];

function quickMap(entries: Partial<Record<MuscleGroup, 0 | 1 | 2 | 3>>) {
  return { ...createEmptyMuscleMap(), ...entries };
}

export const SEED_CLUB_POSTS: ClubPost[] = [
  {
    id: 'post-meera-1',
    authorName: 'Meera Nair',
    authorInitials: 'MN',
    createdAt: Date.parse('2026-12-25T05:45:00Z'),
    visibility: 'friends',
    selfLogged: true,
    title: 'Early Morning Pull & Core',
    checkpointNumber: 19,
    muscleIntensity: quickMap({ back: 3, biceps: 2, shoulders: 1, core: 2 }),
    relativeMilestone: 'Stronger +7% pull consistency on Checkpoint #19',
    eventPrepStamp: 'HYROX Mumbai Prep · 42d out',
    humanNote: SEED_POST_NOTES.meera.original,
    noteLanguageCode: SEED_POST_NOTES.meera.lang,
    respectCount: 4,
    respectedByMe: false,
    respectFriends: ['Rohan', 'Priya', 'Kabir', 'Riya'],
    comments: [
      {
        id: 'c-m1',
        author: 'Rohan',
        text: 'Showing up in December cold counts double.',
        createdAt: Date.parse('2026-12-25T06:10:00Z'),
      },
    ],
  },
  {
    id: 'post-rohan-2',
    authorName: 'Rohan Deshmukh',
    authorInitials: 'RD',
    createdAt: Date.parse('2026-12-24T16:20:00Z'),
    visibility: 'friends',
    selfLogged: true,
    title: 'HYROX Sled & Wall Balls',
    checkpointNumber: 16,
    muscleIntensity: quickMap({ quads: 3, glutes: 3, shoulders: 2, core: 2 }),
    relativeMilestone: 'Checkpoint #16 locked in (HYROX engine block)',
    partnerTag: '@Aarav',
    eventPrepStamp: 'HYROX Mumbai Prep · 42d out',
    humanNote: SEED_POST_NOTES.rohan.original,
    noteLanguageCode: SEED_POST_NOTES.rohan.lang,
    respectCount: 5,
    respectedByMe: true,
    respectFriends: ['Aarav', 'Meera', 'Riya', 'Kabir', 'Priya'],
    comments: [],
  },
  {
    id: 'post-priya-3',
    authorName: 'Priya Subramanian',
    authorInitials: 'PS',
    createdAt: Date.parse('2026-12-24T11:05:00Z'),
    visibility: 'friends',
    selfLogged: true,
    title: 'Upper Push Reset',
    checkpointNumber: 11,
    muscleIntensity: quickMap({ chest: 2, shoulders: 2, triceps: 2 }),
    relativeMilestone: 'Checkpoint #11 complete. Showing up always counts.',
    humanNote: SEED_POST_NOTES.priya.original,
    noteLanguageCode: SEED_POST_NOTES.priya.lang,
    respectCount: 3,
    respectedByMe: false,
    respectFriends: ['Meera', 'Riya', 'Kabir'],
    comments: [
      {
        id: 'c-p1',
        author: 'Meera',
        text: 'Smart pacing beats burnout every time.',
        createdAt: Date.parse('2026-12-24T12:00:00Z'),
      },
    ],
  },
  {
    id: 'post-kabir-4',
    authorName: 'Kabir Malhotra',
    authorInitials: 'KM',
    createdAt: Date.parse('2026-12-23T18:40:00Z'),
    visibility: 'friends',
    selfLogged: true,
    title: 'Lower Strength & Hinge',
    checkpointNumber: 22,
    muscleIntensity: quickMap({ quads: 3, hamstrings: 3, glutes: 2, calves: 1 }),
    relativeMilestone: 'Stronger +9% lower session output on Checkpoint #22',
    shownPrNumber: 'Clean 3x6 squat PR (shared optionally)',
    humanNote: SEED_POST_NOTES.kabir.original,
    noteLanguageCode: SEED_POST_NOTES.kabir.lang,
    respectCount: 6,
    respectedByMe: false,
    respectFriends: ['Rohan', 'Meera', 'Priya', 'Riya', 'Dev', 'Ananya'],
    comments: [],
  },
  {
    id: 'post-ananya-5',
    authorName: 'Ananya Verma',
    authorInitials: 'AV',
    createdAt: Date.parse('2026-12-25T04:30:00Z'),
    visibility: 'public',
    selfLogged: true,
    title: 'Festive Morning Full Body',
    checkpointNumber: 9,
    muscleIntensity: quickMap({ chest: 2, back: 2, quads: 2, core: 2 }),
    relativeMilestone: 'Checkpoint #9 complete (Full Body rhythm)',
    eventPrepStamp: 'Mumbai 10K · 28d out',
    humanNote: SEED_POST_NOTES.ananya.original,
    noteLanguageCode: SEED_POST_NOTES.ananya.lang,
    respectCount: 8,
    respectedByMe: false,
    respectFriends: ['Dev', 'Meera', 'Rohan'],
    comments: [],
  },
  {
    id: 'post-dev-6',
    authorName: 'Dev Kulkarni',
    authorInitials: 'DK',
    createdAt: Date.parse('2026-12-24T14:15:00Z'),
    visibility: 'public',
    selfLogged: true,
    title: 'Pull & Farmers Carries',
    checkpointNumber: 27,
    muscleIntensity: quickMap({ back: 3, biceps: 2, shoulders: 2, core: 3 }),
    relativeMilestone: 'Stronger +5% carry endurance on Checkpoint #27',
    eventPrepStamp: 'HYROX Mumbai Prep · 42d out',
    humanNote: SEED_POST_NOTES.dev.original,
    noteLanguageCode: SEED_POST_NOTES.dev.lang,
    respectCount: 7,
    respectedByMe: false,
    respectFriends: ['Ananya', 'Kabir', 'Rohan'],
    comments: [],
  },
];

export const SEED_MUTUAL_FRIENDS: MutualFriend[] = [
  {
    id: 'fr-meera',
    name: 'Meera Nair',
    initials: 'MN',
    inviteCode: 'LARCH-2041',
    status: 'accepted',
    monthlyCheckpoints: 15,
    allCheckpoints: 19,
    weeklyDone: 4,
    weeklyTarget: 4,
    eventPrepLabel: 'HYROX Mumbai Prep',
  },
  {
    id: 'fr-rohan',
    name: 'Rohan Deshmukh',
    initials: 'RD',
    inviteCode: 'LARCH-3188',
    status: 'accepted',
    monthlyCheckpoints: 12,
    allCheckpoints: 16,
    weeklyDone: 3,
    weeklyTarget: 4,
    eventPrepLabel: 'HYROX Mumbai Prep',
  },
  {
    id: 'fr-priya',
    name: 'Priya Subramanian',
    initials: 'PS',
    inviteCode: 'LARCH-5910',
    status: 'accepted',
    monthlyCheckpoints: 9,
    allCheckpoints: 11,
    weeklyDone: 3,
    weeklyTarget: 3,
  },
  {
    id: 'fr-kabir',
    name: 'Kabir Malhotra',
    initials: 'KM',
    inviteCode: 'LARCH-8832',
    status: 'accepted',
    monthlyCheckpoints: 14,
    allCheckpoints: 22,
    weeklyDone: 4,
    weeklyTarget: 4,
  },
  {
    id: 'fr-tara',
    name: 'Tara Menon',
    initials: 'TM',
    inviteCode: 'LARCH-6405',
    status: 'pending_incoming',
    monthlyCheckpoints: 7,
    allCheckpoints: 12,
    weeklyDone: 2,
    weeklyTarget: 3,
    eventPrepLabel: 'Bengaluru Half Prep',
  },
];

export const SAMPLE_VOICE_CLIPS: Array<{
  id: string;
  label: string;
  lang: string;
  transcript: string;
}> = [
  {
    id: 'sample-hinglish-push',
    label: 'Hinglish Upper Push',
    lang: 'hi-IN',
    transcript:
      'Incline dumbbell press 22.5 kilo 3 sets of 10, lat pulldown 55 kg 4 sets of 8, cable lateral raise 7.5 kg 3 sets of 14',
  },
  {
    id: 'sample-hyrox-legs',
    label: 'English HYROX Sled & Squats',
    lang: 'en-IN',
    transcript:
      'Back squat 72.5 kg 4 sets of 6, sled push 100 kg 4 sets of 15, wall balls 6 kg 3 sets of 20',
  },
  {
    id: 'sample-tamil-pull',
    label: 'Tamil-English Pull Day',
    lang: 'ta-IN',
    transcript:
      'Lat pulldown 50 kilo 4 sets of 10, seated cable row 45 kg 3 sets of 10, hammer curl 12.5 kg 3 sets of 12',
  },
];

export const SAMPLE_TRAINER_SPLIT: ImportSplitResponse = {
  splitTitle: 'Upper / Lower 4-Day Gym Split',
  days: [
    {
      dayLabel: 'Day 1 · Upper Push & Pull',
      exercises: [
        {
          name: 'Incline Dumbbell Press',
          targetSets: 3,
          targetReps: '8-10',
          muscleGroups: ['chest', 'shoulders', 'triceps'],
        },
        {
          name: 'Lat Pulldown',
          targetSets: 4,
          targetReps: '8-10',
          muscleGroups: ['back', 'biceps'],
        },
        {
          name: 'Cable Lateral Raise',
          targetSets: 3,
          targetReps: '12-15',
          muscleGroups: ['shoulders'],
        },
      ],
    },
    {
      dayLabel: 'Day 2 · Lower Strength',
      exercises: [
        {
          name: 'Back Squat',
          targetSets: 4,
          targetReps: '6-8',
          muscleGroups: ['quads', 'glutes', 'core'],
        },
        {
          name: 'Romanian Deadlift',
          targetSets: 3,
          targetReps: '8-10',
          muscleGroups: ['hamstrings', 'glutes'],
        },
        {
          name: 'Standing Calf Raise',
          targetSets: 3,
          targetReps: '12-15',
          muscleGroups: ['calves'],
        },
      ],
    },
    {
      dayLabel: 'Day 3 · Upper Volume',
      exercises: [
        {
          name: 'Barbell Bench Press',
          targetSets: 4,
          targetReps: '6-8',
          muscleGroups: ['chest', 'triceps', 'shoulders'],
        },
        {
          name: 'Seated Cable Row',
          targetSets: 3,
          targetReps: '10-12',
          muscleGroups: ['back', 'biceps'],
        },
        {
          name: 'Hammer Curl',
          targetSets: 3,
          targetReps: '10-12',
          muscleGroups: ['biceps'],
        },
      ],
    },
    {
      dayLabel: 'Day 4 · HYROX Conditioning',
      exercises: [
        {
          name: 'Sled Push',
          targetSets: 4,
          targetReps: '15m',
          muscleGroups: ['quads', 'glutes', 'core'],
        },
        {
          name: 'Sandbag Walking Lunges',
          targetSets: 3,
          targetReps: '16 steps',
          muscleGroups: ['quads', 'glutes', 'hamstrings'],
        },
        {
          name: 'Farmers Carry',
          targetSets: 3,
          targetReps: '20m',
          muscleGroups: ['core', 'shoulders'],
        },
      ],
    },
  ],
  latencyMs: 180,
  cached: false,
  fallbackUsed: true,
};

export const SEED_CLUB_PROFILES: ClubMemberProfile[] = [
  {
    id: 'profile-meera',
    name: 'Meera Nair',
    handle: '@meera.n',
    initials: 'MN',
    avatarUrl: '/images/athletes/meera.jpg',
    city: 'Mumbai',
    bio: '6:30 AM lifter preparing for HYROX Mumbai. Steady compound sets, zero rush.',
    weeklyRhythm: 4,
    totalCheckpoints: 19,
    monthlyCheckpoints: 15,
    followersCount: 28,
    following: true,
    isMutualFriend: true,
    eventPrepLabel: 'HYROX Mumbai Prep · 42d out',
    recentMuscleIntensity: quickMap({ back: 3, quads: 3, glutes: 2, core: 2, shoulders: 2 }),
    sharedSplitTitle: 'HYROX & Strength 4-Day Split',
    sharedSplitDays: [
      {
        dayLabel: 'Day 1 · Upper Pull & Core',
        focus: 'Back, Biceps & Trunk',
        exercises: [
          { name: 'Lat Pulldown', muscleGroups: ['back', 'biceps'], targetSets: 4, targetReps: '8-10' },
          { name: 'Chest-Supported Row', muscleGroups: ['back', 'biceps'], targetSets: 3, targetReps: '10-12' },
          { name: 'Farmers Carry', muscleGroups: ['core', 'shoulders'], targetSets: 3, targetReps: '20m' },
        ],
      },
      {
        dayLabel: 'Day 2 · Lower Engine',
        focus: 'Quads, Glutes & Sled',
        exercises: [
          { name: 'Back Squat', muscleGroups: ['quads', 'glutes', 'core'], targetSets: 4, targetReps: '6-8' },
          { name: 'Sled Push', muscleGroups: ['quads', 'glutes', 'core'], targetSets: 4, targetReps: '15m' },
          { name: 'Wall Balls', muscleGroups: ['quads', 'shoulders', 'core'], targetSets: 3, targetReps: '20' },
        ],
      },
      {
        dayLabel: 'Day 3 · Upper Push',
        focus: 'Chest, Shoulders & Triceps',
        exercises: [
          { name: 'Incline Dumbbell Press', muscleGroups: ['chest', 'shoulders', 'triceps'], targetSets: 3, targetReps: '8-10' },
          { name: 'Seated Overhead Press', muscleGroups: ['shoulders', 'triceps'], targetSets: 3, targetReps: '10' },
          { name: 'Cable Lateral Raise', muscleGroups: ['shoulders'], targetSets: 3, targetReps: '15' },
        ],
      },
      {
        dayLabel: 'Day 4 · HYROX Conditioning',
        focus: 'Posterior & Race Stations',
        exercises: [
          { name: 'Romanian Deadlift', muscleGroups: ['hamstrings', 'glutes'], targetSets: 3, targetReps: '8-10' },
          { name: 'Sandbag Walking Lunges', muscleGroups: ['quads', 'glutes', 'hamstrings'], targetSets: 3, targetReps: '16' },
          { name: 'Ski Erg Intervals', muscleGroups: ['back', 'triceps', 'core'], targetSets: 4, targetReps: '250m' },
        ],
      },
    ],
  },
  {
    id: 'profile-rohan',
    name: 'Rohan Deshmukh',
    handle: '@rohan.d',
    initials: 'RD',
    avatarUrl: '/images/athletes/rohan.jpg',
    city: 'Pune',
    bio: 'Trains alongside Aarav on weekends. Heavy sled work and clean hinges.',
    weeklyRhythm: 4,
    totalCheckpoints: 16,
    monthlyCheckpoints: 12,
    followersCount: 19,
    following: true,
    isMutualFriend: true,
    eventPrepLabel: 'HYROX Mumbai Prep · 42d out',
    recentMuscleIntensity: quickMap({ quads: 3, glutes: 3, chest: 2, shoulders: 2, core: 2 }),
    sharedSplitTitle: 'Athletic Upper / Lower',
    sharedSplitDays: [
      {
        dayLabel: 'Day 1 · Upper Strength',
        focus: 'Chest & Back',
        exercises: [
          { name: 'Barbell Bench Press', muscleGroups: ['chest', 'triceps', 'shoulders'], targetSets: 4, targetReps: '6-8' },
          { name: 'Seated Cable Row', muscleGroups: ['back', 'biceps'], targetSets: 4, targetReps: '8-10' },
          { name: 'Face Pulls', muscleGroups: ['shoulders', 'back'], targetSets: 3, targetReps: '15' },
        ],
      },
      {
        dayLabel: 'Day 2 · Lower Sled & Hinge',
        focus: 'Legs & Engine',
        exercises: [
          { name: 'Sled Push', muscleGroups: ['quads', 'glutes', 'core'], targetSets: 4, targetReps: '15m' },
          { name: 'Romanian Deadlift', muscleGroups: ['hamstrings', 'glutes'], targetSets: 3, targetReps: '8' },
          { name: 'Bulgarian Split Squat', muscleGroups: ['quads', 'glutes'], targetSets: 3, targetReps: '10' },
        ],
      },
    ],
  },
  {
    id: 'profile-kabir',
    name: 'Kabir Malhotra',
    handle: '@kabir.m',
    initials: 'KM',
    avatarUrl: '/images/athletes/kabir.jpg',
    city: 'Bengaluru',
    bio: 'Consistent 4-day classic lifting. Focusing on pain-free squat depth this winter.',
    weeklyRhythm: 4,
    totalCheckpoints: 22,
    monthlyCheckpoints: 14,
    followersCount: 41,
    following: true,
    isMutualFriend: true,
    recentMuscleIntensity: quickMap({ quads: 3, hamstrings: 3, chest: 2, back: 2, calves: 1 }),
    sharedSplitTitle: 'Clean Push / Pull / Legs',
    sharedSplitDays: [
      {
        dayLabel: 'Push · Chest & Delts',
        focus: 'Pressing',
        exercises: [
          { name: 'Barbell Bench Press', muscleGroups: ['chest', 'triceps', 'shoulders'], targetSets: 4, targetReps: '6-8' },
          { name: 'Incline Dumbbell Press', muscleGroups: ['chest', 'shoulders'], targetSets: 3, targetReps: '10' },
          { name: 'Overhead Rope Extension', muscleGroups: ['triceps'], targetSets: 3, targetReps: '12' },
        ],
      },
      {
        dayLabel: 'Pull · Back & Arms',
        focus: 'Rowing & Grip',
        exercises: [
          { name: 'Lat Pulldown', muscleGroups: ['back', 'biceps'], targetSets: 4, targetReps: '8-10' },
          { name: 'Single-Arm Dumbbell Row', muscleGroups: ['back', 'core'], targetSets: 3, targetReps: '10' },
          { name: 'Hammer Curl', muscleGroups: ['biceps'], targetSets: 3, targetReps: '12' },
        ],
      },
      {
        dayLabel: 'Legs · Depth & Posterior',
        focus: 'Quads & Hamstrings',
        exercises: [
          { name: 'Back Squat', muscleGroups: ['quads', 'glutes', 'core'], targetSets: 4, targetReps: '6' },
          { name: 'Hamstring Curl', muscleGroups: ['hamstrings'], targetSets: 3, targetReps: '12' },
          { name: 'Standing Calf Raise', muscleGroups: ['calves'], targetSets: 3, targetReps: '15' },
        ],
      },
    ],
  },
  {
    id: 'profile-priya',
    name: 'Priya Subramanian',
    handle: '@priya.s',
    initials: 'PS',
    avatarUrl: '/images/athletes/priya.jpg',
    city: 'Chennai',
    bio: 'Product designer lifting 3 calm mornings a week. Smart pacing over burnout.',
    weeklyRhythm: 3,
    totalCheckpoints: 11,
    monthlyCheckpoints: 9,
    followersCount: 16,
    following: true,
    isMutualFriend: true,
    recentMuscleIntensity: quickMap({ chest: 2, shoulders: 2, triceps: 2, back: 2, core: 2 }),
    sharedSplitTitle: '3-Day Calm Full Body',
    sharedSplitDays: [
      {
        dayLabel: 'Session A · Push & Squat',
        focus: 'Full Body A',
        exercises: [
          { name: 'Goblet Squat', muscleGroups: ['quads', 'glutes'], targetSets: 3, targetReps: '10' },
          { name: 'Incline Dumbbell Press', muscleGroups: ['chest', 'shoulders'], targetSets: 3, targetReps: '10' },
          { name: 'Forearm Plank', muscleGroups: ['core'], targetSets: 3, targetReps: '45s' },
        ],
      },
      {
        dayLabel: 'Session B · Hinge & Pull',
        focus: 'Full Body B',
        exercises: [
          { name: 'Romanian Deadlift', muscleGroups: ['hamstrings', 'glutes'], targetSets: 3, targetReps: '10' },
          { name: 'Lat Pulldown', muscleGroups: ['back', 'biceps'], targetSets: 3, targetReps: '10' },
          { name: 'Lateral Raises', muscleGroups: ['shoulders'], targetSets: 3, targetReps: '14' },
        ],
      },
    ],
  },
  {
    id: 'profile-ananya',
    name: 'Ananya Verma',
    handle: '@ananya.v',
    initials: 'AV',
    avatarUrl: '/images/athletes/ananya.jpg',
    city: 'Mumbai',
    bio: 'Home dumbbell training for Mumbai 10K strength resilience. 35 focused minutes.',
    weeklyRhythm: 3,
    totalCheckpoints: 9,
    monthlyCheckpoints: 8,
    followersCount: 34,
    following: false,
    isMutualFriend: false,
    eventPrepLabel: 'Mumbai 10K · 28d out',
    recentMuscleIntensity: quickMap({ chest: 2, back: 2, quads: 2, core: 3 }),
    sharedSplitTitle: 'Home Dumbbell Runner Strength',
    sharedSplitDays: [
      {
        dayLabel: 'Day 1 · Runner Legs & Core',
        focus: 'Single-Leg Stability',
        exercises: [
          { name: 'Bulgarian Split Squat', muscleGroups: ['quads', 'glutes'], targetSets: 3, targetReps: '10' },
          { name: 'Romanian Deadlift', muscleGroups: ['hamstrings', 'glutes'], targetSets: 3, targetReps: '10' },
          { name: 'Forearm Plank', muscleGroups: ['core'], targetSets: 3, targetReps: '50s' },
        ],
      },
      {
        dayLabel: 'Day 2 · Upper Posture',
        focus: 'Back & Shoulders',
        exercises: [
          { name: 'Single-Arm Dumbbell Row', muscleGroups: ['back', 'core'], targetSets: 3, targetReps: '12' },
          { name: 'Flat Dumbbell Bench', muscleGroups: ['chest', 'triceps'], targetSets: 3, targetReps: '10' },
          { name: 'Farmers Carry', muscleGroups: ['core', 'shoulders'], targetSets: 3, targetReps: '20m' },
        ],
      },
    ],
  },
  {
    id: 'profile-dev',
    name: 'Dev Kulkarni',
    handle: '@dev.k',
    initials: 'DK',
    avatarUrl: '/images/athletes/dev.jpg',
    city: 'Hyderabad',
    bio: 'Logs every set in Hinglish by voice. Heavy pulls, carries, and HYROX prep.',
    weeklyRhythm: 5,
    totalCheckpoints: 27,
    monthlyCheckpoints: 18,
    followersCount: 52,
    following: false,
    isMutualFriend: false,
    eventPrepLabel: 'HYROX Mumbai Prep · 42d out',
    recentMuscleIntensity: quickMap({ back: 3, biceps: 2, shoulders: 2, core: 3, quads: 2 }),
    sharedSplitTitle: 'Pull, Grip & Carry Block',
    sharedSplitDays: [
      {
        dayLabel: 'Day 1 · Heavy Pull & Grip',
        focus: 'Back & Carries',
        exercises: [
          { name: 'Lat Pulldown', muscleGroups: ['back', 'biceps'], targetSets: 4, targetReps: '8' },
          { name: 'Seated Cable Row', muscleGroups: ['back', 'biceps'], targetSets: 4, targetReps: '10' },
          { name: 'Farmers Carry', muscleGroups: ['core', 'shoulders'], targetSets: 4, targetReps: '25m' },
        ],
      },
      {
        dayLabel: 'Day 2 · Conditioning & Legs',
        focus: 'Sled & Lunges',
        exercises: [
          { name: 'Sled Push', muscleGroups: ['quads', 'glutes', 'core'], targetSets: 4, targetReps: '15m' },
          { name: 'Sandbag Walking Lunges', muscleGroups: ['quads', 'glutes', 'hamstrings'], targetSets: 3, targetReps: '16' },
          { name: 'Burpee Broad Jumps', muscleGroups: ['quads', 'chest', 'core'], targetSets: 3, targetReps: '12' },
        ],
      },
    ],
  },
];
