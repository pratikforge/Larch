import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { neutralizeCsvCell, parseStrongHevyCsv } from '../../src/lib/proLifter';

describe('Tier 4: CSV Security, Commercial License Firewall & Header Hardening', () => {
  it('neutralizes CSV formula injection including leading-whitespace and alternating whitespace smuggling', () => {
    expect(neutralizeCsvCell("=CMD|' /C calc'!A0")).not.toMatch(/^[=+\-@]/);
    expect(neutralizeCsvCell('   =HYPERLINK("https://evil.test","click")')).not.toMatch(/^[=+\-@]/);
    expect(neutralizeCsvCell("+ =CMD|' /C calc'!A0")).not.toMatch(/^[=+\-@]/);
    expect(neutralizeCsvCell("+\t=HYPERLINK('https://evil.test')")).not.toMatch(/^[=+\-@]/);
    expect(neutralizeCsvCell('+2+5+cmd|\' /C calc\'!A0')).not.toMatch(/^[=+\-@]/);
    expect(neutralizeCsvCell('@SUM(1+1)*cmd')).not.toMatch(/^[=+\-@]/);
  });

  it('blocks prototype pollution, XSS payloads, and oversized CSV bombs in Strong/Hevy imports', () => {
    const hostileCsv = [
      'Date,Workout Name,Exercise Name,Weight,Reps,__proto__,constructor',
      '2026-12-20,"=CMD|calc","<script>alert(1)</script>Barbell Bench Press",80,8,polluted,hacked',
      '2026-12-20,"Push Day","  +EVIL()Incline Dumbbell Press",25,10,x,y',
    ].join('\n');

    const res = parseStrongHevyCsv(hostileCsv, 10);
    expect(res.ok).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(res.checkpoints.length).toBeGreaterThanOrEqual(1);

    const allNames = res.checkpoints.flatMap((cp) => [
      cp.title,
      ...cp.exercises.map((e) => e.name),
    ]);
    for (const name of allNames) {
      expect(name).not.toContain('<script');
      expect(name).not.toMatch(/^[=+\-@]/);
    }

    // 2.1 MB CSV bomb rejected cleanly
    const bomb = 'Date,Exercise Name,Weight,Reps\n' + '2026-12-20,Squat,100,5\n'.repeat(110_000);
    const bombRes = parseStrongHevyCsv(bomb);
    expect(bombRes.ok).toBe(false);
    expect(bombRes.error).toMatch(/2 MB|10,000/i);
  });

  it('enforces 100% clean MIT license hygiene on public/data/exercises.json (ZERO Gym Visual media URLs) and NOTICE.md', () => {
    const root = path.resolve(process.cwd());
    const catalogPath = path.join(root, 'public', 'data', 'exercises.json');
    const noticePath = path.join(root, 'NOTICE.md');
    const vercelPath = path.join(root, 'vercel.json');

    const catalogRaw = fs.readFileSync(catalogPath, 'utf-8');
    expect(catalogRaw.length).toBeGreaterThan(20_000);
    expect(catalogRaw).not.toMatch(/https?:\/\//i);
    expect(catalogRaw).not.toMatch(/\.(gif|png|jpg|jpeg|webp|mp4)\b/i);
    expect(catalogRaw.toLowerCase()).not.toContain('gymvisual');
    expect(catalogRaw).not.toContain('\u2014');

    const noticeRaw = fs.readFileSync(noticePath, 'utf-8');
    expect(noticeRaw).toContain('Melih Colpan');
    expect(noticeRaw).toContain('MIT License');
    expect(noticeRaw).toContain('hasaneyldrm/exercises-dataset');

    const vercelRaw = fs.readFileSync(vercelPath, 'utf-8');
    expect(vercelRaw).toContain('data/');
    expect(vercelRaw).toContain("frame-ancestors 'self'");
    expect(vercelRaw).toContain('SAMEORIGIN');
    expect(vercelRaw).toContain("frame-ancestors 'none'");
  });
});
