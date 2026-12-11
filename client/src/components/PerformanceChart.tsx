import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine
} from 'recharts';
import { TrendingUp, TrendingDown, Award, RefreshCw, BarChart2, Shield, Settings, Grid3X3, Activity, ArrowUpRight, Download } from 'lucide-react';
import { PortfolioSummary, PerformanceSummaryData, PerformancePoint } from '../types';
import { ApiService } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { useContextMenu } from '../context/ContextMenuContext';
import { useIsMobile } from '../hooks/useIsMobile';
import { hapticSelection, hapticTap } from '../utils/haptics';
import { SegmentedControl } from './SegmentedControl';
import { GlassTooltipCard } from './LiquidGlass';
import { GlassPopover } from './GlassOverlay';
import { GlassSwitch } from './GlassSwitch';
import { currencySymbol, formatCurrency } from '../utils/format';
import { downloadCsv } from '../utils/exportUtils';

interface PerformanceChartProps {
  summary: PortfolioSummary;
}

type TimeRange = '1D' | '1W' | '1M' | '3M' | '6M' | 'YTD' | '1Y' | 'MAX';
type Benchmark = 'SP500' | 'MSCI_WORLD' | 'NONE';
type DisplayMode = 'PERCENT' | 'VALUE';

const RANGES: TimeRange[] = ['1D', '1W', '1M', '3M', '6M', 'YTD', '1Y', 'MAX'];

