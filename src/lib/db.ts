import Dexie, { type Table } from 'dexie';
import { VAULT_DB_NAME } from '../config/brand';
import type {
  CatalogExercise,
  ClubPost,
  LocalProgressPhoto,
  MutualFriend,
  UserProfile,
  WorkoutCheckpoint,
  WorkoutRoutine,
} from '../contracts/types';
import { STARTER_PLAN_BUNDLES } from './proLifter';
import { validateMagicBytes } from './sanitizer';
import { createDemoProfile, SEED_DEMO_CHECKPOINTS } from './seedData';

const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024;

class LarchLocalVault extends Dexie {
  profile!: Table<UserProfile, string>;
  checkpoints!: Table<WorkoutCheckpoint, string>;
  photos!: Table<LocalProgressPhoto, string>;
  clubPosts!: Table<ClubPost, string>;
  friends!: Table<MutualFriend, string>;
  routines!: Table<WorkoutRoutine, string>;
  customExercises!: Table<CatalogExercise, string>;

  constructor() {
    super(VAULT_DB_NAME);
    this.version(1).stores({
      profile: 'id',
      checkpoints: 'id, checkpointNumber, dateISO, createdAt',
      photos: 'id, checkpointId, dateISO, createdAt',
      clubPosts: 'id, visibility, createdAt',
      friends: 'id, status, inviteCode',
    });
    this.version(2).stores({
      profile: 'id',
      checkpoints: 'id, checkpointNumber, dateISO, createdAt',
      photos: 'id, checkpointId, dateISO, createdAt',
      clubPosts: 'id, visibility, createdAt',
      friends: 'id, status, inviteCode',
      routines: 'id, rotationOrder, weekday',
      customExercises: 'id, n',
    });
  }
}

export const larchDb = new LarchLocalVault();

// Resilient in-memory fallback used when IndexedDB is unavailable (incognito, sandboxed iframes, restricted storage)
let usingMemoryFallback = false;

const memoryFallback: {
  profile: UserProfile | null;
  checkpoints: WorkoutCheckpoint[];
  photos: LocalProgressPhoto[];
  routines: WorkoutRoutine[];
  customExercises: CatalogExercise[];
} = {
  profile: null,
  checkpoints: [],
  photos: [],
  routines: [...STARTER_PLAN_BUNDLES[0].routines],
  customExercises: [],
};

function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: unknown; inner?: { name?: unknown }; code?: unknown };
  const name = typeof e.name === 'string' ? e.name : '';
  const innerName = typeof e.inner?.name === 'string' ? e.inner.name : '';
  return (
    name === 'QuotaExceededError' ||
    innerName === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    innerName === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22
  );
}

function getMemoryAppState() {
  return {
    profile: memoryFallback.profile,
    checkpoints: [...memoryFallback.checkpoints].sort(
      (a, b) => a.checkpointNumber - b.checkpointNumber,
    ),
    photos: [...memoryFallback.photos].sort((a, b) => b.createdAt - a.createdAt),
    routines:
      memoryFallback.routines.length > 0
        ? [...memoryFallback.routines]
        : [...STARTER_PLAN_BUNDLES[0].routines],
    customExercises: [...memoryFallback.customExercises],
  };
}

