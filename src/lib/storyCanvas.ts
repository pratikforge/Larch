import { BRAND_NAME } from '../config/brand';
import type {
  BodyDiagramGender,
  MuscleGroup,
  MuscleIntensityMap,
  OtaThemeDefinition,
  UserProfile,
  WorkoutCheckpoint,
} from '../contracts/types';
import { getBodyPaths, type BodyRegionPath } from '../data/bodyMapPaths';
import { blendHexColors } from './workoutLogic';

export type StoryTemplateId = 'photo_overlay' | 'editorial' | 'journey_wrapped';

export interface StoryBackgroundPreset {
  id: string;
  label: string;
  url: string;
}

export const STORY_BACKGROUND_PRESETS: readonly StoryBackgroundPreset[] = [
  { id: 'iron', label: 'Iron & Chalk', url: '/images/editorial/iron-chalk.jpg' },
  { id: 'larch', label: 'Golden Larch', url: '/images/larch-footer-tapestry.jpg' },
  { id: 'barbell', label: 'Barbell Light', url: '/images/editorial/barbell-chiaroscuro.jpg' },
  { id: 'track', label: 'Twilight Track', url: '/images/editorial/runner-twilight.jpg' },
];

export interface StoryCardOptions {
  template: StoryTemplateId;
  checkpoint: WorkoutCheckpoint;
  profile: UserProfile;
  theme: OtaThemeDefinition;
  totalCheckpoints: number;
  hideExactWeights: boolean;
  localPhotoDataUrl?: string;
}

const CANVAS_W = 1080;
const CANVAS_H = 1920;
const SAFE_X = 76;
const CONTENT_W = CANVAS_W - SAFE_X * 2;
const DISPLAY_FONT =
  "'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', 'Nunito Variable', 'Nunito', system-ui, sans-serif";
const BODY_FONT =
  "'Nunito Variable', 'Nunito', 'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', system-ui, sans-serif";

const MUSCLE_PRETTY: Record<MuscleGroup, string> = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
  core: 'Core',
};

