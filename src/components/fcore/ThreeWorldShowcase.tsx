import React, { useState } from 'react';
import {
  Check,
  Compass,
  CopyPlus,
  Dumbbell,
  Flag,
  Lock,
  Mic,
  Share2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  BodyDiagramGender,
  MuscleIntensityMap,
  MuscleMapMode,
} from '../../contracts/types';
import { LarchLogo } from '../common/LarchLogo';
import { MuscleHeatmap } from '../common/MuscleHeatmap';

export type WorldTabId = 'for-you' | 'sharing' | 'club';

type ForYouSubView = 'trail' | 'voice' | 'anatomy';
type SharingCardStyle = 'editorial' | 'hyrox' | 'partner';

interface ClubShowcaseProfile {
  id: string;
  name: string;
  handle: string;
  initials: string;
  city: string;
  checkpoints: number;
  rhythm: string;
  eventPrep?: string;
  splitTitle: string;
  days: Array<{ label: string; summary: string }>;
}

const WORLD_TABS: ReadonlyArray<{
  id: WorldTabId;
  num: string;
  label: string;
  Icon: React.FC<{ size?: number; className?: string }>;
}> = [
  { id: 'for-you', num: '01', label: 'For You', Icon: Compass },
  { id: 'sharing', num: '02', label: 'Sharing', Icon: Share2 },
  { id: 'club', num: '03', label: 'Club', Icon: Users },
];

const ANATOMY_MODES: Record<
  MuscleMapMode,
  {
    label: string;
    intensity: MuscleIntensityMap;
    summary: string;
  }
> = {
  volume: {
    label: 'Sets',
    intensity: {
      chest: 3,
      back: 3,
      shoulders: 2,
      biceps: 1,
      triceps: 2,
      quads: 3,
      hamstrings: 2,
      glutes: 2,
      calves: 1,
      core: 2,
    },
    summary: 'Chest 12 · Back 14 · Quads 11 sets',
  },
  fatigue: {
    label: 'Fatigue',
    intensity: {
      chest: 3,
      back: 1,
      shoulders: 2,
      biceps: 0,
      triceps: 3,
      quads: 1,
      hamstrings: 0,
      glutes: 1,
      calves: 0,
      core: 2,
    },
    summary: 'Chest 14h ago · Legs fresh to push',
  },
  strength: {
    label: '1RM',
    intensity: {
      chest: 2,
      back: 3,
      shoulders: 2,
      biceps: 2,
      triceps: 2,
      quads: 3,
      hamstrings: 3,
      glutes: 2,
      calves: 1,
      core: 1,
    },
    summary: 'Squat 124 kg · Bench 92 kg e1RM',
  },
};

const STORY_MUSCLES: MuscleIntensityMap = {
  chest: 3,
  back: 2,
  shoulders: 2,
  biceps: 1,
  triceps: 3,
  quads: 3,
  hamstrings: 2,
  glutes: 2,
  calves: 1,
  core: 2,
};

