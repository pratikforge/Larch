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

function buildPunchyCaption(checkpoint: WorkoutCheckpoint, completedSets: number): string {
  const worked = (Object.keys(checkpoint.muscleIntensity) as MuscleGroup[])
    .filter((m) => checkpoint.muscleIntensity[m] > 0)
    .sort((a, b) => checkpoint.muscleIntensity[b] - checkpoint.muscleIntensity[a])
    .slice(0, 2)
    .map((m) => MUSCLE_PRETTY[m]);

  if (worked.length >= 2) {
    return `${worked[0]} & ${worked[1]} cooked. ${completedSets} sets banked.`;
  }
  if (worked.length === 1) {
    return `${worked[0]} lit up. ${completedSets} sets banked.`;
  }
  return `${completedSets} sets banked. Still showing up.`;
}

function getMuscleFillColor(
  level: 0 | 1 | 2 | 3,
  primaryHex: string,
  neutralHex: string,
): string {
  if (level === 0) return neutralHex;
  if (level === 1) return blendHexColors(primaryHex, neutralHex, 0.38);
  if (level === 2) return blendHexColors(primaryHex, neutralHex, 0.72);
  return primaryHex;
}

function parseViewBox(vb: string): [number, number, number, number] {
  const parts = vb.trim().split(/\s+/).map(Number);
  return [parts[0] || 0, parts[1] || 0, parts[2] || 727, parts[3] || 1280];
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

function drawAnatomicalSide(
  ctx: CanvasRenderingContext2D,
  regions: readonly BodyRegionPath[],
  viewBoxStr: string,
  intensity: MuscleIntensityMap,
  primaryHex: string,
  neutralMuscleHex: string,
  neutralBodyHex: string,
  outlineHex: string,
  targetCenterX: number,
  topY: number,
  targetHeight: number,
): void {
  const [vbX, vbY, vbW, vbH] = parseViewBox(viewBoxStr);
  const scale = targetHeight / Math.max(1, vbH);
  const drawnWidth = vbW * scale;
  const originX = targetCenterX - drawnWidth / 2;

  ctx.save();
  ctx.translate(originX, topY);
  ctx.scale(scale, scale);
  ctx.translate(-vbX, -vbY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = outlineHex;

  const hasPath2D = typeof Path2D !== 'undefined';

  for (const region of regions) {
    const isMuscle = region.group !== 'body';
    const level = isMuscle ? (intensity[region.group as MuscleGroup] ?? 0) : 0;
    ctx.fillStyle = isMuscle
      ? getMuscleFillColor(level, primaryHex, neutralMuscleHex)
      : neutralBodyHex;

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

function drawCanvasMuscleHeatmap(
  ctx: CanvasRenderingContext2D,
  intensity: MuscleIntensityMap,
  primaryHex: string,
  surfaceHex: string,
  inkMuted: string,
  inkPrimary: string,
  centerX: number,
  topY: number,
  scale = 1,
  gender: BodyDiagramGender = 'male',
  showLabels = true,
): void {
  const bodyData = getBodyPaths(gender);
  const figureHeight = 468 * scale;
  const sideOffset = 188 * scale;
  const neutralMuscleHex = blendHexColors(inkMuted, surfaceHex, 0.16);
  const neutralBodyHex = blendHexColors(inkMuted, surfaceHex, 0.12);
  const outlineHex = blendHexColors(inkPrimary, surfaceHex, 0.28);

  drawAnatomicalSide(
    ctx,
    bodyData.front,
    bodyData.viewBox.front,
    intensity,
    primaryHex,
    neutralMuscleHex,
    neutralBodyHex,
    outlineHex,
    centerX - sideOffset,
    topY,
    figureHeight,
  );

  drawAnatomicalSide(
    ctx,
    bodyData.back,
    bodyData.viewBox.back,
    intensity,
    primaryHex,
    neutralMuscleHex,
    neutralBodyHex,
    outlineHex,
    centerX + sideOffset,
    topY,
    figureHeight,
  );

  if (showLabels) {
    ctx.save();
    ctx.fillStyle = inkMuted;
    ctx.font = `700 ${Math.max(14, Math.round(21 * scale))}px ${BODY_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const labelY = topY + figureHeight + 16 * scale;
    ctx.fillText('FRONT', centerX - sideOffset, labelY);
    ctx.fillText('BACK', centerX + sideOffset, labelY);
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

function drawEditorialHeader(
  ctx: CanvasRenderingContext2D,
  opts: StoryCardOptions,
  inkPrimary: string,
  inkMuted: string,
  primaryHex: string,
): void {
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
  opts: StoryCardOptions,
  inkMuted: string,
  primaryHex: string,
  y = CANVAS_H - SAFE_BOTTOM + 44,
): void {
  ctx.save();
  ctx.fillStyle = inkMuted;
  ctx.font = `700 24px ${BODY_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Logged on ${BRAND_NAME}`, SAFE_X, y);

  ctx.fillStyle = primaryHex;
  ctx.font = `700 24px ${BODY_FONT}`;
  ctx.textAlign = 'right';
  const handle =
    opts.profile.handle ?? `@${opts.profile.name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'lifter'}`;
  ctx.fillText(handle, CANVAS_W - SAFE_X, y);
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
  const gender: BodyDiagramGender = opts.profile.bodyDiagramGender ?? 'male';

  const completedSets = opts.checkpoint.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
    0,
  );
  const punchyCaption = buildPunchyCaption(opts.checkpoint, completedSets);

  const daysOut = opts.profile.activeEventPrep
    ? computeDaysOut(opts.profile.activeEventPrep.targetDateISO)
    : null;
  const eventPrepTagText = opts.profile.activeEventPrep
    ? `${opts.profile.activeEventPrep.name.toUpperCase()} · ${daysOut}D OUT`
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

    const scrim = ctx.createLinearGradient(0, 880, 0, CANVAS_H);
    scrim.addColorStop(0, 'rgba(26, 25, 24, 0)');
    scrim.addColorStop(0.65, 'rgba(26, 25, 24, 0.56)');
    scrim.addColorStop(1, 'rgba(26, 25, 24, 0.78)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 880, CANVAS_W, CANVAS_H - 880);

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
    ctx.fillText(`SESSION #${opts.checkpoint.checkpointNumber}`, SAFE_X + 40, cardY + 38);

    ctx.fillStyle = inkPrimary;
    ctx.font = `800 46px ${DISPLAY_FONT}`;
    ctx.fillText(opts.checkpoint.title, SAFE_X + 40, cardY + 78);

    ctx.fillStyle = inkMuted;
    ctx.font = `700 27px ${BODY_FONT}`;
    drawWrappedText(ctx, punchyCaption, SAFE_X + 40, cardY + 148, CONTENT_W - 330, 38, 2);

    if (!opts.hideExactWeights && opts.checkpoint.prHighlight) {
      drawTagRule(
        ctx,
        SAFE_X + 40,
        cardY + 242,
        `NEW PR · ${opts.checkpoint.prHighlight}`,
        accentSoft,
        accent,
        22,
        20,
        46,
      );
    }

    drawCanvasMuscleHeatmap(
      ctx,
      opts.checkpoint.muscleIntensity,
      primary,
      bgSurface,
      inkMuted,
      inkPrimary,
      SAFE_X + CONTENT_W - 155,
      cardY + 52,
      0.56,
      gender,
      false,
    );

    ctx.fillStyle = inkMuted;
    ctx.font = `700 22px ${BODY_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`Logged on ${BRAND_NAME} · ${opts.profile.name}`, SAFE_X + 40, cardY + cardH - 30);
    return;
  }

  ctx.fillStyle = bgCanvas;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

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
    ctx.fillText(`${opts.profile.name.toUpperCase()}'S TRAIL`, SAFE_X, 310);

    ctx.fillStyle = inkPrimary;
    ctx.font = `800 72px ${DISPLAY_FONT}`;
    ctx.fillText(`${opts.totalCheckpoints} Sessions In`, SAFE_X, 354);

    const statY = 474;
    const gap = 22;
    const statW = (CONTENT_W - gap * 2) / 3;
    const stats = [
      { label: 'SESSIONS', value: `${opts.totalCheckpoints}`, tint: primarySoft, ink: primary },
      {
        label: 'RHYTHM',
        value: `${opts.profile.weeklyRhythm}d/wk`,
        tint: bgSurface,
        ink: inkPrimary,
      },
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
    ctx.fillText('MUSCLE HEATMAP', SAFE_X + 42, mapCardY + 38);

    drawCanvasMuscleHeatmap(
      ctx,
      opts.checkpoint.muscleIntensity,
      primary,
      bgSurface,
      inkMuted,
      inkPrimary,
      CANVAS_W / 2,
      mapCardY + 94,
      1.02,
      gender,
    );

    ctx.fillStyle = inkPrimary;
    ctx.font = `700 34px ${DISPLAY_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawWrappedText(
      ctx,
      `${opts.checkpoint.title} · ${punchyCaption}`,
      SAFE_X,
      1380,
      CONTENT_W,
      46,
      2,
    );

    if (eventPrepTagText) {
      drawTagRule(ctx, SAFE_X, 1492, eventPrepTagText, accentSoft, accent, 24, 24, 52);
    }

    drawHonestFooter(ctx, opts, inkMuted, primary);
    return;
  }

  // Default Template 1: 'editorial'
  ctx.fillStyle = inkPrimary;
  ctx.font = `800 78px ${DISPLAY_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`SESSION #${opts.checkpoint.checkpointNumber}`, SAFE_X, 340);

  let nextY = 446;
  if (eventPrepTagText) {
    drawTagRule(ctx, SAFE_X, nextY, eventPrepTagText, accentSoft, accent, 24, 24, 52);
    nextY += 80;
  } else {
    drawTagRule(
      ctx,
      SAFE_X,
      nextY,
      `${opts.profile.name} · ${opts.profile.weeklyRhythm}d/wk`,
      primarySoft,
      primary,
      24,
      24,
      52,
    );
    nextY += 80;
  }

  const cardY = Math.max(560, nextY + 20);
  const cardH = 684;
  drawRoundedRect(ctx, SAFE_X, cardY, CONTENT_W, cardH, 44);
  ctx.fillStyle = bgSurfaceAlt;
  ctx.fill();
  ctx.strokeStyle = borderSubtle;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = inkPrimary;
  ctx.font = `800 36px ${DISPLAY_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(opts.checkpoint.title, SAFE_X + 44, cardY + 38);

  const exerciseCount = opts.checkpoint.exercises.length;
  ctx.fillStyle = inkMuted;
  ctx.font = `700 24px ${BODY_FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(
    `${exerciseCount} lifts · ${completedSets} sets`,
    SAFE_X + CONTENT_W - 44,
    cardY + 46,
  );

  drawCanvasMuscleHeatmap(
    ctx,
    opts.checkpoint.muscleIntensity,
    primary,
    bgSurface,
    inkMuted,
    inkPrimary,
    CANVAS_W / 2,
    cardY + 114,
    1.04,
    gender,
  );

  const milestoneY = cardY + cardH + 54;
  ctx.fillStyle = inkPrimary;
  ctx.font = `800 38px ${DISPLAY_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const afterMilestoneY = drawWrappedText(ctx, punchyCaption, SAFE_X, milestoneY, CONTENT_W, 50, 2);

  if (!opts.hideExactWeights && opts.checkpoint.prHighlight) {
    drawTagRule(
      ctx,
      SAFE_X,
      afterMilestoneY + 18,
      `NEW PR · ${opts.checkpoint.prHighlight}`,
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
      afterMilestoneY + 18,
      `Lifted with ${opts.checkpoint.partnerTag}`,
      primarySoft,
      primary,
      24,
      24,
      52,
    );
  }

  drawHonestFooter(ctx, opts, inkMuted, primary);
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