export const PerformanceChart: React.FC<PerformanceChartProps> = React.memo(({ summary }) => {
  const isMobile = useIsMobile();
  const [range, setRange] = useState<TimeRange>(() => {
    const saved = localStorage.getItem('p212_chart_range') as TimeRange | null;
    return saved && RANGES.includes(saved) ? saved : 'MAX';
  });
  const [benchmark, setBenchmark] = useState<Benchmark>(() => {
    const saved = localStorage.getItem('p212_chart_benchmark') as Benchmark | null;
    return saved === 'SP500' || saved === 'MSCI_WORLD' || saved === 'NONE' ? saved : 'SP500';
  });
  const [displayMode, setDisplayMode] = useState<DisplayMode>(() => {
    return localStorage.getItem('p212_chart_mode') === 'PERCENT' ? 'PERCENT' : 'VALUE';
  });
  const [showNetDeposits, setShowNetDeposits] = useState<boolean>(() => {
    const saved = localStorage.getItem('p212_chart_deposits');
    return saved === null ? true : saved === 'true';
  });
  const [showGrid, setShowGrid] = useState<boolean>(() => {
    const saved = localStorage.getItem('p212_chart_grid');
    return saved === null ? true : saved === 'true';
  });
  const [showLumpSum, setShowLumpSum] = useState<boolean>(() => {
    const saved = localStorage.getItem('p212_chart_lumpsum');
    return saved === 'true';
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [data, setData] = useState<PerformanceSummaryData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [scrubPoint, setScrubPoint] = useState<PerformancePoint | null>(null);
  const lastScrubDateRef = useRef<string | null>(null);
  const { resolvedTheme } = useTheme();

  const isDark = resolvedTheme === 'dark';
  const { openContextMenu } = useContextMenu();
  const curr = currencySymbol(summary?.currency || 'EUR');
  const formatCurr = (v: number) => formatCurrency(v, summary?.currency || 'EUR');

  /** Compact axis label: 1 234 567 → "1.23M", 12 345 → "12.3k", 999 → "999" */
  const formatAxisVal = (v: number): string => {
    const abs = Math.abs(v);
    if (abs >= 1_000_000) return `${curr}${(v / 1_000_000).toFixed(2)}M`;
    if (abs >= 1_000) return `${curr}${(v / 1_000).toFixed(1)}k`;
    return `${curr}${v.toFixed(0)}`;
  };

  const handleExportCsv = () => {
    if (!data?.points?.length) return;
    const headers = [
      'Date',
      'Portfolio Value',
      'Net Deposits',
      'Unrealized P&L',
      'Unrealized P&L %',
      'Portfolio Return %',
      'S&P 500 Value (DCA)',
      'S&P 500 Return %',
      'MSCI World Value (DCA)',
      'MSCI World Return %'
    ];
    const rows = data.points.map((p) => [
      p.date,
      p.portfolioValue,
      p.netDeposits,
      p.unrealizedPpl,
      p.unrealizedPplPercent,
      p.portfolioReturnPercent,
      p.sp500Value,
      p.sp500ReturnPercent,
      p.msciWorldValue,
      p.msciWorldReturnPercent
    ]);
    downloadCsv(`portfolio-performance-${range.toLowerCase()}.csv`, headers, rows);
  };

  useEffect(() => {
    localStorage.setItem('p212_chart_range', range);
    let cancelled = false;
    setLoading(true);
    ApiService.getPerformance(range)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => console.error('Failed to load performance:', err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [range]);

  // Silently re-sync chart & KPIs whenever live portfolio summary updates
  const prevSummaryRef = useRef<{ totalValue?: number; totalPpl?: number }>({});
  useEffect(() => {
    if (!summary) return;
    const prev = prevSummaryRef.current;
    const changed =
      prev.totalValue !== undefined &&
      (prev.totalValue !== summary.totalValue || prev.totalPpl !== summary.totalPpl);
    prevSummaryRef.current = { totalValue: summary.totalValue, totalPpl: summary.totalPpl };
    if (!changed) return;

    let cancelled = false;
    ApiService.getPerformance(range)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {
        // silent background sync
      });
    return () => {
      cancelled = true;
    };
  }, [summary?.totalValue, summary?.totalPpl, range]);

  useEffect(() => {
    localStorage.setItem('p212_chart_benchmark', benchmark);
  }, [benchmark]);

  useEffect(() => {
    localStorage.setItem('p212_chart_mode', displayMode);
  }, [displayMode]);

  useEffect(() => {
    localStorage.setItem('p212_chart_deposits', String(showNetDeposits));
  }, [showNetDeposits]);

  useEffect(() => {
    localStorage.setItem('p212_chart_grid', String(showGrid));
  }, [showGrid]);

  useEffect(() => {
    localStorage.setItem('p212_chart_lumpsum', String(showLumpSum));
  }, [showLumpSum]);

  const isReturnPositive = (data?.totalReturnPercent ?? 0) >= 0;
  const alphaValue =
    benchmark === 'SP500' ? data?.alpha?.sp500 ?? 0 : benchmark === 'MSCI_WORLD' ? data?.alpha?.msciWorld ?? 0 : 0;

  const strokeColor = isReturnPositive ? '#10b981' : '#f43f5e';
  const fillColor = isReturnPositive ? '#10b981' : '#f43f5e';
  const gridColor = isDark ? '#1a1d26' : '#e2e8f0';
  const axisColor = isDark ? '#64748b' : '#94a3b8';

  const CustomTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    const point: PerformancePoint = payload[0].payload;

    // Use pre-computed server fields; never re-derive them on the client
    const netDep = point.netDeposits ?? point.investedCapital ?? 0;
    const unrealized = point.unrealizedPpl;
    const unrealizedPct = point.unrealizedPplPercent;
    const portRetPct = point.portfolioReturnPercent;

    const benchmarkRetPct = benchmark === 'SP500'
      ? point.sp500ReturnPercent
      : point.msciWorldReturnPercent;
    const benchmarkVal = benchmark === 'SP500'
      ? point.sp500Value
      : point.msciWorldValue;
    const lumpRetPct = benchmark === 'SP500'
      ? (point.sp500LumpSumReturnPercent ?? 0)
      : (point.msciWorldLumpSumReturnPercent ?? 0);
    const lumpVal = benchmark === 'SP500'
      ? (point.sp500LumpSumValue ?? 0)
      : (point.msciWorldLumpSumValue ?? 0);

    const pctSign = (n: number) => n >= 0 ? '+' : '';
    const colorPct = (n: number) => n >= 0
      ? 'text-emerald-600 dark:text-emerald-400'
      : 'text-rose-600 dark:text-rose-400';

    return (
      <GlassTooltipCard className="p-3.5 min-w-[230px]" contentClassName="space-y-1.5">
        {/* Header */}
        <div className="text-[0.625rem] text-slate-500 dark:text-zinc-400 border-b border-slate-200/80 dark:border-zinc-800 pb-1.5 flex justify-between items-center">
          <span className="font-semibold text-slate-800 dark:text-zinc-200">{point.date}</span>
          <span className="text-[0.625rem] px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 dark:bg-sky-950/80 dark:text-sky-400">{range}</span>
        </div>

        {/* Portfolio value */}
        <div className="flex justify-between items-center space-x-3 pt-0.5">
          <span className="text-slate-500 dark:text-zinc-400">Valuation</span>
          <span className="font-bold text-slate-900 dark:text-white text-sm privacy-mask">{formatCurr(point.portfolioValue)}</span>
        </div>

        {/* Net deposits */}
        <div className="flex justify-between items-center space-x-3">
          <span className="flex items-center space-x-1.5 text-slate-500 dark:text-zinc-400">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 dark:bg-cyan-400 inline-block" />
            <span>Net Deposits</span>
          </span>
          <span className="font-semibold text-cyan-600 dark:text-cyan-300 privacy-mask">{formatCurr(netDep)}</span>
        </div>

        {/* Unrealized P&L */}
        <div className="flex justify-between items-center space-x-3">
          <span className="text-slate-500 dark:text-zinc-400">Unrealized P&amp;L</span>
          <span className={`font-bold privacy-mask ${colorPct(unrealized)}`}>
            {pctSign(unrealized)}{formatCurr(unrealized)}{' '}
            <span className="text-[0.625rem] font-normal text-slate-500 dark:text-zinc-300">
              ({pctSign(unrealizedPct)}{unrealizedPct.toFixed(2)}%)
            </span>
          </span>
        </div>

        {/* Period return */}
        <div className="flex justify-between items-center space-x-3 pt-1 border-t border-slate-200/80 dark:border-zinc-800">
          <span className="text-slate-500 dark:text-zinc-400">{range} Return</span>
          <span className={`font-bold ${colorPct(portRetPct)}`}>
            {pctSign(portRetPct)}{portRetPct.toFixed(2)}%
          </span>
        </div>

        {/* Benchmark */}
        {benchmark !== 'NONE' && (
          <>
            <div className="flex justify-between items-center space-x-3 text-[0.6875rem] text-amber-600 dark:text-amber-400">
              <span className="flex items-center space-x-1">
                <span className="w-1.5 h-1.5 rounded-sm bg-amber-400 inline-block" />
                <span>{benchmark === 'SP500' ? 'S&P 500 (DCA)' : 'MSCI World (DCA)'}</span>
              </span>
              <span>
                {pctSign(benchmarkRetPct)}{benchmarkRetPct.toFixed(2)}%
                {benchmarkVal > 0 && (
                  <span className="text-slate-500 dark:text-zinc-400 ml-1 privacy-mask">({formatCurr(benchmarkVal)})</span>
                )}
              </span>
            </div>

            {showLumpSum && (
              <div className="flex justify-between items-center space-x-3 text-[0.6875rem] text-violet-600 dark:text-violet-400">
                <span className="flex items-center space-x-1">
                  <span className="w-1.5 h-1.5 rounded-sm bg-violet-400 inline-block" />
                  <span>{benchmark === 'SP500' ? 'S&P 500 (Lump)' : 'MSCI (Lump)'}</span>
                </span>
                <span>
                  {pctSign(lumpRetPct)}{lumpRetPct.toFixed(2)}%
                  {lumpVal > 0 && (
                    <span className="text-slate-500 dark:text-zinc-400 ml-1 privacy-mask">({formatCurr(lumpVal)})</span>
                  )}
                </span>
              </div>
            )}
          </>
        )}
      </GlassTooltipCard>
    );
  };

  const parseChartDateParts = (d: string): { year?: string; month: number; day: number } | null => {
    if (!d) return null;
    if (d.includes('-')) {
      const p = d.split('-');
      if (p.length >= 3) return { year: p[0], month: Number(p[1]), day: Number(p[2]) };
    }
    const datePart = d.split(' ')[0];
    if (datePart.includes('/')) {
      const p = datePart.split('/');
      if (p.length >= 2) return { month: Number(p[0]), day: Number(p[1]) };
    }
    return null;
  };

  const { axisTicks, monthStartDates, dayStartDates } = useMemo(() => {
    const pts = data?.points;
    if (!pts?.length || (range !== 'MAX' && range !== '1Y' && range !== 'YTD' && range !== '6M' && range !== '3M' && range !== '1M' && range !== '1W')) {
      return { axisTicks: undefined, monthStartDates: new Set<string>(), dayStartDates: new Set<string>() };
    }
    const minIdxGap = Math.max(1, Math.floor(pts.length * 0.045));
    const seen = new Set<string>();
    const monthStarts = new Set<string>();
    const dayStarts = new Set<string>();
    const entries: Array<{ idx: number; date: string }> = [];
    if (range === '1W') {
      const seenMid = new Set<string>();
      pts.forEach((pt, idx) => {
        const datePart = pt.date?.split(' ')[0];
        if (!datePart) return;
        if (!seen.has(datePart)) {
          seen.add(datePart);
          dayStarts.add(pt.date);
          entries.push({ idx, date: pt.date });
        } else if (!seenMid.has(datePart) && idx - entries[entries.length - 1].idx >= Math.max(3, Math.floor(pts.length / 12))) {
          seenMid.add(datePart);
          entries.push({ idx, date: pt.date });
        }
      });
    } else if (range === '6M' || range === '3M' || range === '1M') {
      const seenSub = new Set<string>();
      pts.forEach((pt, idx) => {
        const parsed = parseChartDateParts(pt.date);
        if (!parsed) return;
        const ym = `${parsed.year || ''}-${parsed.month}`;
        const day = parsed.day;
        if (!seen.has(ym)) {
          seen.add(ym);
          monthStarts.add(pt.date);
          entries.push({ idx, date: pt.date });
        } else if (range === '1M') {
          const bucket = Math.floor(day / 5);
          const bKey = `${ym}-${bucket}`;
          if (day >= 5 && !seenSub.has(bKey)) {
            seenSub.add(bKey);
            entries.push({ idx, date: pt.date });
          }
        } else if (range === '3M') {
          const bucket = day >= 20 ? 2 : day >= 10 ? 1 : 0;
          const bKey = `${ym}-${bucket}`;
          if (bucket > 0 && !seenSub.has(bKey)) {
            seenSub.add(bKey);
            entries.push({ idx, date: pt.date });
          }
        } else if (day >= 15 && !seenSub.has(ym)) {
          seenSub.add(ym);
          entries.push({ idx, date: pt.date });
        }
      });
    } else {
      pts.forEach((pt, idx) => {
        const parts = pt.date?.split('-');
        if (!parts || parts.length < 2) return;
        const key = range === 'MAX' ? parts[0] : `${parts[0]}-${parts[1]}`;
        if (key && !seen.has(key)) {
          seen.add(key);
          entries.push({ idx, date: pt.date });
        }
      });
    }
    if (entries.length >= 2 && entries[1].idx - entries[0].idx < minIdxGap) {
      entries.shift();
    }
    if (range === 'MAX') {
      const lastIdx = pts.length - 1;
      const lastDate = pts[lastIdx]?.date;
      if (lastDate && (entries.length === 0 || lastIdx - entries[entries.length - 1].idx >= minIdxGap)) {
        entries.push({ idx: lastIdx, date: lastDate });
      }
    }
    return { axisTicks: entries.map((e) => e.date), monthStartDates: monthStarts, dayStartDates: dayStarts };
  }, [range, data?.points]);

  useEffect(() => {
    setScrubPoint(null);
    lastScrubDateRef.current = null;
  }, [range]);

  const handleChartScrub = (state: { activePayload?: Array<{ payload?: PerformancePoint }> } | null) => {
    const pt = state?.activePayload?.[0]?.payload;
    if (!pt || !pt.date) return;
    if (lastScrubDateRef.current !== pt.date) {
      lastScrubDateRef.current = pt.date;
      if (isMobile) hapticSelection();
    }
    setScrubPoint(pt);
  };

  const clearChartScrub = () => {
    if (lastScrubDateRef.current !== null || scrubPoint !== null) {
      lastScrubDateRef.current = null;
      setScrubPoint(null);
    }
  };

  return (
    <div
      onContextMenu={(e) =>
        openContextMenu(e, 'Performance Chart', [
          { id: 'mode-val', label: `Valuation (${curr.trim()})`, icon: <BarChart2 className="w-3.5 h-3.5" />, checked: displayMode === 'VALUE', onClick: () => setDisplayMode('VALUE') },
          { id: 'mode-pct', label: '% Return Mode', icon: <TrendingUp className="w-3.5 h-3.5" />, checked: displayMode === 'PERCENT', onClick: () => setDisplayMode('PERCENT') },
          { type: 'separator' },
          { id: 'bench-sp', label: 'Benchmark: S&P 500', icon: <Award className="w-3.5 h-3.5" />, checked: benchmark === 'SP500', onClick: () => setBenchmark('SP500') },
          { id: 'bench-msci', label: 'Benchmark: MSCI World', icon: <Award className="w-3.5 h-3.5" />, checked: benchmark === 'MSCI_WORLD', onClick: () => setBenchmark('MSCI_WORLD') },
          { id: 'bench-none', label: 'Benchmark: None', icon: <Award className="w-3.5 h-3.5" />, checked: benchmark === 'NONE', onClick: () => setBenchmark('NONE') },
          { type: 'separator' },
          { id: 'net-dep', label: 'Net Deposits Line', icon: <Activity className="w-3.5 h-3.5" />, checked: showNetDeposits, disabled: displayMode === 'PERCENT', onClick: () => setShowNetDeposits((p) => !p) },
          { id: 'lump-sum', label: 'Lump-Sum Benchmark', icon: <TrendingUp className="w-3.5 h-3.5" />, checked: showLumpSum, disabled: benchmark === 'NONE', onClick: () => setShowLumpSum((p) => !p) },
          { id: 'grid', label: 'Grid Lines', icon: <Grid3X3 className="w-3.5 h-3.5" />, checked: showGrid, onClick: () => setShowGrid((p) => !p) },
          { type: 'separator' },
          { id: 'export-csv', label: `Export ${range} CSV`, icon: <Download className="w-3.5 h-3.5" />, disabled: !data?.points?.length, onClick: handleExportCsv }
        ])
      }
      className="md:p-5 md:rounded-xl md:bg-white md:dark:bg-[#101217] md:border md:border-slate-200 md:dark:border-[#1e222d] md:shadow-xs space-y-3 md:space-y-4"
    >
      {/* Header & Horizon Pills */}
      <div className="flex items-center justify-between gap-2 px-0.5 md:px-0">
        <div className="flex items-center space-x-2 min-w-0">
          <BarChart2 className="w-4 h-4 text-sky-500 shrink-0" />
          <h2 className="text-xs sm:text-sm font-semibold tracking-tight uppercase text-slate-900 dark:text-white truncate">
            <span className="md:hidden">Performance</span>
            <span className="hidden md:inline">Historical Performance &amp; Benchmark Alpha</span>
          </h2>
        </div>

        <div className="flex items-center justify-end space-x-2 min-w-0">
          <div className="hidden md:block">
            <SegmentedControl
              scrollable
              value={range}
              onChange={(r) => {
                hapticSelection();
                setRange(r);
              }}
              options={RANGES.map((r) => ({ id: r, label: r }))}
            />
          </div>

          <div className="relative shrink-0">
            <button
              onClick={() => {
                hapticTap();
                setSettingsOpen((prev) => !prev);
              }}
              title="Chart Settings"
              aria-label="Chart Settings"
              className={`h-10 w-10 md:h-8 md:w-8 flex items-center justify-center rounded-lg border transition active:scale-[0.98] cursor-pointer ${settingsOpen
                ? 'bg-sky-50 dark:bg-[#161c2c] text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800/50'
                : 'bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border-slate-200 dark:border-[#242838] text-slate-600 dark:text-zinc-300'
                }`}
            >
              <Settings className="w-4 h-4" />
            </button>

            <GlassPopover
              open={settingsOpen}
              onClose={() => setSettingsOpen(false)}
              title="Chart Settings"
              widthClass="w-64"
              contentClassName="space-y-4"
            >
              <div className="space-y-1.5">
                <div className="text-[0.625rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
                  Y-Axis Display
                </div>
                <SegmentedControl
                  fullWidth
                  value={displayMode}
                  onChange={setDisplayMode}
                  options={[
                    { id: 'VALUE', label: `Valuation (${curr.trim()})` },
                    { id: 'PERCENT', label: '% Return' }
                  ]}
                />
              </div>

              <div className="pt-2.5 border-t border-slate-100 dark:border-[#1e222d] space-y-1.5">
                <div className="text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Benchmark Overlay
                </div>
                <SegmentedControl
                  fullWidth
                  size="xs"
                  value={benchmark}
                  onChange={setBenchmark}
                  options={[
                    { id: 'SP500', label: 'S&P 500' },
                    { id: 'MSCI_WORLD', label: 'MSCI' },
                    { id: 'NONE', label: 'None' }
                  ]}
                />
              </div>

              <div className="pt-2.5 border-t border-slate-100 dark:border-[#1e222d] space-y-2">
                <div className="text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Overlays
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className={displayMode === 'PERCENT' ? 'text-slate-400 dark:text-zinc-500' : 'text-slate-700 dark:text-zinc-300'}>
                    Net Deposits Line {displayMode === 'PERCENT' ? '(€ mode)' : ''}
                  </span>
                  <GlassSwitch
                    checked={showNetDeposits}
                    onChange={setShowNetDeposits}
                    disabled={displayMode === 'PERCENT'}
                    ariaLabel="Net Deposits"
                    size="sm"
                    tone="sky"
                  />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className={benchmark === 'NONE' ? 'text-slate-400 dark:text-zinc-500' : 'text-slate-700 dark:text-zinc-300'}>
                    Lump-Sum Benchmark
                  </span>
                  <GlassSwitch
                    checked={showLumpSum}
                    onChange={setShowLumpSum}
                    disabled={benchmark === 'NONE'}
                    ariaLabel="Lump-Sum Benchmark"
                    size="sm"
                    tone="sky"
                  />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-700 dark:text-zinc-300">Grid Lines</span>
                  <GlassSwitch
                    checked={showGrid}
                    onChange={setShowGrid}
                    ariaLabel="Grid Lines"
                    size="sm"
                    tone="sky"
                  />
                </div>
              </div>
            </GlassPopover>
          </div>
        </div>
      </div>

      {/* KPI Strip: Desktop 6-col grid above chart; Mobile horizontal half-card peek strip below chart */}
      {(() => {
        const cardCls =
          'w-[44vw] min-w-[152px] md:w-auto md:min-w-0 shrink-0 snap-start p-3 md:p-3.5 rounded-2xl md:rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]';
        const cards = (
          <>
            {/* Net Return */}
            <div className={cardCls}>
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 flex items-center justify-between gap-1">
                <span className="truncate">{range} Net Return</span>
                {data?.xirr !== undefined && (
                  <span title="Annualised Money-Weighted Return (XIRR)" className="text-[0.625rem] text-sky-600 dark:text-sky-400 shrink-0">
                    XIRR {data.xirr >= 0 ? '+' : ''}{data.xirr}%
                  </span>
                )}
              </div>
              <div className={`text-base font-bold font-mono mt-1 flex items-center space-x-1 ${isReturnPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {isReturnPositive ? <TrendingUp className="w-3.5 h-3.5 shrink-0" /> : <TrendingDown className="w-3.5 h-3.5 shrink-0" />}
                <span>{isReturnPositive ? '+' : ''}{data?.totalReturnPercent ?? 0}%</span>
              </div>
              <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 truncate privacy-mask">
                {isReturnPositive ? '+' : ''}{data ? formatCurr(data.totalReturn) : '—'}
              </div>
            </div>

            {/* Net Deposits */}
            <div className={cardCls}>
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">Net Deposits</div>
              <div className="text-base font-bold font-mono text-cyan-600 dark:text-cyan-400 mt-1 truncate privacy-mask">
                {data ? formatCurr(data.netDeposits) : '—'}
              </div>
              <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 truncate">Cumulative Inflows</div>
            </div>

            {/* Unrealized P&L */}
            <div className={cardCls}>
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">Unrealized P&amp;L</div>
              <div className={`text-base font-bold font-mono mt-1 truncate privacy-mask ${(data?.unrealizedPpl ?? 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {(data?.unrealizedPpl ?? 0) >= 0 ? '+' : ''}{data ? formatCurr(data.unrealizedPpl) : '—'}
              </div>
              <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 truncate">Open Positions P&amp;L</div>
            </div>

            {/* Period High */}
            <div className={cardCls}>
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">{range} High</div>
              <div className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 flex items-center space-x-1 truncate privacy-mask">
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{data ? formatCurr(data.periodHigh) : '—'}</span>
              </div>
              <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 truncate">Period Peak</div>
            </div>

            {/* Alpha vs Market */}
            <div className={cardCls}>
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 flex items-center justify-between gap-1">
                <span className="truncate">Alpha vs Market</span>
                {data?.beta !== undefined && (
                  <span title="90-Day Regression Beta vs S&P 500" className="text-[0.625rem] text-slate-400 dark:text-zinc-500 shrink-0">
                    β {data.beta.toFixed(2)}
                  </span>
                )}
              </div>
              <div className={`text-base font-bold font-mono mt-1 flex items-center space-x-1 ${alphaValue >= 0 ? 'text-sky-600 dark:text-sky-400' : 'text-amber-600 dark:text-amber-400'}`}>
                <Award className="w-3.5 h-3.5 shrink-0" />
                <span>{alphaValue >= 0 ? '+' : ''}{alphaValue}%</span>
              </div>
              <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 truncate">
                {benchmark === 'SP500' ? 'vs S&P 500' : benchmark === 'MSCI_WORLD' ? 'vs MSCI World' : 'No benchmark'}
              </div>
            </div>

            {/* Max Drawdown & Risk */}
            <div className={cardCls}>
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">Risk &amp; Drawdown</div>
              <div className="text-base font-bold font-mono text-rose-600 dark:text-rose-400 mt-1 flex items-center space-x-1">
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span>-{data?.maxDrawdown ?? 0}%</span>
              </div>
              <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 flex items-center justify-between gap-1 truncate">
                <span>Sharpe <strong className="text-slate-700 dark:text-zinc-200">{data?.sharpeRatio?.toFixed(2) ?? '—'}</strong></span>
                <span>Vol <strong className="text-slate-700 dark:text-zinc-200">{data?.volatility !== undefined ? `${data.volatility}%` : '—'}</strong></span>
              </div>
            </div>
          </>
        );

        return (
          <div className="hidden md:grid md:grid-cols-3 lg:grid-cols-6 gap-3">
            {cards}
          </div>
        );
      })()}

      {/* Mobile-Only Apple Stocks Live Scrub Readout */}
      {data?.points?.length ? (
        <div className="md:hidden flex items-center justify-between gap-2 min-h-[1.75rem] px-0.5 font-mono">
          {scrubPoint ? (
            <>
              <div className="flex items-baseline gap-2 min-w-0">
                <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums privacy-mask">
                  {displayMode === 'PERCENT'
                    ? `${scrubPoint.portfolioReturnPercent >= 0 ? '+' : ''}${scrubPoint.portfolioReturnPercent.toFixed(2)}%`
                    : formatCurr(scrubPoint.portfolioValue)}
                </span>
                <span
                  className={`text-[0.6875rem] font-semibold tabular-nums ${scrubPoint.portfolioReturnPercent >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                    }`}
                >
                  {scrubPoint.portfolioReturnPercent >= 0 ? '+' : ''}{scrubPoint.portfolioReturnPercent.toFixed(2)}%
                </span>
              </div>
              <span className="text-[0.6875rem] font-semibold text-sky-600 dark:text-sky-400 tabular-nums shrink-0">
                {scrubPoint.date}
              </span>
            </>
          ) : (
            <>
              <span className="text-[0.6875rem] text-slate-400 dark:text-zinc-500">
                Drag chart to inspect
              </span>
              <span className="text-[0.6875rem] text-slate-500 dark:text-zinc-400 tabular-nums">
                {range} &bull; {isReturnPositive ? '+' : ''}{data.totalReturnPercent}%
              </span>
            </>
          )}
        </div>
      ) : null}

      {/* Chart Canvas */}
      <div
        className="sm:h-72 w-full touch-pan-y"
        onTouchEnd={clearChartScrub}
        onTouchCancel={clearChartScrub}
        onMouseLeave={clearChartScrub}
      >
        {loading ? (
          <div className="h-52 sm:h-full w-full rounded-lg bg-slate-100/70 dark:bg-[#141720] animate-pulse p-4 flex flex-col justify-between">
            <div className="flex justify-between">
              <div className="h-3 w-24 rounded bg-slate-200 dark:bg-[#1e222d]" />
              <div className="h-3 w-12 rounded bg-slate-200 dark:bg-[#1e222d]" />
            </div>
            <div className="flex items-end gap-2 h-32">
              {[35, 55, 42, 68, 52, 74, 62, 85, 78, 92, 84, 96].map((h, i) => (
                <div key={i} className="flex-1 rounded-t bg-slate-200/80 dark:bg-[#1e222d]" style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>
        ) : !data?.points?.length ? (
          <div className="h-52 sm:h-full flex flex-col items-center justify-center text-center space-y-1.5 text-slate-500 dark:text-zinc-400 text-xs font-mono border border-dashed border-slate-200 dark:border-[#1e222d] rounded-lg">
            <BarChart2 className="w-5 h-5 text-slate-400 dark:text-zinc-500" />
            <span>No historical market data available for {range}.</span>
            <span className="text-[0.625rem] text-slate-400 dark:text-zinc-500">Chart will populate as trades and market series load.</span>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="h-52 sm:h-[272px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={data?.points || []}
                  margin={{ top: 10, right: 0, left: 0, bottom: 0 }}
                  onMouseMove={handleChartScrub as any}
                  onMouseLeave={clearChartScrub}
                >
                  <defs>
                    <linearGradient id="portGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={fillColor} stopOpacity={0.28} />
                      <stop offset="95%" stopColor={fillColor} stopOpacity={0.0} />
                    </linearGradient>
                  </defs>

                  {showGrid && <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />}

                  <XAxis
                    dataKey="date"
                    ticks={axisTicks}
                    interval={range === 'MAX' || range === '1Y' || range === 'YTD' || range === '6M' || range === '3M' || range === '1M' || range === '1W' ? 'preserveEnd' : undefined}
                    minTickGap={range === '6M' || range === '3M' || range === '1M' || range === '1W' ? 22 : range === 'MAX' || range === '1Y' || range === 'YTD' ? 28 : 20}
                    stroke={axisColor}
                    tick={{ fontSize: 10, fill: axisColor }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(d: string) => {
                      if (!d) return '';
                      if (range === '1W') {
                        const [datePart, timePart] = d.split(' ');
                        if (timePart) {
                          if (dayStartDates.has(d)) {
                            const day = datePart.includes('/') ? datePart.split('/')[1] : datePart.split('-')[2];
                            return `${Number(day)} ${timePart}`;
                          }
                          return timePart;
                        }
                        const parts = datePart.split('-');
                        if (parts.length >= 3) {
                          const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                          const dayNum = Number(parts[2]);
                          const firstDate = data?.points?.[0]?.date;
                          if (d === firstDate || dayNum === 1) {
                            return `${MONTHS[Number(parts[1]) - 1] || parts[1]} ${dayNum}`;
                          }
                          return String(dayNum);
                        }
                        return d;
                      }
                      if (range === '6M' || range === '3M' || range === '1M') {
                        const parsed = parseChartDateParts(d);
                        if (parsed) {
                          const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                          if (monthStartDates.has(d)) {
                            const mName = MONTHS[parsed.month - 1] || String(parsed.month);
                            return `${mName} ${parsed.day}`;
                          }
                          return String(parsed.day);
                        }
                      }
                      if (d.includes(':')) return d;
                      const parts = d.split('-');
                      if (parts.length >= 3) {
                        const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                        if (range === 'MAX') {
                          const lastDate = data?.points?.[data.points.length - 1]?.date;
                          if (d === lastDate) {
                            return MONTHS[Number(parts[1]) - 1] || parts[0];
                          }
                          return parts[0];
                        }
                        if (range === '1Y' || range === 'YTD') {
                          const mIdx = Number(parts[1]) - 1;
                          const mName = MONTHS[mIdx] || parts[1];
                          return mIdx === 0 ? `${mName} ${parts[0]}` : mName;
                        }
                        if (range === '6M' || range === '3M' || range === '1M') {
                          const dayNum = Number(parts[2]);
                          if (monthStartDates.has(d)) {
                            const mName = MONTHS[Number(parts[1]) - 1] || parts[1];
                            return `${mName} ${dayNum}`;
                          }
                          return String(dayNum);
                        }
                        return `${parts[1]}/${parts[2]}`;
                      }
                      return d;
                    }}
                  />

                  <YAxis
                    yAxisId="leftAxis"
                    orientation="right"
                    stroke={axisColor}
                    domain={displayMode === 'PERCENT' ? ['auto', 'auto'] : [0, 'auto']}
                    tick={{ fontSize: 10, fill: axisColor }}
                    tickLine={false}
                    axisLine={false}
                    width={42}
                    tickFormatter={(v) =>
                      displayMode === 'PERCENT'
                        ? `${v > 0 ? '+' : ''}${Number(v).toFixed(1)}%`
                        : formatAxisVal(v)
                    }
                  />

                  <Tooltip
                    content={<CustomTooltip />}
                    position={isMobile ? { y: 4 } : undefined}
                    wrapperStyle={{ pointerEvents: 'none', zIndex: 10 }}
                    cursor={{ stroke: axisColor, strokeWidth: 1, strokeDasharray: '3 3' }}
                  />

                  {/* Break-even reference line in % mode */}
                  {displayMode === 'PERCENT' && (
                    <ReferenceLine
                      yAxisId="leftAxis"
                      y={0}
                      stroke={axisColor}
                      strokeDasharray="2 4"
                      strokeWidth={1}
                    />
                  )}

                  {/* Portfolio area */}
                  <Area
                    yAxisId="leftAxis"
                    type="monotone"
                    dataKey={displayMode === 'PERCENT' ? 'portfolioReturnPercent' : 'portfolioValue'}
                    stroke={strokeColor}
                    strokeWidth={2.2}
                    fillOpacity={1}
                    fill="url(#portGradient)"
                    isAnimationActive
                    animationDuration={750}
                    animationEasing="ease-out"
                    dot={false}
                  />

                  {/* Net deposits line */}
                  {displayMode === 'VALUE' && showNetDeposits && (
                    <Line
                      yAxisId="leftAxis"
                      type="monotone"
                      dataKey="netDeposits"
                      stroke="#22d3ee"
                      strokeWidth={1.8}
                      strokeDasharray="4 3"
                      dot={false}
                      isAnimationActive
                      animationDuration={750}
                      animationEasing="ease-out"
                    />
                  )}

                  {/* Benchmark overlay (DCA) */}
                  {benchmark !== 'NONE' && (
                    <Line
                      yAxisId="leftAxis"
                      type="monotone"
                      name={benchmark === 'SP500' ? 'S&P 500' : 'MSCI World'}
                      dataKey={
                        displayMode === 'PERCENT'
                          ? benchmark === 'SP500' ? 'sp500ReturnPercent' : 'msciWorldReturnPercent'
                          : benchmark === 'SP500' ? 'sp500Value' : 'msciWorldValue'
                      }
                      stroke="#fbbf24"
                      strokeWidth={2}
                      strokeDasharray="5 3"
                      dot={false}
                      connectNulls
                      isAnimationActive
                      animationDuration={750}
                      animationEasing="ease-out"
                    />
                  )}

                  {/* Benchmark overlay (Lump-Sum) */}
                  {benchmark !== 'NONE' && showLumpSum && (
                    <Line
                      yAxisId="leftAxis"
                      type="monotone"
                      name={benchmark === 'SP500' ? 'S&P 500 (Lump)' : 'MSCI (Lump)'}
                      dataKey={
                        displayMode === 'PERCENT'
                          ? benchmark === 'SP500' ? 'sp500LumpSumReturnPercent' : 'msciWorldLumpSumReturnPercent'
                          : benchmark === 'SP500' ? 'sp500LumpSumValue' : 'msciWorldLumpSumValue'
                      }
                      stroke="#a78bfa"
                      strokeWidth={1.7}
                      strokeDasharray="2 3"
                      dot={false}
                      connectNulls
                      isAnimationActive
                      animationDuration={750}
                      animationEasing="ease-out"
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {/* Mobile Apple Stocks-style Range Selector below the chart */}
            <div className="md:hidden pt-1">
              <SegmentedControl
                fullWidth
                size="xs"
                value={range}
                onChange={(r) => {
                  hapticSelection();
                  setRange(r);
                }}
                options={RANGES.map((r) => ({ id: r, label: r }))}
              />
            </div>

            {/* Chart Legend */}
            <div className="flex items-center flex-wrap gap-x-4 gap-y-1 px-1 text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400">
              <span className="flex items-center space-x-1.5">
                <span className="w-5 h-0.5 rounded" style={{ backgroundColor: strokeColor }} />
                <span className="text-slate-700 dark:text-zinc-300">Portfolio</span>
              </span>
              {displayMode === 'VALUE' && showNetDeposits && (
                <span className="flex items-center space-x-1.5">
                  <span className="w-5 h-0.5 rounded border-t-2 border-dashed border-cyan-500" style={{ display: 'inline-block', background: 'transparent' }} />
                  <span>Net Deposits</span>
                </span>
              )}
              {benchmark !== 'NONE' && (
                <span className="flex items-center space-x-1.5">
                  <span className="w-5 h-0.5 rounded border-t-2 border-dashed border-amber-400" style={{ display: 'inline-block', background: 'transparent' }} />
                  <span>{benchmark === 'SP500' ? 'S&P 500 (DCA)' : 'MSCI World (DCA)'}</span>
                </span>
              )}
              {benchmark !== 'NONE' && showLumpSum && (
                <span className="flex items-center space-x-1.5">
                  <span className="w-5 h-0.5 rounded border-t-2 border-dotted border-violet-400" style={{ display: 'inline-block', background: 'transparent' }} />
                  <span>{benchmark === 'SP500' ? 'S&P 500 (Lump)' : 'MSCI (Lump)'}</span>
                </span>
              )}
              <span className="ml-auto text-[0.625rem] tabular-nums">
                {data && displayMode === 'VALUE' && (
                  <span>
                    H: <span className="text-emerald-500 dark:text-emerald-400 privacy-mask">{formatCurr(data.periodHigh)}</span>
                    {' · '}
                    L: <span className="text-rose-500 dark:text-rose-400 privacy-mask">{formatCurr(data.periodLow)}</span>
                  </span>
                )}
              </span>
            </div>
            {/* Mobile-Only Horizontal Half-Card Peek Strip for Performance Stats */}
            <div className="md:hidden pt-1 flex flex-nowrap overflow-x-auto no-scrollbar apple-scroll-peek gap-2.5 -mx-3 px-3 pr-8 snap-x snap-mandatory">
              <div className="w-[42vw] min-w-[144px] shrink-0 snap-start p-3 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] shadow-xs">
                <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">{range} Return</div>
                <div className={`text-sm font-bold font-mono mt-1 ${isReturnPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {isReturnPositive ? '+' : ''}{data?.totalReturnPercent ?? 0}%
                </div>
                <div className="text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400 truncate privacy-mask">
                  {data?.xirr !== undefined ? `XIRR ${data.xirr >= 0 ? '+' : ''}${data.xirr}%` : data ? formatCurr(data.totalReturn) : '—'}
                </div>
              </div>
              <div className="w-[42vw] min-w-[144px] shrink-0 snap-start p-3 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] shadow-xs">
                <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">Net Deposits</div>
                <div className="text-sm font-bold font-mono text-cyan-600 dark:text-cyan-400 mt-1 truncate privacy-mask">
                  {data ? formatCurr(data.netDeposits) : '—'}
                </div>
                <div className="text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400 truncate">Inflows</div>
              </div>
              <div className="w-[42vw] min-w-[144px] shrink-0 snap-start p-3 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] shadow-xs">
                <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">{range} High</div>
                <div className="text-sm font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 truncate privacy-mask">
                  {data ? formatCurr(data.periodHigh) : '—'}
                </div>
                <div className="text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400 truncate">Period Peak</div>
              </div>
              <div className="w-[42vw] min-w-[144px] shrink-0 snap-start p-3 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] shadow-xs">
                <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">Alpha &amp; Beta</div>
                <div className={`text-sm font-bold font-mono mt-1 ${alphaValue >= 0 ? 'text-sky-600 dark:text-sky-400' : 'text-amber-600 dark:text-amber-400'}`}>
                  {alphaValue >= 0 ? '+' : ''}{alphaValue}%
                </div>
                <div className="text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400 truncate">
                  {data?.beta !== undefined ? `β ${data.beta.toFixed(2)}` : 'vs Benchmark'}
                </div>
              </div>
              <div className="w-[44vw] min-w-[152px] shrink-0 snap-start p-3 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] shadow-xs">
                <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">Risk &amp; Drawdown</div>
                <div className="text-sm font-bold font-mono text-rose-600 dark:text-rose-400 mt-1">
                  -{data?.maxDrawdown ?? 0}%
                </div>
                <div className="text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400 truncate">
                  Sharpe {data?.sharpeRatio?.toFixed(2) ?? '—'} &bull; Vol {data?.volatility !== undefined ? `${data.volatility}%` : '—'}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
