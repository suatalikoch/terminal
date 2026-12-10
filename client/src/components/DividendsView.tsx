import React, { useEffect, useState, useMemo, useRef } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { Coins, RefreshCw, ArrowUpDown, ArrowUp, ArrowDown, Settings, BarChart2, Grid3X3, Copy, RotateCcw } from 'lucide-react';
import { DividendsResponse, DividendCalendarResponse } from '../types';
import { ApiService } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { HoldingLogo } from './HoldingLogo';
import { TablePagination } from './TablePagination';
import { useContextMenu } from '../context/ContextMenuContext';
import { useIsMobile } from '../hooks/useIsMobile';
import { AnimateInView } from './AnimateInView';
import { RoundedBarCursor } from './RoundedBarCursor';
import { SegmentedControl } from './SegmentedControl';
import { LiquidGlassLayer } from './LiquidGlass';
import { GlassPopover } from './GlassOverlay';
import { MobileSkeleton } from './AppleMotion';

interface DividendsViewProps {
  currency: string;
  onSelectStock?: (ticker: string) => void;
}

type DivSortKey = 'paidOn' | 'name' | 'quantity' | 'grossAmountPerShare' | 'amount';

export const DividendsView: React.FC<DividendsViewProps> = ({ currency, onSelectStock }) => {
  const isMobile = useIsMobile();
  const [divData, setDivData] = useState<DividendsResponse | null>(null);
  const [calData, setCalData] = useState<DividendCalendarResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [sortKey, setSortKey] = useState<DivSortKey | null>(null);
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(() => {
    const saved = Number(localStorage.getItem('p212_dividends_page_size'));
    return [25, 50, 100, 0].includes(saved) ? saved : 25;
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [barLayout, setBarLayout] = useState<'GROUPED' | 'STACKED'>(() => {
    const saved = localStorage.getItem('p212_div_chart_layout');
    return saved === 'STACKED' ? 'STACKED' : 'GROUPED';
  });
  const [showProjected, setShowProjected] = useState<boolean>(() => {
    const saved = localStorage.getItem('p212_div_chart_projected');
    return saved === null ? true : saved === 'true';
  });
  const [showReceived, setShowReceived] = useState<boolean>(() => {
    const saved = localStorage.getItem('p212_div_chart_received');
    return saved === null ? true : saved === 'true';
  });
  const [showGrid, setShowGrid] = useState<boolean>(() => {
    const saved = localStorage.getItem('p212_div_chart_grid');
    return saved === null ? true : saved === 'true';
  });
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    localStorage.setItem('p212_div_chart_layout', barLayout);
  }, [barLayout]);

  useEffect(() => {
    localStorage.setItem('p212_div_chart_projected', String(showProjected));
  }, [showProjected]);

  useEffect(() => {
    localStorage.setItem('p212_div_chart_received', String(showReceived));
  }, [showReceived]);

  useEffect(() => {
    localStorage.setItem('p212_div_chart_grid', String(showGrid));
  }, [showGrid]);

  useEffect(() => {
    if (!settingsOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [settingsOpen]);

  useEffect(() => {
    localStorage.setItem('p212_dividends_page_size', String(pageSize));
    setPage(1);
  }, [pageSize]);

  useEffect(() => {
    setPage(1);
  }, [sortKey, sortDir]);

  const handleSort = (key: DivSortKey) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir('desc');
    } else if (sortDir === 'desc') {
      setSortDir('asc');
    } else {
      setSortKey(null);
    }
  };

  const renderSortIcon = (key: DivSortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="w-3 h-3 text-slate-400 dark:text-zinc-600" />;
    return sortDir === 'desc' ? (
      <ArrowDown className="w-3 h-3 text-sky-500" />
    ) : (
      <ArrowUp className="w-3 h-3 text-sky-500" />
    );
  };

  const sortedRecords = useMemo(() => {
    const list = [...(divData?.records || [])];
    if (!sortKey) return list;
    return list.sort((a, b) => {
      const asc = sortDir === 'asc';
      if (sortKey === 'paidOn') {
        const tA = new Date(a.paidOn).getTime();
        const tB = new Date(b.paidOn).getTime();
        return asc ? tA - tB : tB - tA;
      }
      const vA = sortKey === 'name' ? (a.name || a.ticker) : a[sortKey];
      const vB = sortKey === 'name' ? (b.name || b.ticker) : b[sortKey];
      if (typeof vA === 'string' && typeof vB === 'string') {
        return asc ? vA.localeCompare(vB) : vB.localeCompare(vA);
      }
      return asc ? Number(vA) - Number(vB) : Number(vB) - Number(vA);
    });
  }, [divData?.records, sortKey, sortDir]);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const { openContextMenu } = useContextMenu();

  const curr = currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency === 'GBP' ? '£' : `${currency} `;
  const fmt = (n: number) => `${curr}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  useEffect(() => {
    Promise.all([ApiService.getDividends(), ApiService.getDividendCalendar()])
      .then(([d, c]) => {
        setDivData(d);
        setCalData(c);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    const allRecords = sortedRecords;
  const totalItems = allRecords.length;
  const effectiveSize = pageSize === 0 ? Math.max(1, totalItems) : pageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectiveSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRecords = pageSize === 0 ? allRecords : allRecords.slice((safePage - 1) * effectiveSize, safePage * effectiveSize);

  return (
      <>
        <MobileSkeleton variant="chart" />
        <div className="hidden md:flex p-12 items-center justify-center space-x-2 text-xs font-mono text-slate-500">
          <RefreshCw className="w-4 h-4 animate-spin text-sky-500" />
          <span>Loading dividend ledger...</span>
        </div>
      </>
    );
  }

  const allRecords = sortedRecords;
  const totalItems = allRecords.length;
  const effectiveSize = pageSize === 0 ? Math.max(1, totalItems) : pageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectiveSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRecords = pageSize === 0 ? allRecords : allRecords.slice((safePage - 1) * effectiveSize, safePage * effectiveSize);

  // Apple Wallet-style monthly grouping for mobile payout ledger
  const groupedMobileRecords: Array<{ key: string; label: string; total: number; items: typeof paginatedRecords }> = [];
  {
    const map = new Map<string, { key: string; label: string; total: number; items: typeof paginatedRecords }>();
    for (const d of paginatedRecords) {
      const dt = new Date(d.paidOn);
      const valid = !Number.isNaN(dt.getTime());
      const key = valid ? `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}` : 'unknown';
      const label = valid
        ? dt.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
        : 'Other Payouts';
      let g = map.get(key);
      if (!g) {
        g = { key, label, total: 0, items: [] };
        map.set(key, g);
        groupsPush(g);
      }
      g.total += Number(d.amount || 0);
      g.items.push(d);
    }
    function groupsPush(g: { key: string; label: string; total: number; items: typeof paginatedRecords }) {
      groupedMobileRecords.push(g);
    }
  }

  return (
    <div className="space-y-4">
      {/* Mobile-Only iOS Large Title */}
      <div className="md:hidden px-1 pt-1">
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
          Dividends
        </h1>
        <p className="text-xs font-mono text-slate-500 dark:text-zinc-400 mt-0.5 privacy-mask">
          {fmt(calData?.projectedAnnual ?? 0)} / yr projected &bull; {calData?.portfolioYield ?? 0}% yield
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] min-w-0">
          <div className="text-[0.625rem] sm:text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">Total Received</div>
          <div className="text-base sm:text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 truncate privacy-mask">
            {fmt(divData?.totalDividendsReceived ?? 0)}
          </div>
          <div className="text-[0.625rem] sm:text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 mt-0.5 truncate">{divData?.count ?? 0} payouts</div>
        </div>
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] min-w-0">
          <div className="text-[0.625rem] sm:text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">Projected Annual Income</div>
          <div className="text-base sm:text-xl font-bold font-mono text-slate-900 dark:text-white mt-1 truncate privacy-mask">
            {fmt(calData?.projectedAnnual ?? 0)}
          </div>
          <div className="text-[0.625rem] sm:text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 mt-0.5 truncate">
            Avg {fmt(calData?.monthlyAverage ?? 0)} / mo
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1 p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] min-w-0">
          <div className="text-[0.625rem] sm:text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">Effective Portfolio Yield</div>
          <div className="text-base sm:text-xl font-bold font-mono text-amber-500 dark:text-amber-400 mt-1 truncate">
            {calData?.portfolioYield ?? 0}%
          </div>
          <div className="text-[0.625rem] sm:text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 mt-0.5 truncate">Weighted by market value</div>
        </div>
      </div>

      {/* 12-Month Forecast Bar Chart */}
      <div
        onContextMenu={(e) =>
          openContextMenu(e, 'Dividend Forecast Chart', [
            { id: 'layout-grouped', label: 'Grouped Bars', icon: <BarChart2 className="w-3.5 h-3.5" />, checked: barLayout === 'GROUPED', onClick: () => setBarLayout('GROUPED') },
            { id: 'layout-stacked', label: 'Stacked Bars', icon: <BarChart2 className="w-3.5 h-3.5" />, checked: barLayout === 'STACKED', onClick: () => setBarLayout('STACKED') },
            { type: 'separator' },
            { id: 'proj', label: 'Projected Bars', icon: <Coins className="w-3.5 h-3.5" />, checked: showProjected, onClick: () => setShowProjected((p) => !p) },
            { id: 'recv', label: 'Received Bars', icon: <Coins className="w-3.5 h-3.5" />, checked: showReceived, onClick: () => setShowReceived((p) => !p) },
            { id: 'grid', label: 'Grid Lines', icon: <Grid3X3 className="w-3.5 h-3.5" />, checked: showGrid, onClick: () => setShowGrid((p) => !p) }
          ])
        }
        className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <Coins className="w-4 h-4 text-amber-500" />
            <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Monthly Dividend Forecast & History
            </h3>
          </div>

          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setSettingsOpen((prev) => !prev)}
              title="Chart Settings"
              className={`h-8 w-8 flex items-center justify-center rounded-lg border transition active:scale-[0.98] cursor-pointer ${
                settingsOpen
                  ? 'bg-sky-50 dark:bg-[#161c2c] text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800/50'
                  : 'bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border-slate-200 dark:border-[#242838] text-slate-600 dark:text-zinc-300'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>

            <GlassPopover
              open={settingsOpen}
              onClose={() => setSettingsOpen(false)}
              title="Dividends Chart Settings"
              widthClass="w-60"
              contentClassName="space-y-4"
            >
                <div className="space-y-1.5">
                  <div className="text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Bar Layout
                  </div>
                  <SegmentedControl
                    fullWidth
                    value={barLayout}
                    onChange={setBarLayout}
                    options={[
                      { id: 'GROUPED', label: 'Grouped' },
                      { id: 'STACKED', label: 'Stacked' }
                    ]}
                  />
                </div>

                <div className="pt-2.5 border-t border-slate-100 dark:border-[#1e222d] space-y-2">
                  <div className="text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Series & Display
                  </div>

                  {([
                    { label: 'Projected Bars', value: showProjected, toggle: () => setShowProjected((p) => !p) },
                    { label: 'Received Bars', value: showReceived, toggle: () => setShowReceived((p) => !p) },
                    { label: 'Grid Lines', value: showGrid, toggle: () => setShowGrid((p) => !p) }
                  ]).map((item) => (
                    <div key={item.label} className="flex items-center justify-between text-xs">
                      <span className="text-slate-700 dark:text-zinc-300">{item.label}</span>
                      <button
                        type="button"
                        onClick={item.toggle}
                        className={`h-5 w-9 rounded-full transition-colors p-0.5 cursor-pointer ${
                          item.value ? 'bg-sky-500' : 'bg-slate-300 dark:bg-[#242838]'
                        }`}
                      >
                        <div
                          className={`h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                            item.value ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  ))}
                </div>
            </GlassPopover>
          </div>
        </div>
        <AnimateInView minHeightClass="h-48 sm:h-60" className="h-48 sm:h-60 touch-pan-y">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={calData?.monthlyForecast || []} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
              {showGrid && <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a1d26' : '#e2e8f0'} vertical={false} />}
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis orientation="right" width={40} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${curr}${v}`} />
              <Tooltip
                position={isMobile ? { y: 4 } : undefined}
                wrapperStyle={{ pointerEvents: 'none', zIndex: 10 }}
                cursor={<RoundedBarCursor isDark={isDark} />}
                content={({ active, payload, label }) => {
                  if (!active || !payload || !payload.length) return null;
                  return (
                    <div className="relative p-2.5 rounded-2xl text-xs font-mono shadow-[0_14px_34px_-8px_rgba(0,0,0,0.5)] text-slate-900 dark:text-zinc-100 overflow-hidden">
                      <LiquidGlassLayer variant="tooltip" className="rounded-2xl" />
                      <div className="relative z-10 space-y-1">
                      <div className="text-[0.625rem] font-semibold text-slate-600 dark:text-zinc-300 border-b border-slate-200/80 dark:border-zinc-800 pb-1">
                        {label}
                      </div>
                      {payload.map((entry: any) => (
                        <div key={entry.dataKey} className="flex items-center justify-between space-x-4 text-[0.6875rem]">
                          <span className="flex items-center space-x-1.5 text-slate-500 dark:text-zinc-400">
                            <span className="w-2 h-2 rounded-xs inline-block" style={{ backgroundColor: entry.color }} />
                            <span>{entry.name}:</span>
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-white privacy-mask">
                            {fmt(Number(entry.value ?? 0))}
                          </span>
                        </div>
                      ))}
                      </div>
                    </div>
                  );
                }}
              />
              {showProjected && (
                <Bar
                  dataKey="projected"
                  name="Projected"
                  fill="#f59e0b"
                  stackId={barLayout === 'STACKED' ? 'div' : undefined}
                  radius={barLayout === 'STACKED' && showReceived ? [0, 0, 0, 0] : [4, 4, 0, 0]}
                  isAnimationActive
                  animationDuration={650}
                  animationEasing="ease-out"
                />
              )}
              {showReceived && (
                <Bar
                  dataKey="historical"
                  name="Received"
                  fill="#10b981"
                  stackId={barLayout === 'STACKED' ? 'div' : undefined}
                  radius={[4, 4, 0, 0]}
                  isAnimationActive
                  animationDuration={650}
                  animationEasing="ease-out"
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </AnimateInView>
      </div>

      {/* Payout Ledger */}
      <div
        onContextMenu={(e) =>
          openContextMenu(e, 'Dividend Payout Ledger', [
            { id: 'clear-sort', label: 'Clear Sort Order', icon: <ArrowUpDown className="w-3.5 h-3.5" />, disabled: sortKey === null, onClick: () => setSortKey(null) },
            { id: 'reset-page', label: 'Show 25 Per Page', icon: <RotateCcw className="w-3.5 h-3.5" />, disabled: pageSize === 25, onClick: () => setPageSize(25) }
          ])
        }
        className="rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]"
      >
        <div className="p-3.5 border-b border-slate-200 dark:border-[#1e222d] bg-slate-50 dark:bg-[#0d0f14] flex items-center space-x-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider font-mono text-slate-900 dark:text-white">
            Dividend Payout Ledger
          </h3>
          <span className="text-[0.625rem] font-mono rounded-md px-2 py-0.5 bg-slate-200/70 dark:bg-[#1a1e28] text-slate-700 dark:text-zinc-300">
            {totalItems}
          </span>
        </div>
        {/* Mobile Apple Wallet-Style Month-Grouped Ledger */}
        <div className="sm:hidden p-3 space-y-4 bg-slate-50/70 dark:bg-[#090b10]">
          {groupedMobileRecords.length === 0 ? (
            <div className="py-8 text-center text-xs font-mono text-slate-400">
              No dividend payouts recorded yet.
            </div>
          ) : (
            groupedMobileRecords.map((group) => (
              <div key={group.key} className="space-y-1.5">
                <div className="px-1.5 flex items-center justify-between">
                  <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
                    {group.label}
                  </span>
                  <span className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums privacy-mask">
                    +{fmt(group.total)}
                  </span>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] divide-y divide-slate-100 dark:divide-[#1a1d26] overflow-hidden">
                  {group.items.map((d) => {
                    const dt = new Date(d.paidOn);
                    const shortDate = !Number.isNaN(dt.getTime())
                      ? dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                      : d.paidOn;
                    return (
                      <div
                        key={d.id}
                        onClick={() => onSelectStock?.(d.ticker)}
                        className="px-3.5 py-3 flex items-center justify-between gap-3 active:bg-slate-50 dark:active:bg-[#141720] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <HoldingLogo ticker={d.ticker} logoUrl={d.logoUrl} name={d.name} />
                          <div className="min-w-0">
                            <div className="text-[0.8125rem] font-semibold text-slate-900 dark:text-white truncate">
                              {d.name || d.ticker}
                            </div>
                            <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                              {shortDate} &bull; <span className="privacy-mask">{d.quantity}</span> sh
                            </div>
                          </div>
                        </div>
                        <div className="text-right font-mono shrink-0">
                          <div className="text-[0.8125rem] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums privacy-mask">
                            +{fmt(d.amount)}
                          </div>
                          <div className="text-[0.625rem] text-slate-500 dark:text-zinc-400 tabular-nums">
                            {fmt(d.grossAmountPerShare)}/sh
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
                <th onClick={() => handleSort('paidOn')} className="py-2.5 px-3.5 cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center space-x-1">
                    <span>Date</span>
                    {renderSortIcon('paidOn')}
                  </div>
                </th>
                <th onClick={() => handleSort('name')} className="py-2.5 px-3.5 cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center space-x-1">
                    <span>Instrument</span>
                    {renderSortIcon('name')}
                  </div>
                </th>
                <th onClick={() => handleSort('quantity')} className="py-2.5 px-3.5 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center justify-end space-x-1">
                    <span>Shares</span>
                    {renderSortIcon('quantity')}
                  </div>
                </th>
                <th onClick={() => handleSort('grossAmountPerShare')} className="py-2.5 px-3.5 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center justify-end space-x-1">
                    <span>Per Share</span>
                    {renderSortIcon('grossAmountPerShare')}
                  </div>
                </th>
                <th onClick={() => handleSort('amount')} className="py-2.5 px-3.5 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center justify-end space-x-1">
                    <span>Net Payout</span>
                    {renderSortIcon('amount')}
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a1d26] text-xs font-mono">
              {paginatedRecords.map((d) => (
                <tr
                  key={d.id}
                  onClick={() => onSelectStock?.(d.ticker)}
                  onContextMenu={(e) =>
                    openContextMenu(e, `${d.ticker} — Dividend`, [
                      ...(onSelectStock ? [{ id: 'open-detail', label: 'View Stock Details', icon: <BarChart2 className="w-3.5 h-3.5" />, onClick: () => onSelectStock(d.ticker) }] : []),
                      { id: 'copy-ticker', label: `Copy Ticker (${d.ticker})`, icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(d.ticker) },
                      { id: 'copy-name', label: 'Copy Instrument Name', icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(d.name || d.ticker) },
                      { id: 'copy-payout', label: `Copy Payout (${fmt(d.amount)})`, icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(fmt(d.amount)) },
                      { type: 'separator' },
                      { id: 'clear-sort', label: 'Clear Table Sort', icon: <ArrowUpDown className="w-3.5 h-3.5" />, disabled: sortKey === null, onClick: () => setSortKey(null) }
                    ])
                  }
                  className="hover:bg-slate-50 dark:hover:bg-[#141720] transition-colors cursor-pointer"
                >
                  <td className="py-2.5 px-3.5 text-slate-500 dark:text-zinc-400">{new Date(d.paidOn).toLocaleDateString()}</td>
                  <td className="py-2.5 px-3.5 font-sans">
                    <div className="flex items-center space-x-2.5">
                      <HoldingLogo ticker={d.ticker} logoUrl={d.logoUrl} name={d.name} />
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white leading-tight">{d.name || d.ticker}</div>
                        <div className="text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">{d.ticker}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-3.5 text-right text-slate-600 dark:text-zinc-300 privacy-mask">{d.quantity}</td>
                  <td className="py-2.5 px-3.5 text-right text-slate-600 dark:text-zinc-300">{fmt(d.grossAmountPerShare)}</td>
                  <td className="py-2.5 px-3.5 text-right font-bold text-emerald-600 dark:text-emerald-400 privacy-mask">+{fmt(d.amount)}</td>
                </tr>
              ))}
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
