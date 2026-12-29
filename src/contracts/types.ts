export type SeasonThemeId = 'winter_christmas' | 'spring' | 'summer' | 'autumn' | 'festive';
export type TabId = 'you' | 'plan' | 'log' | 'stats' | 'club';
export type ReadinessDecision = 'push' | 'steady' | 'go_easy';
export type ClubVisibility = 'friends' | 'public';
export type MilestoneType = 'checkpoint' | 'pr' | 'event_prep';
export type SetTag = 'normal' | 'warmup' | 'drop' | 'failure';
export type TrackingMode = 'weighted' | 'bodyweight' | 'timed' | 'distance';
export type WorkoutLayoutMode = 'cards' | 'list' | 'compact' | 'focus';
export type MuscleMapMode = 'volume' | 'fatigue' | 'strength';
export type BodyDiagramGender = 'male' | 'female';
export type PlanMode = 'fixed_week' | 'rotation';

export interface CatalogExercise {
  id: string;
  n: string;
  hi?: string;
  m: MuscleGroup[];
  e: string;
  t: TrackingMode;
  s?: string[];
  isCustom?: boolean;
}

export interface GymEquipmentProfile {
  id: string;
  name: string;
  barWeightKg: number;
  availablePlatesKg: number[];
  ownedEquipment: string[];
}

export interface RoutineExerciseSpec {
  name: string;
  muscleGroups: MuscleGroup[];
  targetSets: number;
  targetReps: string;
  trackingMode?: TrackingMode;
  equipment?: string;
  supersetGroup?: string;
}

export interface WorkoutRoutine {
  id: string;
  name: string;
  weekday?: number;
  rotationOrder: number;
  focusTag?: string;
  exercises: RoutineExerciseSpec[];
}

export const INDIAN_LANGUAGE_CODES = [
  'hi-IN',
  'ta-IN',
  'te-IN',
  'kn-IN',
  'ml-IN',
  'mr-IN',
  'bn-IN',
  'gu-IN',
  'pa-IN',
  'od-IN',
] as const;

export const SUPPORTED_LANGUAGE_CODES = ['en-IN', ...INDIAN_LANGUAGE_CODES] as const;
export type SupportedLanguageCode = (typeof SUPPORTED_LANGUAGE_CODES)[number];

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'core';

export const ALL_MUSCLE_GROUPS: readonly MuscleGroup[] = [
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'core',
] as const;

export type MuscleIntensityMap = Record<MuscleGroup, 0 | 1 | 2 | 3>;

export interface ThemeTokens {
  '--bg-canvas': string;
  '--bg-surface': string;
  '--bg-surface-alt': string;
  '--border-subtle': string;
  '--ink-primary': string;
  '--ink-muted': string;
  '--brand-primary': string;
  '--brand-primary-ink': string;
  '--brand-primary-soft': string;
  '--brand-accent': string;
  '--brand-accent-ink': string;
  '--brand-accent-soft': string;
  '--hold-wave-bg': string;
  '--path-track': string;
  '--cta-disabled-bg': string;
  '--cta-disabled-ink': string;
  '--desktop-backdrop': string;
}

export interface OtaThemeDefinition {
  id: SeasonThemeId;
  label: string;
  season: string;
  terrainMotif: string;
  tokens: ThemeTokens;
}

export interface OtaThemeManifest {
  schemaVersion: string;
  defaultThemeId: SeasonThemeId;
  themes: Record<SeasonThemeId, OtaThemeDefinition>;
}

export interface EventPrepJourney {
  id: string;
  name: string;
  targetDateISO: string;
  completedSessions: number;
  targetSessions: number;
}

export interface UserProfile {
  id: string;
  name: string;
  handle?: string;
  bio?: string;
  city?: string;
  avatarUrl?: string;
  weightUnit?: 'kg' | 'lb';
  profilePublic?: boolean;
  weeklyRhythm: 2 | 3 | 4 | 5;
  stage1Completed: boolean;
  stage2Completed: boolean;
  preferredSplit?: string;
  voiceLanguage: string;
  activeEventPrep?: EventPrepJourney;
  inviteCode: string;
  activeThemeId: SeasonThemeId;
  isDemoMode: boolean;
  seasonalAtmosphere?: boolean;
  bodyDiagramGender?: BodyDiagramGender;
  showRirColumn?: boolean;
  showPlateMath?: boolean;
  planMode?: PlanMode;
  rotationCursor?: number;
  workoutLayout?: WorkoutLayoutMode;
  equipmentProfile?: GymEquipmentProfile;
}

export interface SetEntry {
  id: string;
  setNumber: number;
  kg: number;
  reps: number;
  completed: boolean;
  prevLabel?: string;
  setType?: SetTag;
  rir?: number;
  note?: string;
  distanceMeters?: number;
  durationSec?: number;
}