export async function loadAppState(): Promise<{
  profile: UserProfile | null;
  checkpoints: WorkoutCheckpoint[];
  photos: LocalProgressPhoto[];
  routines: WorkoutRoutine[];
  customExercises: CatalogExercise[];
}> {
  if (usingMemoryFallback) {
    return getMemoryAppState();
  }

  const [profileRes, checkpointsRes, photosRes, routinesRes, customExercisesRes] =
    await Promise.allSettled([
      larchDb.profile.toArray(),
      larchDb.checkpoints.orderBy('checkpointNumber').toArray(),
      larchDb.photos.orderBy('createdAt').reverse().toArray(),
      larchDb.routines.orderBy('rotationOrder').toArray(),
      larchDb.customExercises.toArray(),
    ]);

  const profile =
    profileRes.status === 'fulfilled'
      ? (memoryFallback.profile = profileRes.value[0] ?? null)
      : memoryFallback.profile;

  const checkpoints =
    checkpointsRes.status === 'fulfilled'
      ? ((memoryFallback.checkpoints = [...checkpointsRes.value]), checkpointsRes.value)
      : [...memoryFallback.checkpoints].sort((a, b) => a.checkpointNumber - b.checkpointNumber);

  const photos =
    photosRes.status === 'fulfilled'
      ? ((memoryFallback.photos = [...photosRes.value]), photosRes.value)
      : [...memoryFallback.photos].sort((a, b) => b.createdAt - a.createdAt);

  const routines =
    routinesRes.status === 'fulfilled'
      ? (() => {
          const resolved =
            routinesRes.value.length > 0
              ? routinesRes.value
              : [...STARTER_PLAN_BUNDLES[0].routines];
          memoryFallback.routines = [...resolved];
          return resolved;
        })()
      : memoryFallback.routines.length > 0
        ? [...memoryFallback.routines]
        : [...STARTER_PLAN_BUNDLES[0].routines];

  const customExercises =
    customExercisesRes.status === 'fulfilled'
      ? ((memoryFallback.customExercises = [...customExercisesRes.value]),
        customExercisesRes.value)
      : [...memoryFallback.customExercises];

  return {
    profile,
    checkpoints,
    photos,
    routines,
    customExercises,
  };
}

export async function saveRoutines(routines: WorkoutRoutine[]): Promise<void> {
  if (usingMemoryFallback) {
    memoryFallback.routines = [...routines];
    return;
  }
  try {
    await larchDb.transaction('rw', larchDb.routines, async () => {
      await larchDb.routines.clear();
      await larchDb.routines.bulkPut(routines);
    });
    memoryFallback.routines = [...routines];
  } catch {
    usingMemoryFallback = true;
    memoryFallback.routines = [...routines];
  }
}

export async function saveCustomExercise(exercise: CatalogExercise): Promise<void> {
  const normalized: CatalogExercise = { ...exercise, isCustom: true };
  const applyMemory = () => {
    memoryFallback.customExercises = [
      normalized,
      ...memoryFallback.customExercises.filter((item) => item.id !== normalized.id),
    ];
  };
  if (usingMemoryFallback) {
    applyMemory();
    return;
  }
  try {
    await larchDb.customExercises.put(normalized);
    applyMemory();
  } catch {
    usingMemoryFallback = true;
    applyMemory();
  }
}

export async function bulkImportCheckpoints(cps: WorkoutCheckpoint[]): Promise<void> {
  if (cps.length === 0) return;
  const applyMemory = () => {
    const byId = new Map<string, WorkoutCheckpoint>();
    for (const existing of memoryFallback.checkpoints) byId.set(existing.id, existing);
    for (const incoming of cps) byId.set(incoming.id, incoming);
    memoryFallback.checkpoints = Array.from(byId.values());
  };
  if (usingMemoryFallback) {
    applyMemory();
    return;
  }
  try {
    await larchDb.checkpoints.bulkPut(cps);
    applyMemory();
  } catch {
    usingMemoryFallback = true;
    applyMemory();
  }
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  if (usingMemoryFallback) {
    memoryFallback.profile = profile;
    return;
  }
  try {
    await larchDb.profile.put(profile);
    memoryFallback.profile = profile;
  } catch {
    usingMemoryFallback = true;
    memoryFallback.profile = profile;
  }
}

export async function saveCheckpoint(cp: WorkoutCheckpoint): Promise<void> {
  const applyMemory = () => {
    memoryFallback.checkpoints = [
      ...memoryFallback.checkpoints.filter((item) => item.id !== cp.id),
      cp,
    ];
  };
  if (usingMemoryFallback) {
    applyMemory();
    return;
  }
  try {
    await larchDb.checkpoints.put(cp);
    applyMemory();
  } catch {
    usingMemoryFallback = true;
    applyMemory();
  }
}

