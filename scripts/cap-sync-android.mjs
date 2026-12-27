import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const androidPublicImages = path.join(
  repoRoot,
  'android',
  'app',
  'src',
  'main',
  'assets',
  'public',
  'images',
);

// Keep only images actively rendered inside the native mobile app
// (Stage1Onboarding playing-card stack + Connect Discover photos & athlete portraits).
const KEEP_RELATIVE = new Set([
  'editorial/sprint-momentum.jpg',
  'editorial/track-stillness.jpg',
  'editorial/barbell-chiaroscuro.jpg',
  'editorial/partners-track.jpg',
  'editorial/runner-twilight.jpg',
  'editorial/stairs-spotlight.jpg',
  'athletes/ananya.jpg',
  'athletes/dev.jpg',
  'athletes/kabir.jpg',
  'athletes/meera.jpg',
  'athletes/priya.jpg',
  'athletes/rohan.jpg',
]);

function pruneDir(dir, base) {
  if (!fs.existsSync(dir)) return 0;
  let removed = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(base, full).replace(/\\/g, '/');
    if (entry.isDirectory()) {
      removed += pruneDir(full, base);
      if (fs.readdirSync(full).length === 0) {
        fs.rmdirSync(full);
      }
    } else if (!KEEP_RELATIVE.has(rel)) {
      fs.rmSync(full, { force: true });
      removed += 1;
    }
  }
  return removed;
}

if (fs.existsSync(androidPublicImages)) {
  const removed = pruneDir(androidPublicImages, androidPublicImages);
  console.log(
    `[cap-sync-android] Pruned ${removed} landing-only image(s); kept native onboarding + Discover portraits.`,
  );
}

// Never embed hosted APK downloads inside the native Android bundle itself.
const androidPublicDownloads = path.join(
  repoRoot,
  'android',
  'app',
  'src',
  'main',
  'assets',
  'public',
  'downloads',
);
if (fs.existsSync(androidPublicDownloads)) {
  fs.rmSync(androidPublicDownloads, { recursive: true, force: true });
  console.log('[cap-sync-android] Pruned hosted downloads/ directory from native APK assets.');
}
