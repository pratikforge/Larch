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
import { createDemoProfile, SEED_DEMO_CHECKPOINTS } from './seedData';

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

export async function loadAppState(): Promise<{
  profile: UserProfile | null;
  checkpoints: WorkoutCheckpoint[];
  photos: LocalProgressPhoto[];
  routines: WorkoutRoutine[];
  customExercises: CatalogExercise[];
}> {
  const [profiles, checkpoints, photos, routines, customExercises] = await Promise.all([
    larchDb.profile.toArray(),
    larchDb.checkpoints.orderBy('checkpointNumber').toArray(),
    larchDb.photos.orderBy('createdAt').reverse().toArray(),
    larchDb.routines.orderBy('rotationOrder').toArray(),
    larchDb.customExercises.toArray(),
  ]);

  return {
    profile: profiles[0] ?? null,
    checkpoints,
    photos,
    routines: routines.length > 0 ? routines : [...STARTER_PLAN_BUNDLES[0].routines],
    customExercises,
  };
}

export async function saveRoutines(routines: WorkoutRoutine[]): Promise<void> {
  await larchDb.transaction('rw', larchDb.routines, async () => {
    await larchDb.routines.clear();
    await larchDb.routines.bulkPut(routines);
  });
}

export async function saveCustomExercise(exercise: CatalogExercise): Promise<void> {
  await larchDb.customExercises.put({ ...exercise, isCustom: true });
}

export async function bulkImportCheckpoints(cps: WorkoutCheckpoint[]): Promise<void> {
  if (cps.length === 0) return;
  await larchDb.checkpoints.bulkPut(cps);
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  await larchDb.profile.put(profile);
}

export async function saveCheckpoint(cp: WorkoutCheckpoint): Promise<void> {
  await larchDb.checkpoints.put(cp);
}

export async function saveLocalPhoto(photo: LocalProgressPhoto): Promise<void> {
  await larchDb.photos.put(photo);
}

export async function listLocalPhotos(): Promise<LocalProgressPhoto[]> {
  return larchDb.photos.orderBy('createdAt').reverse().toArray();
}

export async function deleteLocalPhotos(): Promise<void> {
  await larchDb.photos.clear();
}

export async function getVaultStorageStats(): Promise<{ count: number; totalBytes: number }> {
  const photos = await larchDb.photos.toArray();
  const totalBytes = photos.reduce((sum, p) => sum + Math.max(0, p.byteSize), 0);
  return { count: photos.length, totalBytes };
}

export async function exportLocalLogsJson(): Promise<string> {
  const [profile, checkpoints, photoStats] = await Promise.all([
    larchDb.profile.toArray(),
    larchDb.checkpoints.orderBy('checkpointNumber').toArray(),
    getVaultStorageStats(),
  ]);

  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'Larch',
      profile: profile[0] ?? null,
      checkpoints,
      localPhotoVaultSummary: photoStats,
    },
    null,
    2,
  );
}

export async function resetLocalDatabase(): Promise<void> {
  await Promise.all([
    larchDb.profile.clear(),
    larchDb.checkpoints.clear(),
    larchDb.photos.clear(),
    larchDb.clubPosts.clear(),
    larchDb.friends.clear(),
    larchDb.routines.clear(),
    larchDb.customExercises.clear(),
  ]);
}

export async function seedDemoWorkspace(): Promise<{
  profile: UserProfile;
  checkpoints: WorkoutCheckpoint[];
  routines: WorkoutRoutine[];
}> {
  const profile = createDemoProfile();
  const defaultRoutines = [...STARTER_PLAN_BUNDLES[0].routines];
  await larchDb.transaction('rw', larchDb.profile, larchDb.checkpoints, larchDb.routines, async () => {
    await larchDb.profile.clear();
    await larchDb.checkpoints.clear();
    await larchDb.routines.clear();
    await larchDb.profile.put(profile);
    await larchDb.checkpoints.bulkPut(SEED_DEMO_CHECKPOINTS);
    await larchDb.routines.bulkPut(defaultRoutines);
  });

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
 * Downscales an image file using HTML5 Canvas with a clean FileReader fallback for jsdom/headless runtimes.
 */
export async function compressImageFileToDataUrl(
  file: File,
  maxDim = 1080,
): Promise<{ dataUrl: string; byteSize: number; blob: Blob }> {
  const rawDataUrl = await readBlobAsDataUrl(file);

  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return { dataUrl: rawDataUrl, byteSize: file.size, blob: file };
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode unavailable'));
      el.src = rawDataUrl;
    });

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      return { dataUrl: rawDataUrl, byteSize: file.size, blob: file };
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
  } catch {
    return { dataUrl: rawDataUrl, byteSize: file.size, blob: file };
  }
}
