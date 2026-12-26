import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type {
  BodyDiagramGender,
  MuscleIntensityMap,
  MuscleMapMode,
} from '../../contracts/types';
import { LarchLogo } from '../common/LarchLogo';
import { MuscleHeatmap } from '../common/MuscleHeatmap';
import { OdometerNumber, SteppedPhotoCard } from './KineticPrimitives';

const METHOD_ITEMS = [
  {
    num: '01',
    title: 'Checkpoint Trail',
    body: 'Every finished session adds a permanent checkpoint along your scrollable trail. Take a week off for travel or exams and pick right back up with zero snapped streaks.',
    meta: [
      { k: 'Mental Model', v: 'Permanent trail' },
      { k: 'Rhythm', v: '2 to 5 days / wk' },
      { k: 'Timers / Guilt', v: 'Zero' },
    ],
    kind: 'photo' as const,
    image: '/images/editorial/track-stillness.jpg',
    alt: 'Grainy black-and-white film study of an athlete resting quietly between diagonal track lanes',
  },
  {
    num: '02',
    title: 'Voice & Tap Log',
    body: 'Speak Hinglish sets between rests or tap clean plate math and 1-tap machine swaps across 1,326 offline exercises. Zero spinners in basement gyms.',
    meta: [
      { k: 'Languages', v: '10 Indian + English' },
      { k: 'Catalog', v: '1,326 exercises' },
      { k: 'Storage', v: 'Local IndexedDB' },
    ],
    kind: 'photo' as const,
    image: '/images/editorial/iron-chalk.jpg',
    alt: 'Minimal black-and-white still life of iron weight plates and suspended chalk dust in shadow',
  },
  {
    num: '03',
    title: '3-Mode Muscle Map',
    body: 'Inspect weekly set volume, 48-hour recovery fatigue, and Epley 1RM strength across male and female anatomy without drowning in spreadsheets.',
    meta: [
      { k: 'Views', v: 'Sets · Fatigue · 1RM' },
      { k: 'Geometry', v: 'Male & Female' },
      { k: 'License', v: 'MIT MuscleMap' },
    ],
    kind: 'muscle' as const,
  },
  {
    num: '04',
    title: 'Strava-Style Sharing',
    body: 'Render crisp 9:16 story cards locally on your phone with muscle silhouette, HYROX prep stamps, and @Partner accompaniment while exact kg stay private by default.',
    meta: [
      { k: 'Format', v: '1080x1920 PNG' },
      { k: 'Photo Storage', v: 'On-device vault' },
      { k: 'Board', v: 'Mutual Friends only' },
    ],
    kind: 'story' as const,
  },
  {
    num: '05',
    title: 'Followable Club Splits',
    body: 'Follow real training partners like Strava and Hevy. Open their profile to inspect the exact workout split they shared and adopt it straight into your Plan in one tap.',
    meta: [
      { k: 'Profiles', v: 'Follow & inspect' },
      { k: 'Split Adoption', v: '1-tap to Plan' },
      { k: 'Translation', v: '10 Indian languages' },
    ],
    kind: 'photo' as const,
    image: '/images/editorial/partners-track.jpg',
    alt: 'Overhead editorial monochrome study of two athletes stretching side by side along track lanes',
  },
] as const;

