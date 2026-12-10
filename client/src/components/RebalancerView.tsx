import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Scale, Sparkles, Calculator } from 'lucide-react';
import { PortfolioSummary, RebalanceAction, RebalanceTarget } from '../types';
import { ApiService } from '../services/api';
import { HoldingLogo } from './HoldingLogo';
import { LiquidGlassLayer } from './LiquidGlass';
import { hapticSelection, hapticTap } from '../utils/haptics';

interface RebalancerViewProps {
  summary: PortfolioSummary;
}

export const RebalancerView: React.FC<RebalancerViewProps> = ({ summary }) => {
  const [targets, setTargets] = useState<RebalanceTarget[]>(() =>
    summary.positions.map((p) => ({ ticker: p.ticker, targetPercent: Number(p.weight.toFixed(1)) }))
  );
  const [additionalCash, setAdditionalCash] = useState<number>(1000);
  const [actions, setActions] = useState<RebalanceAction[]>([]);
  const [loading, setLoading] = useState(false);

  const curr = summary.currency === 'EUR' ? '€' : summary.currency === 'USD' ? '$' : summary.currency === 'GBP' ? '£' : `${summary.currency} `;
  const fmt = (n: number) => `${curr}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const totalTargetPct = Number(targets.reduce((acc, t) => acc + t.targetPercent, 0).toFixed(1));

  const runCalculation = async (nextTargets = targets, nextCash = additionalCash) => {
    setLoading(true);
    try {
      const res = await ApiService.calculateRebalance(nextTargets, nextCash);
      setActions(res.actions || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runCalculation();
  }, []);

  const applyTemplate = (mode: 'EQUAL' | 'CORE_GROWTH' | 'DIVIDEND') => {
    const count = summary.positions.length || 1;
    let next: RebalanceTarget[];
    if (mode === 'EQUAL') {
      const each = Number((100 / count).toFixed(1));
      next = summary.positions.map((p, idx) => ({
        ticker: p.ticker,
        targetPercent: idx === 0 ? Number((100 - each * (count - 1)).toFixed(1)) : each
      }));
    } else if (mode === 'CORE_GROWTH') {
      next = summary.positions.map((p) => ({
        ticker: p.ticker,
        targetPercent: p.assetClass === 'ETF' ? 35 : Number((30 / Math.max(1, count - 2)).toFixed(1))
      }));
    } else {
      const totalYield = summary.positions.reduce((s, p) => s + Math.max(0.5, p.estimatedDividendYield), 0);
      next = summary.positions.map((p) => ({
        ticker: p.ticker,
        targetPercent: Number(((Math.max(0.5, p.estimatedDividendYield) / totalYield) * 100).toFixed(1))
      }));
    }
    setTargets(next);
    runCalculation(next, additionalCash);
  };

  const isBalanced = Math.abs(totalTargetPct - 100) <= 0.5;
  const remainingPct = Number((100 - totalTargetPct).toFixed(1));

  return (
    <div className="space-y-4 pb-16 md:pb-0">
      {/* Mobile-Only iOS Large Title */}
      <div className="md:hidden px-1 pt-1">
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
          Rebalancer
        </h1>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
          Adjust target weights &amp; compute orders
        </p>
      </div>

      <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <Scale className="w-4 h-4 text-sky-500" />
            <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Smart Target Rebalancer
            </h2>
          </div>

          <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto sm:overflow-visible max-w-full no-scrollbar apple-scroll-peek pr-6 sm:pr-0 gap-2">
            {([
              { id: 'CORE_GROWTH', label: 'Core Growth' },
              { id: 'DIVIDEND', label: 'Dividend Weighted' },
              { id: 'EQUAL', label: 'Equal Weight' }
            ] as const).map((tpl) => (
              <button
                key={tpl.id}
                onClick={() => {
                  hapticSelection();
                  applyTemplate(tpl.id);
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300 flex items-center space-x-1 shrink-0 whitespace-nowrap transition active:scale-[0.96] active:opacity-80 cursor-pointer"
              >
                <Sparkles className="w-3 h-3 text-sky-500" />
                <span>{tpl.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
          <div className="space-y-1">
            <label className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
              New Cash Deposit ({curr.trim()})
            </label>
            <input
              type="number"
              min={0}
              step={100}
              value={additionalCash}
              onChange={(e) => setAdditionalCash(Number(e.target.value) || 0)}
              className="w-full rounded-lg px-3 py-2 text-xs font-mono border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition"
            />
          </div>
          <div className="text-xs font-mono">
            <span className="text-slate-500 dark:text-zinc-400">Total Target Allocation: </span>
            <span className={`font-bold ${Math.abs(totalTargetPct - 100) <= 0.5 ? 'text-emerald-500' : 'text-amber-500'}`}>
              {totalTargetPct}%
            </span>
          </div>
          <div className="flex justify-end">
            <button
              onClick={() => runCalculation()}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-sky-500 text-white font-semibold text-xs hover:opacity-95 active:scale-[0.98] transition cursor-pointer flex items-center space-x-1.5"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>{loading ? 'Calculating...' : 'Compute Orders'}</span>
            </button>
          </div>
        </div>

        {/* Mobile Card List */}
        <div className="sm:hidden divide-y divide-slate-100 dark:divide-[#1a1d26]">
          {actions.map((act) => {
            const targetObj = targets.find((t) => t.ticker === act.ticker);
            const pos = summary.positions.find((p) => p.ticker === act.ticker);
            return (
              <div key={act.ticker} className="p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <HoldingLogo ticker={act.ticker} logoUrl={pos?.logoUrl} name={act.name} />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{act.name}</div>
                      <div className="text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400">
                        {act.ticker} &bull; Curr {act.currentPercent}%
                      </div>
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-md text-[0.625rem] font-mono font-semibold shrink-0 border ${
                    act.action === 'BUY'
                      ? 'text-emerald-600 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-950/80 dark:border-emerald-800/80'
                      : act.action === 'SELL'
                      ? 'text-rose-600 bg-rose-50 border-rose-200 dark:text-rose-400 dark:bg-rose-950/80 dark:border-rose-800/80'
                      : 'text-slate-600 bg-slate-100 border-slate-200 dark:text-zinc-400 dark:bg-[#1a1e28] dark:border-[#242838]'
                  }`}>
                    {act.action}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 font-mono text-xs">
                  <label className="flex items-center gap-1.5 text-[0.625rem] text-slate-500 dark:text-zinc-400">
                    <span>Target %</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={0.5}
                      value={targetObj?.targetPercent ?? act.targetPercent}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        setTargets((prev) => prev.map((t) => (t.ticker === act.ticker ? { ...t, targetPercent: val } : t)));
                      }}
                      className="w-16 text-right rounded-lg px-2 py-1 text-xs font-mono border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500"
                    />
                  </label>
                  <div className="text-right">
                    <div className={`font-semibold privacy-mask ${act.differenceValue >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      {act.differenceValue >= 0 ? '+' : ''}{fmt(act.differenceValue)}
                    </div>
                    <div className="text-[0.625rem] text-slate-500 dark:text-zinc-400 privacy-mask">
                      Est. {act.estimatedShares} sh
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[0.625rem] font-mono uppercase tracking-wider border-b border-slate-200 dark:border-[#1e222d]">
                <th className="py-2.5 px-3.5">Holding</th>
                <th className="py-2.5 px-3.5 text-right">Current %</th>
                <th className="py-2.5 px-3.5 text-right">Target %</th>
                <th className="py-2.5 px-3.5 text-right">Delta</th>
                <th className="py-2.5 px-3.5 text-center">Action</th>
                <th className="py-2.5 px-3.5 text-right">Est. Shares</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a1d26] text-xs font-mono">
              {actions.map((act) => {
                const targetObj = targets.find((t) => t.ticker === act.ticker);
                const pos = summary.positions.find((p) => p.ticker === act.ticker);
                return (
                  <tr key={act.ticker} className="hover:bg-slate-50 dark:hover:bg-[#141720] transition-colors">
                    <td className="py-2.5 px-3.5 font-sans">
                      <div className="flex items-center space-x-2.5">
                        <HoldingLogo ticker={act.ticker} logoUrl={pos?.logoUrl} name={act.name} />
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white leading-tight">{act.name}</div>
                          <div className="text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">{act.ticker}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3.5 text-right text-slate-600 dark:text-zinc-400">{act.currentPercent}%</td>
                    <td className="py-2.5 px-3.5 text-right">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={targetObj?.targetPercent ?? act.targetPercent}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          setTargets((prev) => prev.map((t) => (t.ticker === act.ticker ? { ...t, targetPercent: val } : t)));
                        }}
                        className="w-20 text-right rounded-lg px-2 py-1 text-xs font-mono border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500"
                      />
                    </td>
                    <td className={`py-2.5 px-3.5 text-right font-semibold privacy-mask ${act.differenceValue >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      {act.differenceValue >= 0 ? '+' : ''}{fmt(act.differenceValue)}
                    </td>
                    <td className="py-2.5 px-3.5 text-center">
                      <span className={`px-2 py-0.5 rounded-md text-[0.625rem] font-semibold border ${
                        act.action === 'BUY'
                          ? 'text-emerald-600 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-950/80 dark:border-emerald-800/80'
                          : act.action === 'SELL'
                          ? 'text-rose-600 bg-rose-50 border-rose-200 dark:text-rose-400 dark:bg-rose-950/80 dark:border-rose-800/80'
                          : 'text-slate-600 bg-slate-100 border-slate-200 dark:text-zinc-400 dark:bg-[#1a1e28] dark:border-[#242838]'
                      }`}>
                        {act.action}
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 text-right text-slate-700 dark:text-zinc-300 privacy-mask">
                      {act.estimatedShares}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile-Only Portaled Floating Liquid Glass Allocation Pill */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className="md:hidden fixed left-4 right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 pointer-events-none flex justify-center">
            <div className="pointer-events-auto relative w-full max-w-sm rounded-full px-4 py-2 shadow-[0_14px_36px_-8px_rgba(0,0,0,0.42)] flex items-center justify-between gap-3 overflow-hidden">
              <LiquidGlassLayer variant="dock" className="rounded-full" />
              <div className="relative z-10 flex items-center gap-2 min-w-0 font-mono">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isBalanced ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                    Total: {totalTargetPct}%
                  </div>
                  {!isBalanced && (
                    <div className="text-[0.625rem] text-amber-600 dark:text-amber-400 tabular-nums">
                      {remainingPct > 0 ? `${remainingPct}% unallocated` : `${Math.abs(remainingPct)}% over`}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  hapticTap();
                  void runCalculation();
                }}
                className="relative z-10 px-3.5 py-1.5 rounded-full bg-sky-500 text-white font-semibold text-xs inline-flex items-center gap-1.5 active:scale-[0.95] transition cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>{loading ? '...' : 'Compute'}</span>
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
