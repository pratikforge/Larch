import React from 'react';
import { BarChart3, CalendarRange, Compass, Plus, Users } from 'lucide-react';
import type { SupportedLanguageCode, TabId } from '../../contracts/types';
import { getCopy } from '../../lib/i18n';

export interface BottomNavProps {
  activeTab: TabId;
  onSelect: (tab: TabId) => void;
  languageCode?: SupportedLanguageCode;
  embed?: boolean;
}

const NAV_ITEMS: Array<{
  id: TabId;
  copyKey: 'tabYou' | 'tabPlan' | 'tabLog' | 'tabStats' | 'tabClub';
  Icon: React.ComponentType<{ className?: string; size?: number; strokeWidth?: number }>;
  isCenterAction?: boolean;
}> = [
  { id: 'you', copyKey: 'tabYou', Icon: Compass },
  { id: 'plan', copyKey: 'tabPlan', Icon: CalendarRange },
  { id: 'log', copyKey: 'tabLog', Icon: Plus, isCenterAction: true },
  { id: 'stats', copyKey: 'tabStats', Icon: BarChart3 },
  { id: 'club', copyKey: 'tabClub', Icon: Users },
];

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelect,
  languageCode = 'en-IN',
  embed = false,
}) => {
  const copy = getCopy(languageCode);

  return (
    <nav
      role="navigation"
      aria-label="Primary navigation"
      className={
        embed
          ? 'sticky bottom-0 z-30 w-full border-t border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]/95 backdrop-blur-md'
          : 'larch-bottom-nav fixed right-0 bottom-0 left-0 z-30 w-full border-t border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]/95 backdrop-blur-md md:right-auto md:bottom-5 md:left-1/2 md:w-auto md:min-w-[440px] md:-translate-x-1/2 md:rounded-full md:border md:px-3 md:shadow-[0_12px_36px_rgba(24,21,16,0.16)] lg:hidden'
      }
      style={{
        paddingBottom: embed ? '0px' : 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      <div
        role="tablist"
        aria-label="Larch sections"
        className="grid h-[66px] grid-cols-5 items-center px-1.5 md:h-[62px] md:gap-1"
      >
        {NAV_ITEMS.map(({ id, copyKey, Icon, isCenterAction }) => {
          const isActive = activeTab === id;
          const label = copy[copyKey];

          if (isCenterAction) {
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={label}
                onClick={() => onSelect(id)}
                className="group flex min-h-[48px] w-full flex-col items-center justify-center gap-0.5 rounded-2xl"
              >
                <span
                  className="larch-flow-btn flex h-11 w-11 -translate-y-1 items-center justify-center rounded-full shadow-md transition-transform"
                  style={{
                    backgroundColor: isActive ? 'var(--brand-accent)' : 'var(--brand-primary)',
                    color: isActive ? 'var(--brand-accent-ink)' : 'var(--brand-primary-ink)',
                  }}
                >
                  <Icon size={22} strokeWidth={2.6} />
                </span>
                <span
                  className="text-[10.5px] leading-none font-extrabold tracking-[0.01em]"
                  style={{
                    color: isActive ? 'var(--brand-accent)' : 'var(--brand-primary)',
                  }}
                >
                  {label}
                </span>
              </button>
            );
          }

          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={label}
              onClick={() => onSelect(id)}
              className="group flex min-h-[48px] w-full flex-col items-center justify-center gap-1 rounded-2xl transition-colors"
            >
              <span
                className="flex h-7 w-11 items-center justify-center rounded-full transition-colors duration-150"
                style={{
                  backgroundColor: isActive ? 'var(--brand-primary-soft)' : 'transparent',
                  color: isActive ? 'var(--brand-primary)' : 'var(--ink-muted)',
                }}
              >
                <Icon size={20} strokeWidth={isActive ? 2.4 : 1.9} />
              </span>
              <span
                className="truncate max-w-full px-0.5 text-[11px] leading-none font-bold tracking-[0.01em]"
                style={{
                  color: isActive ? 'var(--brand-primary)' : 'var(--ink-muted)',
                }}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