export async function saveLocalPhoto(photo: LocalProgressPhoto): Promise<void> {
  const applyMemory = () => {
    memoryFallback.photos = [
      photo,
      ...memoryFallback.photos.filter((item) => item.id !== photo.id),
    ];
  };
  if (usingMemoryFallback) {
    applyMemory();
    return;
  }
  try {
    await larchDb.photos.put(photo);
    applyMemory();
  } catch (err) {
    if (isQuotaExceededError(err)) {
      throw err;
    }
    usingMemoryFallback = true;
    applyMemory();
  }
}

export async function deleteLocalPhoto(photoId: string): Promise<void> {
  if (usingMemoryFallback) {
    memoryFallback.photos = memoryFallback.photos.filter((item) => item.id !== photoId);
    return;
  }
  await larchDb.photos.delete(photoId);
  memoryFallback.photos = memoryFallback.photos.filter((item) => item.id !== photoId);
}

export async function listLocalPhotos(): Promise<LocalProgressPhoto[]> {
  if (usingMemoryFallback) {
    return [...memoryFallback.photos].sort((a, b) => b.createdAt - a.createdAt);
  }
  try {
    const photos = await larchDb.photos.orderBy('createdAt').reverse().toArray();
    memoryFallback.photos = [...photos];
    return photos;
  } catch {
    return [...memoryFallback.photos].sort((a, b) => b.createdAt - a.createdAt);
  }
}

export async function deleteLocalPhotos(): Promise<void> {
  if (usingMemoryFallback) {
    memoryFallback.photos = [];
    return;
  }
  await larchDb.photos.clear();
  memoryFallback.photos = [];
}

export async function getVaultStorageStats(): Promise<{ count: number; totalBytes: number }> {
  if (usingMemoryFallback) {
    const totalBytes = memoryFallback.photos.reduce((sum, p) => sum + Math.max(0, p.byteSize), 0);
    return { count: memoryFallback.photos.length, totalBytes };
  }
  try {
    const photos = await larchDb.photos.toArray();
    const totalBytes = photos.reduce((sum, p) => sum + Math.max(0, p.byteSize), 0);
    return { count: photos.length, totalBytes };
  } catch {
    const totalBytes = memoryFallback.photos.reduce((sum, p) => sum + Math.max(0, p.byteSize), 0);
    return { count: memoryFallback.photos.length, totalBytes };
  }
}

export async function exportLocalLogsJson(): Promise<string> {
  let profile: UserProfile | null = memoryFallback.profile;
  let checkpoints: WorkoutCheckpoint[] = [...memoryFallback.checkpoints].sort(
    (a, b) => a.checkpointNumber - b.checkpointNumber,
  );
  const photoStats = await getVaultStorageStats();

  if (!usingMemoryFallback) {
    const [profileRes, checkpointsRes] = await Promise.allSettled([
      larchDb.profile.toArray(),
      larchDb.checkpoints.orderBy('checkpointNumber').toArray(),
    ]);
    if (profileRes.status === 'fulfilled') {
      profile = profileRes.value[0] ?? null;
      memoryFallback.profile = profile;
    }
    if (checkpointsRes.status === 'fulfilled') {
      checkpoints = checkpointsRes.value;
      memoryFallback.checkpoints = [...checkpoints];
    }
  }

  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'Larch',
      profile,
      checkpoints,
      localPhotoVaultSummary: photoStats,
    },
    null,
    2,
  );
}

