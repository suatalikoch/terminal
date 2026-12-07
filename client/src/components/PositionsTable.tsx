import React, { useState, useMemo, useEffect } from 'react';
import { Search, ArrowUpDown, ArrowUp, ArrowDown, Copy, RotateCcw } from 'lucide-react';
import { EnrichedPosition } from '../types';
import { HoldingLogo } from './HoldingLogo';
import { TablePagination } from './TablePagination';
import { useContextMenu } from '../context/ContextMenuContext';
import { hapticTap } from '../utils/haptics';

interface PositionsTableProps {
  positions: EnrichedPosition[];
  currency: string;
  onSelectStock?: (ticker: string) => void;
}

type SortKey = 'name' | 'value' | 'invested' | 'ppl' | 'returnPercent' | 'weight' | 'estimatedDividendYield' | 'projectedAnnualDividend';
type FilterClass = 'ALL' | 'ETF' | 'Stock';

export const PositionsTable: React.FC<PositionsTableProps> = React.memo(({ positions, currency, onSelectStock }) => {
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState<FilterClass>('ALL');
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(() => {
    const saved = Number(localStorage.getItem('p212_positions_page_size'));
    return [25, 50, 100, 0].includes(saved) ? saved : 25;
  });

  useEffect(() => {
    localStorage.setItem('p212_positions_page_size', String(pageSize));
  }, [pageSize]);

  useEffect(() => {
    setPage(1);
  }, [search, filterClass, sortKey, sortDir, pageSize]);

  const curr = currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency === 'GBP' ? '£' : `${currency} `;
  const fmt = (n: number) => `${curr}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const { openContextMenu } = useContextMenu();

  const filtered = useMemo(() => {
    const base = positions
      .filter((p) => (filterClass === 'ALL' ? true : p.assetClass === filterClass))
      .filter((p) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return p.name.toLowerCase().includes(q) || p.ticker.toLowerCase().includes(q) || p.sector.toLowerCase().includes(q);
      });

    if (!sortKey) return base;

    return [...base].sort((a, b) => {
      const asc = sortDir === 'asc';
      if (sortKey === 'projectedAnnualDividend') {
        const aAmt = a.underlyingAnnualDividend ?? a.projectedAnnualDividend;
        const bAmt = b.underlyingAnnualDividend ?? b.projectedAnnualDividend;
        return asc ? aAmt - bAmt : bAmt - aAmt;
      }
      const valA = a[sortKey];
      const valB = b[sortKey];
      if (typeof valA === 'string' && typeof valB === 'string') {
        return asc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return asc ? Number(valA) - Number(valB) : Number(valB) - Number(valA);
    });
  }, [positions, filterClass, search, sortKey, sortDir]);

  const totalItems = filtered.length;
  const effectiveSize = pageSize === 0 ? Math.max(1, totalItems) : pageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectiveSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * effectiveSize;
  const paginated = pageSize === 0 ? filtered : filtered.slice(startIndex, startIndex + effectiveSize);

  const handleSort = (key: SortKey) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir('desc');
    } else if (sortDir === 'desc') {
      setSortDir('asc');
    } else {
      setSortKey(null);
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="w-3 h-3 text-slate-400 dark:text-zinc-600" />;
    return sortDir === 'desc' ? (
      <ArrowDown className="w-3 h-3 text-sky-500" />
    ) : (
      <ArrowUp className="w-3 h-3 text-sky-500" />
    );
  };

  return (
    <div
      onContextMenu={(e) =>
        openContextMenu(e, 'Positions Table', [
          { id: 'clear-sort', label: 'Clear Sort Order', icon: <ArrowUpDown className="w-3.5 h-3.5" />, disabled: sortKey === null, onClick: () => setSortKey(null) },
          { id: 'clear-filters', label: 'Reset Filters', icon: <RotateCcw className="w-3.5 h-3.5" />, disabled: !search && filterClass === 'ALL', onClick: () => { setSearch(''); setFilterClass('ALL'); } },
          { id: 'reset-page', label: 'Show 25 Per Page', icon: <RotateCcw className="w-3.5 h-3.5" />, disabled: pageSize === 25, onClick: () => setPageSize(25) }
        ])
      }
      className="rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs"
    >
      {/* Unified Header Control Bar */}
      <div className="p-3.5 border-b border-slate-200 dark:border-[#1e222d] bg-slate-50 dark:bg-[#0d0f14] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider font-mono text-slate-900 dark:text-white">
            Open Positions
          </h2>
          <span className="text-[10px] font-mono rounded-md px-2 py-0.5 bg-slate-200/70 dark:bg-[#1a1e28] text-slate-700 dark:text-zinc-300">
            {filtered.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-auto">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticker or sector..."
              className="w-full sm:w-48 pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition"
            />
          </div>

          <div className="flex space-x-1 bg-slate-100 dark:bg-[#141720] border border-slate-200 dark:border-[#242838] rounded-lg p-0.5">
            {(['ALL', 'ETF', 'Stock'] as FilterClass[]).map((cls) => (
              <button
                key={cls}
                onClick={() => setFilterClass(cls)}
                className={`px-2.5 py-1 rounded-md text-[11px] transition cursor-pointer ${
                  filterClass === cls
                    ? 'bg-white dark:bg-[#202738] text-sky-700 dark:text-sky-400 font-semibold shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
              >
                {cls === 'ALL' ? 'All' : `${cls}s`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Mobile Card List */}
      <div className="md:hidden divide-y divide-slate-100 dark:divide-[#1a1d26]">
        {paginated.map((pos) => {
          const gain = pos.ppl >= 0;
          return (
            <div
              key={pos.ticker}
              onClick={() => {
                hapticTap();
                onSelectStock?.(pos.ticker);
              }}
              className="p-3.5 flex items-center justify-between gap-3 transition active:scale-[0.99] active:bg-slate-100/80 dark:active:bg-[#141720] cursor-pointer"
            >
              <div className="flex items-center space-x-2.5 min-w-0">
                <HoldingLogo ticker={pos.ticker} logoUrl={pos.logoUrl} name={pos.name} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{pos.name}</div>
                  <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 flex items-center space-x-1.5 mt-0.5">
                    <span>{pos.ticker}</span>
                    <span>&bull;</span>
                    <span>{pos.weight}%</span>
                  </div>
                </div>
              </div>
              <div className="text-right font-mono shrink-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white privacy-mask">{fmt(pos.value)}</div>
                <div className={`text-[11px] font-semibold privacy-mask ${gain ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {gain ? '+' : ''}{fmt(pos.ppl)} ({gain ? '+' : ''}{pos.returnPercent}%)
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[10px] font-mono uppercase tracking-wider border-b border-slate-200 dark:border-[#1e222d]">
              <th onClick={() => handleSort('name')} className="py-2.5 px-3.5 cursor-pointer hover:text-slate-900 dark:hover:text-white">
                <div className="flex items-center space-x-1">
                  <span>Instrument</span>
                  {renderSortIcon('name')}
                </div>
              </th>
              <th className="py-2.5 px-3.5 text-right">Shares</th>
              <th onClick={() => handleSort('invested')} className="py-2.5 px-3.5 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                <div className="flex items-center justify-end space-x-1">
                  <span>Invested</span>
                  {renderSortIcon('invested')}
                </div>
              </th>
              <th onClick={() => handleSort('value')} className="py-2.5 px-3.5 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                <div className="flex items-center justify-end space-x-1">
                  <span>Value</span>
                  {renderSortIcon('value')}
                </div>
              </th>
              <th onClick={() => handleSort('ppl')} className="py-2.5 px-3.5 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                <div className="flex items-center justify-end space-x-1">
                  <span>P&L</span>
                  {renderSortIcon('ppl')}
                </div>
              </th>
              <th onClick={() => handleSort('returnPercent')} className="py-2.5 px-3.5 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                <div className="flex items-center justify-end space-x-1">
                  <span>Return</span>
                  {renderSortIcon('returnPercent')}
                </div>
              </th>
              <th onClick={() => handleSort('weight')} className="py-2.5 px-3.5 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                <div className="flex items-center justify-end space-x-1">
                  <span>Weight</span>
                  {renderSortIcon('weight')}
                </div>
              </th>
              <th onClick={() => handleSort('estimatedDividendYield')} className="py-2.5 px-3.5 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                <div className="flex items-center justify-end space-x-1">
                  <span>Yield</span>
                  {renderSortIcon('estimatedDividendYield')}
                </div>
              </th>
              <th onClick={() => handleSort('projectedAnnualDividend')} className="py-2.5 px-3.5 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                <div className="flex items-center justify-end space-x-1">
                  <span>Yield Amt</span>
                  {renderSortIcon('projectedAnnualDividend')}
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-[#1a1d26] text-xs font-mono">
            {paginated.map((pos) => {
              const gain = pos.ppl >= 0;
              return (
                <tr
                  key={pos.ticker}
                  onClick={() => onSelectStock?.(pos.ticker)}
                  onContextMenu={(e) =>
                    openContextMenu(e, `${pos.ticker} — Position`, [
                      ...(onSelectStock ? [{ id: 'open-detail', label: 'View Stock Details', icon: <Search className="w-3.5 h-3.5" />, onClick: () => onSelectStock(pos.ticker) }] : []),
                      { id: 'copy-ticker', label: `Copy Ticker (${pos.ticker})`, icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(pos.ticker) },
                      { id: 'copy-name', label: 'Copy Instrument Name', icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(pos.name) },
                      { id: 'copy-val', label: `Copy Value (${fmt(pos.value)})`, icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(fmt(pos.value)) },
                      { type: 'separator' },
                      { id: 'clear-sort', label: 'Clear Table Sort', icon: <ArrowUpDown className="w-3.5 h-3.5" />, disabled: sortKey === null, onClick: () => setSortKey(null) }
                    ])
                  }
                  className="hover:bg-slate-50 dark:hover:bg-[#141720] transition-colors cursor-pointer"
                >
                  <td className="py-2.5 px-3.5 font-sans">
                    <div className="flex items-center space-x-2.5">
                      <HoldingLogo ticker={pos.ticker} logoUrl={pos.logoUrl} name={pos.name} />
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white leading-tight">{pos.name}</div>
                        <div className="flex items-center space-x-1.5 mt-0.5">
                          <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">{pos.ticker}</span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-slate-100 dark:bg-[#1a1e28] text-slate-600 dark:text-zinc-400">
                            {pos.sector}
                          </span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-3.5 text-right text-slate-700 dark:text-zinc-300 privacy-mask">
                    {pos.quantity.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                  </td>
                  <td className="py-2.5 px-3.5 text-right text-slate-600 dark:text-zinc-400 privacy-mask">{fmt(pos.invested)}</td>
                  <td className="py-2.5 px-3.5 text-right font-semibold text-slate-900 dark:text-white privacy-mask">{fmt(pos.value)}</td>
                  <td className={`py-2.5 px-3.5 text-right font-semibold privacy-mask ${gain ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {gain ? '+' : ''}{fmt(pos.ppl)}
                  </td>
                  <td className="py-2.5 px-3.5 text-right">
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[11px] font-semibold border ${
                        gain
                          ? 'text-emerald-600 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-950/80 dark:border-emerald-800/80'
                          : 'text-rose-600 bg-rose-50 border-rose-200 dark:text-rose-400 dark:bg-rose-950/80 dark:border-rose-800/80'
                      }`}
                    >
                      {gain ? '+' : ''}{pos.returnPercent}%
                    </span>
                  </td>
                  <td className="py-2.5 px-3.5 text-right text-slate-700 dark:text-zinc-300">{pos.weight}%</td>
                  <td className="py-2.5 px-3.5 text-right font-semibold text-amber-500 dark:text-amber-400">
                    {pos.estimatedDividendYield}%
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-semibold text-amber-500 dark:text-amber-400 privacy-mask">
                    {fmt(pos.underlyingAnnualDividend ?? pos.projectedAnnualDividend)}
                  </td>
                </tr>
              );
            })}
            {paginated.length === 0 && (
              <tr>
                <td colSpan={9} className="py-8 text-center text-slate-500 dark:text-zinc-400 font-sans">
                  No positions match your filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <TablePagination
        totalItems={totalItems}
        page={safePage}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
    </div>
  );
});
