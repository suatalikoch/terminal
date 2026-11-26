import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface TablePaginationProps {
  totalItems: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export const PAGE_SIZE_OPTIONS = [25, 50, 100, 0] as const;

type PageItem = number | 'ellipsis-left' | 'ellipsis-right';

function getPaginationItems(currentPage: number, totalPages: number): PageItem[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  const leftSibling = Math.max(currentPage - 1, 1);
  const rightSibling = Math.min(currentPage + 1, totalPages);
  const showLeftDots = leftSibling > 3;
  const showRightDots = rightSibling < totalPages - 2;

  if (!showLeftDots && showRightDots) {
    return [1, 2, 3, 4, 5, 'ellipsis-right', totalPages];
  }

  if (showLeftDots && !showRightDots) {
    return [1, 'ellipsis-left', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }

  return [1, 'ellipsis-left', leftSibling, currentPage, rightSibling, 'ellipsis-right', totalPages];
}

export const TablePagination: React.FC<TablePaginationProps> = ({
  totalItems,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange
}) => {
  if (totalItems <= 0) return null;

  const effectiveSize = pageSize === 0 ? Math.max(1, totalItems) : pageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectiveSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * effectiveSize;
  const endIndex = Math.min(startIndex + effectiveSize, totalItems);

  return (
    <div className="p-3.5 border-t border-slate-200 dark:border-[#1e222d] bg-slate-50 dark:bg-[#0d0f14] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-mono">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center space-x-1.5">
          <span className="text-[10px] uppercase text-slate-500 dark:text-zinc-400">Rows:</span>
          <div className="flex space-x-0.5 bg-slate-100 dark:bg-[#141720] border border-slate-200 dark:border-[#242838] rounded-lg p-0.5">
            {PAGE_SIZE_OPTIONS.map((size) => (
              <button
                key={size}
                onClick={() => onPageSizeChange(size)}
                className={`px-2 py-0.5 rounded-md text-[11px] transition cursor-pointer ${
                  pageSize === size
                    ? 'bg-white dark:bg-[#202738] text-sky-700 dark:text-sky-400 font-semibold shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
              >
                {size === 0 ? 'All' : size}
              </button>
            ))}
          </div>
        </div>

        <div className="text-[11px] text-slate-500 dark:text-zinc-400">
          Showing <span className="font-semibold text-slate-900 dark:text-white">{startIndex + 1}</span>
          &ndash;
          <span className="font-semibold text-slate-900 dark:text-white">{endIndex}</span> of{' '}
          <span className="font-semibold text-slate-900 dark:text-white">{totalItems}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1">
        <button
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          disabled={safePage <= 1}
          title="Previous page"
          className="h-7 w-7 flex items-center justify-center rounded-lg bg-white dark:bg-[#141824] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-[#1a1f2b] disabled:opacity-40 disabled:cursor-not-allowed transition active:scale-[0.98] cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        {getPaginationItems(safePage, totalPages).map((item) =>
          typeof item === 'string' ? (
            <span
              key={item}
              className="h-7 min-w-6 px-1 flex items-center justify-center text-[11px] text-slate-400 dark:text-zinc-500 select-none"
            >
              ...
            </span>
          ) : (
            <button
              key={item}
              onClick={() => onPageChange(item)}
              className={`h-7 min-w-7 px-2 rounded-lg text-[11px] font-semibold transition active:scale-[0.98] cursor-pointer border ${
                safePage === item
                  ? 'bg-sky-500 text-white border-sky-500'
                  : 'bg-white dark:bg-[#141824] border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-[#1a1f2b]'
              }`}
            >
              {item}
            </button>
          )
        )}

        <button
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          disabled={safePage >= totalPages}
          title="Next page"
          className="h-7 w-7 flex items-center justify-center rounded-lg bg-white dark:bg-[#141824] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-[#1a1f2b] disabled:opacity-40 disabled:cursor-not-allowed transition active:scale-[0.98] cursor-pointer"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
