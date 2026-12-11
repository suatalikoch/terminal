import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { SegmentedControl, SegmentedOption } from './SegmentedControl';
import { TableSearchFilterBar } from './TableSearchFilterBar';
import { TablePagination } from './TablePagination';
import { useFlipList } from '../utils/appleMotion';

export interface DataTableColumn<T> {
  key: string;
  header: React.ReactNode;
  align?: 'left' | 'right' | 'center';
  sortable?: boolean;
  /** Value extractor for sorting; falls back to (row as any)[key]. */
  sortValue?: (row: T) => string | number | null | undefined;
  render: (row: T, index: number) => React.ReactNode;
  headerClassName?: string;
  cellClassName?: string;
}

export interface DataTableFilterConfig {
  options: ReadonlyArray<SegmentedOption<string>>;
  value: string;
  onChange: (value: string) => void;
}

export interface DataTableProps<T> {
  /** Array of rows to render. */
  data: T[];
  /** Column definitions. */
  columns: ReadonlyArray<DataTableColumn<T>>;
  /** Unique row key extractor (required for stable React keys & FLIP row animations). */
  getRowId: (row: T, index: number) => string;

  /** Optional header bar title, icon, count badge, and right-side slot. */
  title?: string;
  icon?: React.ReactNode;
  showCount?: boolean;
  headerRight?: React.ReactNode;

  /** Feature toggles — enable or disable per table instance. */
  enableSort?: boolean;
  enableRowAnimations?: boolean;
  enableSearch?: boolean;
  enablePagination?: boolean;
  /** 'pages' renders TablePagination; 'loadMore' appends +defaultPageSize rows via a Load More button. */
  paginationMode?: 'pages' | 'loadMore';

  /** Sorting config */
  defaultSortKey?: string | null;
  defaultSortDir?: 'asc' | 'desc';
  /** Optional external sort control (if omitted, DataTable manages sort state internally). */
  sortKey?: string | null;
  sortDir?: 'asc' | 'desc';
  onSortChange?: (key: string | null, dir: 'asc' | 'desc') => void;

  /** Search config */
  searchPlaceholder?: string;
  searchFilter?: (row: T, query: string) => boolean;
  searchValue?: string;
  onSearchChange?: (query: string) => void;

  /** Unified SegmentedControl filter pills in the header bar */
  filterControl?: DataTableFilterConfig;

  /** Pagination config */
  pageSizeStorageKey?: string;
  defaultPageSize?: number;

  /** Row & container interactions */
  onRowClick?: (row: T) => void;
  onRowContextMenu?: (e: React.MouseEvent, row: T) => void;
  onContainerContextMenu?: (e: React.MouseEvent) => void;
  getRowClassName?: (row: T) => string;

  /** Optional mobile card renderer (replaces table on `< sm` when provided). */
  mobileCardRender?: (row: T, index: number) => React.ReactNode;

  emptyMessage?: string;
  className?: string;
  compact?: boolean;
  /** Remove the outer card wrapper on mobile (<768px) while keeping md: desktop card styling. */
  borderlessMobile?: boolean;
}

/**
 * Unified Apple HIG DataTable.
 * Single source of truth for all tables across the terminal, workspaces, and website pages:
 *  - Opt-in search, segmented filters, sorting, WAAPI FLIP row animations, and pagination
 *  - Identical Surface 1 chrome, typography, borders, and hover physics everywhere
 */
