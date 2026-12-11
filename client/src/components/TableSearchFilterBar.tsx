import React, { useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { hapticTap } from '../utils/haptics';

interface TableSearchFilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  placeholder?: string;
  /** Render as a compact icon-only pill when idle (useful when many filter options share the row). */
  iconOnlyWhenIdle?: boolean;
  children?: React.ReactNode;
  trailing?: React.ReactNode;
}

/**
 * Single-row Apple-style table toolbar:
 * - Idle: compact Search field + inline filter controls on the same row.
 * - Focused or non-empty: Search expands smoothly across the row while filters collapse away.
 */
export const TableSearchFilterBar: React.FC<TableSearchFilterBarProps> = ({
  search,
  onSearchChange,
  placeholder = 'Search...',
  iconOnlyWhenIdle = false,
  children,
  trailing
}) => {
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const expanded = focused || search.length > 0;
  const compactIcon = iconOnlyWhenIdle && !expanded;

  return (
    <div className="flex flex-nowrap items-center gap-2 w-full sm:flex-1 min-w-0">
      <div
        className={`relative flex items-center transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] min-w-0 ${
          expanded ? 'flex-1' : compactIcon ? 'w-8 h-8 shrink-0' : 'flex-1 min-w-[7rem]'
        }`}
      >
        <Search
          className={`w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 pointer-events-none transition-all duration-200 ${
            compactIcon ? 'left-1/2 -translate-x-1/2' : 'left-2.5'
          }`}
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          aria-label={placeholder}
          value={search}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full text-xs rounded-full md:rounded-lg border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500 transition-colors ${
            compactIcon
              ? 'h-8 p-0 text-transparent placeholder:text-transparent cursor-pointer'
              : `pl-8 ${expanded ? 'pr-7' : 'pr-2.5'} py-1.5 placeholder-slate-400 dark:placeholder-zinc-500`
          }`}
        />
        {expanded && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              hapticTap();
              onSearchChange('');
              setFocused(false);
              inputRef.current?.blur();
            }}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-slate-200/80 dark:bg-white/15 text-slate-600 dark:text-zinc-300 flex items-center justify-center cursor-pointer active:scale-90 transition"
          >
            <X className="w-2.5 h-2.5" />
          </button>
        )}
      </div>

      {children && (
        <div
          aria-hidden={expanded}
          className={`flex items-center gap-2 min-w-0 transition-all duration-200 ease-out origin-right ${
            expanded
              ? 'max-w-0 opacity-0 scale-95 overflow-hidden pointer-events-none !m-0'
              : `${compactIcon ? 'flex-1 sm:flex-initial justify-end' : 'shrink-0'} max-w-[640px] opacity-100 scale-100`
          }`}
        >
          {children}
        </div>
      )}

      {trailing && !expanded && <div className="shrink-0">{trailing}</div>}
    </div>
  );
};
