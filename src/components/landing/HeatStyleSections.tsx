import React, { Suspense, lazy, useState } from 'react';
import type {
  BodyDiagramGender,
  MuscleIntensityMap,
  MuscleMapMode,
} from '../../contracts/types';
import { LarchLogo } from '../common/LarchLogo';
import { FlowButton } from '../fcore';
import { SteppedPhotoCard } from './KineticPrimitives';

const LazyMuscleHeatmap = lazy(() =>
  import('../common/MuscleHeatmap').then((m) => ({ default: m.MuscleHeatmap })),
);

const MuscleMapFallback: React.FC = () => (
  <div
    aria-hidden="true"
    className="flex h-[180px] w-full items-center justify-center rounded-lg bg-[var(--bg-surface-alt)] text-[11.5px] font-semibold text-[var(--ink-muted)]"
  >
    Loading muscle map...
  </div>
);

const METHOD_ITEMS = [
  {
    num: '01',
    title: 'Checkpoint Trail',
    body: 'Every finished workout stays on your path. Take rest days without breaking a streak.',
    points: ['Permanent checkpoints', 'Zero guilt or timers'],
    kind: 'photo' as const,
    image: '/images/editorial/track-stillness.jpg',
    alt: 'Athlete resting quietly between track lanes in calm focus',
  },
  {
    num: '02',
    title: 'Voice & Tap Log',
    body: 'Speak your sets out loud or tap them in between rests. Works even without signal.',
    points: ['10 Indian languages + English', '1,326 exercises ready', 'Local on your phone'],
    kind: 'photo' as const,
    image: '/images/editorial/voice-bench-log.jpg',
    alt: 'Focused athlete sitting calmly on a gym bench between sets logging on a phone',
  },
  {
    num: '03',
    title: 'Muscle & Progress Map',
    body: 'See which muscles worked, what needs rest, and how your strength climbs at a glance.',
    points: ['Sets, recovery, and strength', 'Male & female views'],
    kind: 'muscle' as const,
  },
  {
    num: '04',
    title: 'Progress Story Cards',
    body: 'Share clean workout cards with your muscle map, partner tag, and event countdown. Keep your weights private by default, or show them off whenever you want.',
    points: ['Post on your favourite platforms', 'Optional private or visible weights', 'Mutual friends only'],
    kind: 'story' as const,
  },
  {
    num: '05',
    title: 'Followable Connect Splits',
    body: 'Follow friends you lift with, view their routine, and add it to your plan in one tap.',
    points: ['Real friend profiles', 'Copy routines to your plan', '10 Indian languages'],
    kind: 'photo' as const,
    image: '/images/editorial/partners-track.jpg',
    alt: 'Two athletes stretching side by side along track lanes',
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
  const [openedRows, setOpenedRows] = useState<Record<number, boolean>>({ 0: true });
  const [mapMode, setMapMode] = useState<MuscleMapMode>('volume');
  const [mapGender, setMapGender] = useState<BodyDiagramGender>('male');

  const handleToggleRow = (idx: number) => {
    setOpenIdx((prev) => {
      const next = prev === idx ? -1 : idx;
      if (next >= 0) {
        setOpenedRows((seen) => (seen[next] ? seen : { ...seen, [next]: true }));
      }
      return next;
    });
  };

  return (
    <section id="method" className="scroll-mt-20 py-20 sm:py-28 lg:py-32">
      <div className="mx-auto w-[92%] max-w-[1260px]">
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Sticky Column (exact HEAT "THE METHOD" layout) */}
          <div className="lg:sticky lg:top-28 lg:col-span-4">
            <h2 className="font-condensed text-[48px] leading-[1.02] text-[var(--ink-primary)] sm:text-[62px] lg:text-[68px]">
              The Method
            </h2>
            <div className="mt-5 space-y-1.5 text-[15px] leading-[1.5]">
              <p className="font-bold text-[var(--ink-primary)]">Five Quiet Pillars</p>
              <p className="font-semibold text-[var(--brand-primary)]">
                For You → Log, Share, Inspire
              </p>
              <p className="font-semibold text-[var(--ink-muted)]">One Place.</p>
            </div>
          </div>

          {/* Right Expanding Accordion Rows */}
          <div className="lg:col-span-8">
            {METHOD_ITEMS.map((item, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div key={item.num} className="larch-accordion-row">
                  <button
                    type="button"
                    onClick={() => handleToggleRow(idx)}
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
                          <p className="text-[15.5px] leading-[1.6] text-[var(--ink-muted)]">
                            {item.body}
                          </p>
                          <ul className="mt-5 space-y-2">
                            {item.points.map((pt) => (
                              <li
                                key={pt}
                                className="flex items-center gap-2.5 text-[14px] font-bold text-[var(--ink-primary)]"
                              >
                                <span
                                  aria-hidden="true"
                                  className="shrink-0 font-mono text-[15px] leading-none font-extrabold text-[var(--brand-primary)]"
                                >
                                  -
                                </span>
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="sm:col-span-5">
                          {item.kind === 'photo' && (
                            <div className="aspect-[4/3] w-full overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                              <img
                                src={item.image}
                                alt={item.alt}
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-cover brightness-115 contrast-105"
                              />
                            </div>
                          )}

                          {item.kind === 'muscle' && (
                            <div className="flex flex-col items-center gap-3 rounded-xl bg-[var(--bg-surface)] p-4">
                              <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5">
                                <div className="inline-flex items-center gap-1">
                                  {(['volume', 'fatigue', 'strength'] as const).map((m) => (
                                    <button
                                      key={m}
                                      type="button"
                                      tabIndex={isOpen ? 0 : -1}
                                      onClick={() => setMapMode(m)}
                                      aria-pressed={mapMode === m}
                                      className="rounded-md px-2 py-1 text-[11px] font-bold capitalize whitespace-nowrap cursor-pointer"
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
                                </div>
                                <div className="inline-flex items-center gap-1">
                                  {(['male', 'female'] as const).map((g) => (
                                    <button
                                      key={g}
                                      type="button"
                                      tabIndex={isOpen ? 0 : -1}
                                      onClick={() => setMapGender(g)}
                                      aria-pressed={mapGender === g}
                                      className="rounded-md px-2 py-1 text-[11px] font-bold capitalize whitespace-nowrap cursor-pointer"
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
                              </div>
                              {openedRows[idx] ? (
                                <Suspense fallback={<MuscleMapFallback />}>
                                  <LazyMuscleHeatmap
                                    intensity={MUSCLE_SAMPLES[mapMode]}
                                    mode={mapMode}
                                    gender={mapGender}
                                    compact
                                  />
                                </Suspense>
                              ) : (
                                <MuscleMapFallback />
                              )}
                            </div>
                          )}

                          {item.kind === 'story' && (
                            <div
                              className="flex w-full min-w-0 flex-col justify-between gap-3 overflow-hidden border-l-2 border-[var(--brand-primary)] py-2 pr-1 pl-4"
                              style={{
                                borderTop: '1px solid var(--border-subtle)',
                                borderBottom: '1px solid var(--border-subtle)',
                              }}
                            >
                              <div className="flex items-center justify-between gap-2 pt-2">
                                <LarchLogo size={18} />
                                <span className="num-tabular shrink-0 font-mono text-[10.5px] font-bold tracking-[0.1em] text-[var(--brand-primary)] uppercase">
                                  Session 14
                                </span>
                              </div>
                              <div className="flex min-w-0 items-center justify-between gap-2 py-1">
                                <div className="min-w-0">
                                  <p className="font-condensed text-[24px] leading-[1.05] text-[var(--ink-primary)]">
                                    Upper Push
                                  </p>
                                  <p className="mt-1.5 text-[12px] font-semibold text-[var(--ink-muted)]">
                                    with @Rohan · 41d out
                                  </p>
                                </div>
                                <div className="shrink-0 scale-90 origin-right">
                                  {openedRows[idx] ? (
                                    <Suspense fallback={<div className="h-[120px] w-[96px]" aria-hidden="true" />}>
                                      <LazyMuscleHeatmap intensity={MUSCLE_SAMPLES.volume} compact />
                                    </Suspense>
                                  ) : (
                                    <div className="h-[120px] w-[96px]" aria-hidden="true" />
                                  )}
                                </div>
                              </div>
                              <div
                                className="flex items-center justify-between gap-2 pb-1 pt-2 text-[11px] font-semibold text-[var(--ink-muted)]"
                                style={{ borderTop: '1px solid var(--border-subtle)' }}
                              >
                                <span className="truncate">Post anywhere</span>
                                <span className="shrink-0 text-[var(--brand-primary)]">
                                  Weights optional
                                </span>
                              </div>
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

export interface ClubSplitsStaircaseSectionProps {
  onOpenDemo: () => void;
}

export const ClubSplitsStaircaseSection: React.FC<ClubSplitsStaircaseSectionProps> = ({
  onOpenDemo,
}) => {
  return (
    <section id="splits" className="scroll-mt-20 py-20 sm:py-28">
      <div className="mx-auto w-[92%] max-w-[1260px]">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[var(--ink-primary)] sm:text-[26px]">
            Followable Connect Splits
          </h2>
          <FlowButton variant="outline" size="sm" onClick={onOpenDemo}>
            Inspect all profiles in Connect
          </FlowButton>
        </div>

        {/* 4 Stepped Staircase Reveal Portrait Cards */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <SteppedPhotoCard
            imageSrc="/images/editorial/track-stillness.jpg"
            imageAlt="Solitary athlete resting calmly on a quiet track"
            title="Calm Full Body"
            subtitle="Priya Subramanian · 3d / wk"
            delayMs={0}
            onClick={onOpenDemo}
          />
          <SteppedPhotoCard
            imageSrc="/images/editorial/stairs-spotlight.jpg"
            imageAlt="Athlete sprinting up dark concrete stairs through an overhead spotlight"
            title="HYROX & Strength"
            subtitle="Meera Nair · 4d / wk"
            delayMs={90}
            onClick={onOpenDemo}
          />
          <SteppedPhotoCard
            imageSrc="/images/editorial/barbell-chiaroscuro.jpg"
            imageAlt="Lifter standing over a steel barbell in deep shadow"
            title="Push / Pull / Legs"
            subtitle="Kabir Malhotra · 4d / wk"
            delayMs={180}
            onClick={onOpenDemo}
          />
          <SteppedPhotoCard
            imageSrc="/images/editorial/partners-track.jpg"
            imageAlt="Two athletes stretching together on dark track lanes"
            title="Athletic Upper / Lower"
            subtitle="Rohan Deshmukh · 4d / wk"
            delayMs={270}
            onClick={onOpenDemo}
          />
        </div>
      </div>
    </section>
  );
};
