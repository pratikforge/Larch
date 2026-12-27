import React, { useMemo, useState } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import { calculateBarbellPlates } from '../../lib/proLifter';
import { ModalShell } from '../common/ModalShell';

export type LoadCalculatorMode = 'barbell' | 'dumbbell';

export interface PlateCalculatorSheetProps {
  initialKg: number;
  barWeightKg?: number;
  initialMode?: LoadCalculatorMode;
  availablePlatesKg?: readonly number[];
  onApplyKg?: (kg: number) => void;
  onClose: () => void;
}

const BAR_PRESETS: Array<{ label: string; kg: number }> = [
  { label: '20 kg Olympic', kg: 20 },
  { label: '15 kg', kg: 15 },
  { label: '10 kg EZ', kg: 10 },
  { label: '7.5 kg', kg: 7.5 },
  { label: '0 kg No bar', kg: 0 },
];

const DUMBBELL_RACK_KG = [5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25, 30, 35, 40] as const;
const QUICK_STEPS = [-5, -2.5, 2.5, 5] as const;

function getPlateVisualStyle(plateKg: number): {
  height: number;
  width: number;
  fill: string;
  ink: string;
} {
  if (plateKg >= 25) {
    return { height: 86, width: 18, fill: '#B85D43', ink: '#FFFFFF' };
  }
  if (plateKg >= 20) {
    return { height: 82, width: 17, fill: '#2F5D50', ink: '#FFFFFF' };
  }
  if (plateKg >= 15) {
    return { height: 74, width: 16, fill: '#B68D40', ink: '#FFFFFF' };
  }
  if (plateKg >= 10) {
    return { height: 66, width: 15, fill: '#4A6274', ink: '#FFFFFF' };
  }
  if (plateKg >= 5) {
    return { height: 54, width: 14, fill: '#7C776E', ink: '#FFFFFF' };
  }
  if (plateKg >= 2.5) {
    return { height: 44, width: 13, fill: '#A39E93', ink: '#1F1E1C' };
  }
  return { height: 36, width: 12, fill: '#C8C2B8', ink: '#1F1E1C' };
}

