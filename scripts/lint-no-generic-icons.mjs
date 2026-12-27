#!/usr/bin/env node
/**
 * Larch Zero Generic AI Iconography Linter
 * Bans cliché AI icons (Sparkles, Wand, Wand2, WandSparkles, Bot, Brain, BrainCircuit,
 * BrainCog, 4-point AI star emojis) across src/ so UI stays clean and intentional.
 *
 * Rules:
 *   NO-AI-ICON-01: Import or JSX usage of banned cliché AI icons.
 *   NO-AI-ICON-02: Sparkle/robot/wand/brain emojis in UI source files.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT, 'src');

const CODE_EXTS = new Set(['.tsx', '.jsx', '.ts', '.js']);
const BANNED_ICON_RE =
  /\b(Sparkles|Sparkle|Wand|Wand2|WandSparkles|Bot|BotMessageSquare|Brain|BrainCircuit|BrainCog|MagicWand)\b/;
const BANNED_EMOJI_RE = /[\u2728\u{1F916}\u{1FA84}\u{1F9E0}]/u;

function walk(dir, out) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (CODE_EXTS.has(path.extname(entry.name).toLowerCase())) out.push(full);
  }
}

const files = [];
walk(SRC_DIR, files);

const violations = [];
for (const filePath of files) {
  const rel = path.relative(ROOT, filePath).replace(/\\/g, '/');
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  lines.forEach((line, idx) => {
    const iconMatch = BANNED_ICON_RE.exec(line);
    if (iconMatch) {
      violations.push({
        rule: 'NO-AI-ICON-01',
        file: rel,
        line: idx + 1,
        detail: `Banned generic AI icon "${iconMatch[1]}" -> ${line.trim().slice(0, 84)}`,
      });
    }
    const emojiMatch = BANNED_EMOJI_RE.exec(line);
    if (emojiMatch) {
      violations.push({
        rule: 'NO-AI-ICON-02',
        file: rel,
        line: idx + 1,
        detail: `Banned generic AI emoji "${emojiMatch[0]}" -> ${line.trim().slice(0, 84)}`,
      });
    }
  });
}

if (violations.length === 0) {
  console.log(`[lint-no-generic-icons] PASS: 0 generic AI icon violations across ${files.length} files.`);
  process.exit(0);
}

console.error(`[lint-no-generic-icons] FAIL: ${violations.length} generic AI icon violation(s) detected:`);
for (const v of violations) {
  console.error(`  [${v.rule}] ${v.file}:${v.line} -> ${v.detail}`);
}
process.exit(1);