const MUSCLE_SAMPLES: Record<MuscleMapMode, MuscleIntensityMap> = {
  volume: {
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
  fatigue: {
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
  strength: {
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
};

export const MethodAccordionSection: React.FC = () => {
  const [openIdx, setOpenIdx] = useState(0);
  const [mapMode, setMapMode] = useState<MuscleMapMode>('volume');
  const [mapGender, setMapGender] = useState<BodyDiagramGender>('male');

  return (
    <section id="method" className="scroll-mt-20 py-20 sm:py-28 lg:py-32">
      <div className="mx-auto w-[92%] max-w-[1260px]">
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Sticky Column (exact HEAT "THE METHOD" layout) */}
          <div className="lg:sticky lg:top-28 lg:col-span-4">
            <h2 className="font-condensed text-[54px] leading-[0.94] text-[var(--ink-primary)] sm:text-[68px] lg:text-[76px]">
              THE METHOD
            </h2>
            <p className="mt-5 max-w-xs text-[15px] leading-[1.6] text-[var(--ink-muted)]">
              Five quiet pillars keep a gym habit alive for years. Larch puts For You, Sharing, and
              Club in one calm order.
            </p>
          </div>

          {/* Right Expanding Accordion Rows */}
          <div className="lg:col-span-8">
            {METHOD_ITEMS.map((item, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div key={item.num} className="larch-accordion-row">
                  <button
                    type="button"
                    onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                    className="group flex w-full items-center justify-between gap-4 py-6 text-left transition-colors hover:text-[var(--brand-primary)] cursor-pointer"
                  >
                    <div className="flex items-baseline gap-5">
                      <span className="num-tabular font-mono text-[12px] font-bold text-[var(--ink-muted)] transition-colors group-hover:text-[var(--brand-primary)]">
                        {item.num}
                      </span>
                      <span className="font-condensed text-[34px] leading-none text-[var(--ink-primary)] transition-colors group-hover:text-[var(--brand-primary)] sm:text-[42px]">
                        {item.title}
                      </span>
                    </div>
                    <span
                      aria-hidden="true"
                      data-open={isOpen ? 'true' : 'false'}
                      className="larch-accordion-icon text-[var(--ink-muted)] transition-colors group-hover:text-[var(--brand-primary)]"
                    />
                  </button>

                  <div
                    data-open={isOpen ? 'true' : 'false'}
                    aria-hidden={!isOpen}
                    className="larch-accordion-panel"
                  >
                    <div className="larch-accordion-inner">
                      <div className="grid items-start gap-8 pb-8 pl-0 sm:grid-cols-12 sm:pl-10">
                        <div className="sm:col-span-7">
                          <p className="text-[15.5px] leading-[1.65] text-[var(--ink-muted)]">
                            {item.body}
                          </p>
                          <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
                            {item.meta.map((m) => (
                              <div key={m.k}>
                                <dt className="text-[11px] font-bold tracking-[0.06em] text-[var(--ink-muted)] uppercase">
                                  {m.k}
                                </dt>
                                <dd className="mt-1 text-[13.5px] font-bold text-[var(--ink-primary)]">
                                  {m.v}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </div>

                        <div className="sm:col-span-5">
                          {item.kind === 'photo' && (
                            <div className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-[var(--bg-surface)]">
                              <img
                                src={item.image}
                                alt={item.alt}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            </div>
                          )}

                          {item.kind === 'muscle' && (
                            <div className="flex flex-col items-center gap-3 rounded-xl bg-[var(--bg-surface)] p-4">
                              <div className="flex flex-wrap justify-center gap-1.5">
                                {(['volume', 'fatigue', 'strength'] as const).map((m) => (
                                  <button
                                    key={m}
                                    type="button"
                                    tabIndex={isOpen ? 0 : -1}
                                    onClick={() => setMapMode(m)}
                                    aria-pressed={mapMode === m}
                                    className="rounded-md px-2.5 py-1 text-[11px] font-bold capitalize cursor-pointer"
                                    style={{
                                      backgroundColor:
                                        mapMode === m
                                          ? 'var(--brand-primary)'
                                          : 'var(--bg-surface-alt)',
                                      color:
                                        mapMode === m
                                          ? 'var(--brand-primary-ink)'
                                          : 'var(--ink-primary)',
                                    }}
                                  >
                                    {m}
                                  </button>
                                ))}
                                {(['male', 'female'] as const).map((g) => (
                                  <button
                                    key={g}
                                    type="button"
                                    tabIndex={isOpen ? 0 : -1}
                                    onClick={() => setMapGender(g)}
                                    aria-pressed={mapGender === g}
                                    className="rounded-md px-2 py-1 text-[11px] font-bold capitalize cursor-pointer"
                                    style={{
                                      backgroundColor:
                                        mapGender === g ? 'var(--ink-primary)' : 'transparent',
                                      color:
                                        mapGender === g ? 'var(--bg-canvas)' : 'var(--ink-muted)',
                                    }}
                                  >
                                    {g}
                                  </button>
                                ))}
                              </div>
                              <MuscleHeatmap
                                intensity={MUSCLE_SAMPLES[mapMode]}
                                mode={mapMode}
                                gender={mapGender}
                                compact
                              />
                            </div>
                          )}

                          {item.kind === 'story' && (
                            <div
                              className="rounded-xl p-4 text-[#FAFAFA]"
                              style={{
                                background: 'linear-gradient(155deg, #16120B 0%, #3F2808 100%)',
                              }}
                            >
                              <div className="flex items-center justify-between">
                                <LarchLogo size={20} inverted />
                                <span className="num-tabular text-[10px] font-bold tracking-wider text-[#F59E0B]">
                                  CHECKPOINT #14
                                </span>
                              </div>
                              <div className="my-3 flex items-center justify-between gap-2">
                                <div>
                                  <p className="font-condensed text-[24px] leading-tight">
                                    UPPER PUSH
                                  </p>
                                  <p className="mt-0.5 text-[11.5px] text-white/75">
                                    with @Rohan · HYROX 41d out
                                  </p>
                                </div>
                                <MuscleHeatmap intensity={MUSCLE_SAMPLES.volume} compact />
                              </div>
                              <p className="text-[10.5px] font-semibold text-white/60">
                                9:16 PNG rendered locally · Private kg
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export interface FindYourRhythmSectionProps {
  onLaunchDemo: () => void;
}

const RHYTHM_RECOMMENDATIONS: Record<
  number,
  { trackNum: string; name: string; desc: string }
> = {
  2: {
    trackNum: '01',
    name: '2-DAY CALM FULL BODY',
    desc: 'Busy weeks welcome. Two compound sessions keep every major muscle strong.',
  },
  3: {
    trackNum: '02',
    name: '3-DAY PUSH / PULL / LEGS',
    desc: 'Balanced weekly rhythm with built-in A/B/C rotation that never breaks on missed days.',
  },
  4: {
    trackNum: '03',
    name: 'HYROX & UPPER / LOWER',
    desc: 'Four focused blocks pairing strength lifts with sled push, carries, and wall balls.',
  },
  5: {
    trackNum: '04',
    name: '5-DAY HYBRID ATHLETE',
    desc: 'High-consistency track with automatic 48h fatigue map and Sarvam Cowork pacing.',
  },
};

export const FindYourRhythmSection: React.FC<FindYourRhythmSectionProps> = ({
  onLaunchDemo,
}) => {
  const [days, setDays] = useState<2 | 3 | 4 | 5>(4);
  const [focus, setFocus] = useState<'strength' | 'hyrox' | 'habit'>('hyrox');
  const rec = RHYTHM_RECOMMENDATIONS[days] ?? RHYTHM_RECOMMENDATIONS[4];

  return (
    <section id="rhythm" className="relative scroll-mt-16 overflow-hidden py-24 sm:py-32">
      {/* Full-Bleed Dark Editorial Backdrop (exact HEAT "FIND YOUR LANE") */}
      <img
        src="/images/editorial/hero-controlled-motion.jpg"
        alt=""
        aria-hidden="true"
        loading="lazy"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(8, 7, 5, 0.72) 0%, rgba(8, 7, 5, 0.44) 52%, rgba(8, 7, 5, 0.36) 100%)',
        }}
      />

      <div className="relative z-10 mx-auto w-[92%] max-w-[1260px]">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          {/* Left Dramatic Display Headline */}
          <div className="text-[#FAFAFA] lg:col-span-6">
            <h2 className="font-condensed text-[60px] leading-[0.9] sm:text-[82px] lg:text-[96px]">
              FIND YOUR
              <br />
              RHYTHM
            </h2>
            <p className="mt-5 max-w-md text-[16px] leading-[1.6] text-white/80">
              Two calm choices and we shape your trail, A/B/C rotation, and weekly checkpoints.
              Zero pressure, zero broken streaks.
            </p>
          </div>

          {/* Right Floating Interactive Rhythm Card */}
          <div className="lg:col-span-6">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-6 shadow-[0_28px_68px_rgba(0,0,0,0.45)] sm:p-8">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-[13px] font-bold text-[var(--ink-muted)]">
                  How many days feel right for us each week?
                </p>
                <span className="text-[12px] font-bold text-[var(--brand-primary)]">
                  Flexible A/B/C
                </span>
              </div>

              <div className="mt-3 text-center">
                <span className="num-tabular font-condensed text-[54px] leading-none text-[var(--ink-primary)]">
                  {days} DAYS
                </span>
                <div className="mt-3 grid grid-cols-4 gap-2" role="group" aria-label="Weekly gym days">
                  {([2, 3, 4, 5] as const).map((d) => {
                    const active = days === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDays(d)}
                        aria-pressed={active}
                        className="num-tabular rounded-lg border py-2.5 text-[13.5px] font-bold transition-colors cursor-pointer"
                        style={{
                          backgroundColor: active
                            ? 'var(--ink-primary)'
                            : 'var(--bg-surface)',
                          borderColor: active
                            ? 'var(--ink-primary)'
                            : 'var(--border-subtle)',
                          color: active ? 'var(--bg-canvas)' : 'var(--ink-primary)',
                        }}
                      >
                        {d}x / wk
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6">
                <p className="text-[13px] font-bold text-[var(--ink-muted)]">
                  What are we training toward?
                </p>
                <div className="mt-2.5 grid grid-cols-3 gap-2" role="group" aria-label="Training focus">
                  {(
                    [
                      { id: 'habit', label: 'Calm Habit' },
                      { id: 'strength', label: 'Strength' },
                      { id: 'hyrox', label: 'HYROX Prep' },
                    ] as const
                  ).map((item) => {
                    const active = focus === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setFocus(item.id)}
                        aria-pressed={active}
                        className="rounded-lg border py-2.5 text-[13px] font-bold transition-colors cursor-pointer"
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
              </div>

              <div
                className="mt-6 pt-5"
                style={{ borderTop: '1px solid var(--border-subtle)' }}
              >
                <div className="flex items-start gap-4">
                  <span className="num-tabular font-condensed text-[44px] leading-none text-[var(--brand-primary)]">
                    {rec.trackNum}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11.5px] font-bold tracking-[0.08em] text-[var(--ink-muted)] uppercase">
                      Your Starting Split · {focus === 'hyrox' ? 'Event Prep Ready' : focus === 'strength' ? 'Progressive Overload' : 'Zero Guilt'}
                    </p>
                    <p className="font-condensed mt-0.5 text-[30px] leading-tight text-[var(--ink-primary)]">
                      {rec.name}
                    </p>
                    <p className="mt-1 text-[13px] leading-snug text-[var(--ink-muted)]">
                      {rec.desc}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onLaunchDemo}
                  className="mt-6 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--ink-primary)] px-5 text-[14px] font-bold text-[var(--bg-canvas)] transition-opacity hover:opacity-90 cursor-pointer"
                >
                  <span>Start This Rhythm in Live Demo</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export interface ClubSplitsStaircaseSectionProps {
  onOpenDemo: () => void;
}

export const ClubSplitsStaircaseSection: React.FC<ClubSplitsStaircaseSectionProps> = ({
  onOpenDemo,
}) => {
  return (
    <section id="splits" className="scroll-mt-20 py-20 sm:py-28">
      <div className="mx-auto w-[92%] max-w-[1260px]">
        <div className="mb-8 flex items-end justify-between gap-4">
          <h2 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[var(--ink-primary)] sm:text-[26px]">
            Followable Club Splits
          </h2>
          <button
            type="button"
            onClick={onOpenDemo}
            className="text-[13px] font-bold text-[var(--brand-primary)] hover:underline cursor-pointer"
          >
            Inspect all profiles in Club
          </button>
        </div>

        {/* 4 Stepped Staircase Reveal Portrait Cards (exact HEAT Programmes grid) */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <SteppedPhotoCard
            imageSrc="/images/editorial/track-stillness.jpg"
            imageAlt="Film-grain monochrome study of a solitary athlete resting calmly on a quiet track"
            title="Calm Full Body"
            subtitle="Priya Subramanian · 3d / wk"
            metaLeft="1-Tap Adopt"
            metaRight="Split 01"
            delayMs={0}
            onClick={onOpenDemo}
          />
          <SteppedPhotoCard
            imageSrc="/images/editorial/stairs-spotlight.jpg"
            imageAlt="Solitary athlete sprinting up dark concrete stairs through an overhead spotlight"
            tagLabel="Most Adopted"
            title="HYROX & Strength"
            subtitle="Meera Nair · 4d / wk"
            metaLeft="1-Tap Adopt"
            metaRight="Split 02"
            delayMs={90}
            onClick={onOpenDemo}
          />
          <SteppedPhotoCard
            imageSrc="/images/editorial/barbell-chiaroscuro.jpg"
            imageAlt="Chiaroscuro portrait of a lifter standing over a steel barbell in deep shadow"
            title="Push / Pull / Legs"
            subtitle="Kabir Malhotra · 4d / wk"
            metaLeft="1-Tap Adopt"
            metaRight="Split 03"
            delayMs={180}
            onClick={onOpenDemo}
          />
          <SteppedPhotoCard
            imageSrc="/images/editorial/partners-track.jpg"
            imageAlt="Overhead film study of two athletes stretching together on dark track lanes"
            title="Athletic Upper / Lower"
            subtitle="Rohan Deshmukh · 4d / wk"
            metaLeft="1-Tap Adopt"
            metaRight="Split 04"
            delayMs={270}
            onClick={onOpenDemo}
          />
        </div>
      </div>
    </section>
  );
};

const HOW_STEPS = [
  {
    num: '01',
    title: 'HOLD. BREATHE. BEGIN.',
    body: '15-second onboarding with zero auth wall. Set your name and weekly rhythm, then step onto your trail.',
  },
  {
    num: '02',
    title: 'LOG BY VOICE OR TAP',
    body: 'Speak Hinglish sets between rests or tap clean plate math and 1-tap machine swaps offline.',
  },
  {
    num: '03',
    title: "SHARE TODAY'S CARD",
    body: 'Render a crisp 9:16 Strava-style progress card right on your device and tag the friend who spotted you.',
  },
  {
    num: '04',
    title: 'FOLLOW REAL SPLITS',
    body: 'Open any lifter in Club to browse their shared split and adopt it directly into your Plan.',
  },
] as const;

export const HowItWorksSection: React.FC = () => {
  return (
    <section
      className="bg-[var(--bg-surface)] py-20 sm:py-28"
      style={{ borderTop: '1px solid var(--border-subtle)' }}
    >
      <div className="mx-auto w-[92%] max-w-[1260px]">
        <div className="flex flex-col justify-between gap-6 pb-10 md:flex-row md:items-end">
          <h2 className="font-condensed text-[54px] leading-[0.94] text-[var(--ink-primary)] sm:text-[72px]">
            HOW IT WORKS
          </h2>
          <p className="max-w-sm text-[15px] leading-[1.6] text-[var(--ink-muted)]">
            Four calm steps from your first checkpoint to sharing progress with friends who keep it
            honest.
          </p>
        </div>

        <div
          className="grid grid-cols-1 gap-8 pt-10 sm:grid-cols-2 lg:grid-cols-4"
          style={{ borderTop: '1px solid var(--border-subtle)' }}
        >
          {HOW_STEPS.map((step) => (
            <div key={step.num}>
              <OdometerNumber
                value={step.num}
                className="font-condensed text-[56px] text-[var(--brand-primary)] sm:text-[66px]"
              />
              <h3 className="font-condensed mt-4 text-[26px] leading-[1.05] text-[var(--ink-primary)]">
                {step.title}
              </h3>
              <p className="mt-2.5 text-[14px] leading-[1.6] text-[var(--ink-muted)]">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