export async function resetLocalDatabase(): Promise<void> {
  const clearMemory = () => {
    memoryFallback.profile = null;
    memoryFallback.checkpoints = [];
    memoryFallback.photos = [];
    memoryFallback.routines = [...STARTER_PLAN_BUNDLES[0].routines];
    memoryFallback.customExercises = [];
  };

  if (usingMemoryFallback) {
    clearMemory();
    usingMemoryFallback = false;
    return;
  }

  await Promise.all([
    larchDb.profile.clear(),
    larchDb.checkpoints.clear(),
    larchDb.photos.clear(),
    larchDb.clubPosts.clear(),
    larchDb.friends.clear(),
    larchDb.routines.clear(),
    larchDb.customExercises.clear(),
  ]);
  clearMemory();
  usingMemoryFallback = false;
}

export async function seedDemoWorkspace(): Promise<{
  profile: UserProfile;
  checkpoints: WorkoutCheckpoint[];
  routines: WorkoutRoutine[];
}> {
  const profile = createDemoProfile();
  const defaultRoutines = [...STARTER_PLAN_BUNDLES[0].routines];
  const applyMemory = () => {
    memoryFallback.profile = profile;
    memoryFallback.checkpoints = [...SEED_DEMO_CHECKPOINTS];
    memoryFallback.routines = [...defaultRoutines];
  };

  if (usingMemoryFallback) {
    applyMemory();
    return {
      profile,
      checkpoints: [...SEED_DEMO_CHECKPOINTS],
      routines: defaultRoutines,
    };
  }

  try {
    await larchDb.transaction('rw', larchDb.profile, larchDb.checkpoints, larchDb.routines, async () => {
      await larchDb.profile.clear();
      await larchDb.checkpoints.clear();
      await larchDb.routines.clear();
      await larchDb.profile.put(profile);
      await larchDb.checkpoints.bulkPut(SEED_DEMO_CHECKPOINTS);
      await larchDb.routines.bulkPut(defaultRoutines);
    });
    applyMemory();
  } catch {
    usingMemoryFallback = true;
    applyMemory();
  }

  return {
    profile,
    checkpoints: [...SEED_DEMO_CHECKPOINTS],
    routines: defaultRoutines,
  };
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image data URL'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Validates size (<= 10 MB) and PNG/JPEG/WebP magic bytes, then downscales via HTML5 Canvas.
 * Throws cleanly on spoofed, oversized, or undecodable image files instead of returning raw data URLs.
 */
export async function compressImageFileToDataUrl(
  file: File,
  maxDim = 1080,
): Promise<{ dataUrl: string; byteSize: number; blob: Blob }> {
  if (file.size <= 0 || file.size > MAX_IMAGE_UPLOAD_BYTES) {
    throw new Error('Please choose a PNG, JPEG, or WebP image up to 10 MB.');
  }

  const headerBuf = await file.slice(0, 12).arrayBuffer();
  const headerBytes = new Uint8Array(headerBuf);
  if (!validateMagicBytes(headerBytes, 'image')) {
    throw new Error('Unsupported image format. Only PNG, JPEG, and WebP images are allowed.');
  }

  const rawDataUrl = await readBlobAsDataUrl(file);

  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return { dataUrl: rawDataUrl, byteSize: file.size, blob: file };
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode image file.'));
    el.src = rawDataUrl;
  });

  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (!width || !height) {
    throw new Error('Image dimensions could not be decoded.');
  }

  const scale = Math.min(1, maxDim / Math.max(width, height));
  const targetW = Math.max(1, Math.round(width * scale));
  const targetH = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: rawDataUrl, byteSize: file.size, blob: file };
  }

  ctx.drawImage(img, 0, 0, targetW, targetH);
  const compressedUrl = canvas.toDataURL('image/jpeg', 0.82);

  const blob = await new Promise<Blob>((resolve) => {
    canvas.toBlob(
      (result) => resolve(result ?? file),
      'image/jpeg',
      0.82,
    );
  });

  return {
    dataUrl: compressedUrl,
    byteSize: blob.size || Math.round((compressedUrl.length * 3) / 4),
    blob,
  };
}
