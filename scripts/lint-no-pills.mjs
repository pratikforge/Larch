#!/usr/bin/env node
/**
 * Larch Zero Static Text Pill & Capsule Badge Linter
 * Enforces zero static decorative text pill/capsule containers across src/, index.html, and public/.
 * Applies ONLY to static text capsules/badges/tags/eyebrows/SVG capsules, NOT to interactive button design or 1:1 circles.
 *
 * Rules:
 *   NO-PILL-01: Static non-button, non-square element using Tailwind `rounded-full`.
 *   NO-PILL-02: Pill/capsule CSS border-radius (9999px, 999px, 100px, 99px) or `.pill`/`.capsule` selector on non-button, non-square rules.
 *   NO-PILL-03: Elongated SVG <rect> capsule (rx >= h/2.2 with w > h*1.35).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const SCAN_TARGETS = [
  path.join(ROOT, 'src'),
  path.join(ROOT, 'index.html'),
  path.join(ROOT, 'public', 'favicon.svg'),
];

const CODE_EXTS = new Set(['.tsx', '.jsx', '.ts', '.js', '.html']);
const CSS_EXTS = new Set(['.css', '.scss']);
const SVG_EXTS = new Set(['.svg']);

const SIZE_TOKEN_RE = /\b(?:size-(?:\d+(?:\.\d+)?|\[[^\]]+\])|aspect-square)\b/;
const WIDTH_TOKEN_RE = /(?<![:\-])\bw-(\d+(?:\.\d+)?|\[[^\]]+\])/g;
const HEIGHT_TOKEN_RE = /(?<![:\-])\bh-(\d+(?:\.\d+)?|\[[^\]]+\])/g;
const NON_SQUARE_HINT_RE = /\b(?:px-(?:[2-9]|\d{2})|min-w-\[|flex-1|w-full|w-auto)\b/;

const CLASS_ATTR_RE = /\b(?:className|class)\s*=\s*(?:\{\s*`([^`]{0,1200})`|["']([^"']{0,1200})["'])/gs;
const INLINE_PILL_RE = /borderRadius\s*:\s*(?:['"](?:9999px|999px|100px|99px)['"]|9999\b|999\b)/gi;

const CSS_RULE_RE = /([^{}@]+)\{([^{}]+)\}/gs;
const CSS_PILL_RADIUS_RE = /border-radius\s*:\s*[^;]*\b(?:9999px|999px|100px|99px|50vmax|100vmax)\b/i;
const CSS_EQUAL_DIM_RE =
  /\bwidth\s*:\s*([0-9.]+(?:px|rem|em|vw|vh))\s*;[\s\S]*?\bheight\s*:\s*\1\s*;|\bheight\s*:\s*([0-9.]+(?:px|rem|em|vw|vh))\s*;[\s\S]*?\bwidth\s*:\s*\2\s*;|\baspect-ratio\s*:\s*1(?:\s*\/\s*1)?\b/i;
const CSS_PILL_CLASS_RE =
  /\.(?:[a-z0-9_-]*-(?:pill|capsule)|pill|capsule|badge-pill|tag-pill|status-pill|nav-capsule)\b/i;

const SVG_RECT_RE = /<rect\b([^>]+)\/?>/gis;
const SVG_ATTR_NUM_RE = /\b(width|height|rx|ry)\s*=\s*["']([0-9.]+)(?:px)?["']/gi;

function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function isExplicitSquareTailwind(classStr) {
  const cleaned = classStr.replace(/\$\{[^}]*\}/g, ' ');
  if (SIZE_TOKEN_RE.test(cleaned)) return true;

  const widths = new Set();
  for (const m of cleaned.matchAll(WIDTH_TOKEN_RE)) widths.add(m[1]);
  const heights = new Set();
  for (const m of cleaned.matchAll(HEIGHT_TOKEN_RE)) heights.add(m[1]);

  if (widths.size > 0 && heights.size > 0) {
    for (const w of widths) {
      if (heights.has(w)) {
        return !NON_SQUARE_HINT_RE.test(cleaned);
      }
    }
  }
  return false;
}

function lintSvg(content, relPath) {
  const hits = [];
  for (const m of content.matchAll(SVG_RECT_RE)) {
    const attrs = m[1] || '';
    const vals = {};
    for (const am of attrs.matchAll(SVG_ATTR_NUM_RE)) {
      vals[am[1].toLowerCase()] = Number(am[2]);
    }
    const w = vals.width;
    const h = vals.height;
    const rx = vals.rx ?? vals.ry ?? 0;
    if (w && h && rx && w > h * 1.35 && rx >= h / 2.2) {
      hits.push({
        rule: 'NO-PILL-03',
        file: relPath,
        line: lineNumberAt(content, m.index ?? 0),
        snippet: m[0].replace(/\s+/g, ' ').slice(0, 96),
      });
    }
  }
  return hits;
}

const INTERACTIVE_TAG_RE = /<([A-Za-z][A-Za-z0-9._-]*)\b([^<>]*)$/s;
const INTERACTIVE_TAG_NAMES = new Set(['button', 'a', 'flowbutton', 'link', 'navlink']);
const INTERACTIVE_ROLE_RE = /\brole\s*=\s*["'](?:button|switch|group|radiogroup|tablist|tab)["']/i;
const CSS_BUTTON_SEL_RE = /(?:\bbutton\b|\ba\b|\.(?:[a-z0-9_-]*(?:btn|button|cta|toggle|switch)[a-z0-9_-]*))/i;

function isInteractiveControlElement(content, attrStart) {
  const startBound = Math.max(0, attrStart - 1400);
  let braceDepth = 0;
  let tagStart = -1;
  for (let i = attrStart - 1; i >= startBound; i -= 1) {
    const ch = content[i];
    if (ch === '}') {
      braceDepth += 1;
    } else if (ch === '{') {
      if (braceDepth > 0) braceDepth -= 1;
    } else if (braceDepth === 0) {
      if (ch === '>') return false;
      if (ch === '<') {
        tagStart = i;
        break;
      }
    }
  }
  if (tagStart === -1) return false;
  const tagPrefix = content.slice(tagStart, attrStart);
  if (tagPrefix.startsWith('</')) return false;
  const m = /^<([A-Za-z][A-Za-z0-9._-]*)\b/.exec(tagPrefix);
  if (!m) return false;
  if (INTERACTIVE_TAG_NAMES.has(m[1].toLowerCase())) return true;
  return INTERACTIVE_ROLE_RE.test(tagPrefix);
}

function lintCode(content, relPath) {
  const hits = [];
  for (const m of content.matchAll(CLASS_ATTR_RE)) {
    const classStr = m[1] ?? m[2] ?? '';
    if (!classStr.includes('rounded-full')) continue;
    if (isExplicitSquareTailwind(classStr)) continue;
    if (isInteractiveControlElement(content, m.index ?? 0)) continue;
    hits.push({
      rule: 'NO-PILL-01',
      file: relPath,
      line: lineNumberAt(content, m.index ?? 0),
      snippet: classStr.replace(/\s+/g, ' ').trim().slice(0, 96),
    });
  }
  for (const m of content.matchAll(INLINE_PILL_RE)) {
    if (isInteractiveControlElement(content, m.index ?? 0)) continue;
    hits.push({
      rule: 'NO-PILL-02',
      file: relPath,
      line: lineNumberAt(content, m.index ?? 0),
      snippet: m[0],
    });
  }
  hits.push(...lintSvg(content, relPath));
  return hits;
}

function lintCss(content, relPath) {
  const hits = [];
  const noComments = content.replace(/\/\*[\s\S]*?\*\//g, (match) =>
    '\n'.repeat((match.match(/\n/g) || []).length),
  );
  for (const m of noComments.matchAll(CSS_RULE_RE)) {
    const selector = (m[1] || '').trim();
    const body = m[2] || '';
    const baseIdx = m.index ?? 0;

    if (CSS_PILL_CLASS_RE.test(selector)) {
      hits.push({
        rule: 'NO-PILL-02',
        file: relPath,
        line: lineNumberAt(noComments, baseIdx),
        snippet: selector.replace(/\s+/g, ' ').slice(0, 90),
      });
    }

    const rMatch = CSS_PILL_RADIUS_RE.exec(body);
    if (rMatch && !CSS_EQUAL_DIM_RE.test(body) && !CSS_BUTTON_SEL_RE.test(selector)) {
      hits.push({
        rule: 'NO-PILL-02',
        file: relPath,
        line: lineNumberAt(noComments, baseIdx + rMatch.index),
        snippet: `${selector.replace(/\s+/g, ' ').slice(0, 44)} { ${rMatch[0]} }`,
      });
    }
  }
  return hits;
}

function walkFiles(target, out) {
  if (!fs.existsSync(target)) return;
  const stat = fs.statSync(target);
  if (stat.isFile()) {
    out.push(target);
    return;
  }
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    walkFiles(path.join(target, entry.name), out);
  }
}

const files = [];
for (const t of SCAN_TARGETS) walkFiles(t, files);

const violations = [];
for (const filePath of files) {
  const ext = path.extname(filePath).toLowerCase();
  const relPath = path.relative(ROOT, filePath).replace(/\\/g, '/');
  const content = fs.readFileSync(filePath, 'utf8');
  if (CODE_EXTS.has(ext)) violations.push(...lintCode(content, relPath));
  else if (CSS_EXTS.has(ext)) violations.push(...lintCss(content, relPath));
  else if (SVG_EXTS.has(ext)) violations.push(...lintSvg(content, relPath));
}

if (violations.length === 0) {
  console.log(`[lint-no-pills] PASS: 0 pill/capsule violations across ${files.length} files.`);
  process.exit(0);
}

console.error(`[lint-no-pills] FAIL: ${violations.length} pill/capsule violation(s) detected:`);
for (const v of violations) {
  console.error(`  [${v.rule}] ${v.file}:${v.line} -> ${v.snippet}`);
}
process.exit(1);
