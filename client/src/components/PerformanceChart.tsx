import React, { useState, useEffect, useRef } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { TrendingUp, TrendingDown, Award, RefreshCw, BarChart2, Shield, Settings, Grid3X3, Activity } from 'lucide-react';
import { PortfolioSummary, PerformanceSummaryData, PerformancePoint } from '../types';
import { ApiService } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { useContextMenu } from '../context/ContextMenuContext';

interface PerformanceChartProps {
  summary: PortfolioSummary;
}

type TimeRange = '1D' | '1W' | '1M' | '3M' | '6M' | 'YTD' | '1Y' | 'MAX';
type Benchmark = 'SP500' | 'MSCI_WORLD' | 'NONE';
type DisplayMode = 'PERCENT' | 'VALUE';

const RANGES: TimeRange[] = ['1D', '1W', '1M', '3M', '6M', 'YTD', '1Y', 'MAX'];

export const PerformanceChart: React.FC<PerformanceChartProps> = ({ summary }) => {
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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<PerformanceSummaryData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const { resolvedTheme } = useTheme();

  const isDark = resolvedTheme === 'dark';
  const { openContextMenu } = useContextMenu();
  const curr =
    summary?.currency === 'EUR' ? '€' : summary?.currency === 'USD' ? '$' : summary?.currency === 'GBP' ? '£' : `${summary?.currency || 'EUR'} `;

  const formatCurr = (v: number) =>
    `${curr}${v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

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
    if (!settingsOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [settingsOpen]);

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
    const netDep = point.netDeposits ?? point.investedCapital ?? 0;
    const unrealized = point.unrealizedPpl ?? Number((point.portfolioValue - netDep).toFixed(2));
    const unrealizedPct = point.unrealizedPplPercent ?? (netDep > 0 ? Number(((unrealized / netDep) * 100).toFixed(2)) : 0);
    const benchmarkVal = benchmark === 'SP500' ? point.sp500Value : point.msciWorldValue;
    const benchmarkPct = benchmark === 'SP500' ? point.sp500ReturnPercent : point.msciWorldReturnPercent;

    return (
      <div className="p-3.5 rounded-xl border text-xs font-mono shadow-xl space-y-1.5 min-w-[215px] bg-white/95 dark:bg-[#12141a]/95 backdrop-blur-md border-slate-200 dark:border-[#242838] text-slate-900 dark:text-zinc-100">
        <div className="text-[10px] text-slate-500 dark:text-zinc-400 border-b border-slate-200/80 dark:border-zinc-800 pb-1 flex justify-between items-center">
          <span className="font-semibold text-slate-800 dark:text-zinc-200">{point.date}</span>
          <span className="text-[9px] px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 dark:bg-sky-950/80 dark:text-sky-400">{range}</span>
        </div>

        <div className="flex justify-between items-center space-x-3 pt-0.5">
          <span className="text-slate-500 dark:text-zinc-400">Valuation:</span>
          <span className="font-bold text-slate-900 dark:text-white text-sm privacy-mask">{formatCurr(point.portfolioValue)}</span>
        </div>

        <div className="flex justify-between items-center space-x-3">
          <span className="flex items-center space-x-1.5 text-slate-500 dark:text-zinc-400">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 dark:bg-cyan-400 inline-block" />
            <span>Net Deposits:</span>
          </span>
          <span className="font-semibold text-cyan-600 dark:text-cyan-300 privacy-mask">{formatCurr(netDep)}</span>
        </div>

        <div className="flex justify-between items-center space-x-3">
          <span className="text-slate-500 dark:text-zinc-400">Unrealized Gains:</span>
          <span className={`font-bold privacy-mask ${unrealized >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {unrealized >= 0 ? '+' : ''}{formatCurr(unrealized)}{' '}
            <span className="text-[10px] font-normal text-slate-500 dark:text-zinc-300">
              ({unrealized >= 0 ? '+' : ''}{unrealizedPct}%)
            </span>
          </span>
        </div>

        <div className="flex justify-between items-center space-x-3 pt-1 border-t border-slate-200/80 dark:border-zinc-800">
          <span className="text-slate-500 dark:text-zinc-400">Period Return:</span>
          <span className={`font-bold ${point.portfolioReturnPercent >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {point.portfolioReturnPercent >= 0 ? '+' : ''}{point.portfolioReturnPercent}%
          </span>
        </div>

        {benchmark !== 'NONE' && (
          <div className="flex justify-between items-center space-x-3 text-[11px] text-amber-600 dark:text-amber-400">
            <span>{benchmark === 'SP500' ? 'S&P 500' : 'MSCI World'}:</span>
            <span>
              {benchmarkPct >= 0 ? '+' : ''}{benchmarkPct}%
              {benchmarkVal > 0 && <span className="text-slate-500 dark:text-zinc-400 ml-1 privacy-mask">({formatCurr(benchmarkVal)})</span>}
            </span>
          </div>
        )}
      </div>
    );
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
          { id: 'net-dep', label: 'Net Deposits Line', icon: <Activity className="w-3.5 h-3.5" />, checked: showNetDeposits, onClick: () => setShowNetDeposits((p) => !p) },
          { id: 'grid', label: 'Grid Lines', icon: <Grid3X3 className="w-3.5 h-3.5" />, checked: showGrid, onClick: () => setShowGrid((p) => !p) }
        ])
      }
      className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-4"
    >
      {/* Header & Horizon Pills */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-2">
          <BarChart2 className="w-4 h-4 text-sky-500" />
          <h2 className="text-xs sm:text-sm font-semibold tracking-tight uppercase text-slate-900 dark:text-white">
            Historical Performance & Benchmark Alpha
          </h2>
        </div>

        <div className="flex items-center justify-between sm:justify-end space-x-2">
          <div className="flex flex-wrap gap-1 bg-slate-100 dark:bg-[#141720] border border-slate-200 dark:border-[#242838] rounded-lg p-0.5">
            {RANGES.map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition cursor-pointer ${
                  range === r
                    ? 'bg-white dark:bg-[#202738] text-sky-700 dark:text-sky-400 font-semibold shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
              >
                {r}
              </button>
            ))}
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

            {settingsOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-xl bg-white dark:bg-[#12141a] border border-slate-200 dark:border-[#242838] shadow-2xl p-3.5 z-40 space-y-3.5">
                <div className="space-y-1.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Y-Axis Display
                  </div>
                  <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-[#141720] p-0.5 rounded-lg">
                    <button
                      onClick={() => setDisplayMode('VALUE')}
                      className={`py-1 rounded-md text-[11px] transition cursor-pointer ${
                        displayMode === 'VALUE'
                          ? 'bg-white dark:bg-[#202738] text-sky-700 dark:text-sky-400 font-semibold shadow-xs'
                          : 'text-slate-600 dark:text-zinc-400'
                      }`}
                    >
                      Valuation ({curr.trim()})
                    </button>
                    <button
                      onClick={() => setDisplayMode('PERCENT')}
                      className={`py-1 rounded-md text-[11px] transition cursor-pointer ${
                        displayMode === 'PERCENT'
                          ? 'bg-white dark:bg-[#202738] text-sky-700 dark:text-sky-400 font-semibold shadow-xs'
                          : 'text-slate-600 dark:text-zinc-400'
                      }`}
                    >
                      % Return
                    </button>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-100 dark:border-[#1e222d] space-y-1.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Benchmark Overlay
                  </div>
                  <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-[#141720] p-0.5 rounded-lg">
                    {([
                      { id: 'SP500', label: 'S&P 500' },
                      { id: 'MSCI_WORLD', label: 'MSCI' },
                      { id: 'NONE', label: 'None' }
                    ] as Array<{ id: Benchmark; label: string }>).map((b) => (
                      <button
                        key={b.id}
                        onClick={() => setBenchmark(b.id)}
                        className={`py-1 rounded-md text-[11px] transition cursor-pointer ${
                          benchmark === b.id
                            ? 'bg-white dark:bg-[#202738] text-sky-700 dark:text-sky-400 font-semibold shadow-xs'
                            : 'text-slate-600 dark:text-zinc-400'
                        }`}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-100 dark:border-[#1e222d] space-y-2">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Overlays
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-700 dark:text-zinc-300">Net Deposits Line</span>
                    <button
                      type="button"
                      onClick={() => setShowNetDeposits((prev) => !prev)}
                      className={`h-5 w-9 rounded-full transition-colors p-0.5 cursor-pointer ${
                        showNetDeposits ? 'bg-sky-500' : 'bg-slate-300 dark:bg-[#242838]'
                      }`}
                    >
                      <div
                        className={`h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                          showNetDeposits ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-700 dark:text-zinc-300">Grid Lines</span>
                    <button
                      type="button"
                      onClick={() => setShowGrid((prev) => !prev)}
                      className={`h-5 w-9 rounded-full transition-colors p-0.5 cursor-pointer ${
                        showGrid ? 'bg-sky-500' : 'bg-slate-300 dark:bg-[#242838]'
                      }`}
                    >
                      <div
                        className={`h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                          showGrid ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
          <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">{range} Net Return</div>
          <div className={`text-base font-bold font-mono mt-1 flex items-center space-x-1 ${isReturnPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {isReturnPositive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
            <span>{isReturnPositive ? '+' : ''}{data?.totalReturnPercent ?? 0}%</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 privacy-mask">
            {isReturnPositive ? '+' : ''}{data ? formatCurr(data.totalReturn) : '—'}
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
          <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">Net Deposits</div>
          <div className="text-base font-bold font-mono text-cyan-600 dark:text-cyan-400 mt-1 privacy-mask">
            {data ? formatCurr(data.netDeposits) : '—'}
          </div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-zinc-400">Cumulative Inflows</div>
        </div>

        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
          <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">Unrealized Gains</div>
          <div className={`text-base font-bold font-mono mt-1 privacy-mask ${(data?.unrealizedPpl ?? 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {(data?.unrealizedPpl ?? 0) >= 0 ? '+' : ''}{data ? formatCurr(data.unrealizedPpl) : '—'}
          </div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-zinc-400">Open Positions P&L</div>
        </div>

        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
          <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">Alpha vs Market</div>
          <div className={`text-base font-bold font-mono mt-1 flex items-center space-x-1 ${alphaValue >= 0 ? 'text-sky-600 dark:text-sky-400' : 'text-amber-600 dark:text-amber-400'}`}>
            <Award className="w-3.5 h-3.5" />
            <span>{alphaValue >= 0 ? '+' : ''}{alphaValue}%</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-zinc-400">
            {benchmark === 'SP500' ? 'vs S&P 500' : benchmark === 'MSCI_WORLD' ? 'vs MSCI World' : 'No benchmark'}
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
          <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">Max Drawdown</div>
          <div className="text-base font-bold font-mono text-rose-600 dark:text-rose-400 mt-1 flex items-center space-x-1">
            <Shield className="w-3.5 h-3.5" />
            <span>-{data?.maxDrawdown ?? 0}%</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-zinc-400">Peak-to-trough</div>
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="h-72 w-full">
        {loading ? (
          <div className="h-full flex items-center justify-center space-x-2 text-slate-500 dark:text-zinc-400 text-xs font-mono">
            <RefreshCw className="w-4 h-4 animate-spin text-sky-500" />
            <span>Loading {range} market series...</span>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data?.points || []}
              margin={{ top: 10, right: displayMode === 'PERCENT' && showNetDeposits ? 28 : 10, left: -10, bottom: 0 }}
            >
              <defs>
                <linearGradient id="portGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={fillColor} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={fillColor} stopOpacity={0.0} />
                </linearGradient>
              </defs>

              {showGrid && <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />}

              <XAxis
                dataKey="date"
                stroke={axisColor}
                tick={{ fontSize: 10, fill: axisColor }}
                tickFormatter={(d: string) => {
                  if (!d || d.includes(':')) return d || '';
                  const parts = d.split('-');
                  if (parts.length >= 3) {
                    return range === 'MAX' || range === '1Y' ? `${parts[0].slice(2)}/${parts[1]}/${parts[2]}` : `${parts[1]}/${parts[2]}`;
                  }
                  return d;
                }}
              />

              <YAxis
                yAxisId="leftAxis"
                stroke={axisColor}
                domain={displayMode === 'PERCENT' ? ['auto', 'auto'] : [0, 'auto']}
                tick={{ fontSize: 10, fill: axisColor }}
                tickFormatter={(v) =>
                  displayMode === 'PERCENT' ? `${v > 0 ? '+' : ''}${v}%` : `${curr}${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`
                }
              />

              {displayMode === 'PERCENT' && showNetDeposits && (
                <YAxis
                  yAxisId="netDepositsAxis"
                  orientation="right"
                  stroke="#22d3ee"
                  domain={[0, 'auto']}
                  tick={{ fontSize: 9, fill: '#22d3ee' }}
                  tickFormatter={(v) => `${curr}${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                />
              )}

              <Tooltip content={<CustomTooltip />} />

              {benchmark !== 'NONE' && (
                <Line
                  yAxisId="leftAxis"
                  type="linear"
                  dataKey={
                    displayMode === 'PERCENT'
                      ? benchmark === 'SP500'
                        ? 'sp500ReturnPercent'
                        : 'msciWorldReturnPercent'
                      : benchmark === 'SP500'
                      ? 'sp500Value'
                      : 'msciWorldValue'
                  }
                  stroke="#fbbf24"
                  strokeWidth={1.8}
                  strokeDasharray="4 4"
                  dot={false}
                  isAnimationActive={false}
                />
              )}

              {showNetDeposits && (
                <Line
                  yAxisId={displayMode === 'PERCENT' ? 'netDepositsAxis' : 'leftAxis'}
                  type="linear"
                  dataKey="netDeposits"
                  stroke="#22d3ee"
                  strokeWidth={1.8}
                  strokeDasharray="3 3"
                  dot={false}
                  isAnimationActive={false}
                />
              )}

              <Area
                yAxisId="leftAxis"
                type="linear"
                dataKey={displayMode === 'PERCENT' ? 'portfolioReturnPercent' : 'portfolioValue'}
                stroke={strokeColor}
                strokeWidth={2.2}
                fillOpacity={1}
                fill="url(#portGradient)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};