const CLUB_SHOWCASE_PROFILES: readonly ClubShowcaseProfile[] = [
  {
    id: 'meera',
    name: 'Meera Nair',
    handle: '@meera.n',
    initials: 'MN',
    city: 'Mumbai',
    checkpoints: 19,
    rhythm: '4d / wk',
    eventPrep: 'HYROX Mumbai · 42d',
    splitTitle: 'HYROX & Strength 4-Day',
    days: [
      { label: 'Day 1 · Pull & Core', summary: 'Lat Pulldown 4x10 · Row 3x12 · Carries' },
      { label: 'Day 2 · Lower Engine', summary: 'Back Squat 4x6 · Sled Push 4x15m' },
      { label: 'Day 3 · Upper Push', summary: 'Incline DB 3x10 · OHP 3x10 · Delts' },
    ],
  },
  {
    id: 'kabir',
    name: 'Kabir Malhotra',
    handle: '@kabir.m',
    initials: 'KM',
    city: 'Bengaluru',
    checkpoints: 22,
    rhythm: '4d / wk',
    splitTitle: 'Clean Push / Pull / Legs',
    days: [
      { label: 'Push · Chest & Delts', summary: 'Bench Press 4x6 · Incline DB 3x10' },
      { label: 'Pull · Back & Grip', summary: 'Lat Pulldown 4x8 · DB Row 3x10' },
      { label: 'Legs · Depth & Hinge', summary: 'Back Squat 4x6 · Hamstring Curl 3x12' },
    ],
  },
  {
    id: 'rohan',
    name: 'Rohan Deshmukh',
    handle: '@rohan.d',
    initials: 'RD',
    city: 'Pune',
    checkpoints: 16,
    rhythm: '4d / wk',
    eventPrep: 'HYROX Mumbai · 42d',
    splitTitle: 'Athletic Upper / Lower',
    days: [
      { label: 'Day 1 · Upper Strength', summary: 'Bench 4x6 · Cable Row 4x10 · Face Pull' },
      { label: 'Day 2 · Sled & Hinge', summary: 'Sled Push 4x15m · RDL 3x8 · Split Squat' },
    ],
  },
];

export interface ThreeWorldShowcaseProps {
  activeTab: WorldTabId;
  onSelectTab: (tab: WorldTabId) => void;
}

