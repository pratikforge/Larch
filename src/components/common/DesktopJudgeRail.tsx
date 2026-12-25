import React, { useEffect, useMemo, useState } from 'react';
import type { SarvamTelemetryEvent, SupportedLanguageCode } from '../../contracts/types';
import { getLanguageOption } from '../../lib/i18n';
import { SARVAM_PRODUCT_CATALOG, subscribeSarvamTelemetry } from '../../lib/sarvamTelemetry';
import { LarchLogo } from './LarchLogo';

export interface DesktopJudgeRailProps {
  activeLanguage: SupportedLanguageCode;
  activeThemeLabel: string;
  checkpointCount: number;
}

export const DesktopJudgeRail: React.FC<DesktopJudgeRailProps> = ({
  activeLanguage,
  activeThemeLabel,
  checkpointCount,
}) => {
  const [events, setEvents] = useState<readonly SarvamTelemetryEvent[]>([]);

  useEffect(() => {
    return subscribeSarvamTelemetry((nextEvents) => {
      setEvents(nextEvents);
    });
  }, []);

  const latestByProduct = useMemo(() => {
    const map = new Map<string, SarvamTelemetryEvent>();
    for (const ev of events) {
      if (!map.has(ev.product)) {
        map.set(ev.product, ev);
      }
    }
    return map;
  }, [events]);

  const recentCalls = useMemo(() => events.slice(0, 4), [events]);
  const langOption = getLanguageOption(activeLanguage);

  return (
    <aside
      aria-label="Live Sarvam Stack"
      className="larch-desktop-rail text-[var(--ink-primary)]"
    >
      {/* Header */}
      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <LarchLogo size={24} showWordmark={true} />
          </div>
          <span className="num-tabular rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-2.5 py-1 text-[11px] font-bold text-[var(--brand-primary)]">
            11 / 11 Products
          </span>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.07em] text-[var(--ink-muted)]">
            Live Sarvam Stack
          </p>
          <p className="num-tabular text-[11px] font-semibold text-[var(--ink-muted)]">
            {checkpointCount} checkpoints
          </p>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-semibold text-[var(--ink-primary)]">
          <span>{langOption.nativeLabel}</span>
          <span aria-hidden="true" className="text-[var(--ink-muted)]">
            ·
          </span>
          <span className="text-[var(--ink-muted)]">{activeThemeLabel}</span>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-5 py-3.5">
        {/* 11-Product Grid */}
        <div className="divide-y divide-[var(--border-subtle)] rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3">
          {SARVAM_PRODUCT_CATALOG.map((item) => {
            const latest = latestByProduct.get(item.key);
            const stateLabel = !latest
              ? 'READY'
              : latest.cached
                ? 'CACHED'
                : latest.fallbackUsed
                  ? 'OFFLINE'
                  : 'LIVE';

            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-2 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate font-display text-[12.5px] leading-tight font-bold text-[var(--ink-primary)]">
                    {item.label}
                  </p>
                  <p className="truncate text-[11px] leading-tight font-medium text-[var(--ink-muted)]">
                    {item.shortRole}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {latest ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: 'var(--brand-primary)' }}
                      />
                      <span className="num-tabular text-[11px] font-bold text-[var(--ink-primary)]">
                        {latest.latencyMs}ms
                      </span>
                      <span className="text-[10px] font-extrabold tracking-[0.04em] text-[var(--brand-primary)]">
                        {stateLabel}
                      </span>
                    </>
                  ) : (
                    <span className="text-[10px] font-bold tracking-[0.05em] text-[var(--ink-muted)]">
                      READY
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Recent Calls Mini-Log */}
        <div className="mt-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.07em] text-[var(--ink-muted)]">
              Recent Calls
            </h2>
            <span className="num-tabular text-[11px] font-semibold text-[var(--ink-muted)]">
              {events.length} total
            </span>
          </div>

          {recentCalls.length === 0 ? (
            <p className="mt-2 rounded-[14px] border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-[11.5px] leading-snug font-medium text-[var(--ink-muted)]">
              Trigger any voice, translate, readiness, wrap, or Cowork action to inspect live latency.
            </p>
          ) : (
            <ul className="mt-2 flex flex-col gap-1.5">
              {recentCalls.map((ev) => (
                <li
                  key={ev.id}
                  className="flex items-center justify-between gap-2 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5"
                >
                  <span className="truncate font-mono text-[11px] font-medium text-[var(--ink-primary)]">
                    {ev.route}
                  </span>
                  <span className="num-tabular shrink-0 text-[11px] font-semibold text-[var(--ink-muted)]">
                    {ev.latencyMs}ms · {ev.languageCode ?? activeLanguage}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Footer Hairline */}
      <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-3">
        <p className="text-center text-[11px] font-semibold tracking-[0.01em] text-[var(--ink-muted)]">
          $0 Cloud Media · On-Device Vault · WCAG AA Daylight
        </p>
      </div>
    </aside>
  );
};
