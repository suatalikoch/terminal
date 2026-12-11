import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Copy, RotateCcw, Search } from 'lucide-react';
import { EnrichedPosition } from '../types';
import { HoldingLogo } from './HoldingLogo';
import { useContextMenu } from '../context/ContextMenuContext';
import { hapticTap } from '../utils/haptics';
import { DataTable, DataTableColumn } from './DataTable';

interface PositionsTableProps {
  positions: EnrichedPosition[];
  currency: string;
  onSelectStock?: (ticker: string) => void;
}

type FilterClass = 'ALL' | 'ETF' | 'Stock';

export const PositionsTable: React.FC<PositionsTableProps> = React.memo(({ positions, currency, onSelectStock }) => {
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState<FilterClass>('ALL');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [mobileMetric, setMobileMetric] = useState<'PNL' | 'PCT' | 'WEIGHT'>('PNL');

  const cycleMobileMetric = (e: React.MouseEvent) => {
    e.stopPropagation();
    hapticTap();
    setMobileMetric((prev) => (prev === 'PNL' ? 'PCT' : prev === 'PCT' ? 'WEIGHT' : 'PNL'));
  };

  const curr = currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency === 'GBP' ? '£' : `${currency} `;
  const fmt = (n: number) => `${curr}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const { openContextMenu } = useContextMenu();

  const classFiltered = useMemo(
    () => positions.filter((p) => (filterClass === 'ALL' ? true : p.assetClass === filterClass)),
    [positions, filterClass]
  );

  const columns: ReadonlyArray<DataTableColumn<EnrichedPosition>> = useMemo(
    () => [
      {
        key: 'name',
        header: 'Instrument',
        sortable: true,
        sortValue: (p) => p.name,
        cellClassName: 'font-sans',
        render: (pos) => (
          <div className="flex items-center space-x-2.5">
            <HoldingLogo ticker={pos.ticker} logoUrl={pos.logoUrl} name={pos.name} />
            <div>
              <div className="font-semibold text-slate-900 dark:text-white leading-tight">{pos.name}</div>
              <div className="flex items-center space-x-1.5 mt-0.5">
                <span className="text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400">{pos.ticker}</span>
                <span className="text-[0.625rem] px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-[#1a1e28] text-slate-600 dark:text-zinc-400">
                  {pos.sector}
                </span>
              </div>
            </div>
          </div>
        ),
      },
      {
        key: 'quantity',
        header: 'Shares',
        align: 'right',
        sortable: false,
        cellClassName: 'text-slate-600 dark:text-zinc-400 privacy-mask',
        render: (pos) => pos.quantity.toFixed(4),
      },
      {
        key: 'invested',
        header: 'Invested',
        align: 'right',
        sortable: true,
        sortValue: (p) => p.invested,
        cellClassName: 'text-slate-600 dark:text-zinc-400 privacy-mask',
        render: (pos) => fmt(pos.invested),
      },
      {
        key: 'value',
        header: 'Value',
        align: 'right',
        sortable: true,
        sortValue: (p) => p.value,
        cellClassName: 'font-semibold text-slate-900 dark:text-white privacy-mask',
        render: (pos) => fmt(pos.value),
      },
      {
        key: 'ppl',
        header: 'P&L',
        align: 'right',
        sortable: true,
        sortValue: (p) => p.ppl,
        render: (pos) => (
          <span className={`font-semibold privacy-mask ${pos.ppl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {pos.ppl >= 0 ? '+' : ''}{fmt(pos.ppl)}
          </span>
        ),
      },
      {
        key: 'returnPercent',
        header: 'Return',
        align: 'right',
        sortable: true,
        sortValue: (p) => p.returnPercent,
        render: (pos) => (
          <span
            className={`px-1.5 py-0.5 rounded-md text-[0.6875rem] font-semibold border ${
              pos.returnPercent >= 0
                ? 'text-emerald-600 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-950/60 dark:border-emerald-800/60'
                : 'text-rose-600 bg-rose-50 border-rose-200 dark:text-rose-400 dark:bg-rose-950/60 dark:border-rose-800/60'
            }`}
          >
            {pos.returnPercent >= 0 ? '+' : ''}{pos.returnPercent}%
          </span>
        ),
      },
      {
        key: 'weight',
        header: 'Weight',
        align: 'right',
        sortable: true,
        sortValue: (p) => p.weight,
        cellClassName: 'text-slate-600 dark:text-zinc-400',
        render: (pos) => `${pos.weight}%`,
      },
      {
        key: 'estimatedDividendYield',
        header: 'Yield',
        align: 'right',
        sortable: true,
        sortValue: (p) => p.estimatedDividendYield,
        render: (pos) => (
          <span className={pos.estimatedDividendYield > 0 ? 'text-amber-600 dark:text-amber-400 font-semibold' : 'text-slate-500 dark:text-zinc-400'}>
            {pos.estimatedDividendYield > 0 ? `${pos.estimatedDividendYield}%` : '—'}
          </span>
        ),
      },
      {
        key: 'projectedAnnualDividend',
        header: 'Yield Amt',
        align: 'right',
        sortable: true,
        sortValue: (p) => p.underlyingAnnualDividend ?? p.projectedAnnualDividend,
        cellClassName: 'privacy-mask',
        render: (pos) => {
          const amt = pos.underlyingAnnualDividend ?? pos.projectedAnnualDividend;
          return (
            <span className={amt > 0 ? 'text-amber-600 dark:text-amber-400 font-semibold' : 'text-slate-500 dark:text-zinc-400'}>
              {amt > 0 ? fmt(amt) : '—'}
            </span>
          );
        },
      },
    ],
    [curr]
  );

  return (
    <DataTable
      title="Open Positions"
      borderlessMobile
      hideToolbarOnMobile
      data={classFiltered}
      columns={columns}
      getRowId={(p) => p.ticker}
      enableSearch
      searchPlaceholder="Filter ticker, name, sector…"
      searchValue={search}
      onSearchChange={setSearch}
      searchFilter={(p, q) =>
        p.name.toLowerCase().includes(q) ||
        p.ticker.toLowerCase().includes(q) ||
        p.sector.toLowerCase().includes(q)
      }
      filterControl={{
        value: filterClass,
        onChange: (v) => setFilterClass(v as FilterClass),
        options: [
          { id: 'ALL', label: 'All' },
          { id: 'ETF', label: 'ETFs' },
          { id: 'Stock', label: 'Stocks' },
        ],
      }}
      enableSort
      sortKey={sortKey}
      sortDir={sortDir}
      onSortChange={(k, d) => {
        setSortKey(k);
        setSortDir(d);
      }}
      enableRowAnimations
      enablePagination
      defaultPageSize={25}
      onRowClick={(pos) => onSelectStock?.(pos.ticker)}
      onRowContextMenu={(e, pos) =>
        openContextMenu(e, `${pos.ticker} — Position`, [
          ...(onSelectStock ? [{ id: 'open-detail', label: 'View Stock Details', icon: <Search className="w-3.5 h-3.5" />, onClick: () => onSelectStock(pos.ticker) }] : []),
          { id: 'copy-ticker', label: `Copy Ticker (${pos.ticker})`, icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(pos.ticker) },
          { id: 'copy-name', label: 'Copy Instrument Name', icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(pos.name) },
          { id: 'copy-val', label: `Copy Value (${fmt(pos.value)})`, icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(fmt(pos.value)) },
          { type: 'separator' },
          { id: 'clear-sort', label: 'Clear Table Sort', icon: <ArrowUpDown className="w-3.5 h-3.5" />, disabled: sortKey === null, onClick: () => setSortKey(null) }
        ])
      }
      onContainerContextMenu={(e) =>
        openContextMenu(e, 'Positions Table', [
          { id: 'clear-sort', label: 'Clear Sort Order', icon: <ArrowUpDown className="w-3.5 h-3.5" />, disabled: sortKey === null, onClick: () => setSortKey(null) },
          { id: 'clear-filters', label: 'Reset Filters', icon: <RotateCcw className="w-3.5 h-3.5" />, disabled: !search && filterClass === 'ALL', onClick: () => { setSearch(''); setFilterClass('ALL'); } },
        ])
      }
      mobileCardRender={(pos) => {
        const gain = pos.ppl >= 0;
        return (
          <div
            role={onSelectStock ? 'button' : undefined}
            tabIndex={onSelectStock ? 0 : undefined}
            onClick={() => {
              hapticTap();
              onSelectStock?.(pos.ticker);
            }}
            onKeyDown={
              onSelectStock
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      hapticTap();
                      onSelectStock(pos.ticker);
                    }
                  }
                : undefined
            }
            className="p-3.5 flex items-center justify-between gap-3 transition active:bg-slate-100/80 dark:active:bg-[#141720] cursor-pointer"
          >
            <div className="flex items-center space-x-2.5 min-w-0">
              <HoldingLogo ticker={pos.ticker} logoUrl={pos.logoUrl} name={pos.name} />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{pos.name}</div>
                <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 flex items-center space-x-1.5 mt-0.5">
                  <span>{pos.ticker}</span>
                  <span>&bull;</span>
                  <span>{pos.weight}%</span>
                </div>
              </div>
            </div>
            <div className="text-right font-mono shrink-0 flex flex-col items-end gap-1">
              <div className="text-xs font-bold text-slate-900 dark:text-white privacy-mask">{fmt(pos.value)}</div>
              <button
                type="button"
                onClick={cycleMobileMetric}
                title="Tap to cycle P&L / Return % / Weight %"
                className={`px-2 py-0.5 rounded-md text-[0.6875rem] font-semibold tabular-nums cursor-pointer ${
                  mobileMetric === 'WEIGHT'
                    ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                    : gain
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                }`}
              >
                {mobileMetric === 'PNL' && (
                  <span className="privacy-mask">{gain ? '+' : ''}{fmt(pos.ppl)}</span>
                )}
                {mobileMetric === 'PCT' && (
                  <span>{gain ? '+' : ''}{pos.returnPercent}%</span>
                )}
                {mobileMetric === 'WEIGHT' && (
                  <span>{pos.weight}% wt</span>
                )}
              </button>
            </div>
          </div>
        );
      }}
    />
  );
});
