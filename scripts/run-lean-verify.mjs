import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const leanDir = path.join(repoRoot, 'formal', 'LarchProofs');

function resolveLakeExecutable() {
  const elanBin = path.join(os.homedir(), '.elan', 'bin');
  const candidate = path.join(elanBin, process.platform === 'win32' ? 'lake.exe' : 'lake');
  if (fs.existsSync(candidate)) {
    return {
      cmd: candidate,
      env: {
        ...process.env,
        PATH: `${elanBin}${path.delimiter}${process.env.PATH ?? ''}`,
      },
    };
  }
  return {
    cmd: 'lake',
    env: process.env,
  };
}

// 1. Static zero-sorry audit across all Lean proof modules
const proofsDir = path.join(leanDir, 'LarchProofs');
const proofFiles = fs.readdirSync(proofsDir).filter((f) => f.endsWith('.lean'));
for (const file of proofFiles) {
  const src = fs.readFileSync(path.join(proofsDir, file), 'utf8');
  if (/\bsorry\b/.test(src) || /\badmit\b/.test(src)) {
    console.error(`[FAIL] Incomplete proof token (sorry/admit) found in ${file}`);
    process.exit(1);
  }
}

const { cmd, env } = resolveLakeExecutable();

// 2. Compile & machine-check every Lean 4 theorem and verifier executable
console.log('[Lean 4] Building formal proofs and empirical verifier via lake build...');
const build = spawnSync(cmd, ['build'], {
  cwd: leanDir,
  env,
  stdio: 'inherit',
});
if (build.error) {
  console.error(`[FAIL] Could not invoke Lean 4 lake (${build.error.message}). Install elan/Lean 4 to run formal verification.`);
  process.exit(1);
}
if (build.status !== 0) {
  process.exit(build.status ?? 1);
}

// 3. Execute compiled Lean 4 empirical codebase verifier against repoRoot
console.log('[Lean 4] Running larch-verify against live repository...');
const run = spawnSync(cmd, ['exe', 'larch-verify', repoRoot], {
  cwd: leanDir,
  env,
  stdio: 'inherit',
});
process.exit(run.status ?? 1);