function formatStoryDate(dateISO: string): string {
  const parsed = new Date(`${dateISO}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return dateISO.toUpperCase();
  }
  return parsed
    .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    .toUpperCase();
}

function parseViewBox(vb: string): [number, number, number, number] {
  const parts = vb.trim().split(/\s+/).map(Number);
  return [parts[0] || 0, parts[1] || 0, parts[2] || 727, parts[3] || 1280];
}

function getOverlayMuscleFill(level: 0 | 1 | 2 | 3): string {
  if (level === 0) return 'rgba(255, 255, 255, 0.24)';
  if (level === 1) return 'rgba(251, 191, 36, 0.72)';
  if (level === 2) return 'rgba(245, 158, 11, 0.94)';
  return '#FCD34D';
}

function drawAnatomicalOverlaySide(
  ctx: CanvasRenderingContext2D,
  regions: readonly BodyRegionPath[],
  viewBoxStr: string,
  intensity: MuscleIntensityMap,
  targetCenterX: number,
  topY: number,
  targetHeight: number,
): void {
  const [vbX, vbY, vbW, vbH] = parseViewBox(viewBoxStr);
  const scale = targetHeight / Math.max(1, vbH);
  const drawnWidth = vbW * scale;
  const originX = targetCenterX - drawnWidth / 2;
  const hasPath2D = typeof Path2D !== 'undefined';

  ctx.save();
  ctx.translate(originX, topY);
  ctx.scale(scale, scale);
  ctx.translate(-vbX, -vbY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (const region of regions) {
    const isMuscle = region.group !== 'body';
    const level = isMuscle ? (intensity[region.group as MuscleGroup] ?? 0) : 0;
    const isHot = isMuscle && level > 0;

    ctx.fillStyle = isMuscle ? getOverlayMuscleFill(level) : 'rgba(18, 16, 13, 0.56)';
    ctx.strokeStyle = isHot ? 'rgba(255, 252, 240, 0.98)' : 'rgba(255, 255, 255, 0.76)';
    ctx.lineWidth = isHot ? 7.5 : 5.0;

    if (isHot) {
      ctx.shadowColor = 'rgba(251, 191, 36, 0.82)';
      ctx.shadowBlur = 22;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
      ctx.shadowBlur = 10;
    }

    for (const d of region.paths) {
      if (hasPath2D) {
        const path = new Path2D(d);
        ctx.fill(path);
        ctx.stroke(path);
      }
    }
  }

  ctx.restore();
}

function drawFloatingAnatomyPair(
  ctx: CanvasRenderingContext2D,
  intensity: MuscleIntensityMap,
  centerX: number,
  topY: number,
  figureHeight: number,
  sideGap: number,
  gender: BodyDiagramGender,
  showLabels = true,
): void {
  const bodyData = getBodyPaths(gender);

  // Soft dark radial vignette behind silhouettes so anatomical lines stay razor-sharp on any photo
  ctx.save();
  const auraCenterY = topY + figureHeight * 0.5;
  const auraRadius = Math.max(sideGap * 2.15, figureHeight * 0.68);
  const aura = ctx.createRadialGradient(
    centerX,
    auraCenterY,
    24,
    centerX,
    auraCenterY,
    auraRadius,
  );
  aura.addColorStop(0, 'rgba(6, 5, 4, 0.64)');
  aura.addColorStop(0.65, 'rgba(6, 5, 4, 0.34)');
  aura.addColorStop(1, 'rgba(6, 5, 4, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(centerX, auraCenterY, auraRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawAnatomicalOverlaySide(
    ctx,
    bodyData.front,
    bodyData.viewBox.front,
    intensity,
    centerX - sideGap,
    topY,
    figureHeight,
  );

  drawAnatomicalOverlaySide(
    ctx,
    bodyData.back,
    bodyData.viewBox.back,
    intensity,
    centerX + sideGap,
    topY,
    figureHeight,
  );

  if (showLabels) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = `700 18px ${BODY_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = 12;
    const labelY = topY + figureHeight + 14;
    ctx.fillText('FRONT', centerX - sideGap, labelY);
    ctx.fillText('BACK', centerX + sideGap, labelY);
    ctx.restore();
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src || typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
): void {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const canvasRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > canvasRatio) {
    sw = img.naturalHeight * canvasRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / canvasRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
}

function drawStatBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  value: string,
  accentColor?: string,
  maxWidth = 248,
): void {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.82)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 2;

  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.font = `600 22px ${BODY_FONT}`;
  ctx.fillText(label, x, y);

  ctx.fillStyle = accentColor ?? '#FFFFFF';
  let fontSize = 42;
  ctx.font = `800 ${fontSize}px ${DISPLAY_FONT}`;
  while (fontSize > 28 && ctx.measureText(value).width > maxWidth) {
    fontSize -= 2;
    ctx.font = `800 ${fontSize}px ${DISPLAY_FONT}`;
  }
  ctx.fillText(truncateText(ctx, value, maxWidth), x, y + 32);
  ctx.restore();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 3 && ctx.measureText(`${out}...`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}...`;
}

export async function renderStoryCardToCanvas(
  canvas: HTMLCanvasElement,
  opts: StoryCardOptions,
): Promise<void> {
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Safe fallback in headless/jsdom environments
    }
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const gender: BodyDiagramGender = opts.profile.bodyDiagramGender ?? 'male';
  const completedSets = opts.checkpoint.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
    0,
  );
  const totalVolumeKg = Math.round(
    opts.checkpoint.exercises.reduce(
      (sum, ex) =>
        sum +
        ex.sets
          .filter((s) => s.completed && s.kg > 0)
          .reduce((acc, s) => acc + s.kg * s.reps, 0),
      0,
    ),
  );
  const workedMuscles = (Object.keys(opts.checkpoint.muscleIntensity) as MuscleGroup[])
    .filter((m) => opts.checkpoint.muscleIntensity[m] > 0)
    .sort((a, b) => opts.checkpoint.muscleIntensity[b] - opts.checkpoint.muscleIntensity[a])
    .slice(0, 2)
    .map((m) => MUSCLE_PRETTY[m]);
  const focusValue = workedMuscles.length > 0 ? workedMuscles.join(' · ') : 'Full Body';
  const handle =
    opts.profile.handle ??
    `@${opts.profile.name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'lifter'}`;

  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  // 1. Background: Full-bleed Photo (custom upload or curated preset) OR Minimal Obsidian Studio
  const isMinimalDark = opts.template === 'editorial';
  const bgSource = !isMinimalDark
    ? opts.localPhotoDataUrl || STORY_BACKGROUND_PRESETS[0].url
    : undefined;
  const loadedPhoto = bgSource ? await loadImage(bgSource) : null;

  if (loadedPhoto) {
    drawCoverImage(ctx, loadedPhoto, CANVAS_W, CANVAS_H);

    // Uniform black editorial tint so white typography & glowing anatomy stay crisp on any photo
    ctx.fillStyle = 'rgba(6, 5, 4, 0.44)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Deepened top & bottom editorial scrims for effortless contrast
    const topScrim = ctx.createLinearGradient(0, 0, 0, 1020);
    topScrim.addColorStop(0, 'rgba(6, 5, 4, 0.78)');
    topScrim.addColorStop(0.55, 'rgba(6, 5, 4, 0.44)');
    topScrim.addColorStop(1, 'rgba(6, 5, 4, 0)');
    ctx.fillStyle = topScrim;
    ctx.fillRect(0, 0, CANVAS_W, 1020);

    const bottomScrim = ctx.createLinearGradient(0, 1220, 0, CANVAS_H);
    bottomScrim.addColorStop(0, 'rgba(6, 5, 4, 0)');
    bottomScrim.addColorStop(0.55, 'rgba(6, 5, 4, 0.56)');
    bottomScrim.addColorStop(1, 'rgba(6, 5, 4, 0.88)');
    ctx.fillStyle = bottomScrim;
    ctx.fillRect(0, 1220, CANVAS_W, CANVAS_H - 1220);
  } else {
    // Deep Obsidian Studio Gradient
    const grad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
    grad.addColorStop(0, '#14110D');
    grad.addColorStop(0.5, '#09090B');
    grad.addColorStop(1, '#120E09');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    const glow = ctx.createRadialGradient(780, 560, 40, 780, 560, 520);
    glow.addColorStop(0, blendHexColors('#F59E0B', '#09090B', 0.24));
    glow.addColorStop(1, 'rgba(9, 9, 11, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  // 2. Top Brand & Date Bar (floating directly over photo)
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(SAFE_X + 12, 188, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#F59E0B';
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 32px ${DISPLAY_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(BRAND_NAME, SAFE_X + 34, 189);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.font = `700 22px ${BODY_FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(formatStoryDate(opts.checkpoint.dateISO), CANVAS_W - SAFE_X, 189);
  ctx.restore();

  // 3. Strava-Style Upper Overlay Band:
  //    Left Column: Split Title + 2x2 Floating Metrics
  //    Right Side: Transparent Glowing Anatomical Front/Back Body Vector
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#FBBF24';
  ctx.font = `800 24px ${BODY_FONT}`;
  ctx.fillText(`SESSION #${opts.checkpoint.checkpointNumber}`, SAFE_X, 272);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 64px ${DISPLAY_FONT}`;
  ctx.fillText(truncateText(ctx, opts.checkpoint.title, 540), SAFE_X, 308);
  ctx.restore();

  // 2x2 Strava-inspired transparent metric grid (left side, zero overlap)
  const col1X = SAFE_X;
  const col2X = SAFE_X + 276;
  drawStatBlock(ctx, col1X, 418, 'Sets Done', `${completedSets} sets`, undefined, 250);
  drawStatBlock(
    ctx,
    col2X,
    418,
    'Exercises',
    `${opts.checkpoint.exercises.length} lifts`,
    undefined,
    220,
  );

  drawStatBlock(ctx, col1X, 538, 'Focus', focusValue, undefined, 250);
  if (!opts.hideExactWeights && totalVolumeKg > 0) {
    drawStatBlock(
      ctx,
      col2X,
      538,
      'Volume',
      `${totalVolumeKg.toLocaleString()} kg`,
      '#FBBF24',
      220,
    );
  } else {
    drawStatBlock(
      ctx,
      col2X,
      538,
      'Sessions',
      `${opts.totalCheckpoints} total`,
      '#FBBF24',
      220,
    );
  }

  // Right side: High-Contrast Glowing Anatomical Front + Back Map
  drawFloatingAnatomyPair(
    ctx,
    opts.checkpoint.muscleIntensity,
    CANVAS_W - SAFE_X - 180,
    302,
    388,
    98,
    gender,
    true,
  );

  // 4. Floating Split Breakdown (Bottom-Left above signature — zero box chrome!)
  const splitRows = opts.checkpoint.exercises.slice(0, 4);
  const listBottomY = 1676;
  const rowStep = 50;
  const listStartY = listBottomY - splitRows.length * rowStep - 44;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.82)';
  ctx.shadowBlur = 14;
  ctx.textBaseline = 'top';

  ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
  ctx.font = `700 20px ${BODY_FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('SPLIT BREAKDOWN', SAFE_X, listStartY);

  // Subtle translucent hairline
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.fillRect(SAFE_X, listStartY + 30, CONTENT_W, 2);

  splitRows.forEach((ex, idx) => {
    const ry = listStartY + 46 + idx * rowStep;
    const doneSets = ex.sets.filter((s) => s.completed);
    const activeSets = doneSets.length > 0 ? doneSets : ex.sets;
    const topSet = activeSets.reduce((best, s) => (s.kg > best.kg ? s : best), activeSets[0]);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 28px ${DISPLAY_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(truncateText(ctx, ex.name, 620), SAFE_X, ry);

    const rightStat =
      !opts.hideExactWeights && topSet && topSet.kg > 0
        ? `${activeSets.length} sets · ${topSet.kg} kg x ${topSet.reps}`
        : `${activeSets.length} x ${topSet?.reps ?? 10}`;
    ctx.fillStyle = '#FBBF24';
    ctx.font = `700 26px ${BODY_FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(rightStat, CANVAS_W - SAFE_X, ry + 2);
  });

  if (!opts.hideExactWeights && opts.checkpoint.prHighlight) {
    ctx.fillStyle = '#FBBF24';
    ctx.font = `800 24px ${BODY_FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`NEW PR · ${opts.checkpoint.prHighlight}`, SAFE_X, listStartY - 42);
  }
  ctx.restore();

  // 5. Minimal Floating Bottom Signature
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
  ctx.shadowBlur = 12;
  ctx.textBaseline = 'middle';

  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.font = `700 24px ${BODY_FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(
    opts.checkpoint.partnerTag ? `with ${opts.checkpoint.partnerTag}` : `Logged on ${BRAND_NAME}`,
    SAFE_X,
    1768,
  );

  ctx.fillStyle = '#FBBF24';
  ctx.font = `800 24px ${BODY_FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(handle, CANVAS_W - SAFE_X, 1768);
  ctx.restore();
}

export async function exportStoryCardBlob(opts: StoryCardOptions): Promise<Blob> {
  const canvas = document.createElement('canvas');
  await renderStoryCardToCanvas(canvas, opts);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Could not export story card image'));
      }
    }, 'image/png');
  });
}
