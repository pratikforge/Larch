import React, { useMemo, useState } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import { calculateBarbellPlates } from '../../lib/proLifter';
import { ModalShell } from '../common/ModalShell';

export interface PlateCalculatorSheetProps {
  initialKg: number;
  barWeightKg?: number;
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

const QUICK_STEPS = [-5, -2.5, 2.5, 5] as const;

function getPlateVisualStyle(plateKg: number): {
  height: number;
  width: number;
  fill: string;
  ink: string;
} {
  if (plateKg >= 25) {
    return { height: 86, width: 18, fill: '#B85D43', ink: '#FFFFFF' }; // Terracotta
  }
  if (plateKg >= 20) {
    return { height: 82, width: 17, fill: '#2F5D50', ink: '#FFFFFF' }; // Daylight pine
  }
  if (plateKg >= 15) {
    return { height: 74, width: 16, fill: '#B68D40', ink: '#FFFFFF' }; // Warm ochre
  }
  if (plateKg >= 10) {
    return { height: 66, width: 15, fill: '#4A6274', ink: '#FFFFFF' }; // Calm slate
  }
  if (plateKg >= 5) {
    return { height: 54, width: 14, fill: '#7C776E', ink: '#FFFFFF' }; // Warm stone
  }
  if (plateKg >= 2.5) {
    return { height: 44, width: 13, fill: '#A39E93', ink: '#1F1E1C' }; // Light stone
  }
  return { height: 36, width: 12, fill: '#C8C2B8', ink: '#1F1E1C' }; // Pale stone
}

export const PlateCalculatorSheet: React.FC<PlateCalculatorSheetProps> = ({
  initialKg,
  barWeightKg = 20,
  availablePlatesKg = [25, 20, 15, 10, 5, 2.5, 1.25],
  onApplyKg,
  onClose,
}) => {
  const [targetKg, setTargetKg] = useState<number>(
    Number.isFinite(initialKg) && initialKg > 0 ? initialKg : 60,
  );
  const [selectedBarKg, setSelectedBarKg] = useState<number>(barWeightKg);

  const breakdown = useMemo(
    () => calculateBarbellPlates(targetKg, selectedBarKg, availablePlatesKg),
    [targetKg, selectedBarKg, availablePlatesKg],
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
    const applied = breakdown.achievableKg > 0 ? breakdown.achievableKg : targetKg;
    onApplyKg?.(applied);
    onClose();
  };

  // Build SVG sleeve plate layout (capped visually at 8 plates per side for clean geometry)
  const visualPlates = breakdown.perSide.slice(0, 8);
  const perSideLabel =
    breakdown.perSide.length > 0 ? `${breakdown.perSide.join(' + ')} kg per side` : 'No plates';

  return (
    <ModalShell
      title="Plate Calculator"
      subtitle="Exact per-side barbell loading"
      onClose={onClose}
      variant="sheet"
    >
      <div className="flex flex-col gap-4">
        {/* Visual SVG Barbell Sleeve Diagram */}
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3 py-4">
          <svg
            viewBox="0 0 320 112"
            className="h-[112px] w-full max-w-[320px]"
            role="img"
            aria-label={`Barbell loaded to ${breakdown.achievableKg} kg: ${breakdown.label}`}
          >
            {/* Center Shaft */}
            <rect x="10" y="51" width="76" height="10" rx="3" fill="#9E9A92" />
            {/* Collar */}
            <rect x="82" y="42" width="12" height="28" rx="3" fill="#6F6B64" />
            {/* Loading Sleeve */}
            <rect x="94" y="49" width="212" height="14" rx="4" fill="#B8B3AA" />

            {/* Plates on Sleeve */}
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

            {/* End Clip */}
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

          {/* Exact Tabular Readout */}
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

        {/* Bar Weight Selector Pills */}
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
                  className="min-h-[38px] rounded-full border px-3 text-[12px] font-bold transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-surface-alt)',
                    borderColor: active ? 'var(--brand-primary)' : 'var(--border-subtle)',
                    color: active ? '#FFFFFF' : 'var(--ink-primary)',
                  }}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Target Load Input + Quick Steppers */}
        <div className="flex flex-col gap-2">
          <span className="text-[11px] font-bold tracking-wide text-[var(--ink-muted)] uppercase">
            Target Total Load (kg)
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
              aria-label="Target barbell weight in kg"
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
            <span>Apply {breakdown.achievableKg > 0 ? breakdown.achievableKg : targetKg} kg to Set</span>
          </button>
        )}
      </div>
    </ModalShell>
  );
};