export function DataTable<T>({
  data,
  columns,
  getRowId,
  title,
  icon,
  showCount = true,
  headerRight,
  enableSort = true,
  enableRowAnimations = true,
  enableSearch = false,
  enablePagination = false,
  paginationMode = 'pages',
  defaultSortKey = null,
  defaultSortDir = 'desc',
  sortKey: controlledSortKey,
  sortDir: controlledSortDir,
  onSortChange,
  searchPlaceholder = 'Search...',
  searchFilter,
  searchValue: controlledSearch,
  onSearchChange,
  filterControl,
  pageSizeStorageKey,
  defaultPageSize = 25,
  onRowClick,
  onRowContextMenu,
  onContainerContextMenu,
  getRowClassName,
  mobileCardRender,
  emptyMessage = 'No matching records found.',
  className = '',
  compact = false,
  borderlessMobile = false,
}: DataTableProps<T>) {
  const [internalSearch, setInternalSearch] = useState('');
  const [internalSortKey, setInternalSortKey] = useState<string | null>(defaultSortKey);
  const [internalSortDir, setInternalSortDir] = useState<'asc' | 'desc'>(defaultSortDir);
  const [page, setPage] = useState(1);
  const [visibleCount, setVisibleCount] = useState(defaultPageSize || 25);
  const [pageSize, setPageSize] = useState<number>(() => {
    if (pageSizeStorageKey && typeof localStorage !== 'undefined') {
      const saved = Number(localStorage.getItem(pageSizeStorageKey));
      if ([25, 50, 100, 0].includes(saved)) return saved;
    }
    return defaultPageSize;
  });

  const search = controlledSearch !== undefined ? controlledSearch : internalSearch;
  const setSearch = onSearchChange ?? setInternalSearch;

  const sortKey = controlledSortKey !== undefined ? controlledSortKey : internalSortKey;
  const sortDir = controlledSortDir !== undefined ? controlledSortDir : internalSortDir;

  useEffect(() => {
    if (pageSizeStorageKey && typeof localStorage !== 'undefined') {
      localStorage.setItem(pageSizeStorageKey, String(pageSize));
    }
  }, [pageSize, pageSizeStorageKey]);

  useEffect(() => {
    setPage(1);
    setVisibleCount(defaultPageSize || 25);
  }, [search, sortKey, sortDir, pageSize, filterControl?.value, defaultPageSize]);

  const handleSort = (key: string) => {
    let nextKey: string | null = key;
    let nextDir: 'asc' | 'desc' = 'desc';
    if (sortKey !== key) {
      nextKey = key;
      nextDir = 'desc';
    } else if (sortDir === 'desc') {
      nextKey = key;
      nextDir = 'asc';
    } else {
      nextKey = null;
      nextDir = 'desc';
    }

    if (onSortChange) {
      onSortChange(nextKey, nextDir);
    } else {
      setInternalSortKey(nextKey);
      setInternalSortDir(nextDir);
    }
  };

  const processed = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered =
      enableSearch && q
        ? data.filter((row) =>
            searchFilter
              ? searchFilter(row, q)
              : JSON.stringify(row).toLowerCase().includes(q)
          )
        : data;

    if (!enableSort || !sortKey) return filtered;
    const col = columns.find((c) => c.key === sortKey);
    if (!col) return filtered;

    return [...filtered].sort((a, b) => {
      const asc = sortDir === 'asc';
      const valA = col.sortValue ? col.sortValue(a) : (a as Record<string, unknown>)[sortKey];
      const valB = col.sortValue ? col.sortValue(b) : (b as Record<string, unknown>)[sortKey];
      if (typeof valA === 'string' && typeof valB === 'string') {
        return asc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      const numA = Number(valA ?? 0);
      const numB = Number(valB ?? 0);
      return asc ? numA - numB : numB - numA;
    });
  }, [data, enableSearch, search, searchFilter, enableSort, sortKey, sortDir, columns]);

  const totalItems = processed.length;
  const isLoadMore = enablePagination && paginationMode === 'loadMore';
  const stepSize = defaultPageSize || 25;
  const effectiveSize = !enablePagination || pageSize === 0 ? Math.max(1, totalItems) : pageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectiveSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * effectiveSize;
  const visibleRows = isLoadMore
    ? processed.slice(0, visibleCount)
    : enablePagination && pageSize !== 0
      ? processed.slice(startIndex, startIndex + effectiveSize)
      : processed;
  const remainingCount = Math.max(0, totalItems - visibleRows.length);

  const flipKey = enableRowAnimations
    ? `${sortKey ?? 'none'}:${sortDir}:${safePage}:${visibleRows.map((r, i) => getRowId(r, i)).join(',')}`
    : 'disabled';
  const tbodyFlipRef = useFlipList<HTMLTableSectionElement>(flipKey);
  const mobileFlipRef = useFlipList<HTMLDivElement>(flipKey);

  const showHeaderBar = Boolean(title || enableSearch || filterControl || headerRight);
  const padCell = compact ? 'py-2 px-3' : 'py-2.5 px-3.5';

  const alignClass = (align?: 'left' | 'right' | 'center') =>
    align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left';

  return (
    <div
      onContextMenu={onContainerContextMenu}
      className={`${
        borderlessMobile
          ? 'md:rounded-xl md:overflow-hidden md:bg-white md:dark:bg-[#101217] md:border md:border-slate-200 md:dark:border-[#1e222d] md:shadow-xs space-y-3 md:space-y-0'
          : 'rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs'
      } ${className}`}
    >
      {showHeaderBar && (
        <div
          className={
            borderlessMobile
              ? 'px-0.5 md:p-3.5 md:border-b md:border-slate-200 md:dark:border-[#1e222d] md:bg-slate-50 md:dark:bg-[#0d0f14] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 md:gap-3'
              : 'p-3.5 border-b border-slate-200 dark:border-[#1e222d] bg-slate-50 dark:bg-[#0d0f14] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3'
          }
        >
          {title && (
            <div className="flex items-center space-x-2 min-w-0">
              {icon && <span className="shrink-0">{icon}</span>}
              <h2 className="text-xs font-semibold uppercase tracking-wider font-mono text-slate-900 dark:text-white truncate">
                {title}
              </h2>
              {showCount && (
                <span className="text-[0.625rem] font-mono rounded-md px-2 py-0.5 bg-slate-200/70 dark:bg-[#1a1e28] text-slate-700 dark:text-zinc-300 shrink-0">
                  {totalItems}
                </span>
              )}
            </div>
          )}

          {enableSearch ? (
            <TableSearchFilterBar
              search={search}
              onSearchChange={setSearch}
              placeholder={searchPlaceholder}
              trailing={headerRight}
            >
              {filterControl && (
                <SegmentedControl
                  size="xs"
                  scrollable
                  value={filterControl.value}
                  onChange={filterControl.onChange}
                  options={filterControl.options}
                />
              )}
            </TableSearchFilterBar>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {filterControl && (
                <SegmentedControl
                  size="xs"
                  scrollable
                  value={filterControl.value}
                  onChange={filterControl.onChange}
                  options={filterControl.options}
                />
              )}
              {headerRight}
            </div>
          )}
        </div>
      )}

      {/* Optional Mobile Card Layout */}
      {mobileCardRender && (
        <div
          ref={mobileFlipRef}
          className={
            borderlessMobile
              ? 'md:hidden rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] divide-y divide-slate-100 dark:divide-[#1a1d26] overflow-hidden'
              : 'md:hidden divide-y divide-slate-100 dark:divide-[#1a1d26]'
          }
        >
          {visibleRows.length > 0 ? (
            visibleRows.map((row, idx) => {
              const id = getRowId(row, idx);
              return (
                <div key={id} data-flip-id={enableRowAnimations ? id : undefined}>
                  {mobileCardRender(row, idx)}
                </div>
              );
            })
          ) : (
            <div className="py-8 px-4 text-center text-xs font-mono text-slate-400 dark:text-zinc-500">
              {emptyMessage}
            </div>
          )}
        </div>
      )}

      {/* Desktop / Standard Table */}
      <div className={`${mobileCardRender ? 'hidden md:block' : ''} overflow-x-auto`}>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[0.625rem] font-mono uppercase tracking-wider border-b border-slate-200 dark:border-[#1e222d]">
              {columns.map((col) => {
                const canSort = enableSort && col.sortable !== false && (col.sortable || col.sortValue);
                const isSorted = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    onClick={canSort ? () => handleSort(col.key) : undefined}
                    className={`${padCell} font-semibold ${alignClass(col.align)} ${
                      canSort ? 'cursor-pointer hover:text-slate-900 dark:hover:text-white select-none' : ''
                    } ${col.headerClassName ?? ''}`}
                  >
                    <div
                      className={`inline-flex items-center space-x-1 ${
                        col.align === 'right' ? 'justify-end' : col.align === 'center' ? 'justify-center' : ''
                      }`}
                    >
                      <span>{col.header}</span>
                      {canSort && (
                        isSorted ? (
                          sortDir === 'desc' ? (
                            <ArrowDown className="w-3 h-3 text-sky-500 shrink-0" />
                          ) : (
                            <ArrowUp className="w-3 h-3 text-sky-500 shrink-0" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-slate-400 dark:text-zinc-600 shrink-0" />
                        )
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody
            ref={tbodyFlipRef}
            className="divide-y divide-slate-100 dark:divide-[#1a1d26] text-xs font-mono"
          >
            {visibleRows.length > 0 ? (
              visibleRows.map((row, idx) => {
                const id = getRowId(row, idx);
                return (
                  <tr
                    key={id}
                    data-flip-id={enableRowAnimations ? id : undefined}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onContextMenu={onRowContextMenu ? (e) => onRowContextMenu(e, row) : undefined}
                    className={`hover:bg-slate-50 dark:hover:bg-[#141720] transition-colors ${
                      onRowClick ? 'cursor-pointer' : ''
                    } ${getRowClassName ? getRowClassName(row) : ''}`}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`${padCell} ${alignClass(col.align)} ${col.cellClassName ?? ''}`}
                      >
                        {col.render(row, idx)}
                      </td>
                    ))}
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={columns.length} className="py-8 px-4 text-center text-xs font-mono text-slate-400 dark:text-zinc-500">
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {enablePagination && totalItems > 0 && (
        isLoadMore ? (
          remainingCount > 0 && (
            <div className="pt-1 md:p-3.5 md:border-t md:border-slate-200 md:dark:border-[#1e222d] flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + stepSize)}
                className="w-full md:w-auto px-5 py-2.5 md:py-2 rounded-2xl md:rounded-xl bg-white dark:bg-[#101217] md:bg-slate-100 md:dark:bg-[#161922] hover:bg-slate-50 dark:hover:bg-[#1a1f2b] border border-slate-200/80 dark:border-[#1e222d] text-xs font-mono font-semibold text-slate-700 dark:text-zinc-200 transition active:scale-[0.98] cursor-pointer"
              >
                Load More ({remainingCount} remaining)
              </button>
            </div>
          )
        ) : (
          <TablePagination
            page={safePage}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        )
      )}
    </div>
  );
}
