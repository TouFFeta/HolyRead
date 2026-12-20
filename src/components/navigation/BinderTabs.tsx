import React from 'react';
import { TryhardCorners } from '../decor/TryhardDecor';

export interface BinderTabItem<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  count?: number;
}

interface BinderTabsProps<T extends string> {
  tabs: Array<BinderTabItem<T>>;
  activeTab: T;
  onChange: (id: T) => void;
  ariaLabel?: string;
}

export function BinderTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  ariaLabel = 'Onglets de section',
}: BinderTabsProps<T>) {
  return (
    <div className="hr-sketch-zone relative z-10 border-b border-[var(--hr-border)] bg-[var(--hr-surface-subtle)]/75 px-4 pt-3 sm:px-8">
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="mx-auto flex max-w-6xl flex-wrap items-end gap-1.5"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(tab.id)}
              className={`relative -mb-[1px] inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-t-xl border px-4 py-2 text-xs sm:text-sm font-bold transition-all duration-140 focus-visible:outline-2 focus-visible:outline-[var(--hr-accent)] ${
                isActive
                  ? 'hr-tab-active border-[var(--hr-border)] border-b-[var(--hr-bg)] bg-[var(--hr-bg)] text-[var(--hr-text)] shadow-[0_-2px_8px_rgba(31,35,46,0.05)] z-10'
                  : 'border-[var(--hr-border-soft)] border-b-[var(--hr-border)] bg-[var(--hr-surface)]/70 text-[var(--hr-text-muted)] hover:bg-[var(--hr-surface)] hover:text-[var(--hr-text)]'
              }`}
            >
              {isActive && <TryhardCorners insetClass="inset-0.5" />}
              {tab.icon && (
                <span className={isActive ? 'hr-tab-active-icon hr-accent-text' : ''} aria-hidden="true">
                  {tab.icon}
                </span>
              )}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className="hr-stamp text-[10px]">{tab.count}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
