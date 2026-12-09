import React, { useState, useRef, useEffect } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid
} from 'recharts';
import {
  PieChart as PieIcon,
  Copy,
  Eye,
  ArrowLeft,
  ChevronRight,
  Settings,
  BarChart2
} from 'lucide-react';
import { PieRecord } from '../types';
import { useIsMobile } from '../hooks/useIsMobile';
import { hapticTap } from '../utils/haptics';
import { useTheme } from '../context/ThemeContext';
import { usePrivacy } from '../context/PrivacyContext';
import { useContextMenu } from '../context/ContextMenuContext';
import { HoldingLogo } from './HoldingLogo';
import { RoundedBarCursor } from './RoundedBarCursor';

const SLICE_COLORS = [
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#6366f1',
  '#84cc16',
  '#06b6d4'
];

type PieChartMetric = 'PNL' | 'VALUE_VS_INVESTED' | 'ALLOCATION' | 'COMBINED';
type PieSliceSort = 'WEIGHT' | 'VALUE' | 'PNL' | 'DRIFT';

interface PiesViewProps {
  pies: PieRecord[];
  currency: string;
  initialPieId?: string | number | null;
  onSelectPie?: (pieId: string | number | null) => void;
  onSelectStock?: (ticker: string, pieName: string) => void;
}