export interface ExerciseBlock {
  id: string;
  name: string;
  muscleGroups: MuscleGroup[];
  sets: SetEntry[];
  equipment?: string;
  trackingMode?: TrackingMode;
  supersetGroup?: string;
  note?: string;
}

export interface WorkoutCheckpoint {
  id: string;
  checkpointNumber: number;
  dateISO: string;
  title: string;
  exercises: ExerciseBlock[];
  muscleIntensity: MuscleIntensityMap;
  relativeMilestone: string;
  prHighlight?: string;
  partnerTag?: string;
  eventPrepId?: string;
  eventPrepLabel?: string;
  localPhotoId?: string;
  humanNote?: string;
  sharedVisibility?: 'private' | ClubVisibility;
  createdAt: number;
}

export interface LocalProgressPhoto {
  id: string;
  checkpointId?: string;
  dateISO: string;
  dataUrl: string;
  caption: string;
  byteSize: number;
  createdAt: number;
}

export interface ClubComment {
  id: string;
  author: string;
  text: string;
  createdAt: number;
}

export interface ClubPost {
  id: string;
  authorName: string;
  authorInitials: string;
  createdAt: number;
  visibility: ClubVisibility;
  selfLogged: true;
  title: string;
  checkpointNumber: number;
  muscleIntensity: MuscleIntensityMap;
  relativeMilestone: string;
  shownPrNumber?: string;
  partnerTag?: string;
  eventPrepStamp?: string;
  humanNote: string;
  noteLanguageCode?: SupportedLanguageCode;
  respectCount: number;
  respectedByMe: boolean;
  respectFriends: string[];
  comments: ClubComment[];
}

export interface MutualFriend {
  id: string;
  name: string;
  initials: string;
  inviteCode: string;
  status: 'accepted' | 'pending_incoming';
  monthlyCheckpoints: number;
  allCheckpoints: number;
  weeklyDone: number;
  weeklyTarget: number;
  eventPrepLabel?: string;
}

export interface ClubSharedSplitDay {
  dayLabel: string;
  focus: string;
  exercises: RoutineExerciseSpec[];
}

export interface ClubMemberProfile {
  id: string;
  name: string;
  handle: string;
  initials: string;
  avatarUrl?: string;
  city: string;
  bio: string;
  weeklyRhythm: number;
  totalCheckpoints: number;
  monthlyCheckpoints: number;
  followersCount: number;
  following: boolean;
  isMutualFriend: boolean;
  eventPrepLabel?: string;
  recentMuscleIntensity: MuscleIntensityMap;
  sharedSplitTitle?: string;
  sharedSplitDays?: ClubSharedSplitDay[];
}

export interface ReadinessRequest {
  energy: 'low' | 'medium' | 'high';
  soreness: 'fresh' | 'mild' | 'sore';
  sleep: 'short' | 'good';
  sessionsThisWeek: number;
}

export interface ReadinessResponse {
  decision: ReadinessDecision;
  confidence: number;
  partnerNote: string;
  latencyMs: number;
  cached: boolean;
  fallbackUsed: boolean;
}

export interface TranscribeResponse {
  transcript: string;
  detectedLanguage: string;
  latencyMs: number;
  cached: boolean;
  fallbackUsed: boolean;
}

export type ParsedExerciseAction = 'log' | 'replace' | 'append' | 'update_set' | 'remove';

export interface ParsedExerciseDraft {
  name: string;
  muscleGroups: MuscleGroup[];
  sets: Array<{ kg: number; reps: number }>;
  action?: ParsedExerciseAction;
  targetSetNumber?: number;
  removeLastSet?: boolean;
  weightSpecified?: boolean;
  repsSpecified?: boolean;
  setsSpecified?: boolean;
}

export interface ParseWorkoutResponse {
  exercises: ParsedExerciseDraft[];
  relativeMilestoneHint: string;
  latencyMs: number;
  cached: boolean;
  fallbackUsed: boolean;
}

export interface ImportedSplitDay {
  dayLabel: string;
  exercises: Array<{
    name: string;
    targetSets: number;
    targetReps: string;
    muscleGroups: MuscleGroup[];
  }>;
}

export interface ImportSplitResponse {
  splitTitle: string;
  days: ImportedSplitDay[];
  latencyMs: number;
  cached: boolean;
  fallbackUsed: boolean;
}

export interface CheerRequest {
  userName: string;
  checkpointCount: number;
  milestoneType: MilestoneType;
  eventName?: string;
  languageCode: string;
}

export interface CheerResponse {
  audioBase64: string;
  mimeType: string;
  captionText: string;
  latencyMs: number;
  cached: boolean;
  fallbackUsed: boolean;
}

