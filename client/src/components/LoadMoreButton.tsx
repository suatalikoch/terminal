import React, { useCallback, useEffect, useState } from 'react';

export const LOAD_MORE_STEP = 25;

/**
 * Incremental "Load More" row windowing.
 * Resets back to the first page whenever any value in `resetDeps` changes (search, filters, sort...).
 */
export function useLoadMore<T>(items: ReadonlyArray<T>, resetDeps: ReadonlyArray<unknown> = [], step = LOAD_MORE_STEP) {
  const [visibleCount, setVisibleCount] = useState(step);

  useEffect(() => {
    setVisibleCount(step);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, ...resetDeps]);

  const visible = items.slice(0, visibleCount);
  const remaining = Math.max(0, items.length - visible.length);
  const loadMore = useCallback(() => setVisibleCount((c) => c + step), [step]);
  const reset = useCallback(() => setVisibleCount(step), [step]);

  return { visible, remaining, visibleCount, loadMore, reset, isExpanded: visibleCount > step };
}

interface LoadMoreButtonProps {
  remaining: number;
  onLoadMore: () => void;
  /** Adds the desktop card footer divider (use inside md: card containers). */
  withDivider?: boolean;
  className?: string;
}

/** Unified Apple-style Load More footer used by every list & table. Renders nothing when no rows remain. */
export const LoadMoreButton: React.FC<LoadMoreButtonProps> = ({ remaining, onLoadMore, withDivider = true, className = '' }) => {
  if (remaining <= 0) return null;
  return (
    <div
      className={`pt-1 flex justify-center ${
        withDivider ? 'md:p-3.5 md:border-t md:border-slate-200 md:dark:border-[#1e222d]' : ''
      } ${className}`}
    >
      <button
        type="button"
        onClick={onLoadMore}
        className="w-full md:w-auto px-5 py-2.5 md:py-2 rounded-2xl md:rounded-xl bg-white dark:bg-[#101217] md:bg-slate-100 md:dark:bg-[#161922] hover:bg-slate-50 dark:hover:bg-[#1a1f2b] border border-slate-200/80 dark:border-[#1e222d] text-xs font-mono font-semibold text-slate-700 dark:text-zinc-200 transition active:scale-[0.98] cursor-pointer"
      >
        Load More ({remaining} remaining)
      </button>
    </div>
  );
};