export const ThreeWorldShowcase: React.FC<ThreeWorldShowcaseProps> = ({
  activeTab,
  onSelectTab,
}) => {
  const [forYouView, setForYouView] = useState<ForYouSubView>('trail');
  const [mapMode, setMapMode] = useState<MuscleMapMode>('volume');
  const [mapGender, setMapGender] = useState<BodyDiagramGender>('male');
  const [sharingStyle, setSharingStyle] = useState<SharingCardStyle>('partner');
  const [selectedProfileIdx, setSelectedProfileIdx] = useState(0);
  const [followedMap, setFollowedMap] = useState<Record<string, boolean>>({ meera: true });
  const [adoptedSplitId, setAdoptedSplitId] = useState<string | null>(null);

  const activeProfile = CLUB_SHOWCASE_PROFILES[selectedProfileIdx] ?? CLUB_SHOWCASE_PROFILES[0];
  const isFollowingActive = Boolean(followedMap[activeProfile.id]);

  return (
    <div className="relative">
      {/* Subtle ambient warm golden side glow framing the interactive canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-8 top-12 bottom-6 -z-10 rounded-[40px] opacity-60 blur-3xl dark:opacity-30"
        style={{
          background:
            'radial-gradient(60% 70% at 18% 45%, rgba(245, 158, 11, 0.16), transparent 72%), radial-gradient(55% 70% at 84% 55%, rgba(184, 66, 39, 0.12), transparent 72%)',
        }}
      />

      <div className="overflow-hidden rounded-[26px] border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] shadow-[var(--shadow-card)]">
        {/* Clean 3-World Chrome Header Bar */}
        <div
          role="tablist"
          aria-label="Larch three-world product showcase"
          className="grid grid-cols-3 bg-[var(--bg-surface)]"
          style={{ borderBottom: '1px solid var(--border-subtle)' }}
        >
          {WORLD_TABS.map(({ id, num, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectTab(id)}
                className="relative flex min-h-[56px] items-center justify-center gap-2.5 px-3 py-3.5 text-[14px] font-bold transition-colors cursor-pointer sm:text-[15px]"
                style={{
                  backgroundColor: active ? 'var(--bg-surface-alt)' : 'transparent',
                  color: active ? 'var(--ink-primary)' : 'var(--ink-muted)',
                  borderBottom: active
                    ? '2px solid var(--brand-primary)'
                    : '2px solid transparent',
                }}
              >
                <Icon
                  size={16}
                  className={active ? 'text-[var(--brand-primary)]' : 'text-[var(--ink-muted)]'}
                />
                <span>{label}</span>
                <span className="num-tabular hidden text-[11px] font-semibold text-[var(--ink-muted)] sm:inline">
                  {num}
                </span>
              </button>
            );
          })}
        </div>

        {/* Luminous Minimal Stage Body */}
        <div className="grid items-center gap-10 px-6 py-10 sm:px-12 sm:py-14 lg:grid-cols-12 lg:gap-12">
          {/* Left Editorial Narrative & Quiet Controls */}
          <div className="lg:col-span-6">
            {activeTab === 'for-you' && (
              <div>
                <p className="text-[11.5px] font-bold tracking-[0.14em] text-[var(--brand-primary)] uppercase">
                  01 · For You
                </p>
                <h3 className="font-serif-editorial mt-3 text-[32px] leading-[1.12] font-normal tracking-[-0.02em] text-[var(--ink-primary)] sm:text-[40px]">
                  Quiet logging that meets you on the gym floor.
                </h3>
                <p className="mt-4 max-w-md text-[15.5px] leading-[1.68] text-[var(--ink-muted)]">
                  Every workout becomes a permanent checkpoint along your scrollable trail. Speak
                  sets in Hinglish between rests, check your three-lens muscle map, and store
                  progress photos strictly on your own device.
                </p>

                <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="For You preview">
                  {(
                    [
                      { id: 'trail', label: 'Checkpoint Trail' },
                      { id: 'voice', label: 'Voice Log' },
                      { id: 'anatomy', label: '3-Mode Anatomy' },
                    ] as const
                  ).map((item) => {
                    const active = forYouView === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setForYouView(item.id)}
                        aria-pressed={active}
                        className="rounded-lg border px-4 py-2 text-[13px] font-bold transition-colors cursor-pointer"
                        style={{
                          backgroundColor: active
                            ? 'var(--brand-primary)'
                            : 'var(--bg-surface)',
                          borderColor: active
                            ? 'var(--brand-primary)'
                            : 'var(--border-subtle)',
                          color: active ? 'var(--brand-primary-ink)' : 'var(--ink-primary)',
                        }}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                {forYouView === 'anatomy' && (
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {(['volume', 'fatigue', 'strength'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMapMode(m)}
                        aria-pressed={mapMode === m}
                        className="rounded-md border px-3 py-1.5 text-[12px] font-bold transition-colors cursor-pointer"
                        style={{
                          backgroundColor:
                            mapMode === m ? 'var(--brand-primary-soft)' : 'transparent',
                          borderColor:
                            mapMode === m ? 'var(--brand-primary)' : 'var(--border-subtle)',
                          color: mapMode === m ? 'var(--brand-primary)' : 'var(--ink-muted)',
                        }}
                      >
                        {ANATOMY_MODES[m].label}
                      </button>
                    ))}
                    <span className="mx-1 text-[var(--border-subtle)]">|</span>
                    {(['male', 'female'] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setMapGender(g)}
                        aria-pressed={mapGender === g}
                        className="rounded-md border px-2.5 py-1.5 text-[12px] font-bold capitalize transition-colors cursor-pointer"
                        style={{
                          backgroundColor:
                            mapGender === g ? 'var(--ink-primary)' : 'transparent',
                          borderColor:
                            mapGender === g ? 'var(--ink-primary)' : 'var(--border-subtle)',
                          color: mapGender === g ? 'var(--bg-canvas)' : 'var(--ink-muted)',
                        }}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                )}

                <dl
                  className="mt-8 space-y-3 pt-6 text-[13.5px]"
                  style={{ borderTop: '1px solid var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between">
                    <dt className="text-[var(--ink-muted)]">No broken streaks</dt>
                    <dd className="font-bold text-[var(--ink-primary)]">Permanent checkpoints</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[var(--ink-muted)]">Visual progress vault</dt>
                    <dd className="font-bold text-[var(--ink-primary)]">Stored only on your device</dd>
                  </div>
                </dl>
              </div>
            )}

            {activeTab === 'sharing' && (
              <div>
                <p className="text-[11.5px] font-bold tracking-[0.14em] text-[var(--brand-primary)] uppercase">
                  02 · Sharing
                </p>
                <h3 className="font-serif-editorial mt-3 text-[32px] leading-[1.12] font-normal tracking-[-0.02em] text-[var(--ink-primary)] sm:text-[40px]">
                  Today&apos;s progress, crafted to share like Strava.
                </h3>
                <p className="mt-4 max-w-md text-[15.5px] leading-[1.68] text-[var(--ink-muted)]">
                  Export crisp 9:16 story cards locally on your phone, tag the friend who spotted
                  your session, stamp HYROX prep milestones, and keep friendly accountability on an
                  honest mutual friends leaderboard.
                </p>

                <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="Story card style">
                  {(
                    [
                      { id: 'partner', label: 'With @Rohan' },
                      { id: 'hyrox', label: 'HYROX Prep' },
                      { id: 'editorial', label: 'Daylight Card' },
                    ] as const
                  ).map((item) => {
                    const active = sharingStyle === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSharingStyle(item.id)}
                        aria-pressed={active}
                        className="rounded-lg border px-4 py-2 text-[13px] font-bold transition-colors cursor-pointer"
                        style={{
                          backgroundColor: active
                            ? 'var(--brand-primary)'
                            : 'var(--bg-surface)',
                          borderColor: active
                            ? 'var(--brand-primary)'
                            : 'var(--border-subtle)',
                          color: active ? 'var(--brand-primary-ink)' : 'var(--ink-primary)',
                        }}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                <dl
                  className="mt-8 space-y-3 pt-6 text-[13.5px]"
                  style={{ borderTop: '1px solid var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between">
                    <dt className="text-[var(--ink-muted)]">Exact kg privacy</dt>
                    <dd className="inline-flex items-center gap-1.5 font-bold text-[var(--ink-primary)]">
                      <Lock size={13} className="text-[var(--brand-primary)]" />
                      <span>Hidden by default</span>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[var(--ink-muted)]">Leaderboards</dt>
                    <dd className="font-bold text-[var(--ink-primary)]">Mutual friends only</dd>
                  </div>
                </dl>
              </div>
            )}

            {activeTab === 'club' && (
              <div>
                <p className="text-[11.5px] font-bold tracking-[0.14em] text-[var(--brand-primary)] uppercase">
                  03 · Club
                </p>
                <h3 className="font-serif-editorial mt-3 text-[32px] leading-[1.12] font-normal tracking-[-0.02em] text-[var(--ink-primary)] sm:text-[40px]">
                  Follow real lifters and explore their splits.
                </h3>
                <p className="mt-4 max-w-md text-[15.5px] leading-[1.68] text-[var(--ink-muted)]">
                  Like Strava and Hevy without the noise: follow training partners, open their
                  profile to see the exact workout split they shared, adopt it into your own Plan in
                  one tap, and translate cheers across 10 Indian languages.
                </p>

                <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="Preview club profile">
                  {CLUB_SHOWCASE_PROFILES.map((member, idx) => {
                    const active = selectedProfileIdx === idx;
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => setSelectedProfileIdx(idx)}
                        aria-pressed={active}
                        className="rounded-lg border px-3.5 py-2 text-[13px] font-bold transition-colors cursor-pointer"
                        style={{
                          backgroundColor: active
                            ? 'var(--brand-primary)'
                            : 'var(--bg-surface)',
                          borderColor: active
                            ? 'var(--brand-primary)'
                            : 'var(--border-subtle)',
                          color: active ? 'var(--brand-primary-ink)' : 'var(--ink-primary)',
                        }}
                      >
                        {member.name.split(' ')[0]}
                      </button>
                    );
                  })}
                </div>

                <dl
                  className="mt-8 space-y-3 pt-6 text-[13.5px]"
                  style={{ borderTop: '1px solid var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between">
                    <dt className="text-[var(--ink-muted)]">Shared splits</dt>
                    <dd className="font-bold text-[var(--ink-primary)]">1-tap adopt into Plan</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-[var(--ink-muted)]">Community notes</dt>
                    <dd className="font-bold text-[var(--ink-primary)]">Translated across 10 languages</dd>
                  </div>
                </dl>
              </div>
            )}
          </div>

          {/* Right: Exact 19.5:9 Smartphone Preview Frame */}
          <div className="flex justify-center lg:col-span-6">
            <div
              aria-label={`Larch ${activeTab} mobile preview`}
              className="aspect-[9/19.5] w-[274px] rounded-[42px] bg-[#141414] p-[8px] ring-1 ring-white/15 shadow-[0_26px_64px_rgba(0,0,0,0.34)] sm:w-[292px]"
            >
              <div className="flex h-full w-full flex-col justify-between overflow-hidden rounded-[34px] bg-[var(--bg-canvas)] px-3.5 pt-3 pb-2.5">
                {/* Status Bar */}
                <div className="flex items-center justify-between px-1.5 text-[10px] font-bold text-[var(--ink-muted)]">
                  <span className="num-tabular">9:41</span>
                  <span className="h-[16px] w-[70px] rounded-[8px] bg-[#000000]" aria-hidden="true" />
                  <span>5G</span>
                </div>

                {/* Screen Body */}
                <div className="flex flex-1 flex-col justify-center gap-3 py-2.5">
                  {activeTab === 'for-you' && forYouView === 'trail' && (
                    <>
                      <div className="flex items-baseline justify-between px-0.5">
                        <div>
                          <p className="font-display text-[15px] font-extrabold text-[var(--ink-primary)]">
                            Hi, Aarav
                          </p>
                          <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
                            3/4 this week · 14 checkpoints
                          </p>
                        </div>
                        <LarchLogo size={24} showWordmark={false} />
                      </div>

                      <div className="space-y-2 rounded-2xl bg-[var(--bg-surface-alt)] p-3 shadow-[var(--shadow-card)]">
                        <div className="flex items-center gap-2.5 rounded-xl bg-[var(--brand-primary-soft)] px-3 py-2.5">
                          <span className="num-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand-accent)] text-[10px] font-extrabold text-[var(--brand-accent-ink)]">
                            14
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[12px] font-extrabold text-[var(--ink-primary)]">
                              Today · Upper Push
                            </p>
                            <p className="text-[10.5px] font-semibold text-[var(--brand-primary)]">
                              Tap to log sets
                            </p>
                          </div>
                        </div>
                        <div className="ml-3 flex items-center gap-2.5 rounded-xl bg-[var(--bg-surface)] px-3 py-2">
                          <span className="num-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[10px] font-extrabold text-[var(--brand-primary-ink)]">
                            13
                          </span>
                          <p className="truncate text-[11.5px] font-bold text-[var(--ink-primary)]">
                            Lower Strength · Dec 22
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5 rounded-xl bg-[var(--bg-surface)] px-3 py-2">
                          <span className="num-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[10px] font-extrabold text-[var(--brand-primary-ink)]">
                            12
                          </span>
                          <p className="truncate text-[11.5px] font-bold text-[var(--ink-primary)]">
                            HYROX Conditioning · Dec 20
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 rounded-xl bg-[var(--bg-surface-alt)] px-3 py-2.5 shadow-[var(--shadow-card)]">
                        <Lock size={14} className="shrink-0 text-[var(--brand-primary)]" />
                        <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
                          Progress photos stay on-device only
                        </p>
                      </div>
                    </>
                  )}

                  {activeTab === 'for-you' && forYouView === 'voice' && (
                    <>
                      <div className="flex items-center gap-2.5 rounded-2xl bg-[var(--brand-primary)] px-3.5 py-3 text-[var(--brand-primary-ink)]">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black/15">
                          <Mic size={15} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[10.5px] font-bold opacity-80">Hinglish Voice Log</p>
                          <p className="truncate text-[12px] font-extrabold">
                            &ldquo;Bench 80 kg 3x8, incline 22.5&rdquo;
                          </p>
                        </div>
                      </div>
                      <div className="space-y-1.5 rounded-2xl bg-[var(--bg-surface-alt)] p-3.5 shadow-[var(--shadow-card)]">
                        <p className="font-display text-[13px] font-extrabold text-[var(--ink-primary)]">
                          Barbell Bench Press
                        </p>
                        {[1, 2, 3].map((n) => (
                          <div
                            key={n}
                            className="num-tabular flex items-center justify-between rounded-lg bg-[var(--set-checked-bg)] px-2.5 py-1.5 text-[11.5px] font-bold text-[var(--set-checked-ink)]"
                          >
                            <span>Set {n}</span>
                            <span>80 kg x 8</span>
                            <Check size={12} />
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {activeTab === 'for-you' && forYouView === 'anatomy' && (
                    <div className="flex flex-col items-center gap-2.5">
                      <p className="text-[11px] font-extrabold tracking-[0.08em] text-[var(--brand-primary)] uppercase">
                        {ANATOMY_MODES[mapMode].label} · {mapGender}
                      </p>
                      <MuscleHeatmap
                        intensity={ANATOMY_MODES[mapMode].intensity}
                        mode={mapMode}
                        gender={mapGender}
                        compact
                      />
                      <p className="rounded-xl bg-[var(--bg-surface-alt)] px-3 py-2 text-center text-[11px] font-bold text-[var(--ink-primary)]">
                        {ANATOMY_MODES[mapMode].summary}
                      </p>
                    </div>
                  )}

                  {activeTab === 'sharing' && (
                    <>
                      {/* Strava-style 9:16 Progress Story Card Preview inside phone */}
                      <div
                        className="flex flex-col justify-between rounded-2xl p-4 shadow-[var(--shadow-card)]"
                        style={{
                          background:
                            sharingStyle === 'hyrox'
                              ? 'linear-gradient(155deg, #1A140C 0%, #3A2509 100%)'
                              : 'linear-gradient(155deg, var(--bg-surface-alt) 0%, var(--brand-primary-soft) 100%)',
                          color: sharingStyle === 'hyrox' ? '#FAFAFA' : 'var(--ink-primary)',
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <LarchLogo size={20} inverted={sharingStyle === 'hyrox'} />
                          <span className="num-tabular text-[10.5px] font-extrabold opacity-80">
                            CHECKPOINT #14
                          </span>
                        </div>

                        <div className="my-3 flex items-center justify-between gap-2">
                          <div>
                            <p className="font-serif-editorial text-[20px] leading-tight">
                              {sharingStyle === 'hyrox'
                                ? 'HYROX Engine Sim'
                                : 'Upper Push & Pull'}
                            </p>
                            <p className="mt-1 text-[11px] font-bold opacity-80">
                              {sharingStyle === 'partner'
                                ? 'with @Rohan · Mutual session'
                                : sharingStyle === 'hyrox'
                                  ? 'HYROX Mumbai · 41 days out'
                                  : 'Stronger +6% output · Private kg'}
                            </p>
                          </div>
                          <MuscleHeatmap intensity={STORY_MUSCLES} compact />
                        </div>

                        <div
                          className="flex items-center justify-between pt-2 text-[10px] font-bold opacity-75"
                          style={{ borderTop: '1px solid rgba(154, 100, 8, 0.22)' }}
                        >
                          <span>9:16 Story PNG</span>
                          <span>$0 Cloud Upload</span>
                        </div>
                      </div>

                      {/* Mutual Friends Board Mini-Strip */}
                      <div className="rounded-xl bg-[var(--bg-surface-alt)] px-3 py-2.5 shadow-[var(--shadow-card)]">
                        <p className="text-[10px] font-extrabold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                          Mutual Friends Board · Dec
                        </p>
                        <div className="mt-1.5 space-y-1 text-[11px] font-bold">
                          <div className="flex justify-between text-[var(--ink-primary)]">
                            <span>1. Meera Nair</span>
                            <span className="num-tabular text-[var(--brand-primary)]">15 cp</span>
                          </div>
                          <div className="flex justify-between text-[var(--ink-primary)]">
                            <span>2. Aarav (You)</span>
                            <span className="num-tabular text-[var(--brand-primary)]">14 cp</span>
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  {activeTab === 'club' && (
                    <>
                      {/* Strava / Hevy Style Followable Member Profile Card */}
                      <div className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--bg-surface-alt)] p-3 shadow-[var(--shadow-card)]">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[11px] font-extrabold text-[var(--brand-primary-ink)]">
                            {activeProfile.initials}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-extrabold text-[var(--ink-primary)]">
                              {activeProfile.name}
                            </p>
                            <p className="truncate text-[10.5px] font-semibold text-[var(--ink-muted)]">
                              {activeProfile.handle} · {activeProfile.checkpoints} cp · {activeProfile.rhythm}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setFollowedMap((prev) => ({
                              ...prev,
                              [activeProfile.id]: !prev[activeProfile.id],
                            }))
                          }
                          className="inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] font-bold transition-colors cursor-pointer"
                          style={{
                            backgroundColor: isFollowingActive
                              ? 'var(--brand-primary-soft)'
                              : 'var(--brand-primary)',
                            borderColor: 'var(--brand-primary)',
                            color: isFollowingActive
                              ? 'var(--brand-primary)'
                              : 'var(--brand-primary-ink)',
                          }}
                        >
                          {isFollowingActive ? <UserCheck size={11} /> : <UserPlus size={11} />}
                          <span>{isFollowingActive ? 'Following' : 'Follow'}</span>
                        </button>
                      </div>

                      {/* Shared Workout Split Preview */}
                      <div className="rounded-2xl bg-[var(--bg-surface-alt)] p-3 shadow-[var(--shadow-card)]">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold tracking-[0.08em] text-[var(--brand-primary)] uppercase">
                            <Dumbbell size={11} />
                            Shared Split
                          </span>
                          {activeProfile.eventPrep && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--brand-accent)]">
                              <Flag size={10} />
                              {activeProfile.eventPrep}
                            </span>
                          )}
                        </div>
                        <p className="font-display mt-1 text-[13.5px] font-extrabold text-[var(--ink-primary)]">
                          {activeProfile.splitTitle}
                        </p>
                        <div className="mt-2 space-y-1.5">
                          {activeProfile.days.map((day) => (
                            <div
                              key={day.label}
                              className="rounded-lg bg-[var(--bg-surface)] px-2.5 py-1.5"
                            >
                              <p className="text-[11px] font-bold text-[var(--ink-primary)]">
                                {day.label}
                              </p>
                              <p className="truncate text-[10px] text-[var(--ink-muted)]">
                                {day.summary}
                              </p>
                            </div>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => setAdoptedSplitId(activeProfile.id)}
                          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-[11px] font-bold transition-colors cursor-pointer"
                          style={{
                            backgroundColor:
                              adoptedSplitId === activeProfile.id
                                ? 'var(--state-success-bg)'
                                : 'var(--brand-primary)',
                            color:
                              adoptedSplitId === activeProfile.id
                                ? 'var(--state-success-ink)'
                                : 'var(--brand-primary-ink)',
                          }}
                        >
                          {adoptedSplitId === activeProfile.id ? (
                            <>
                              <Check size={12} />
                              <span>Split added to Plan</span>
                            </>
                          ) : (
                            <>
                              <CopyPlus size={12} />
                              <span>Add Split to My Plan</span>
                            </>
                          )}
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* Home Indicator */}
                <div className="flex justify-center pt-0.5">
                  <span className="h-[4px] w-20 rounded-[2px] bg-[var(--ink-muted)]/35" aria-hidden="true" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
