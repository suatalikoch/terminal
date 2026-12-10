import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import { ShieldAlert, TrendingUp, Award, Layers, Calendar, Settings, Search, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { PerformancePoint, PortfolioSnapshotRecord, PortfolioSummary } from '../types';
import { ApiService } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { HoldingLogo } from './HoldingLogo';
import { TablePagination } from './TablePagination';
import { useIsMobile } from '../hooks/useIsMobile';
import { AnimateInView } from './AnimateInView';
import { RoundedBarCursor } from './RoundedBarCursor';
import { SegmentedControl } from './SegmentedControl';
import { LiquidGlassLayer } from './LiquidGlass';
import { GlassPopover } from './GlassOverlay';

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

interface AnalyticsViewProps {
  summary: PortfolioSummary;
  onSelectStock: (ticker: string) => void;
}

type HoldingSortKey = 'name' | 'sector' | 'weight' | 'value' | 'ppl';
type HoldingFilter = 'ALL' | 'WINNERS' | 'LOSERS';

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ summary, onSelectStock }) => {
  const isMobile = useIsMobile();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [search, setSearch] = useState('');
  const [pnlFilter, setPnlFilter] = useState<HoldingFilter>('ALL');
  const [sortKey, setSortKey] = useState<HoldingSortKey | null>(null);
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [perfPoints, setPerfPoints] = useState<PerformancePoint[]>([]);
  const [snapshots, setSnapshots] = useState<PortfolioSnapshotRecord[]>([]);
  const [pnlMode, setPnlMode] = useState<'AMOUNT' | 'PERCENT'>(() => {
    return localStorage.getItem('p212_pnl_contrib_mode') === 'PERCENT' ? 'PERCENT' : 'AMOUNT';
  });
  const [pnlSettingsOpen, setPnlSettingsOpen] = useState(false);
  const [mobileSection, setMobileSection] = useState<'SUMMARY' | 'RETURNS' | 'HOLDINGS'>('SUMMARY');
  const pnlMenuRef = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  useEffect(() => {
    localStorage.setItem('p212_pnl_contrib_mode', pnlMode);
  }, [pnlMode]);

  useEffect(() => {
    if (!pnlSettingsOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (pnlMenuRef.current && !pnlMenuRef.current.contains(e.target as Node)) {
        setPnlSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [pnlSettingsOpen]);

  useEffect(() => {
    ApiService.getPerformance('MAX')
      .then((res) => setPerfPoints(res.points || []))
      .catch(() => setPerfPoints([]));
    ApiService.getSnapshots()
      .then((res) => setSnapshots(res.snapshots || []))
      .catch(() => setSnapshots([]));
  }, []);

  const monthlyMatrix = useMemo(() => {
    if (perfPoints.length < 2) return [];
    const byYear = new Map<number, { months: Array<number | null>; total: number | null }>();
    const sorted = [...perfPoints].sort((a, b) => a.date.localeCompare(b.date));

    // Group points by YYYY-MM to compute month-over-month compounded return %
    const monthSnapshots: Array<{ year: number; month: number; startRet: number; endRet: number }> = [];
    let prevEndRet = sorted[0].portfolioReturnPercent;
    let curKey = '';
    let curYear = 0;
    let curMonth = 0;
    let curStartRet = prevEndRet;
    let curEndRet = prevEndRet;

    sorted.forEach((pt, idx) => {
      const dt = new Date(pt.date);
      if (isNaN(dt.getTime())) return;
      const y = dt.getFullYear();
      const m = dt.getMonth();
      const key = `${y}-${m}`;
      if (key !== curKey) {
        if (curKey !== '') {
          monthSnapshots.push({ year: curYear, month: curMonth, startRet: curStartRet, endRet: curEndRet });
          curStartRet = curEndRet;
        } else if (idx === 0) {
          curStartRet = pt.portfolioReturnPercent;
        }
        curKey = key;
        curYear = y;
        curMonth = m;
      }
      curEndRet = pt.portfolioReturnPercent;
    });
    if (curKey !== '') {
      monthSnapshots.push({ year: curYear, month: curMonth, startRet: curStartRet, endRet: curEndRet });
    }

    monthSnapshots.forEach(({ year, month, startRet, endRet }) => {
      const denom = 1 + startRet / 100;
      const pct = denom > 0.0001 ? Number((((1 + endRet / 100) / denom - 1) * 100).toFixed(2)) : 0;
      if (!byYear.has(year)) {
        byYear.set(year, { months: Array(12).fill(null), total: null });
      }
      byYear.get(year)!.months[month] = pct;
    });

    return Array.from(byYear.entries())
      .sort(([a], [b]) => b - a)
      .map(([year, row]) => {
        const compounded = row.months.reduce<number>(
          (acc, val) => (val !== null ? acc * (1 + val / 100) : acc),
          1
        );
        const hasAny = row.months.some((v) => v !== null);
        return {
          year,
          months: row.months,
          total: hasAny ? Number(((compounded - 1) * 100).toFixed(2)) : null
        };
      });
  }, [perfPoints]);

  const curr =
    summary.currency === 'EUR' ? '€' : summary.currency === 'USD' ? '$' : summary.currency === 'GBP' ? '£' : `${summary.currency} `;
  const fmt = (n: number) => `${curr}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const metrics = useMemo(() => {
    const positions = summary.positions || [];
    const winners = positions.filter((p) => p.ppl >= 0);
    const losers = positions.filter((p) => p.ppl < 0);
    const winRate = positions.length > 0 ? Math.round((winners.length / positions.length) * 100) : 0;

    // Herfindahl-Hirschman Index (0..10000); 100 - HHI/100 yields a 0..100 diversification score
    const hhi = positions.reduce((acc, p) => acc + p.weight * p.weight, 0);
    const divScore = Math.max(0, Math.min(100, Math.round(100 - hhi / 100)));

    const avgWinnerPct =
      winners.length > 0 ? Number((winners.reduce((s, p) => s + p.returnPercent, 0) / winners.length).toFixed(2)) : 0;
    const avgLoserPct =
      losers.length > 0 ? Number((losers.reduce((s, p) => s + p.returnPercent, 0) / losers.length).toFixed(2)) : 0;

    const pnlContributors = [...positions]
      .sort((a, b) =>
        pnlMode === 'PERCENT'
          ? Math.abs(b.returnPercent) - Math.abs(a.returnPercent)
          : Math.abs(b.ppl) - Math.abs(a.ppl)
      )
      .slice(0, 12)
      .map((p) => ({
        ticker: p.ticker.replace(/_US_EQ$|_EQ$/, ''),
        name: p.name,
        ppl: Number(p.ppl.toFixed(2)),
        returnPercent: p.returnPercent
      }));

    const currencyMap = new Map<string, number>();
    positions.forEach((p) => {
      const c = p.currency || summary.currency || 'EUR';
      currencyMap.set(c, (currencyMap.get(c) || 0) + p.value);
    });
    const currencyBreakdown = Array.from(currencyMap.entries())
      .map(([code, value]) => ({
        code,
        value,
        pct: summary.totalValue > 0 ? Number(((value / summary.totalValue) * 100).toFixed(1)) : 0
      }))
      .sort((a, b) => b.value - a.value);

    const sortedByWeight = [...positions].sort((a, b) => b.weight - a.weight);

    return {
      winnersCount: winners.length,
      losersCount: losers.length,
      winRate,
      divScore,
      avgWinnerPct,
      avgLoserPct,
      pnlContributors,
      currencyBreakdown,
      sortedByWeight
    };
  }, [summary, pnlMode]);

  useEffect(() => {
    setPage(1);
  }, [search, pnlFilter, sortKey, sortDir, pageSize]);

  const handleSort = (key: HoldingSortKey) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir('desc');
    } else if (sortDir === 'desc') {
      setSortDir('asc');
    } else {
      setSortKey(null);
    }
  };

  const renderSortIcon = (key: HoldingSortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="w-3 h-3 text-slate-400 dark:text-zinc-600" />;
    return sortDir === 'desc' ? (
      <ArrowDown className="w-3 h-3 text-sky-500" />
    ) : (
      <ArrowUp className="w-3 h-3 text-sky-500" />
    );
  };

  const tableHoldings = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = metrics.sortedByWeight.filter((p) => {
      if (pnlFilter === 'WINNERS' && p.ppl < 0) return false;
      if (pnlFilter === 'LOSERS' && p.ppl >= 0) return false;
      if (
        q &&
        !p.ticker.toLowerCase().includes(q) &&
        !p.name.toLowerCase().includes(q) &&
        !(p.sector || 'Other').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    if (!sortKey) return base;

    return [...base].sort((a, b) => {
      const asc = sortDir === 'asc';
      if (sortKey === 'name') {
        return asc ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
      }
      if (sortKey === 'sector') {
        const sA = a.sector || 'Other';
        const sB = b.sector || 'Other';
        return asc ? sA.localeCompare(sB) : sB.localeCompare(sA);
      }
      const vA = a[sortKey];
      const vB = b[sortKey];
      return asc ? vA - vB : vB - vA;
    });
  }, [metrics.sortedByWeight, search, pnlFilter, sortKey, sortDir]);

  const paginated = useMemo(() => {
    if (pageSize === 0) return tableHoldings;
    const start = (page - 1) * pageSize;
    return tableHoldings.slice(start, start + pageSize);
  }, [tableHoldings, page, pageSize]);

  return (
    <div className="space-y-4">
      {/* Mobile-Only iOS Large Title */}
      <div className="md:hidden px-1 pt-1">
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
          Risk &amp; Analytics
        </h1>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
          Diversification {metrics.divScore}/100 &bull; {summary.positions.length} holdings
        </p>
      </div>

      {/* Mobile-Only Horizontal Half-Card Peek Strip (Law of Closure) */}
      <div className="md:hidden apple-scroll-peek -mx-3 px-3 flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
        <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
          <div className="flex items-center justify-between text-[0.625rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
            <span>Diversification</span>
            <ShieldAlert className="w-3.5 h-3.5 text-sky-500 shrink-0" />
          </div>
          <div className="text-lg font-bold font-mono text-sky-600 dark:text-sky-400 mt-1 tabular-nums">
            {metrics.divScore}<span className="text-xs font-normal text-slate-400">/100</span>
          </div>
          <div className="text-[0.625rem] text-slate-400 mt-0.5 truncate">{summary.positions.length} active holdings</div>
        </div>

        <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
          <div className="flex items-center justify-between text-[0.625rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
            <span>Top 5 Weight</span>
            <Layers className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          </div>
          <div className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-1 tabular-nums">
            {summary.topHoldingsConcentration.top5.toFixed(1)}%
          </div>
          <div className="text-[0.625rem] text-slate-400 mt-0.5 truncate">Top 3: {summary.topHoldingsConcentration.top3.toFixed(1)}%</div>
        </div>

        <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
          <div className="flex items-center justify-between text-[0.625rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
            <span>Win Rate</span>
            <Award className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          </div>
          <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {metrics.winRate}%
          </div>
          <div className="text-[0.625rem] text-slate-400 mt-0.5 truncate">{metrics.winnersCount}W / {metrics.losersCount}L</div>
        </div>

        <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
          <div className="flex items-center justify-between text-[0.625rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
            <span>Avg W / L</span>
            <TrendingUp className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          </div>
          <div className="text-sm font-bold font-mono mt-1.5 flex items-center space-x-1 tabular-nums">
            <span className="text-emerald-600 dark:text-emerald-400">+{metrics.avgWinnerPct}%</span>
            <span className="text-slate-400 text-xs">/</span>
            <span className="text-rose-500">{metrics.avgLoserPct}%</span>
          </div>
          <div className="text-[0.625rem] text-slate-400 mt-0.5 truncate">Total {summary.totalReturnPercent >= 0 ? '+' : ''}{summary.totalReturnPercent}%</div>
        </div>
      </div>

      {/* Mobile-Only Apple Health Segmented Sub-View Switcher */}
      <div className="md:hidden">
        <SegmentedControl
          fullWidth
          value={mobileSection}
          onChange={setMobileSection}
          options={[
            { id: 'SUMMARY', label: 'Summary' },
            { id: 'RETURNS', label: 'Returns' },
            { id: 'HOLDINGS', label: 'Holdings' }
          ]}
        />
      </div>

      {/* Desktop Top Risk & Performance Metrics (Unchanged) */}
      <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-1 text-[0.625rem] sm:text-[0.625rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
            <span className="truncate">Diversification Score</span>
            <ShieldAlert className="w-3.5 h-3.5 text-sky-500 shrink-0" />
          </div>
          <div className="text-base sm:text-xl font-bold font-mono text-sky-600 dark:text-sky-400 mt-1 truncate">
            {metrics.divScore} / 100
          </div>
          <div className="text-[0.625rem] sm:text-[0.6875rem] text-slate-400 mt-0.5 truncate">
            {summary.positions.length} active holdings
          </div>
        </div>

        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-1 text-[0.625rem] sm:text-[0.625rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
            <span className="truncate">Top 5 Concentration</span>
            <Layers className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          </div>
          <div className="text-base sm:text-xl font-bold font-mono text-slate-900 dark:text-white mt-1 truncate">
            {summary.topHoldingsConcentration.top5.toFixed(1)}%
          </div>
          <div className="text-[0.625rem] sm:text-[0.6875rem] text-slate-400 mt-0.5 truncate">
            Top 3: {summary.topHoldingsConcentration.top3.toFixed(1)}% &bull; Top 10: {summary.topHoldingsConcentration.top10.toFixed(1)}%
          </div>
        </div>

        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-1 text-[0.625rem] sm:text-[0.625rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
            <span className="truncate">Position Win Rate</span>
            <Award className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          </div>
          <div className="text-base sm:text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 truncate">
            {metrics.winRate}%
          </div>
          <div className="text-[0.625rem] sm:text-[0.6875rem] text-slate-400 mt-0.5 truncate">
            {metrics.winnersCount} winners / {metrics.losersCount} losers
          </div>
        </div>

        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-1 text-[0.625rem] sm:text-[0.625rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
            <span className="truncate">Avg Winner vs Loser</span>
            <TrendingUp className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          </div>
          <div className="text-sm sm:text-lg font-bold font-mono mt-1 flex items-center space-x-1.5 sm:space-x-2 truncate">
            <span className="text-emerald-600 dark:text-emerald-400">+{metrics.avgWinnerPct}%</span>
            <span className="text-slate-400 text-xs">/</span>
            <span className="text-rose-500">{metrics.avgLoserPct}%</span>
          </div>
          <div className="text-[0.625rem] sm:text-[0.6875rem] text-slate-400 mt-0.5 truncate">
            Total Return: {summary.totalReturnPercent >= 0 ? '+' : ''}{summary.totalReturnPercent}%
          </div>
        </div>
      </div>

      {/* P&L Contribution Chart + Currency Exposure */}
      <div className={`${mobileSection === 'SUMMARY' ? 'grid' : 'hidden md:grid'} grid-cols-1 lg:grid-cols-3 gap-4`}>
        <div className="lg:col-span-2 p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Top P&amp;L Contributors
            </h2>
            <div className="relative" ref={pnlMenuRef}>
              <button
                type="button"
                onClick={() => setPnlSettingsOpen((prev) => !prev)}
                title="Contributor Display Settings"
                className={`h-7 w-7 flex items-center justify-center rounded-lg border transition active:scale-[0.98] cursor-pointer ${
                  pnlSettingsOpen
                    ? 'bg-sky-50 dark:bg-[#161c2c] text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800/50'
                    : 'bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border-slate-200 dark:border-[#242838] text-slate-600 dark:text-zinc-300'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
              </button>

              <GlassPopover
                open={pnlSettingsOpen}
                onClose={() => setPnlSettingsOpen(false)}
                title="P&L Display"
                widthClass="w-48"
                className="p-3"
                contentClassName="space-y-2"
              >
                  <div className="text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Metric Display
                  </div>
                  <SegmentedControl
                    fullWidth
                    size="xs"
                    value={pnlMode}
                    onChange={(m) => {
                      setPnlMode(m);
                      setPnlSettingsOpen(false);
                    }}
                    options={[
                      { id: 'AMOUNT', label: `Amount (${curr.trim()})` },
                      { id: 'PERCENT', label: 'Return %' }
                    ]}
                  />
              </GlassPopover>
            </div>
          </div>
          <AnimateInView minHeightClass="h-48 sm:h-64" className="h-48 sm:h-64 touch-pan-y">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.pnlContributors} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a1d26' : '#e2e8f0'} vertical={false} />
                <XAxis dataKey="ticker" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis
                  orientation="right"
                  width={44}
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) =>
                    pnlMode === 'PERCENT' ? `${v > 0 ? '+' : ''}${v}%` : `${curr}${v}`
                  }
                />
                <Tooltip
                  position={isMobile ? { y: 4 } : undefined}
                  wrapperStyle={{ pointerEvents: 'none', zIndex: 10 }}
                  cursor={<RoundedBarCursor isDark={isDark} />}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const pt = payload[0].payload;
                    const val = pnlMode === 'PERCENT' ? pt.returnPercent : pt.ppl;
                    return (
                      <div className="relative p-2.5 rounded-2xl text-xs font-mono shadow-[0_14px_34px_-8px_rgba(0,0,0,0.5)] overflow-hidden">
                        <LiquidGlassLayer variant="tooltip" className="rounded-2xl" />
                        <div className="relative z-10">
                          <div className="font-semibold text-slate-900 dark:text-white">{pt.name} ({pt.ticker})</div>
                          <div className={`mt-0.5 font-semibold privacy-mask ${val >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                            {pt.ppl >= 0 ? '+' : ''}{fmt(pt.ppl)} ({pt.returnPercent >= 0 ? '+' : ''}{pt.returnPercent}%)
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey={pnlMode === 'PERCENT' ? 'returnPercent' : 'ppl'}
                  radius={[4, 4, 0, 0]}
                  isAnimationActive
                  animationDuration={650}
                  animationEasing="ease-out"
                >
                  {metrics.pnlContributors.map((entry, idx) => {
                    const val = pnlMode === 'PERCENT' ? entry.returnPercent : entry.ppl;
                    return <Cell key={idx} fill={val >= 0 ? '#10b981' : '#f43f5e'} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </AnimateInView>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3">
          <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
            Currency Exposure
          </h2>
          <div className="space-y-3 pt-1">
            {metrics.currencyBreakdown.map((c) => (
              <div key={c.code} className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span className="font-semibold text-slate-700 dark:text-zinc-200">{c.code}</span>
                  <span className="text-slate-500 dark:text-zinc-400 privacy-mask">
                    {c.pct}% &bull; {fmt(c.value)}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-[#1a1e28] overflow-hidden">
                  <div className="h-full bg-sky-500 rounded-full" style={{ width: `${Math.min(100, c.pct)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Monthly Returns Matrix */}
      {monthlyMatrix.length > 0 && (
        <div className={`${mobileSection === 'RETURNS' ? 'block' : 'hidden md:block'} rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs`}>
          <div className="p-4 border-b border-slate-200 dark:border-[#1e222d] flex items-center space-x-2">
            <Calendar className="w-4 h-4 text-sky-500" />
            <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Monthly Returns Matrix (%)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-center border-collapse text-[0.6875rem] font-mono">
              <thead>
                <tr className="bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[0.625rem] uppercase border-b border-slate-200 dark:border-[#1e222d]">
                  <th className="py-2.5 px-3 text-left">Year</th>
                  {MONTH_LABELS.map((m) => (
                    <th key={m} className="py-2.5 px-2">{m}</th>
                  ))}
                  <th className="py-2.5 px-3 text-right border-l border-slate-200 dark:border-[#1e222d]">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1a1d26]">
                {monthlyMatrix.map((row) => (
                  <tr key={row.year} className="hover:bg-slate-50 dark:hover:bg-[#141720]">
                    <td className="py-2.5 px-3 text-left font-bold text-slate-900 dark:text-white">{row.year}</td>
                    {row.months.map((val, idx) => (
                      <td
                        key={idx}
                        className={`py-2.5 px-2 font-semibold border-l border-slate-100 dark:border-[#1a1d26] ${
                          val === null
                            ? 'text-slate-300 dark:text-zinc-700 font-normal'
                            : val >= 0
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                            : 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {val !== null ? `${val >= 0 ? '+' : ''}${val.toFixed(1)}%` : '—'}
                      </td>
                    ))}
                    <td
                      className={`py-2.5 px-3 text-right font-bold border-l border-slate-200 dark:border-[#1e222d] ${
                        row.total === null
                          ? 'text-slate-300 dark:text-zinc-700 font-normal'
                          : row.total >= 0
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-400'
                          : 'bg-rose-500/20 text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {row.total !== null ? `${row.total >= 0 ? '+' : ''}${row.total.toFixed(1)}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Concentration & Risk Breakdown Table */}
      <div className={`${mobileSection === 'HOLDINGS' ? 'block' : 'hidden md:block'} rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs`}>
        <div className="p-3.5 border-b border-slate-200 dark:border-[#1e222d] bg-slate-50 dark:bg-[#0d0f14] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">
              Holdings Concentration &amp; Return
            </h2>
            <span className="text-[0.625rem] font-mono rounded-md px-2 py-0.5 bg-slate-200/70 dark:bg-[#1a1e28] text-slate-700 dark:text-zinc-300">
              {tableHoldings.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-auto">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter ticker or sector..."
                className="w-full sm:w-48 pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition"
              />
            </div>

            <SegmentedControl
              scrollable
              value={pnlFilter}
              onChange={setPnlFilter}
              options={[
                { id: 'ALL', label: 'All' },
                { id: 'WINNERS', label: 'Winners' },
                { id: 'LOSERS', label: 'Losers' }
              ]}
            />
          </div>
        </div>
        {/* Mobile Card List */}
        <div className="sm:hidden divide-y divide-slate-100 dark:divide-[#1a1d26]">
          {paginated.length > 0 ? (
            paginated.map((p) => (
              <div
                key={p.ticker}
                onClick={() => onSelectStock(p.ticker)}
                className="p-3 flex items-center justify-between gap-3 active:bg-slate-50 dark:active:bg-[#141720] cursor-pointer transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <HoldingLogo ticker={p.ticker} name={p.name} logoUrl={p.logoUrl} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{p.name}</div>
                    <div className="text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400 truncate">
                      {p.ticker} &bull; {p.sector || 'Other'} &bull; <span className="text-sky-600 dark:text-sky-400 font-semibold">{p.weight}%</span>
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono shrink-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white privacy-mask">{fmt(p.value)}</div>
                  <div className={`text-[0.625rem] font-semibold privacy-mask ${p.ppl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                    {p.ppl >= 0 ? '+' : ''}{fmt(p.ppl)} ({p.returnPercent >= 0 ? '+' : ''}{p.returnPercent}%)
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="py-8 px-4 text-center space-y-3">
              <div className="text-xs text-slate-400">No matching holdings found.</div>
              {(search || pnlFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setPnlFilter('ALL');
                  }}
                  className="px-3 py-1 rounded-lg text-[0.6875rem] font-medium bg-slate-100 dark:bg-[#1a1e28] text-sky-600 dark:text-sky-400 hover:bg-slate-200 dark:hover:bg-[#242838] transition cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>
          )}
        </div>

        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs font-mono">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[0.625rem] uppercase border-b border-slate-200 dark:border-[#1e222d]">
                <th onClick={() => handleSort('name')} className="py-2.5 px-4 cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center space-x-1">
                    <span>Asset</span>
                    {renderSortIcon('name')}
                  </div>
                </th>
                <th onClick={() => handleSort('sector')} className="py-2.5 px-4 cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center space-x-1">
                    <span>Sector</span>
                    {renderSortIcon('sector')}
                  </div>
                </th>
                <th onClick={() => handleSort('weight')} className="py-2.5 px-4 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center justify-end space-x-1">
                    <span>Weight</span>
                    {renderSortIcon('weight')}
                  </div>
                </th>
                <th onClick={() => handleSort('value')} className="py-2.5 px-4 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center justify-end space-x-1">
                    <span>Value</span>
                    {renderSortIcon('value')}
                  </div>
                </th>
                <th onClick={() => handleSort('ppl')} className="py-2.5 px-4 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center justify-end space-x-1">
                    <span>Unrealized P&amp;L</span>
                    {renderSortIcon('ppl')}
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a1d26]">
              {paginated.length > 0 ? (
                paginated.map((p) => (
                  <tr
                    key={p.ticker}
                    onClick={() => onSelectStock(p.ticker)}
                    className="hover:bg-slate-50 dark:hover:bg-[#141720] cursor-pointer transition"
                  >
                    <td className="py-2.5 px-4">
                      <div className="flex items-center space-x-2.5">
                        <HoldingLogo ticker={p.ticker} name={p.name} logoUrl={p.logoUrl} />
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">{p.name}</div>
                          <div className="text-[0.625rem] text-slate-400">{p.ticker}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-slate-500 dark:text-zinc-400">{p.sector || 'Other'}</td>
                    <td className="py-2.5 px-4 text-right font-semibold text-sky-600 dark:text-sky-400">{p.weight}%</td>
                    <td className="py-2.5 px-4 text-right text-slate-900 dark:text-white privacy-mask">{fmt(p.value)}</td>
                    <td className={`py-2.5 px-4 text-right font-semibold privacy-mask ${p.ppl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                      {p.ppl >= 0 ? '+' : ''}{fmt(p.ppl)} ({p.returnPercent >= 0 ? '+' : ''}{p.returnPercent}%)
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-8 text-center">
                    <div className="space-y-3">
                      <div className="text-xs font-sans text-slate-400">No matching holdings found.</div>
                      {(search || pnlFilter !== 'ALL') && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearch('');
                            setPnlFilter('ALL');
                          }}
                          className="px-3 py-1 rounded-lg text-[0.6875rem] font-sans font-medium bg-slate-100 dark:bg-[#1a1e28] text-sky-600 dark:text-sky-400 hover:bg-slate-200 dark:hover:bg-[#242838] transition cursor-pointer"
                        >
                          Reset Filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          totalItems={tableHoldings.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setPage(1);
          }}
        />
      </div>

      {/* Daily Portfolio Snapshot History */}
      {snapshots.length > 0 && (
        <div className="rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="p-4 border-b border-slate-200 dark:border-[#1e222d] bg-slate-50 dark:bg-[#0d0f14] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center space-x-2">
              <Calendar className="w-4 h-4 text-sky-500" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">
                Daily Portfolio Snapshots ({snapshots.length})
              </h3>
            </div>
            <span className="text-[0.625rem] text-slate-500 dark:text-zinc-400">
              Persisted daily in SQLite
            </span>
          </div>
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[0.625rem] uppercase border-b border-slate-200 dark:border-[#1e222d]">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4 text-right">Total Value</th>
                  <th className="py-2.5 px-4 text-right">Day Change</th>
                  <th className="py-2.5 px-4 text-right">Invested</th>
                  <th className="py-2.5 px-4 text-right">Free Cash</th>
                  <th className="py-2.5 px-4 text-right">Unrealized P&amp;L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1a1d26]">
                {[...snapshots].reverse().slice(0, 30).map((snap, idx, arr) => {
                  const prevSnap = arr[idx + 1];
                  const delta = prevSnap ? snap.totalValue - prevSnap.totalValue : null;
                  return (
                    <tr key={snap.date} className="hover:bg-slate-50 dark:hover:bg-[#141720] transition">
                      <td className="py-2 px-4 text-slate-700 dark:text-zinc-300 whitespace-nowrap">{snap.date}</td>
                      <td className="py-2 px-4 text-right font-semibold text-slate-900 dark:text-white privacy-mask whitespace-nowrap">
                        {fmt(snap.totalValue)}
                      </td>
                      <td className={`py-2 px-4 text-right font-semibold privacy-mask whitespace-nowrap ${
                        delta === null ? 'text-slate-400' : delta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
                      }`}>
                        {delta === null ? '—' : `${delta >= 0 ? '+' : ''}${fmt(delta)}`}
                      </td>
                      <td className="py-2 px-4 text-right text-slate-600 dark:text-zinc-300 privacy-mask whitespace-nowrap">
                        {fmt(snap.investedValue)}
                      </td>
                      <td className="py-2 px-4 text-right text-slate-600 dark:text-zinc-300 privacy-mask whitespace-nowrap">
                        {fmt(snap.freeCash)}
                      </td>
                      <td className={`py-2 px-4 text-right font-semibold privacy-mask whitespace-nowrap ${
                        snap.totalPpl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
                      }`}>
                        {snap.totalPpl >= 0 ? '+' : ''}{fmt(snap.totalPpl)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
