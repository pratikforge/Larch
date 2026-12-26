import { BRAND_NAME } from '../config/brand';
import type {
  MuscleGroup,
  MuscleIntensityMap,
  OtaThemeDefinition,
  UserProfile,
  WorkoutCheckpoint,
} from '../contracts/types';
import { blendHexColors, computeDaysOut } from './workoutLogic';

export type StoryTemplateId = 'editorial' | 'photo_overlay' | 'journey_wrapped';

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
const SAFE_TOP = 220;
const SAFE_BOTTOM = 260;
const SAFE_X = 84;
const CONTENT_W = CANVAS_W - SAFE_X * 2;
const DISPLAY_FONT = "'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', 'Nunito Variable', 'Nunito', system-ui, sans-serif";
const BODY_FONT = "'Nunito Variable', 'Nunito', 'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', system-ui, sans-serif";

function formatStoryDate(dateISO: string): string {
  const parsed = new Date(`${dateISO}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return dateISO.toUpperCase();
  }
  return parsed
    .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    .toUpperCase();
}

function getMuscleFillColor(
  level: 0 | 1 | 2 | 3,
  primaryHex: string,
  surfaceHex: string,
): string {
  if (level === 0) return surfaceHex;
  if (level === 1) return blendHexColors(primaryHex, '#FFFFFF', 0.32);
  if (level === 2) return blendHexColors(primaryHex, '#FFFFFF', 0.65);
  return primaryHex;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
  }
  ctx.closePath();
}

function drawTagRule(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  bgColor: string,
  textColor: string,
  fontSize = 26,
  padX = 24,
  height = 52,
): number {
  ctx.save();
  ctx.font = `700 ${fontSize}px ${BODY_FONT}`;
  const metrics = ctx.measureText(text);
  const w = Math.ceil(metrics.width + padX * 2);
  drawRoundedRect(ctx, x, y, w, height, 8);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.fillStyle = textColor;
  ctx.fillRect(x, y + 8, 5, height - 16);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX, y + height / 2 + 1);
  ctx.restore();
  return w;
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3,
): number {
  const words = text.trim().split(/\s+/);
  let line = '';
  let currentY = y;
  let linesDrawn = 0;

  for (let i = 0; i < words.length; i += 1) {
    const candidate = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(candidate).width > maxWidth && line) {
      linesDrawn += 1;
      if (linesDrawn >= maxLines) {
        ctx.fillText(`${line}...`, x, currentY);
        return currentY + lineHeight;
      }
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = candidate;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function drawMusclePart(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  muscle: MuscleGroup,
  intensity: MuscleIntensityMap,
  primaryHex: string,
  surfaceHex: string,
): void {
  drawRoundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = getMuscleFillColor(intensity[muscle] ?? 0, primaryHex, surfaceHex);
  ctx.fill();
  ctx.strokeStyle = '#8A857E';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawCanvasMuscleHeatmap(
  ctx: CanvasRenderingContext2D,
  intensity: MuscleIntensityMap,
  primaryHex: string,
  surfaceHex: string,
  inkMuted: string,
  centerX: number,
  topY: number,
  scale = 1,
): void {
  ctx.save();
  ctx.translate(centerX, topY);
  ctx.scale(scale, scale);

  // Front silhouette (centered at x = -170)
  const fx = -170;
  // Head
  ctx.beginPath();
  ctx.arc(fx, 34, 26, 0, Math.PI * 2);
  ctx.fillStyle = surfaceHex;
  ctx.fill();
  ctx.strokeStyle = '#8A857E';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Shoulders (front)
  drawMusclePart(ctx, fx - 82, 74, 34, 48, 16, 'shoulders', intensity, primaryHex, surfaceHex);
  drawMusclePart(ctx, fx + 48, 74, 34, 48, 16, 'shoulders', intensity, primaryHex, surfaceHex);
  // Chest
  drawMusclePart(ctx, fx - 44, 74, 88, 60, 18, 'chest', intensity, primaryHex, surfaceHex);
  // Biceps
  drawMusclePart(ctx, fx - 86, 128, 30, 82, 14, 'biceps', intensity, primaryHex, surfaceHex);
  drawMusclePart(ctx, fx + 56, 128, 30, 82, 14, 'biceps', intensity, primaryHex, surfaceHex);
  // Core
  drawMusclePart(ctx, fx - 38, 140, 76, 86, 16, 'core', intensity, primaryHex, surfaceHex);
  // Quads
  drawMusclePart(ctx, fx - 46, 234, 42, 124, 18, 'quads', intensity, primaryHex, surfaceHex);
  drawMusclePart(ctx, fx + 4, 234, 42, 124, 18, 'quads', intensity, primaryHex, surfaceHex);
  // Calves (front)
  drawMusclePart(ctx, fx - 42, 366, 34, 90, 15, 'calves', intensity, primaryHex, surfaceHex);
  drawMusclePart(ctx, fx + 8, 366, 34, 90, 15, 'calves', intensity, primaryHex, surfaceHex);

  // Back silhouette (centered at x = +170)
  const bx = 170;
  ctx.beginPath();
  ctx.arc(bx, 34, 26, 0, Math.PI * 2);
  ctx.fillStyle = surfaceHex;
  ctx.fill();
  ctx.strokeStyle = '#8A857E';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Rear shoulders
  drawMusclePart(ctx, bx - 82, 74, 34, 48, 16, 'shoulders', intensity, primaryHex, surfaceHex);
  drawMusclePart(ctx, bx + 48, 74, 34, 48, 16, 'shoulders', intensity, primaryHex, surfaceHex);
  // Upper & mid back
  drawMusclePart(ctx, bx - 44, 74, 88, 108, 18, 'back', intensity, primaryHex, surfaceHex);
  // Triceps
  drawMusclePart(ctx, bx - 86, 128, 30, 82, 14, 'triceps', intensity, primaryHex, surfaceHex);
  drawMusclePart(ctx, bx + 56, 128, 30, 82, 14, 'triceps', intensity, primaryHex, surfaceHex);
  // Glutes
  drawMusclePart(ctx, bx - 46, 190, 92, 56, 22, 'glutes', intensity, primaryHex, surfaceHex);
  // Hamstrings
  drawMusclePart(ctx, bx - 46, 254, 42, 104, 18, 'hamstrings', intensity, primaryHex, surfaceHex);
  drawMusclePart(ctx, bx + 4, 254, 42, 104, 18, 'hamstrings', intensity, primaryHex, surfaceHex);
  // Calves (back)
  drawMusclePart(ctx, bx - 42, 366, 34, 90, 15, 'calves', intensity, primaryHex, surfaceHex);
  drawMusclePart(ctx, bx + 8, 366, 34, 90, 15, 'calves', intensity, primaryHex, surfaceHex);

  // Front / Back labels
  ctx.fillStyle = inkMuted;
  ctx.font = `700 22px ${BODY_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('FRONT', fx, 474);
  ctx.fillText('BACK', bx, 474);

  ctx.restore();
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

function drawEditorialHeader(
  ctx: CanvasRenderingContext2D,
  opts: StoryCardOptions,
  inkPrimary: string,
  inkMuted: string,
  primaryHex: string,
): void {
  // Subtle brand mark dot + wordmark
  ctx.save();
  ctx.beginPath();
  ctx.arc(SAFE_X + 14, SAFE_TOP + 22, 12, 0, Math.PI * 2);
  ctx.fillStyle = primaryHex;
  ctx.fill();

  ctx.fillStyle = inkPrimary;
  ctx.font = `800 34px ${DISPLAY_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(BRAND_NAME, SAFE_X + 40, SAFE_TOP + 23);

  ctx.fillStyle = inkMuted;
  ctx.font = `700 24px ${BODY_FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(formatStoryDate(opts.checkpoint.dateISO), CANVAS_W - SAFE_X, SAFE_TOP + 23);
  ctx.restore();
}

function drawHonestFooter(
  ctx: CanvasRenderingContext2D,
  inkMuted: string,
  primaryHex: string,
  y = CANVAS_H - SAFE_BOTTOM + 44,
): void {
  ctx.save();
  ctx.fillStyle = inkMuted;
  ctx.font = `600 24px ${BODY_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Self-logged on ${BRAND_NAME}`, SAFE_X, y);

  ctx.fillStyle = primaryHex;
  ctx.font = `700 24px ${BODY_FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('On-device · Private by default', CANVAS_W - SAFE_X, y);
  ctx.restore();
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

  const t = opts.theme.tokens;
  const bgCanvas = t['--bg-canvas'];
  const bgSurface = t['--bg-surface'];
  const bgSurfaceAlt = t['--bg-surface-alt'];
  const borderSubtle = t['--border-subtle'];
  const inkPrimary = t['--ink-primary'];
  const inkMuted = t['--ink-muted'];
  const primary = t['--brand-primary'];
  const primarySoft = t['--brand-primary-soft'];
  const accent = t['--brand-accent'];
  const accentSoft = t['--brand-accent-soft'];

  const daysOut = opts.profile.activeEventPrep
    ? computeDaysOut(opts.profile.activeEventPrep.targetDateISO)
    : null;
  const eventPrepTagText = opts.profile.activeEventPrep
    ? `${opts.profile.activeEventPrep.name.toUpperCase()} · ${daysOut} DAYS OUT`
    : opts.checkpoint.eventPrepLabel
      ? opts.checkpoint.eventPrepLabel.toUpperCase()
      : null;

  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  if (opts.template === 'photo_overlay') {
    const photo = opts.localPhotoDataUrl ? await loadImage(opts.localPhotoDataUrl) : null;
    if (photo) {
      drawCoverImage(ctx, photo, CANVAS_W, CANVAS_H);
    } else {
      const grad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
      grad.addColorStop(0, bgCanvas);
      grad.addColorStop(0.55, primarySoft);
      grad.addColorStop(1, bgSurface);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    // Subtle dark bottom scrim for readability
    const scrim = ctx.createLinearGradient(0, 880, 0, CANVAS_H);
    scrim.addColorStop(0, 'rgba(26, 25, 24, 0)');
    scrim.addColorStop(0.65, 'rgba(26, 25, 24, 0.56)');
    scrim.addColorStop(1, 'rgba(26, 25, 24, 0.78)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 880, CANVAS_W, CANVAS_H - 880);

    // Top label
    drawTagRule(
      ctx,
      SAFE_X,
      SAFE_TOP,
      `${BRAND_NAME} · ${formatStoryDate(opts.checkpoint.dateISO)}`,
      'rgba(255, 255, 255, 0.92)',
      inkPrimary,
      24,
      24,
      52,
    );

    if (eventPrepTagText) {
      drawTagRule(ctx, SAFE_X, SAFE_TOP + 68, eventPrepTagText, accentSoft, accent, 22, 22, 46);
    }

    // Floating frosted light editorial summary card (y: 1200..1600)
    const cardY = 1200;
    const cardH = 400;
    drawRoundedRect(ctx, SAFE_X, cardY, CONTENT_W, cardH, 36);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.fill();
    ctx.strokeStyle = borderSubtle;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = primary;
    ctx.font = `800 24px ${BODY_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`CHECKPOINT #${opts.checkpoint.checkpointNumber}`, SAFE_X + 40, cardY + 38);

    ctx.fillStyle = inkPrimary;
    ctx.font = `800 46px ${DISPLAY_FONT}`;
    ctx.fillText(opts.checkpoint.title, SAFE_X + 40, cardY + 78);

    ctx.fillStyle = inkMuted;
    ctx.font = `600 27px ${BODY_FONT}`;
    drawWrappedText(
      ctx,
      opts.checkpoint.relativeMilestone,
      SAFE_X + 40,
      cardY + 148,
      CONTENT_W - 310,
      38,
      2,
    );

    if (!opts.hideExactWeights && opts.checkpoint.prHighlight) {
      drawTagRule(
        ctx,
        SAFE_X + 40,
        cardY + 242,
        `PR · ${opts.checkpoint.prHighlight}`,
        accentSoft,
        accent,
        22,
        20,
        46,
      );
    }

    // Mini heatmap inside right side of frosted card
    drawCanvasMuscleHeatmap(
      ctx,
      opts.checkpoint.muscleIntensity,
      primary,
      bgSurface,
      inkMuted,
      SAFE_X + CONTENT_W - 150,
      cardY + 46,
      0.56,
    );

    // Honest micro footer inside card
    ctx.fillStyle = inkMuted;
    ctx.font = `600 22px ${BODY_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`Self-logged on ${BRAND_NAME} · ${opts.profile.name}`, SAFE_X + 40, cardY + cardH - 30);
    return;
  }

  // Calm seasonal light backdrop for 'editorial' & 'journey_wrapped'
  ctx.fillStyle = bgCanvas;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Subtle decorative top arc (10% quiet seasonal signal)
  ctx.save();
  ctx.beginPath();
  ctx.arc(CANVAS_W - 110, 130, 260, 0, Math.PI * 2);
  ctx.fillStyle = blendHexColors(primary, bgCanvas, 0.08);
  ctx.fill();
  ctx.restore();

  drawEditorialHeader(ctx, opts, inkPrimary, inkMuted, primary);

  if (opts.template === 'journey_wrapped') {
    ctx.fillStyle = inkMuted;
    ctx.font = `700 26px ${BODY_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${opts.profile.name.toUpperCase()}'S JOURNEY`, SAFE_X, 310);

    ctx.fillStyle = inkPrimary;
    ctx.font = `800 72px ${DISPLAY_FONT}`;
    ctx.fillText(`${opts.totalCheckpoints} Checkpoints`, SAFE_X, 354);

    // 3 Stat Cards Row
    const statY = 474;
    const gap = 22;
    const statW = (CONTENT_W - gap * 2) / 3;
    const stats = [
      { label: 'CHECKPOINTS', value: `${opts.totalCheckpoints}`, tint: primarySoft, ink: primary },
      { label: 'RHYTHM', value: `${opts.profile.weeklyRhythm}d/wk`, tint: bgSurface, ink: inkPrimary },
      {
        label: opts.profile.activeEventPrep ? 'EVENT PREP' : 'SEASON',
        value: daysOut !== null ? `${daysOut}d out` : opts.theme.season.toUpperCase(),
        tint: accentSoft,
        ink: accent,
      },
    ];

    stats.forEach((item, idx) => {
      const sx = SAFE_X + idx * (statW + gap);
      drawRoundedRect(ctx, sx, statY, statW, 152, 28);
      ctx.fillStyle = item.tint;
      ctx.fill();
      ctx.strokeStyle = borderSubtle;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = inkMuted;
      ctx.font = `700 20px ${BODY_FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(item.label, sx + 24, statY + 26);

      ctx.fillStyle = item.ink;
      ctx.font = `800 42px ${DISPLAY_FONT}`;
      ctx.fillText(item.value, sx + 24, statY + 72);
    });

    // Muscle Heatmap Card
    const mapCardY = 668;
    const mapCardH = 660;
    drawRoundedRect(ctx, SAFE_X, mapCardY, CONTENT_W, mapCardH, 40);
    ctx.fillStyle = bgSurfaceAlt;
    ctx.fill();
    ctx.strokeStyle = borderSubtle;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = inkMuted;
    ctx.font = `700 24px ${BODY_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('MUSCLE FOCUS MAP', SAFE_X + 42, mapCardY + 38);

    drawCanvasMuscleHeatmap(
      ctx,
      opts.checkpoint.muscleIntensity,
      primary,
      bgSurface,
      inkMuted,
      CANVAS_W / 2,
      mapCardY + 96,
      1.02,
    );

    // Warm partner summary line
    ctx.fillStyle = inkPrimary;
    ctx.font = `700 34px ${DISPLAY_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawWrappedText(
      ctx,
      `Latest: ${opts.checkpoint.title} · ${opts.checkpoint.relativeMilestone}`,
      SAFE_X,
      1380,
      CONTENT_W,
      46,
      2,
    );

    if (eventPrepTagText) {
      drawTagRule(ctx, SAFE_X, 1492, eventPrepTagText, accentSoft, accent, 24, 24, 52);
    }

    drawHonestFooter(ctx, inkMuted, primary);
    return;
  }

  // Default Template 1: 'editorial'
  ctx.fillStyle = inkPrimary;
  ctx.font = `800 80px ${DISPLAY_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`CHECKPOINT #${opts.checkpoint.checkpointNumber}`, SAFE_X, 340);

  let nextY = 446;
  if (eventPrepTagText) {
    drawTagRule(ctx, SAFE_X, nextY, eventPrepTagText, accentSoft, accent, 24, 24, 52);
    nextY += 80;
  } else {
    drawTagRule(
      ctx,
      SAFE_X,
      nextY,
      `${opts.profile.name} · ${opts.profile.weeklyRhythm}d/wk Rhythm`,
      primarySoft,
      primary,
      24,
      24,
      52,
    );
    nextY += 80;
  }

  // Rounded white card with rasterized Muscle Heatmap
  const cardY = Math.max(560, nextY + 20);
  const cardH = 680;
  drawRoundedRect(ctx, SAFE_X, cardY, CONTENT_W, cardH, 44);
  ctx.fillStyle = bgSurfaceAlt;
  ctx.fill();
  ctx.strokeStyle = borderSubtle;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = inkPrimary;
  ctx.font = `700 34px ${DISPLAY_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(opts.checkpoint.title, SAFE_X + 44, cardY + 38);

  const exerciseCount = opts.checkpoint.exercises.length;
  const completedSets = opts.checkpoint.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
    0,
  );
  ctx.fillStyle = inkMuted;
  ctx.font = `600 24px ${BODY_FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`${exerciseCount} exercises · ${completedSets} sets`, SAFE_X + CONTENT_W - 44, cardY + 46);

  drawCanvasMuscleHeatmap(
    ctx,
    opts.checkpoint.muscleIntensity,
    primary,
    bgSurface,
    inkMuted,
    CANVAS_W / 2,
    cardY + 114,
    1.04,
  );

  // Relative Milestone strip
  const milestoneY = cardY + cardH + 54;
  ctx.fillStyle = inkPrimary;
  ctx.font = `700 36px ${DISPLAY_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const afterMilestoneY = drawWrappedText(
    ctx,
    opts.checkpoint.relativeMilestone,
    SAFE_X,
    milestoneY,
    CONTENT_W,
    48,
    2,
  );

  if (!opts.hideExactWeights && opts.checkpoint.prHighlight) {
    drawTagRule(
      ctx,
      SAFE_X,
      afterMilestoneY + 16,
      `Personal Record · ${opts.checkpoint.prHighlight}`,
      accentSoft,
      accent,
      24,
      24,
      52,
    );
  } else if (opts.checkpoint.partnerTag) {
    drawTagRule(
      ctx,
      SAFE_X,
      afterMilestoneY + 16,
      `Trained with ${opts.checkpoint.partnerTag}`,
      primarySoft,
      primary,
      24,
      24,
      52,
    );
  }

  drawHonestFooter(ctx, inkMuted, primary);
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