export const PlateCalculatorSheet: React.FC<PlateCalculatorSheetProps> = ({
  initialKg,
  barWeightKg = 20,
  initialMode = 'barbell',
  availablePlatesKg = [25, 20, 15, 10, 5, 2.5, 1.25],
  onApplyKg,
  onClose,
}) => {
  const [mode, setMode] = useState<LoadCalculatorMode>(initialMode);
  const [targetKg, setTargetKg] = useState<number>(
    Number.isFinite(initialKg) && initialKg > 0
      ? initialKg
      : initialMode === 'dumbbell'
        ? 15
        : 60,
  );
  const [selectedBarKg, setSelectedBarKg] = useState<number>(barWeightKg);
  const [dumbbellStyle, setDumbbellStyle] = useState<'fixed' | 'adjustable'>('fixed');

  const breakdown = useMemo(
    () => calculateBarbellPlates(targetKg, selectedBarKg, availablePlatesKg),
    [targetKg, selectedBarKg, availablePlatesKg],
  );

  const adjustableBreakdown = useMemo(
    () => calculateBarbellPlates(targetKg, 2, [10, 5, 2.5, 1.25]),
    [targetKg],
  );

  const adjustWeight = (delta: number) => {
    setTargetKg((prev) => Math.max(0, Math.round((prev + delta) * 100) / 100));
  };

  const handleDirectInput = (raw: string) => {
    const parsed = Number.parseFloat(raw);
    if (raw.trim() === '') {
      setTargetKg(0);
      return;
    }
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 600) {
      setTargetKg(parsed);
    }
  };

  const handleApply = () => {
    if (mode === 'dumbbell') {
      const appliedDb =
        dumbbellStyle === 'adjustable' && adjustableBreakdown.achievableKg > 0
          ? adjustableBreakdown.achievableKg
          : targetKg;
      onApplyKg?.(appliedDb);
      onClose();
      return;
    }
    const applied = breakdown.achievableKg > 0 ? breakdown.achievableKg : targetKg;
    onApplyKg?.(applied);
    onClose();
  };

  const visualPlates = breakdown.perSide.slice(0, 8);
  const perSideLabel =
    breakdown.perSide.length > 0 ? `${breakdown.perSide.join(' + ')} kg per side` : 'No plates';
  const dbPlatesLabel =
    adjustableBreakdown.perSide.length > 0
      ? `${adjustableBreakdown.perSide.join(' + ')} kg each side on 2 kg handle`
      : '2 kg handle only';
  const pairTotalKg = Math.round(targetKg * 2 * 100) / 100;

  return (
    <ModalShell
      title="Load Calculator"
      subtitle={mode === 'barbell' ? 'Per-side barbell plates' : 'Per-hand dumbbell setup'}
      onClose={onClose}
      variant="sheet"
    >
      <div className="flex flex-col gap-4">
        {/* Barbell vs Dumbbell Segmented Switch */}
        <div
          role="tablist"
          aria-label="Equipment load mode"
          className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-surface)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'barbell'}
            onClick={() => setMode('barbell')}
            className="min-h-[40px] rounded-lg px-3 text-[12.5px] font-bold transition-colors"
            style={{
              backgroundColor: mode === 'barbell' ? 'var(--bg-surface-alt)' : 'transparent',
              color: mode === 'barbell' ? 'var(--ink-primary)' : 'var(--ink-muted)',
              boxShadow: mode === 'barbell' ? 'var(--shadow-card)' : 'none',
            }}
          >
            Barbell Plates
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'dumbbell'}
            onClick={() => setMode('dumbbell')}
            className="min-h-[40px] rounded-lg px-3 text-[12.5px] font-bold transition-colors"
            style={{
              backgroundColor: mode === 'dumbbell' ? 'var(--bg-surface-alt)' : 'transparent',
              color: mode === 'dumbbell' ? 'var(--ink-primary)' : 'var(--ink-muted)',
              boxShadow: mode === 'dumbbell' ? 'var(--shadow-card)' : 'none',
            }}
          >
            Dumbbells
          </button>
        </div>

        {mode === 'barbell' ? (
          <>
            {/* Visual SVG Barbell Sleeve Diagram */}
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 py-4">
              <svg
                viewBox="0 0 320 112"
                className="h-[112px] w-full max-w-[320px]"
                role="img"
                aria-label={`Barbell loaded to ${breakdown.achievableKg} kg: ${breakdown.label}`}
              >
                <rect x="10" y="51" width="76" height="10" rx="3" fill="#9E9A92" />
                <rect x="82" y="42" width="12" height="28" rx="3" fill="#6F6B64" />
                <rect x="94" y="49" width="212" height="14" rx="4" fill="#B8B3AA" />

                {(() => {
                  let xCursor = 98;
                  return visualPlates.map((plateKg, idx) => {
                    const style = getPlateVisualStyle(plateKg);
                    const y = Math.round((112 - style.height) / 2);
                    const rectX = xCursor;
                    xCursor += style.width + 3;
                    return (
                      <g key={`${plateKg}-${idx}`}>
                        <rect
                          x={rectX}
                          y={y}
                          width={style.width}
                          height={style.height}
                          rx="3"
                          fill={style.fill}
                          stroke="#1F1E1C"
                          strokeOpacity="0.18"
                          strokeWidth="1"
                        />
                        <text
                          x={rectX + style.width / 2}
                          y={59}
                          textAnchor="middle"
                          fontSize={plateKg % 1 === 0 ? '8.5' : '7'}
                          fontWeight="700"
                          fill={style.ink}
                        >
                          {plateKg}
                        </text>
                      </g>
                    );
                  });
                })()}

                {visualPlates.length > 0 && (
                  <rect
                    x={Math.min(
                      294,
                      98 +
                        visualPlates.reduce((sum, p) => sum + getPlateVisualStyle(p).width + 3, 0) +
                        2,
                    )}
                    y="43"
                    width="8"
                    height="26"
                    rx="2"
                    fill="#4D4A45"
                  />
                )}
              </svg>

              <div className="flex flex-col items-center text-center">
                <p className="num-tabular font-display text-[17px] font-bold text-[var(--ink-primary)]">
                  {breakdown.achievableKg} kg total -&gt; {perSideLabel}
                  {selectedBarKg > 0 ? ` on ${selectedBarKg} kg bar` : ''}
                </p>
                {breakdown.remainderKg > 0 ? (
                  <p className="mt-0.5 text-[12px] font-semibold text-[var(--state-warning-ink)]">
                    Target {targetKg} kg is {breakdown.remainderKg} kg above closest loadable plate set.
                  </p>
                ) : (
                  <p className="mt-0.5 text-[12px] font-semibold text-[var(--ink-muted)]">
                    {breakdown.label}
                  </p>
                )}
              </div>
            </div>

            {/* Bar Weight Selector */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
                Bar Weight
              </span>
              <div className="flex flex-wrap gap-1.5">
                {BAR_PRESETS.map((preset) => {
                  const active = selectedBarKg === preset.kg;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setSelectedBarKg(preset.kg)}
                      className="min-h-[38px] rounded-lg border px-3 text-[12px] font-bold transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-surface-alt)',
                        borderColor: active ? 'var(--brand-primary)' : 'var(--border-subtle)',
                        color: active ? 'var(--brand-primary-ink)' : 'var(--ink-primary)',
                      }}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Visual Dumbbell Diagram */}
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 py-4">
              <svg
                viewBox="0 0 280 96"
                className="h-[92px] w-full max-w-[260px]"
                role="img"
                aria-label={`Dumbbell set at ${targetKg} kg per hand, ${pairTotalKg} kg pair total`}
              >
                {/* Left Bell */}
                <rect x="34" y="20" width="24" height="56" rx="6" fill="#4A4640" />
                <rect x="60" y="14" width="22" height="68" rx="6" fill="#9A6408" />
                {/* Knurled Handle */}
                <rect x="82" y="41" width="116" height="14" rx="4" fill="#9E9A92" />
                {/* Right Bell */}
                <rect x="198" y="14" width="22" height="68" rx="6" fill="#9A6408" />
                <rect x="222" y="20" width="24" height="56" rx="6" fill="#4A4640" />
                <text
                  x="140"
                  y="51"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="800"
                  fill="#1B1917"
                >
                  {targetKg} kg
                </text>
              </svg>

              <div className="flex flex-col items-center text-center">
                <p className="num-tabular font-display text-[17px] font-bold text-[var(--ink-primary)]">
                  {targetKg} kg per hand · {pairTotalKg} kg pair
                </p>
                <p className="mt-0.5 text-[12px] font-semibold text-[var(--ink-muted)]">
                  {dumbbellStyle === 'fixed'
                    ? 'Grab matching fixed rack dumbbells.'
                    : dbPlatesLabel}
                </p>
              </div>
            </div>

            {/* Fixed Rack vs Adjustable Toggle */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
                Dumbbell Type
              </span>
              <div className="flex gap-1.5">
                {(['fixed', 'adjustable'] as const).map((style) => {
                  const active = dumbbellStyle === style;
                  return (
                    <button
                      key={style}
                      type="button"
                      onClick={() => setDumbbellStyle(style)}
                      className="min-h-[34px] rounded-lg border px-3 text-[11.5px] font-bold capitalize transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-surface-alt)',
                        borderColor: active ? 'var(--brand-primary)' : 'var(--border-subtle)',
                        color: active ? 'var(--brand-primary-ink)' : 'var(--ink-primary)',
                      }}
                    >
                      {style === 'fixed' ? 'Fixed Rack' : 'Adjustable'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Rack Presets */}
            <div className="grid grid-cols-4 gap-1.5">
              {DUMBBELL_RACK_KG.map((kg) => {
                const active = targetKg === kg;
                return (
                  <button
                    key={kg}
                    type="button"
                    onClick={() => setTargetKg(kg)}
                    className="num-tabular min-h-[38px] rounded-lg border text-[12px] font-bold transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-surface-alt)',
                      borderColor: active ? 'var(--brand-primary)' : 'var(--border-subtle)',
                      color: active ? 'var(--brand-primary-ink)' : 'var(--ink-primary)',
                    }}
                  >
                    {kg} kg
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* Target Load Input + Quick Steppers */}
        <div className="flex flex-col gap-2">
          <span className="text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
            {mode === 'barbell' ? 'Target Total Load (kg)' : 'Weight Per Dumbbell (kg)'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Decrease weight by 2.5 kg"
              onClick={() => adjustWeight(-2.5)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--ink-primary)]"
            >
              <Minus size={16} />
            </button>
            <input
              type="text"
              inputMode="decimal"
              aria-label={mode === 'barbell' ? 'Target barbell weight in kg' : 'Dumbbell weight per hand in kg'}
              value={String(targetKg)}
              onChange={(e) => handleDirectInput(e.target.value)}
              className="num-tabular h-11 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 text-center font-display text-[18px] font-bold text-[var(--ink-primary)]"
            />
            <button
              type="button"
              aria-label="Increase weight by 2.5 kg"
              onClick={() => adjustWeight(2.5)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--ink-primary)]"
            >
              <Plus size={16} />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {QUICK_STEPS.map((step) => (
              <button
                key={step}
                type="button"
                onClick={() => adjustWeight(step)}
                className="num-tabular min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[12px] font-bold text-[var(--ink-primary)]"
              >
                {step > 0 ? `+${step}` : String(step)} kg
              </button>
            ))}
          </div>
        </div>

        {/* Apply CTA */}
        {onApplyKg && (
          <button
            type="button"
            onClick={handleApply}
            className="larch-flow-btn flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full text-[14px] font-bold"
            style={{
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--brand-primary-ink)',
            }}
          >
            <Check size={17} />
            <span>
              Apply{' '}
              {mode === 'barbell'
                ? breakdown.achievableKg > 0
                  ? breakdown.achievableKg
                  : targetKg
                : targetKg}{' '}
              kg to Set
            </span>
          </button>
        )}
      </div>
    </ModalShell>
  );
};
