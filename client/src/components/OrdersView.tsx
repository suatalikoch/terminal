import React, { useEffect, useState, useMemo } from 'react';
import {
  Search,
  RefreshCw,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  XCircle,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Copy,
  RotateCcw
} from 'lucide-react';
import { OrderRecord } from '../types';
import { ApiService } from '../services/api';
import { HoldingLogo } from './HoldingLogo';
import { hapticSelection, hapticTap } from '../utils/haptics';
import { TablePagination } from './TablePagination';
import { SegmentedControl } from './SegmentedControl';
import { MobileSkeleton } from './AppleMotion';
import { useContextMenu } from '../context/ContextMenuContext';

interface OrdersViewProps {
  currency: string;
  onSelectStock?: (ticker: string) => void;
}

type OrderSortKey = 'date' | 'name' | 'side' | 'filledQuantity' | 'price' | 'filledValue' | 'status';
type OrderFilter = 'ALL' | 'BUY' | 'SELL' | 'PENDING' | 'CANCELLED';

export const OrdersView: React.FC<OrdersViewProps> = ({ currency, onSelectStock }) => {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('ALL');
  const [sortKey, setSortKey] = useState<OrderSortKey | null>(null);
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(() => {
    const saved = Number(localStorage.getItem('p212_orders_page_size'));
    return [25, 50, 100, 0].includes(saved) ? saved : 25;
  });

  useEffect(() => {
    localStorage.setItem('p212_orders_page_size', String(pageSize));
  }, [pageSize]);

  useEffect(() => {
    setPage(1);
  }, [search, orderFilter, pageSize, sortKey, sortDir]);

  const handleSort = (key: OrderSortKey) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir('desc');
    } else if (sortDir === 'desc') {
      setSortDir('asc');
    } else {
      setSortKey(null);
    }
  };

  const renderSortIcon = (key: OrderSortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="w-3 h-3 text-slate-400 dark:text-zinc-600" />;
    return sortDir === 'desc' ? (
      <ArrowDown className="w-3 h-3 text-sky-500" />
    ) : (
      <ArrowUp className="w-3 h-3 text-sky-500" />
    );
  };

  const curr = currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency === 'GBP' ? '£' : `${currency} `;
  const fmt = (n: number) => `${curr}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const { openContextMenu } = useContextMenu();

  useEffect(() => {
    ApiService.getOrders()
      .then((res) => setOrders(res.orders || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const base = orders
      .filter((o) => {
        if (orderFilter === 'ALL') return true;
        if (orderFilter === 'BUY' || orderFilter === 'SELL') return o.side === orderFilter;
        const statusUpper = String(o.status || 'FILLED').toUpperCase();
        const isFilled = statusUpper === 'FILLED';
        const isCancelled = statusUpper.includes('CANCEL') || statusUpper.includes('REJECT');
        if (orderFilter === 'CANCELLED') return isCancelled;
        return !isFilled && !isCancelled;
      })
      .filter((o) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return o.ticker.toLowerCase().includes(q) || o.name.toLowerCase().includes(q);
      });

    if (!sortKey) return base;

    return [...base].sort((a, b) => {
      const asc = sortDir === 'asc';
      if (sortKey === 'date') {
        const tA = new Date(a.dateExecuted || a.dateCreated).getTime();
        const tB = new Date(b.dateExecuted || b.dateCreated).getTime();
        return asc ? tA - tB : tB - tA;
      }
      const vA = a[sortKey] ?? '';
      const vB = b[sortKey] ?? '';
      if (typeof vA === 'string' && typeof vB === 'string') {
        return asc ? vA.localeCompare(vB) : vB.localeCompare(vA);
      }
      return asc ? Number(vA) - Number(vB) : Number(vB) - Number(vA);
    });
  }, [orders, orderFilter, search, sortKey, sortDir]);

  const totalItems = filtered.length;
  const effectiveSize = pageSize === 0 ? Math.max(1, totalItems) : pageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectiveSize));
  const safePage = Math.min(page, totalPages);
  const paginated = pageSize === 0 ? filtered : filtered.slice((safePage - 1) * effectiveSize, safePage * effectiveSize);

  if (loading) {
    return (
      <>
        <MobileSkeleton variant="list" />
        <div className="hidden md:flex p-12 items-center justify-center space-x-2 text-xs font-mono text-slate-500">
          <RefreshCw className="w-4 h-4 animate-spin text-sky-500" />
          <span>Loading order ledger...</span>
        </div>
      </>
    );
  }

  // Apple Wallet-style monthly grouping for mobile orders
  const groupedMobileOrders: Array<{ key: string; label: string; items: typeof paginated }> = [];
  {
    const map = new Map<string, { key: string; label: string; items: typeof paginated }>();
    for (const o of paginated) {
      const dt = new Date(o.dateExecuted || o.dateCreated);
      const valid = !Number.isNaN(dt.getTime());
      const key = valid ? `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}` : 'unknown';
      const label = valid
        ? dt.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
        : 'Other Orders';
      let g = map.get(key);
      if (!g) {
        g = { key, label, items: [] };
        map.set(key, g);
        groupedMobileOrders.push(g);
      }
      g.items.push(o);
    }
  }

  return (
    <div className="space-y-4 sm:space-y-0">
      {/* Mobile-Only iOS Large Title */}
      <div className="md:hidden px-1 pt-1">
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
          Orders
        </h1>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
          {filtered.length} executed &amp; historical {filtered.length === 1 ? 'order' : 'orders'}
        </p>
      </div>

    <div
      onContextMenu={(e) =>
        openContextMenu(e, 'Order History Table', [
          { id: 'clear-sort', label: 'Clear Sort Order', icon: <ArrowUpDown className="w-3.5 h-3.5" />, disabled: sortKey === null, onClick: () => setSortKey(null) },
          { id: 'clear-filters', label: 'Reset Filters', icon: <RotateCcw className="w-3.5 h-3.5" />, disabled: !search && orderFilter === 'ALL', onClick: () => { setSearch(''); setOrderFilter('ALL'); } },
          { id: 'reset-page', label: 'Show 25 Per Page', icon: <RotateCcw className="w-3.5 h-3.5" />, disabled: pageSize === 25, onClick: () => setPageSize(25) }
        ])
      }
      className="rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs"
    >
      <div className="p-3.5 border-b border-slate-200 dark:border-[#1e222d] bg-slate-50 dark:bg-[#0d0f14] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider font-mono text-slate-900 dark:text-white">
            Order History
          </h2>
          <span className="text-[0.625rem] font-mono rounded-md px-2 py-0.5 bg-slate-200/70 dark:bg-[#1a1e28] text-slate-700 dark:text-zinc-300">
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
              placeholder="Filter ticker..."
              className="w-full sm:w-48 pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition"
            />
          </div>

          <SegmentedControl
            scrollable
            value={orderFilter}
            onChange={(s) => {
              hapticSelection();
              setOrderFilter(s);
            }}
            options={[
              { id: 'ALL', label: 'All' },
              { id: 'BUY', label: 'Buy' },
              { id: 'SELL', label: 'Sell' },
              { id: 'PENDING', label: 'Pending' },
              { id: 'CANCELLED', label: 'Cancelled' }
            ]}
          />
        </div>
      </div>

      {/* Mobile Apple Wallet-Style Month-Grouped Orders */}
      <div className="sm:hidden p-3 space-y-4 bg-slate-50/70 dark:bg-[#090b10]">
        {groupedMobileOrders.length === 0 ? (
          <div className="py-8 text-center text-xs font-mono text-slate-400">
            No matching orders found.
          </div>
        ) : (
          groupedMobileOrders.map((group) => (
            <div key={group.key} className="space-y-1.5">
              <div className="px-1.5 flex items-center justify-between">
                <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
                  {group.label}
                </span>
                <span className="text-[0.6875rem] font-mono text-slate-400 dark:text-zinc-500">
                  {group.items.length} {group.items.length === 1 ? 'order' : 'orders'}
                </span>
              </div>
              <div className="rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] divide-y divide-slate-100 dark:divide-[#1a1d26] overflow-hidden">
                {group.items.map((o) => {
                  const isSell = o.side === 'SELL';
                  const statusUpper = String(o.status || 'FILLED').toUpperCase();
                  const isFilled = statusUpper === 'FILLED';
                  const isCancelled = statusUpper.includes('CANCEL') || statusUpper.includes('REJECT');
                  const dt = new Date(o.dateExecuted || o.dateCreated);
                  const shortDate = !Number.isNaN(dt.getTime())
                    ? dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                    : '';

                  return (
                    <div
                      key={o.id}
                      onClick={() => onSelectStock?.(o.ticker)}
                      className="px-3.5 py-3 flex items-center justify-between gap-3 active:bg-slate-50 dark:active:bg-[#141720] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <HoldingLogo ticker={o.ticker} logoUrl={o.logoUrl} name={o.name} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[0.8125rem] font-semibold text-slate-900 dark:text-white truncate">{o.name}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[0.625rem] font-mono font-semibold shrink-0 border ${
                                isSell
                                  ? 'text-rose-600 bg-rose-50 border-rose-200 dark:text-rose-400 dark:bg-rose-950/80 dark:border-rose-800/80'
                                  : 'text-emerald-600 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-950/80 dark:border-emerald-800/80'
                              }`}
                            >
                              {o.side || 'BUY'}
                            </span>
                          </div>
                          <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                            {shortDate} &bull; <span className="privacy-mask">{o.filledQuantity}</span> @ {fmt(o.price)}
                          </div>
                        </div>
                      </div>
                      <div className="text-right font-mono shrink-0">
                        <div className="text-[0.8125rem] font-semibold text-slate-900 dark:text-white tabular-nums privacy-mask">
                          {fmt(o.filledValue)}
                        </div>
                        <div
                          className={`text-[0.625rem] font-semibold mt-0.5 ${
                            isFilled ? 'text-emerald-600 dark:text-emerald-400' : isCancelled ? 'text-rose-500' : 'text-amber-500'
                          }`}
                        >
                          {statusUpper}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[0.625rem] font-mono uppercase tracking-wider border-b border-slate-200 dark:border-[#1e222d]">
              <th onClick={() => handleSort('date')} className="py-2.5 px-3.5 cursor-pointer hover:text-slate-900 dark:hover:text-white">
                <div className="flex items-center space-x-1">
                  <span>Date</span>
                  {renderSortIcon('date')}
                </div>
              </th>
              <th onClick={() => handleSort('name')} className="py-2.5 px-3.5 cursor-pointer hover:text-slate-900 dark:hover:text-white">
                <div className="flex items-center space-x-1">
                  <span>Instrument</span>
                  {renderSortIcon('name')}
                </div>
              </th>
              <th onClick={() => handleSort('side')} className="py-2.5 px-3.5 cursor-pointer hover:text-slate-900 dark:hover:text-white">
                <div className="flex items-center space-x-1">
                  <span>Side</span>
                  {renderSortIcon('side')}
                </div>
              </th>
              <th onClick={() => handleSort('filledQuantity')} className="py-2.5 px-3.5 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                <div className="flex items-center justify-end space-x-1">
                  <span>Qty</span>
                  {renderSortIcon('filledQuantity')}
                </div>
              </th>
              <th onClick={() => handleSort('price')} className="py-2.5 px-3.5 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                <div className="flex items-center justify-end space-x-1">
                  <span>Fill Price</span>
                  {renderSortIcon('price')}
                </div>
              </th>
              <th onClick={() => handleSort('filledValue')} className="py-2.5 px-3.5 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                <div className="flex items-center justify-end space-x-1">
                  <span>Total Value</span>
                  {renderSortIcon('filledValue')}
                </div>
              </th>
              <th onClick={() => handleSort('status')} className="py-2.5 px-3.5 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                <div className="flex items-center justify-end space-x-1">
                  <span>Status</span>
                  {renderSortIcon('status')}
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-[#1a1d26] text-xs font-mono">
            {paginated.map((o) => {
              const isSell = o.side === 'SELL';
              const statusUpper = String(o.status || 'FILLED').toUpperCase();
              const isFilled = statusUpper === 'FILLED';
              const isCancelled = statusUpper.includes('CANCEL') || statusUpper.includes('REJECT');

              return (
                <tr
                  key={o.id}
                  onClick={() => onSelectStock?.(o.ticker)}
                  onContextMenu={(e) =>
                    openContextMenu(e, `${o.ticker} — Order`, [
                      ...(onSelectStock ? [{ id: 'open-detail', label: 'View Stock Details', icon: <Search className="w-3.5 h-3.5" />, onClick: () => onSelectStock(o.ticker) }] : []),
                      { id: 'copy-ticker', label: `Copy Ticker (${o.ticker})`, icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(o.ticker) },
                      { id: 'copy-name', label: 'Copy Instrument Name', icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(o.name) },
                      { id: 'filter-ticker', label: `Filter by ${o.ticker}`, icon: <Search className="w-3.5 h-3.5" />, onClick: () => setSearch(o.ticker) },
                      { type: 'separator' },
                      { id: 'clear-sort', label: 'Clear Table Sort', icon: <ArrowUpDown className="w-3.5 h-3.5" />, disabled: sortKey === null, onClick: () => setSortKey(null) }
                    ])
                  }
                  className="hover:bg-slate-50 dark:hover:bg-[#141720] transition-colors cursor-pointer"
                >
                  <td className="py-2.5 px-3.5 text-slate-500 dark:text-zinc-400">
                    {new Date(o.dateExecuted || o.dateCreated).toLocaleDateString()}
                  </td>
                  <td className="py-2.5 px-3.5 font-sans">
                    <div className="flex items-center space-x-2.5">
                      <HoldingLogo ticker={o.ticker} logoUrl={o.logoUrl} name={o.name} />
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white leading-tight">{o.name}</div>
                        <div className="text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">{o.ticker}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-3.5">
                    <span
                      className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[0.625rem] font-semibold border ${
                        isSell
                          ? 'text-rose-600 bg-rose-50 border-rose-200 dark:text-rose-400 dark:bg-rose-950/80 dark:border-rose-800/80'
                          : 'text-emerald-600 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-950/80 dark:border-emerald-800/80'
                      }`}
                    >
                      {isSell ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownLeft className="w-3 h-3" />}
                      <span>{o.side || 'BUY'}</span>
                    </span>
                  </td>
                  <td className="py-2.5 px-3.5 text-right text-slate-700 dark:text-zinc-300 privacy-mask">{o.filledQuantity}</td>
                  <td className="py-2.5 px-3.5 text-right text-slate-600 dark:text-zinc-400">{fmt(o.price)}</td>
                  <td className="py-2.5 px-3.5 text-right font-semibold text-slate-900 dark:text-white privacy-mask">{fmt(o.filledValue)}</td>
                  <td className="py-2.5 px-3.5 text-right">
                    <span
                      className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[0.625rem] font-semibold border ${
                        isFilled
                          ? 'text-emerald-600 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-950/80 dark:border-emerald-800/80'
                          : isCancelled
                          ? 'text-rose-600 bg-rose-50 border-rose-200 dark:text-rose-400 dark:bg-rose-950/80 dark:border-rose-800/80'
                          : 'text-amber-600 bg-amber-50 border-amber-200 dark:text-amber-400 dark:bg-amber-950/60 dark:border-amber-800/60'
                      }`}
                    >
                      {isFilled ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : isCancelled ? (
                        <XCircle className="w-3 h-3" />
                      ) : (
                        <Clock className="w-3 h-3" />
                      )}
                      <span>{statusUpper}</span>
                    </span>
                  </td>
                </tr>
              );
            })}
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
    </div>
  );
};
