import React, { useEffect, useMemo, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import { ArrowDownLeft, ArrowUpRight, Wallet, RefreshCw, Search, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { ApiService } from '../services/api';
import { CashTransactionRecord } from '../types';
import { useTheme } from '../context/ThemeContext';
import { TablePagination } from './TablePagination';
import { useIsMobile } from '../hooks/useIsMobile';
import { AnimateInView } from './AnimateInView';
import { RoundedBarCursor } from './RoundedBarCursor';
import { LiquidGlassLayer } from './LiquidGlass';
import { SegmentedControl } from './SegmentedControl';
import { MobileSkeleton } from './AppleMotion';

interface CashFlowViewProps {
  currency: string;
}

type TxFilter = 'ALL' | 'DEPOSIT' | 'WITHDRAW' | 'OTHER';
type TxSortKey = 'dateTime' | 'type' | 'id' | 'amount';

export const CashFlowView: React.FC<CashFlowViewProps> = ({ currency }) => {
  const isMobile = useIsMobile();
  const [transactions, setTransactions] = useState<CashTransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<TxFilter>('ALL');
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<TxSortKey | null>(null);
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  useEffect(() => {
    setLoading(true);
    ApiService.getTransactions()
      .then((res) => setTransactions(res.transactions || []))
      .catch(() => setTransactions([]))
      .finally(() => setLoading(false));
  }, []);

  const curr = currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency === 'GBP' ? '£' : `${currency} `;
  const fmt = (n: number) => `${curr}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const { totalDeposits, totalWithdrawals, netFlow, monthlyData } = useMemo(() => {
    let deposits = 0;
    let withdrawals = 0;
    const monthMap = new Map<string, number>();

    transactions.forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      const t = (tx.type || '').toUpperCase();
      const dt = new Date(tx.dateTime);
      const monthKey = isNaN(dt.getTime())
        ? 'Unknown'
        : `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;

      if (t.includes('DEPOSIT') || (amt > 0 && !t.includes('WITHDRAW'))) {
        const val = Math.abs(amt);
        deposits += val;
        monthMap.set(monthKey, (monthMap.get(monthKey) || 0) + val);
      } else if (t.includes('WITHDRAW') || amt < 0) {
        const val = Math.abs(amt);
        withdrawals += val;
        monthMap.set(monthKey, (monthMap.get(monthKey) || 0) - val);
      }
    });

    const monthly = Array.from(monthMap.entries())
      .filter(([m]) => m !== 'Unknown')
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-18)
      .map(([month, net]) => ({ month, net: Number(net.toFixed(2)) }));

    return {
      totalDeposits: Number(deposits.toFixed(2)),
      totalWithdrawals: Number(withdrawals.toFixed(2)),
      netFlow: Number((deposits - withdrawals).toFixed(2)),
      monthlyData: monthly
    };
  }, [transactions]);

  const handleSort = (key: TxSortKey) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir('desc');
    } else if (sortDir === 'desc') {
      setSortDir('asc');
    } else {
      setSortKey(null);
    }
  };

  const renderSortIcon = (key: TxSortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="w-3 h-3 text-slate-400 dark:text-zinc-600" />;
    return sortDir === 'desc' ? (
      <ArrowDown className="w-3 h-3 text-sky-500" />
    ) : (
      <ArrowUp className="w-3 h-3 text-sky-500" />
    );
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = transactions.filter((tx) => {
      const t = (tx.type || '').toUpperCase();
      if (filter === 'DEPOSIT' && !t.includes('DEPOSIT')) return false;
      if (filter === 'WITHDRAW' && !t.includes('WITHDRAW')) return false;
      if (filter === 'OTHER' && (t.includes('DEPOSIT') || t.includes('WITHDRAW'))) return false;
      if (q) {
        return (
          t.toLowerCase().includes(q) ||
          String(tx.id).toLowerCase().includes(q) ||
          (tx.currency || '').toLowerCase().includes(q)
        );
      }
      return true;
    });

    if (!sortKey) {
      return [...base].sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());
    }

    return [...base].sort((a, b) => {
      const asc = sortDir === 'asc';
      if (sortKey === 'dateTime') {
        const tA = new Date(a.dateTime).getTime();
        const tB = new Date(b.dateTime).getTime();
        return asc ? tA - tB : tB - tA;
      }
      if (sortKey === 'amount') {
        const signedA = a.type.toUpperCase().includes('WITHDRAW') || a.amount < 0 ? -Math.abs(a.amount) : Math.abs(a.amount);
        const signedB = b.type.toUpperCase().includes('WITHDRAW') || b.amount < 0 ? -Math.abs(b.amount) : Math.abs(b.amount);
        return asc ? signedA - signedB : signedB - signedA;
      }
      if (sortKey === 'id') {
        return asc ? String(a.id).localeCompare(String(b.id)) : String(b.id).localeCompare(String(a.id));
      }
      return asc ? a.type.localeCompare(b.type) : b.type.localeCompare(a.type);
    });
  }, [transactions, filter, search, sortKey, sortDir]);

  useEffect(() => {
    setPage(1);
  }, [filter, search, sortKey, sortDir, pageSize]);

  const paginated = useMemo(() => {
    if (pageSize === 0) return filtered;
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  if (loading) {
    return (
      <>
        <MobileSkeleton variant="chart" />
        <div className="hidden md:flex h-64 items-center justify-center space-x-2 text-xs font-mono text-slate-500 dark:text-zinc-400">
          <RefreshCw className="w-4 h-4 animate-spin text-sky-500" />
          <span>Loading cash flow ledger...</span>
        </div>
      </>
    );
  }

  // Apple Wallet-style monthly grouping for mobile cash transactions
  const groupedMobileCash: Array<{ key: string; label: string; items: typeof paginated }> = [];
  {
    const map = new Map<string, { key: string; label: string; items: typeof paginated }>();
    for (const tx of paginated) {
      const dt = new Date(tx.dateTime);
      const valid = !Number.isNaN(dt.getTime());
      const key = valid ? `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}` : 'other';
      const label = valid ? dt.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : 'Other';
      let g = map.get(key);
      if (!g) {
        g = { key, label, items: [] };
        map.set(key, g);
        groupedMobileCash.push(g);
      }
      g.items.push(tx);
    }
  }

  return (
    <div className="space-y-4">
      {/* Mobile-Only Apple Wallet Cash Flow Hero + Half-Card Peek Strip */}
      <div className="md:hidden px-1 pt-1 space-y-3">
        <div>
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
            Cash Flow
          </h1>
          <div className={`text-[2rem] leading-none font-bold font-mono tracking-tight tabular-nums privacy-mask mt-2 ${netFlow >= 0 ? 'text-sky-600 dark:text-sky-400' : 'text-rose-500'}`}>
            {netFlow >= 0 ? '+' : ''}{fmt(netFlow)}
          </div>
          <div className="text-xs font-mono text-slate-500 dark:text-zinc-400 mt-1">
            Net Contributed &bull; {transactions.length} transfers
          </div>
        </div>

        <div className="apple-scroll-peek -mx-3 px-3 flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
          <div className="w-[45vw] min-w-[154px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
            <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Total Deposits</div>
            <div className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums privacy-mask">
              +{fmt(totalDeposits)}
            </div>
          </div>
          <div className="w-[45vw] min-w-[154px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
            <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Withdrawals</div>
            <div className="text-base font-bold font-mono text-rose-600 dark:text-rose-400 mt-1 tabular-nums privacy-mask">
              -{fmt(totalWithdrawals)}
            </div>
          </div>
          <div className="w-[45vw] min-w-[154px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
            <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Transfers</div>
            <div className="text-base font-bold font-mono text-slate-900 dark:text-white mt-1 tabular-nums">
              {transactions.length}
            </div>
          </div>
        </div>
      </div>

      {/* Desktop KPI Cards (Unchanged) */}
      <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="text-[0.625rem] sm:text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400 truncate">Total Deposits</div>
          <div className="text-base sm:text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 truncate privacy-mask">
            +{fmt(totalDeposits)}
          </div>
        </div>
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="text-[0.625rem] sm:text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400 truncate">Total Withdrawals</div>
          <div className="text-base sm:text-xl font-bold font-mono text-rose-600 dark:text-rose-400 mt-1 truncate privacy-mask">
            -{fmt(totalWithdrawals)}
          </div>
        </div>
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="text-[0.625rem] sm:text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400 truncate">Net Cash Contributed</div>
          <div className={`text-base sm:text-xl font-bold font-mono mt-1 truncate privacy-mask ${netFlow >= 0 ? 'text-sky-600 dark:text-sky-400' : 'text-rose-500'}`}>
            {netFlow >= 0 ? '+' : ''}{fmt(netFlow)}
          </div>
        </div>
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="text-[0.625rem] sm:text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400 truncate">Transactions</div>
          <div className="text-base sm:text-xl font-bold font-mono text-slate-900 dark:text-white mt-1 truncate">
            {transactions.length}
          </div>
        </div>
      </div>

      {/* Monthly Net Cash Flow Chart */}
      {monthlyData.length > 0 && (
        <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3">
          <div className="flex items-center space-x-2">
            <Wallet className="w-4 h-4 text-sky-500" />
            <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Monthly Net Cash Flow
            </h2>
          </div>
          <AnimateInView minHeightClass="h-44 sm:h-56" className="h-44 sm:h-56 touch-pan-y">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a1d26' : '#e2e8f0'} vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis orientation="right" width={44} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${curr}${v}`} />
                <Tooltip
                  position={isMobile ? { y: 4 } : undefined}
                  wrapperStyle={{ pointerEvents: 'none', zIndex: 10 }}
                  cursor={<RoundedBarCursor isDark={isDark} />}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const pt = payload[0].payload;
                    return (
                      <div className="relative p-2.5 rounded-2xl text-xs font-mono shadow-[0_14px_34px_-8px_rgba(0,0,0,0.5)] overflow-hidden">
                        <LiquidGlassLayer variant="tooltip" className="rounded-2xl" />
                        <div className="relative z-10">
                          <div className="text-[0.625rem] text-slate-500 dark:text-zinc-400">{pt.month}</div>
                          <div className={`font-semibold privacy-mask ${pt.net >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                            {pt.net >= 0 ? '+' : ''}{fmt(pt.net)}
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="net" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={650} animationEasing="ease-out">
                  {monthlyData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.net >= 0 ? '#10b981' : '#f43f5e'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </AnimateInView>
        </div>
      )}

      {/* Transactions Table */}
      <div className="rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
        <div className="p-3.5 border-b border-slate-200 dark:border-[#1e222d] bg-slate-50 dark:bg-[#0d0f14] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider font-mono text-slate-900 dark:text-white">
              Cash Transactions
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
                placeholder="Filter type or reference..."
                className="w-full sm:w-48 pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition"
              />
            </div>

            <SegmentedControl
              scrollable
              value={filter}
              onChange={setFilter}
              options={[
                { id: 'ALL', label: 'All' },
                { id: 'DEPOSIT', label: 'Deposit' },
                { id: 'WITHDRAW', label: 'Withdraw' },
                { id: 'OTHER', label: 'Other' }
              ]}
            />
          </div>
        </div>

        {/* Mobile Apple Wallet-Style Month-Grouped Cash Ledger */}
        <div className="sm:hidden p-3 space-y-4 bg-slate-50/70 dark:bg-[#090b10]">
          {groupedMobileCash.length > 0 ? (
            groupedMobileCash.map((group) => (
              <div key={group.key} className="space-y-1.5">
                <div className="px-1.5 flex items-center justify-between">
                  <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
                    {group.label}
                  </span>
                  <span className="text-[0.6875rem] font-mono text-slate-400 dark:text-zinc-500">
                    {group.items.length}
                  </span>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] divide-y divide-slate-100 dark:divide-[#1a1d26] overflow-hidden">
                  {group.items.map((tx) => {
                    const isWithdraw = tx.type.toUpperCase().includes('WITHDRAW') || tx.amount < 0;
                    const dt = new Date(tx.dateTime);
                    const shortDate = !Number.isNaN(dt.getTime())
                      ? dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                      : tx.dateTime;
                    return (
                      <div key={tx.id} className="px-3.5 py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span
                            className={`inline-flex items-center space-x-1 px-1.5 py-0.5 rounded text-[0.625rem] font-mono font-semibold ${
                              isWithdraw
                                ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                                : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {isWithdraw ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownLeft className="w-3 h-3" />}
                            <span>{tx.type}</span>
                          </span>
                          <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 truncate mt-1">
                            {shortDate} &bull; {String(tx.id)}
                          </div>
                        </div>
                        <div
                          className={`text-[0.8125rem] font-mono font-bold tabular-nums shrink-0 privacy-mask ${
                            isWithdraw ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {isWithdraw ? '-' : '+'}{fmt(Math.abs(tx.amount))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          ) : (
            <div className="py-8 text-center text-xs font-mono text-slate-400">No cash transactions found.</div>
          )}
        </div>

        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs font-mono">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[0.625rem] uppercase border-b border-slate-200 dark:border-[#1e222d]">
                <th onClick={() => handleSort('dateTime')} className="py-2.5 px-4 cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center space-x-1">
                    <span>Date</span>
                    {renderSortIcon('dateTime')}
                  </div>
                </th>
                <th onClick={() => handleSort('type')} className="py-2.5 px-4 cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center space-x-1">
                    <span>Type</span>
                    {renderSortIcon('type')}
                  </div>
                </th>
                <th onClick={() => handleSort('id')} className="py-2.5 px-4 cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center space-x-1">
                    <span>Reference</span>
                    {renderSortIcon('id')}
                  </div>
                </th>
                <th onClick={() => handleSort('amount')} className="py-2.5 px-4 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center justify-end space-x-1">
                    <span>Amount</span>
                    {renderSortIcon('amount')}
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a1d26]">
              {paginated.length > 0 ? (
                paginated.map((tx) => {
                  const isWithdraw = tx.type.toUpperCase().includes('WITHDRAW') || tx.amount < 0;
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-[#141720]">
                      <td className="py-2.5 px-4 text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                        {new Date(tx.dateTime).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[0.625rem] font-semibold ${
                            isWithdraw
                              ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                              : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {isWithdraw ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownLeft className="w-3 h-3" />}
                          <span>{tx.type}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-500 dark:text-zinc-400 truncate max-w-48">
                        {String(tx.id)}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-semibold privacy-mask ${
                          isWithdraw ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {isWithdraw ? '-' : '+'}{fmt(Math.abs(tx.amount))}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-400">
                    No cash transactions found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          totalItems={filtered.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setPage(1);
          }}
        />
      </div>
    </div>
  );
};