export const PiesView: React.FC<PiesViewProps> = ({ pies, currency, initialPieId = null, onSelectPie, onSelectStock }) => {
  const [selectedPieId, setSelectedPieId] = useState<string | number | null>(initialPieId);

  const selectPie = (id: string | number | null) => {
    setSelectedPieId(id);
    onSelectPie?.(id);
  };

  useEffect(() => {
    setSelectedPieId(initialPieId);
  }, [initialPieId]);
  const [chartMetric, setChartMetric] = useState<PieChartMetric>('PNL');
  const [sliceSort, setSliceSort] = useState<PieSliceSort>('WEIGHT');
  const [showGrid, setShowGrid] = useState(true);
  const [showBars, setShowBars] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pieSettingsOpen, setPieSettingsOpen] = useState(false);
  const isMobile = useIsMobile();
  const menuRef = useRef<HTMLDivElement | null>(null);
  const pieMenuRef = useRef<HTMLDivElement | null>(null);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const { isPrivacyMode, togglePrivacyMode } = usePrivacy();
  const { openContextMenu } = useContextMenu();
  const curr = currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency === 'GBP' ? '£' : `${currency} `;
  const fmt = (n: number) => `${curr}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  useEffect(() => {
    if (!settingsOpen && !pieSettingsOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (settingsOpen && menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
      if (pieSettingsOpen && pieMenuRef.current && !pieMenuRef.current.contains(e.target as Node)) {
        setPieSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [settingsOpen, pieSettingsOpen]);

  const sortedPies = [...(pies || [])].sort((a, b) => b.value - a.value);

  const getPieSlices = (pie: PieRecord) => {
    const totalCurrent = pie.instruments.reduce((s, i) => s + (i.currentShare || 0), 0);
    return [...pie.instruments]
      .sort((a, b) => {
        const sA = totalCurrent > 0 ? a.currentShare : a.targetShare;
        const sB = totalCurrent > 0 ? b.currentShare : b.targetShare;
        return sB - sA;
      })
      .map((inst, idx) => {
        const share = totalCurrent > 0 ? inst.currentShare : inst.targetShare;
        return {
          ticker: inst.ticker,
          name: inst.name || inst.ticker,
          pct: Number((share * 100).toFixed(1)),
          color: SLICE_COLORS[idx % SLICE_COLORS.length]
        };
      });
  };

  if (!pies || pies.length === 0) {
    return (
      <div className="p-8 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] text-center space-y-2">
        <PieIcon className="w-8 h-8 text-slate-400 mx-auto" />
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">No AutoInvest Pies Found</h3>
        <p className="text-xs text-slate-500 dark:text-zinc-400">
          Create an AutoInvest Pie in Trading 212 to track target vs. actual slice weights here.
        </p>
      </div>
    );
  }

  const selectedPie = selectedPieId !== null ? pies.find((p) => p.id === selectedPieId) ?? null : null;

  if (selectedPie) {
    const isPos = selectedPie.result >= 0;
    const sortedInstruments = [...selectedPie.instruments].sort((a, b) => {
      if (sliceSort === 'VALUE') return b.value - a.value;
      if (sliceSort === 'PNL') return b.result - a.result;
      if (sliceSort === 'DRIFT') {
        const dA = Math.abs((a.currentShare - a.targetShare) * 100);
        const dB = Math.abs((b.currentShare - b.targetShare) * 100);
        return dB - dA;
      }
      return (b.currentShare || b.targetShare) - (a.currentShare || a.targetShare);
    });

    const chartData = sortedInstruments.map((inst) => ({
      ticker: inst.ticker.replace(/_US_EQ$|_EU_EQ$|_UK_EQ$|[a-z]?_EQ$/i, ''),
      fullTicker: inst.ticker,
      name: inst.name || inst.ticker,
      result: Number((inst.result ?? 0).toFixed(2)),
      value: Number((inst.value ?? 0).toFixed(2)),
      invested: Number((inst.investedValue ?? 0).toFixed(2)),
      returnPct: inst.investedValue > 0 ? Number(((inst.result / inst.investedValue) * 100).toFixed(2)) : 0,
      targetPct: Number(((inst.targetShare ?? 0) * 100).toFixed(1)),
      actualPct: Number(((inst.currentShare ?? 0) * 100).toFixed(1))
    }));

    const progressPct = Math.min(100, Math.max(0, Math.round((selectedPie.progress ?? 0) * 100)));

    return (
      <div className="space-y-4">
        {/* Back & Breadcrumb Bar (sticky on mobile) */}
        <div className="sticky top-14 ios-sticky-subbar z-20 sm:static -mx-3 px-3 py-2 sm:mx-0 sm:p-0 bg-white/38 dark:bg-[#0e121b]/42 sm:bg-transparent sm:dark:bg-transparent backdrop-blur-[6px] backdrop-saturate-150 sm:backdrop-blur-none sm:backdrop-saturate-100 border-b border-slate-200/60 dark:border-white/[0.08] sm:border-0 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2 text-xs font-mono">
            <button
              type="button"
              onClick={() => {
                hapticTap();
                selectPie(null);
              }}
              className="hidden sm:inline-flex h-8 px-2.5 rounded-lg bg-white dark:bg-[#101217] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#1e222d] text-slate-700 dark:text-zinc-200 items-center space-x-1.5 transition active:scale-[0.95] active:opacity-80 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            <nav className="flex items-center space-x-1.5 text-slate-500 dark:text-zinc-400">
              <button
                type="button"
                onClick={() => setSelectedPieId(null)}
                className="hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
              >
                AutoInvest Pies
              </button>
              <ChevronRight className="w-3.5 h-3.5 opacity-60" />
              <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[180px] sm:max-w-none">
                {selectedPie.name}
              </span>
            </nav>
          </div>
        </div>

        {/* Pie Performance Chart */}
        <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <BarChart2 className="w-4 h-4 text-sky-500" />
                <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
                  Pie Performance
                </h3>
              </div>

              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setSettingsOpen((p) => !p)}
                  title="Pie Chart Settings"
                  className={`h-8 w-8 flex items-center justify-center rounded-lg border transition active:scale-[0.98] cursor-pointer ${
                    settingsOpen
                      ? 'bg-sky-50 dark:bg-[#161c2c] text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800/50'
                      : 'bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border-slate-200 dark:border-[#242838] text-slate-600 dark:text-zinc-300'
                  }`}
                >
                  <Settings className="w-4 h-4" />
                </button>

                {settingsOpen && (
                  <div className="absolute right-0 mt-2 w-60 rounded-xl bg-white/75 dark:bg-[#0e121b]/75 backdrop-blur-md backdrop-saturate-150 border border-slate-200/70 dark:border-white/[0.1] shadow-2xl p-3.5 z-30 space-y-3.5 animate-apple-pop origin-top-right">
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                        Chart Metric
                      </div>
                      <div className="grid grid-cols-1 gap-1 bg-slate-100 dark:bg-[#141720] p-1 rounded-lg">
                        {([
                          { id: 'PNL', label: 'Unrealized P&L' },
                          { id: 'VALUE_VS_INVESTED', label: 'Value vs Invested' },
                          { id: 'ALLOCATION', label: 'Target vs Actual %' },
                          { id: 'COMBINED', label: 'Combined Value & Return' }
                        ] as const).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setChartMetric(m.id)}
                            className={`px-2 py-1 rounded-md text-[11px] text-left transition cursor-pointer ${
                              chartMetric === m.id
                                ? 'bg-white dark:bg-[#202738] text-sky-700 dark:text-sky-400 font-semibold shadow-xs'
                                : 'text-slate-600 dark:text-zinc-400'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 dark:border-[#1e222d] flex items-center justify-between text-xs">
                      <span className="text-slate-700 dark:text-zinc-300">Grid Lines</span>
                      <button
                        type="button"
                        onClick={() => setShowGrid((p) => !p)}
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
                )}
              </div>
            </div>

            <div className="h-44 sm:h-56 touch-pan-y">
              <ResponsiveContainer width="100%" height="100%">
                {chartMetric === 'COMBINED' ? (
                  <LineChart data={chartData} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                    {showGrid && <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a1d26' : '#e2e8f0'} vertical={false} />}
                    <XAxis dataKey="ticker" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                    <YAxis
                      yAxisId="valAxis"
                      width={44}
                      tick={{ fontSize: 10, fill: '#0ea5e9' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `${curr}${v}`}
                    />
                    <YAxis
                      yAxisId="retAxis"
                      orientation="right"
                      width={40}
                      tick={{ fontSize: 10, fill: '#10b981' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip
                      position={isMobile ? { y: 4 } : undefined}
                      wrapperStyle={{ pointerEvents: 'none', zIndex: 10 }}
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const d = payload[0].payload;
                        return (
                          <div className="p-2.5 rounded-xl border text-xs font-mono shadow-xl space-y-1 bg-white/75 dark:bg-[#0e121b]/75 backdrop-blur-md backdrop-saturate-150 border-slate-200/70 dark:border-white/[0.1] text-slate-900 dark:text-zinc-100">
                            <div className="text-[10px] font-semibold text-slate-600 dark:text-zinc-300 border-b border-slate-200/80 dark:border-zinc-800 pb-1">
                              {d.name} ({d.ticker})
                            </div>
                            <div className="flex items-center justify-between space-x-4 text-[11px]">
                              <span className="text-sky-500">Value:</span>
                              <span className="font-semibold text-slate-900 dark:text-white privacy-mask">{fmt(d.value)}</span>
                            </div>
                            <div className="flex items-center justify-between space-x-4 text-[11px]">
                              <span className="text-emerald-500">Return:</span>
                              <span className={`font-semibold ${d.returnPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                {d.returnPct >= 0 ? '+' : ''}{d.returnPct}%
                              </span>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Line
                      yAxisId="valAxis"
                      type="monotone"
                      dataKey="value"
                      name="Value"
                      stroke="#0ea5e9"
                      strokeWidth={2}
                      dot={{ r: 3, fill: '#0ea5e9' }}
                      isAnimationActive
                      animationDuration={650}
                      animationEasing="ease-out"
                    />
                    <Line
                      yAxisId="retAxis"
                      type="monotone"
                      dataKey="returnPct"
                      name="Return %"
                      stroke="#10b981"
                      strokeWidth={2}
                      dot={{ r: 3, fill: '#10b981' }}
                      isAnimationActive
                      animationDuration={650}
                      animationEasing="ease-out"
                    />
                  </LineChart>
                ) : (
                  <BarChart data={chartData} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                    {showGrid && <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a1d26' : '#e2e8f0'} vertical={false} />}
                    <XAxis dataKey="ticker" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                    <YAxis
                      orientation="right"
                      width={42}
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => (chartMetric === 'ALLOCATION' ? `${v}%` : `${curr}${v}`)}
                    />
                    <Tooltip
                      position={isMobile ? { y: 4 } : undefined}
                      wrapperStyle={{ pointerEvents: 'none', zIndex: 10 }}
                      cursor={<RoundedBarCursor isDark={isDark} />}
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const d = payload[0].payload;
                        return (
                          <div className="p-2.5 rounded-xl border text-xs font-mono shadow-xl space-y-1 bg-white/75 dark:bg-[#0e121b]/75 backdrop-blur-md backdrop-saturate-150 border-slate-200/70 dark:border-white/[0.1] text-slate-900 dark:text-zinc-100">
                            <div className="text-[10px] font-semibold text-slate-600 dark:text-zinc-300 border-b border-slate-200/80 dark:border-zinc-800 pb-1">
                              {d.name} ({d.ticker})
                            </div>
                            {payload.map((entry: any) => (
                              <div key={entry.dataKey} className="flex items-center justify-between space-x-4 text-[11px]">
                                <span className="text-slate-500 dark:text-zinc-400">{entry.name}:</span>
                                <span className="font-semibold text-slate-900 dark:text-white privacy-mask">
                                  {chartMetric === 'ALLOCATION' ? `${entry.value}%` : fmt(Number(entry.value ?? 0))}
                                </span>
                              </div>
                            ))}
                          </div>
                        );
                      }}
                    />
                    {chartMetric === 'PNL' && (
                      <Bar dataKey="result" name="P&L" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={650} animationEasing="ease-out">
                        {chartData.map((entry) => (
                          <Cell key={entry.fullTicker} fill={entry.result >= 0 ? '#10b981' : '#f43f5e'} />
                        ))}
                      </Bar>
                    )}
                    {chartMetric === 'VALUE_VS_INVESTED' && (
                      <>
                        <Bar dataKey="invested" name="Invested" fill="#64748b" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={650} animationEasing="ease-out" />
                        <Bar dataKey="value" name="Value" fill="#0ea5e9" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={650} animationEasing="ease-out" />
                      </>
                    )}
                    {chartMetric === 'ALLOCATION' && (
                      <>
                        <Bar dataKey="targetPct" name="Target %" fill="#94a3b8" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={650} animationEasing="ease-out" />
                        <Bar dataKey="actualPct" name="Actual %" fill="#0ea5e9" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={650} animationEasing="ease-out" />
                      </>
                    )}
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
        </div>

        {/* Selected Pie Detail Card */}
        <div
          onContextMenu={(e) =>
            openContextMenu(e, `Pie: ${selectedPie.name}`, [
              { id: 'back', label: 'Back to All Pies', icon: <ArrowLeft className="w-3.5 h-3.5" />, onClick: () => setSelectedPieId(null) },
              { type: 'separator' },
              { id: 'copy-pie', label: 'Copy Pie Name', icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(selectedPie.name) },
              { id: 'copy-val', label: `Copy Pie Value (${fmt(selectedPie.value)})`, icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(fmt(selectedPie.value)) },
              { type: 'separator' },
              { id: 'privacy', label: isPrivacyMode ? 'Disable Privacy Mask' : 'Enable Privacy Mask', icon: <Eye className="w-3.5 h-3.5" />, checked: isPrivacyMode, onClick: togglePrivacyMode }
            ])
          }
          className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-[#1e222d] pb-3.5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">{selectedPie.name}</h2>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/80 dark:text-emerald-400 dark:border-emerald-800/80">
                  {selectedPie.status}
                </span>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-slate-100 dark:bg-[#1a1e28] text-slate-600 dark:text-zinc-300">
                  {selectedPie.instruments.length} {selectedPie.instruments.length === 1 ? 'holding' : 'holdings'}
                </span>
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 mt-1">
                Dividends: {selectedPie.dividendCashAction} &bull; Pie Cash: <span className="privacy-mask">{fmt(selectedPie.cash)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6 font-mono">
              <div className="flex items-center space-x-6">
                <div>
                  <div className="text-[10px] uppercase text-slate-500 dark:text-zinc-400">Value</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white privacy-mask">{fmt(selectedPie.value)}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-500 dark:text-zinc-400">Net Result</div>
                  <div className={`text-sm font-bold privacy-mask ${isPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {isPos ? '+' : ''}{fmt(selectedPie.result)} ({isPos ? '+' : ''}{selectedPie.yield}%)
                  </div>
                </div>
              </div>

              {/* Pie Settings Gear Popover */}
              <div className="relative" ref={pieMenuRef}>
                <button
                  type="button"
                  onClick={() => setPieSettingsOpen((p) => !p)}
                  title="Pie Settings"
                  className={`h-8 w-8 flex items-center justify-center rounded-lg border transition active:scale-[0.98] cursor-pointer ${
                    pieSettingsOpen
                      ? 'bg-sky-50 dark:bg-[#161c2c] text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800/50'
                      : 'bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border-slate-200 dark:border-[#242838] text-slate-600 dark:text-zinc-300'
                  }`}
                >
                  <Settings className="w-4 h-4" />
                </button>

                {pieSettingsOpen && (
                  <div className="absolute right-0 mt-2 w-72 rounded-xl bg-white dark:bg-[#12141a] border border-slate-200 dark:border-[#242838] shadow-2xl p-3.5 z-40 space-y-3.5 font-sans">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      Pie Settings
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                      <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
                        <div className="text-[10px] uppercase text-slate-500 dark:text-zinc-400">Status</div>
                        <div className="font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">{selectedPie.status}</div>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
                        <div className="text-[10px] uppercase text-slate-500 dark:text-zinc-400">Dividends</div>
                        <div className="font-semibold text-slate-900 dark:text-white mt-0.5 truncate">{selectedPie.dividendCashAction}</div>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
                        <div className="text-[10px] uppercase text-slate-500 dark:text-zinc-400">Invested</div>
                        <div className="font-semibold text-slate-900 dark:text-white mt-0.5 privacy-mask">{fmt(selectedPie.invested)}</div>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
                        <div className="text-[10px] uppercase text-slate-500 dark:text-zinc-400">Pie Cash</div>
                        <div className="font-semibold text-slate-900 dark:text-white mt-0.5 privacy-mask">{fmt(selectedPie.cash)}</div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px] font-mono">
                        <span className="text-slate-500 dark:text-zinc-400">Goal Progress</span>
                        <span className="font-semibold text-slate-900 dark:text-white">{progressPct}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-[#1a1e28] overflow-hidden">
                        <div className="h-full bg-sky-500 rounded-full" style={{ width: `${progressPct}%` }} />
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 dark:border-[#1e222d] space-y-2.5">
                      <div className="space-y-1">
                        <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                          Sort Slices By
                        </div>
                        <div className="grid grid-cols-4 gap-1 bg-slate-100 dark:bg-[#141720] p-0.5 rounded-lg">
                          {([
                            { id: 'WEIGHT', label: 'Weight' },
                            { id: 'VALUE', label: 'Value' },
                            { id: 'PNL', label: 'P&L' },
                            { id: 'DRIFT', label: 'Drift' }
                          ] as const).map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setSliceSort(s.id)}
                              className={`py-1 rounded-md text-[10px] font-mono transition cursor-pointer ${
                                sliceSort === s.id
                                  ? 'bg-white dark:bg-[#202738] text-sky-700 dark:text-sky-400 font-semibold shadow-xs'
                                  : 'text-slate-600 dark:text-zinc-400'
                              }`}
                            >
                              {s.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-700 dark:text-zinc-300">Slice Weight Bars</span>
                        <button
                          type="button"
                          onClick={() => setShowBars((p) => !p)}
                          className={`h-5 w-9 rounded-full transition-colors p-0.5 cursor-pointer ${
                            showBars ? 'bg-sky-500' : 'bg-slate-300 dark:bg-[#242838]'
                          }`}
                        >
                          <div
                            className={`h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                              showBars ? 'translate-x-4' : 'translate-x-0'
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

          <div className="space-y-2.5">
            {sortedInstruments.map((inst) => {
              const targetPct = Number((inst.targetShare * 100).toFixed(1));
              const currentPct = Number((inst.currentShare * 100).toFixed(1));
              const drift = Number((currentPct - targetPct).toFixed(1));
              return (
                <div
                  key={inst.ticker}
                  onClick={() => onSelectStock?.(inst.ticker, selectedPie.name)}
                  onContextMenu={(e) =>
                    openContextMenu(e, `${inst.ticker} — Slice`, [
                      ...(onSelectStock ? [{ id: 'open-detail', label: 'View Stock Details', icon: <ChevronRight className="w-3.5 h-3.5" />, onClick: () => onSelectStock(inst.ticker, selectedPie.name) }] : []),
                      { id: 'copy-ticker', label: `Copy Ticker (${inst.ticker})`, icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(inst.ticker) },
                      { id: 'copy-name', label: 'Copy Instrument Name', icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(inst.name) }
                    ])
                  }
                  className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] hover:bg-slate-100/80 dark:hover:bg-[#141720] border border-slate-200/80 dark:border-[#1a1e28] space-y-2 cursor-pointer transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs">
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <HoldingLogo ticker={inst.ticker} name={inst.name} />
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white leading-tight truncate">{inst.name}</div>
                        <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">{inst.ticker}</div>
                      </div>
                    </div>
                    <div className="font-mono flex flex-wrap items-center gap-x-3 gap-y-1 shrink-0">
                      <span className="text-slate-500 dark:text-zinc-400">Target: {targetPct}%</span>
                      <span className="font-semibold text-slate-900 dark:text-white">Actual: {currentPct}%</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-md ${Math.abs(drift) > 2 ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400' : 'bg-slate-200/60 text-slate-600 dark:bg-[#1a1e28] dark:text-zinc-400'}`}>
                        {drift >= 0 ? '+' : ''}{drift}%
                      </span>
                    </div>
                  </div>
                  {showBars && (
                    <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-[#1a1e28] overflow-hidden relative">
                      <div className="h-full bg-sky-500 rounded-full animate-progress" style={{ width: `${Math.min(100, currentPct)}%` }} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-4">
      {sortedPies.map((pie) => {
        const isPos = pie.result >= 0;
        const slices = getPieSlices(pie);
        return (
          <div
            key={pie.id}
            role="button"
            tabIndex={0}
            onClick={() => {
              hapticTap();
              selectPie(pie.id);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSelectedPieId(pie.id);
              }
            }}
            onContextMenu={(e) =>
              openContextMenu(e, `Pie: ${pie.name}`, [
                { id: 'open-pie', label: 'Open Pie Details', icon: <ChevronRight className="w-3.5 h-3.5" />, onClick: () => setSelectedPieId(pie.id) },
                { type: 'separator' },
                { id: 'copy-pie', label: 'Copy Pie Name', icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(pie.name) },
                { id: 'copy-val', label: `Copy Pie Value (${fmt(pie.value)})`, icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(fmt(pie.value)) },
                { type: 'separator' },
                { id: 'privacy', label: isPrivacyMode ? 'Disable Privacy Mask' : 'Enable Privacy Mask', icon: <Eye className="w-3.5 h-3.5" />, checked: isPrivacyMode, onClick: togglePrivacyMode }
              ])
            }
            className="text-left p-3 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] hover:border-sky-300 dark:hover:border-sky-800/60 shadow-xs transition active:scale-[0.98] active:opacity-90 cursor-pointer flex items-center gap-3 sm:gap-4"
          >
            {/* Left-most Pie Chart */}
            <div className="w-14 h-14 sm:w-24 sm:h-24 shrink-0" onClick={(e) => e.stopPropagation()}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={slices}
                    dataKey="pct"
                    nameKey="name"
                    innerRadius={isMobile ? 14 : 20}
                    outerRadius={isMobile ? 26 : 36}
                    paddingAngle={slices.length > 1 ? 2 : 0}
                    isAnimationActive={false}
                  >
                    {slices.map((s) => (
                      <Cell key={s.ticker} fill={s.color} stroke="transparent" />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, _name, props: any) => [`${value ?? 0}%`, props?.payload?.ticker || String(_name ?? '')]}
                    contentStyle={{
                      backgroundColor: isDark ? 'rgba(14, 18, 27, 0.75)' : 'rgba(255, 255, 255, 0.75)',
                      backdropFilter: 'blur(12px) saturate(150%)',
                      WebkitBackdropFilter: 'blur(12px) saturate(150%)',
                      borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(226, 232, 240, 0.7)',
                      borderRadius: '10px',
                      fontSize: '11px',
                      padding: '4px 8px',
                      color: isDark ? '#f4f4f5' : '#0f172a',
                      boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)'
                    }}
                    itemStyle={{
                      color: isDark ? '#f4f4f5' : '#0f172a',
                      fontFamily: 'monospace'
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Right Card Details */}
            <div className="flex-1 min-w-0 sm:space-y-3">
              <div className="flex items-center sm:items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">{pie.name}</h3>
                    <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/80 dark:text-emerald-400 dark:border-emerald-800/80">
                      {pie.status}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 mt-0.5 sm:mt-1">
                    {pie.instruments.length} {pie.instruments.length === 1 ? 'holding' : 'holdings'}
                    <span className="hidden sm:inline"> &bull; {pie.dividendCashAction}</span>
                  </div>
                </div>
                <div className="sm:hidden text-right font-mono shrink-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white privacy-mask">{fmt(pie.value)}</div>
                  <div className={`text-[11px] font-bold privacy-mask mt-0.5 ${isPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {isPos ? '+' : ''}{fmt(pie.result)} ({isPos ? '+' : ''}{pie.yield}%)
                  </div>
                </div>
                <ChevronRight className="hidden sm:block w-4 h-4 text-slate-400 dark:text-zinc-500 shrink-0 mt-0.5" />
              </div>

              <div className="hidden sm:flex pt-2.5 border-t border-slate-100 dark:border-[#1a1e28] items-center justify-between gap-4 font-mono">
                <div>
                  <div className="text-[10px] uppercase text-slate-500 dark:text-zinc-400">Value</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white privacy-mask">{fmt(pie.value)}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase text-slate-500 dark:text-zinc-400">Net Result</div>
                  <div className={`text-sm font-bold privacy-mask ${isPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {isPos ? '+' : ''}{fmt(pie.result)} ({isPos ? '+' : ''}{pie.yield}%)
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
