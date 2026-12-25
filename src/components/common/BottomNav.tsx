import React from 'react';
import { Compass, PlusCircle, Users } from 'lucide-react';
import type { TabId } from '../../contracts/types';

export interface BottomNavProps {
  activeTab: TabId;
  onSelect: (tab: TabId) => void;
}

const NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  Icon: React.ComponentType<{ className?: string; size?: number; strokeWidth?: number }>;
}> = [
  { id: 'you', label: 'You', Icon: Compass },
  { id: 'log', label: 'Log', Icon: PlusCircle },
  { id: 'club', label: 'Club', Icon: Users },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onSelect }) => {
  return (
    <nav
      role="navigation"
      aria-label="Primary navigation"
      className="sticky bottom-0 z-30 w-full border-t border-[var(--border-subtle)] bg-white/92 backdrop-blur-md"
      style={{
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        boxShadow: '0 -4px 20px rgba(26, 25, 24, 0.04)',
      }}
    >
      <div
        role="tablist"
        aria-label="Larch sections"
        className="grid h-[68px] grid-cols-3 items-center px-2"
      >
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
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
                className="flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-150"
                style={{
                  backgroundColor: isActive ? 'var(--brand-primary-soft)' : 'transparent',
                  color: isActive ? 'var(--brand-primary)' : 'var(--ink-muted)',
                }}
              >
                <Icon size={22} strokeWidth={isActive ? 2.4 : 1.9} />
              </span>
              <span
                className="text-[12px] leading-none font-bold tracking-[0.01em]"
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
