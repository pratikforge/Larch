import React from 'react';
import {
  ArrowLeft,
  BarChart3,
  CalendarRange,
  Compass,
  Cpu,
  PanelLeft,
  PanelLeftClose,
  Plus,
  Users,
} from 'lucide-react';
import type { SupportedLanguageCode, TabId } from '../../contracts/types';
import { getCopy } from '../../lib/i18n';
import { LarchLogo } from '../common/LarchLogo';
import { ThemeToggle } from './ThemeToggle';

export type SidebarMode = 'expanded' | 'collapsed' | 'hidden';

export interface RetractableSidebarProps {
  mode: SidebarMode;
  onChangeMode: (next: SidebarMode) => void;
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenSarvamStack: () => void;
  languageCode?: SupportedLanguageCode;
  userName?: string;
}

const SIDEBAR_ITEMS: Array<{
  id: TabId;
  copyKey: 'tabYou' | 'tabPlan' | 'tabLog' | 'tabStats' | 'tabClub';
  Icon: React.ComponentType<{ className?: string; size?: number; strokeWidth?: number }>;
}> = [
  { id: 'you', copyKey: 'tabYou', Icon: Compass },
  { id: 'plan', copyKey: 'tabPlan', Icon: CalendarRange },
  { id: 'log', copyKey: 'tabLog', Icon: Plus },
  { id: 'stats', copyKey: 'tabStats', Icon: BarChart3 },
  { id: 'club', copyKey: 'tabClub', Icon: Users },
];

export const RetractableSidebar: React.FC<RetractableSidebarProps> = ({
  mode,
  onChangeMode,
  activeTab,
  onSelectTab,
  onOpenSarvamStack,
  languageCode = 'en-IN',
  userName,
}) => {
  const copy = getCopy(languageCode);

  const cycleMode = () => {
    if (mode === 'expanded') onChangeMode('collapsed');
    else if (mode === 'collapsed') onChangeMode('hidden');
    else onChangeMode('expanded');
  };

  return (
    <>
      {mode === 'hidden' && (
        <button
          type="button"
          onClick={() => onChangeMode('expanded')}
          aria-label="Show workspace sidebar"
          className="fixed top-4 left-4 z-40 hidden min-h-[40px] items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-3.5 text-[12.5px] font-bold text-[var(--ink-primary)] shadow-[var(--shadow-card)] backdrop-blur-md lg:inline-flex cursor-pointer"
        >
          <PanelLeft size={16} className="text-[var(--brand-primary)]" />
          <span>Sidebar</span>
        </button>
      )}

      <aside
        aria-label="Workspace sidebar"
        className="fc-rs-aside hidden lg:flex"
      >
        {/* Header + 3-state mode switcher */}
        <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] px-3.5">
          <a
            href="/"
            aria-label="Back to Larch homepage"
            className="inline-flex min-w-0 items-center gap-2 overflow-hidden"
          >
            <LarchLogo size={32} showWordmark={mode === 'expanded'} />
          </a>

          <button
            type="button"
            onClick={cycleMode}
            title={
              mode === 'expanded'
                ? 'Collapse to icon rail'
                : mode === 'collapsed'
                  ? 'Hide sidebar'
                  : 'Expand sidebar'
            }
            aria-label={
              mode === 'expanded'
                ? 'Collapse sidebar to icon rail'
                : 'Hide workspace sidebar'
            }
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <PanelLeftClose size={16} />
          </button>
        </div>

        {/* Navigation Links (semantic page nav, keeping BottomNav unique for tablist tests) */}
        <nav aria-label="Workspace navigation" className="flex flex-1 flex-col gap-1.5 p-3">
          {SIDEBAR_ITEMS.map(({ id, copyKey, Icon }) => {
            const active = activeTab === id;
            const label = copy[copyKey];
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                aria-label={label}
                title={mode === 'collapsed' ? label : undefined}
                onClick={() => onSelectTab(id)}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-[13.5px] font-bold transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--brand-primary)' : 'transparent',
                  color: active ? 'var(--brand-primary-ink)' : 'var(--ink-primary)',
                  justifyContent: mode === 'collapsed' ? 'center' : 'flex-start',
                }}
              >
                <Icon size={18} strokeWidth={active ? 2.4 : 2} />
                <span className="fc-rs-label truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Utility Actions */}
        <div className="flex flex-col gap-2 border-t border-[var(--border-subtle)] p-3">
          <div className={mode === 'collapsed' ? 'flex justify-center' : 'flex justify-start'}>
            <ThemeToggle compact={mode === 'collapsed'} />
          </div>

          <button
            type="button"
            onClick={onOpenSarvamStack}
            aria-label="Open Sarvam Stack live telemetry"
            title="Sarvam Stack (11/11)"
            className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl bg-[var(--brand-primary-soft)] px-3 text-[12.5px] font-bold text-[var(--brand-primary)] transition-opacity hover:opacity-90 cursor-pointer"
            style={{
              justifyContent: mode === 'collapsed' ? 'center' : 'flex-start',
            }}
          >
            <Cpu size={16} strokeWidth={2.3} />
            <span className="fc-rs-label truncate">Sarvam Stack (11/11)</span>
          </button>

          <a
            href="/"
            title="Larch Home"
            className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[12.5px] font-bold text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
            style={{
              justifyContent: mode === 'collapsed' ? 'center' : 'flex-start',
            }}
          >
            <ArrowLeft size={15} strokeWidth={2.3} />
            <span className="fc-rs-label truncate">
              {userName ? `Home · ${userName}` : 'Larch Home'}
            </span>
          </a>
        </div>
      </aside>
    </>
  );
};