export interface TranslateRequest {
  input: string;
  sourceLanguageCode: SupportedLanguageCode | 'auto';
  targetLanguageCode: SupportedLanguageCode;
  mode?: 'formal' | 'modern-colloquial' | 'classic-colloquial';
}

export interface TranslateResponse {
  translatedText: string;
  detectedSourceLanguage: string;
  targetLanguageCode: SupportedLanguageCode;
  modelUsed: string;
  latencyMs: number;
  cached: boolean;
  fallbackUsed: boolean;
}

export interface DictateRequest {
  rawText?: string;
  sampleId?: string;
  languageCode: SupportedLanguageCode;
}

export interface DictateNoteResponse {
  rawTranscript: string;
  cleanNote: string;
  detectedLanguage: string;
  modelUsed: string;
  latencyMs: number;
  cached: boolean;
  fallbackUsed: boolean;
}

export interface JourneyWrapRequest {
  userName: string;
  totalCheckpoints: number;
  weeklyDone: number;
  weeklyRhythm: number;
  topMuscles: MuscleGroup[];
  eventPrepName?: string;
  daysOut?: number;
  languageCode: SupportedLanguageCode;
}

export interface JourneyWrapResponse {
  headline: string;
  summary: string;
  pacingCue: string;
  modelUsed: string;
  latencyMs: number;
  cached: boolean;
  fallbackUsed: boolean;
}

export interface ContentStudioRequest {
  action: 'list_voices' | 'dub_recap' | 'clone_cheer';
  sourceLanguageCode?: SupportedLanguageCode;
  targetLanguages?: SupportedLanguageCode[];
  text?: string;
  voiceId?: string;
}

export interface ContentStudioResponse {
  action: 'list_voices' | 'dub_recap' | 'clone_cheer';
  status: string;
  jobId?: string;
  voiceCount?: number;
  targetLanguages: SupportedLanguageCode[];
  audioBase64?: string;
  mimeType?: string;
  note: string;
  latencyMs: number;
  cached: boolean;
  fallbackUsed: boolean;
}

export interface VoiceAgentTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface VoiceAgentRequest {
  userMessage: string;
  languageCode: SupportedLanguageCode;
  userName: string;
  checkpointCount: number;
  history?: VoiceAgentTurn[];
  speakReply?: boolean;
}

export interface VoiceAgentResponse {
  userTranscript: string;
  agentReplyText: string;
  audioBase64: string;
  mimeType: string;
  languageCode: SupportedLanguageCode;
  responseId?: string;
  latencyMs: number;
  cached: boolean;
  fallbackUsed: boolean;
}

export interface CoworkSessionExercise {
  name: string;
  sets: number;
  reps: string;
  muscleGroups: MuscleGroup[];
}

export interface CoworkPlannedSession {
  dayLabel: string;
  focus: string;
  exercises: CoworkSessionExercise[];
}

export interface CoworkPlanRequest {
  userName: string;
  totalCheckpoints: number;
  weeklyDone: number;
  weeklyRhythm: number;
  topMuscles: MuscleGroup[];
  eventPrepName?: string;
  daysOut?: number;
  languageCode: SupportedLanguageCode;
}

export interface CoworkPlanResponse {
  coachHeadline: string;
  encouragement: string;
  sessions: CoworkPlannedSession[];
  agentId: string;
  sessionId: string;
  modelUsed: string;
  latencyMs: number;
  cached: boolean;
  fallbackUsed: boolean;
}

export type SarvamProductKey =
  | 'sarvam-105b'
  | 'token-factory'
  | 'sarvam-prism'
  | 'saaras'
  | 'bulbul'
  | 'dictate'
  | 'mayura-translate'
  | 'document-ai'
  | 'voice-agents'
  | 'content-studio'
  | 'cowork';

export interface SarvamTelemetryEvent {
  id: string;
  product: SarvamProductKey;
  productLabel: string;
  route: string;
  latencyMs: number;
  cached: boolean;
  fallbackUsed: boolean;
  languageCode?: string;
  timestamp: number;
}

export type OverlayState =
  | null
  | { type: 'node_preview'; checkpointId: string }
  | { type: 'deep_logs'; checkpointId: string }
  | { type: 'deep_journey' }
  | { type: 'stage2_onboarding' }
  | { type: 'stage2_loader' }
  | { type: 'settings_theme' }
  | { type: 'readiness_check' }
  | { type: 'import_split' }
  | { type: 'finish_celebration'; checkpointId: string }
  | { type: 'story_studio'; checkpointId: string }
  | { type: 'share_to_club'; checkpointId: string }
  | { type: 'invite_friend' }
  | { type: 'voice_partner' }
  | { type: 'content_studio'; checkpointId?: string };
