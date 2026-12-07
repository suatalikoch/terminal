import React from 'react';
import { Wallet, TrendingUp, TrendingDown, Coins, Shield, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { PortfolioSummary } from '../types';

interface MetricsCardsProps {
  summary: PortfolioSummary;
  onSelectStock?: (ticker: string) => void;
}

export const MetricsCards: React.FC<MetricsCardsProps> = React.memo(({ summary, onSelectStock }) => {
  const curr =
    summary.currency === 'EUR' ? '€' : summary.currency === 'USD' ? '$' : summary.currency === 'GBP' ? '£' : `${summary.currency} `;
  const fmt = (n: number) => `${curr}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const isGain = summary.totalPpl >= 0;

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        {/* Total Portfolio Value */}
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs transition duration-150 hover:border-slate-300 dark:hover:border-[#2b3242] min-w-0">
          <div className="flex items-center justify-between gap-1 text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            <span className="truncate">Total Portfolio Value</span>
            <Wallet className="w-3.5 h-3.5 text-sky-500 shrink-0" />
          </div>
          <div className="text-base sm:text-2xl font-bold font-mono tabular-nums tracking-tight text-slate-900 dark:text-white mt-1.5 sm:mt-2 truncate privacy-mask">
            {fmt(summary.totalValue)}
          </div>
          <div className="text-[10px] sm:text-[11px] font-mono text-slate-500 dark:text-zinc-400 mt-1 truncate">
            {summary.positionsCount} holdings
          </div>
        </div>

        {/* Total Return */}
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs transition duration-150 hover:border-slate-300 dark:hover:border-[#2b3242] min-w-0">
          <div className="flex items-center justify-between gap-1 text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            <span className="truncate">Unrealized P&L</span>
            {isGain ? <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" /> : <TrendingDown className="w-3.5 h-3.5 text-rose-500 shrink-0" />}
          </div>
          <div className={`text-base sm:text-2xl font-bold font-mono tabular-nums tracking-tight mt-1.5 sm:mt-2 truncate privacy-mask ${isGain ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {isGain ? '+' : ''}{fmt(summary.totalPpl)}
          </div>
          <div className="text-[10px] sm:text-[11px] font-mono mt-1 flex flex-wrap items-center gap-1 sm:gap-1.5">
            <span className={`px-1.5 py-0.5 rounded-md font-semibold border ${
              isGain
                ? 'text-emerald-600 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-950/80 dark:border-emerald-800/80'
                : 'text-rose-600 bg-rose-50 border-rose-200 dark:text-rose-400 dark:bg-rose-950/80 dark:border-rose-800/80'
            }`}>
              {isGain ? '+' : ''}{summary.totalReturnPercent}%
            </span>
            <span className="text-slate-500 dark:text-zinc-400 truncate privacy-mask">on {fmt(summary.investedValue)}</span>
          </div>
        </div>

        {/* Projected Annual Dividends */}
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs transition duration-150 hover:border-slate-300 dark:hover:border-[#2b3242] min-w-0">
          <div className="flex items-center justify-between gap-1 text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            <span className="truncate">Projected Annual Yield</span>
            <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          </div>
          <div className="text-base sm:text-2xl font-bold font-mono tabular-nums tracking-tight text-slate-900 dark:text-white mt-1.5 sm:mt-2 truncate privacy-mask">
            {fmt(summary.projectedAnnualDividends)}
          </div>
          <div className="text-[10px] sm:text-[11px] font-mono text-slate-500 dark:text-zinc-400 mt-1 truncate">
            Effective Yield: <span className="text-amber-500 dark:text-amber-400 font-semibold">{summary.portfolioDividendYield}%</span>
          </div>
        </div>

        {/* Diversification Score */}
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs transition duration-150 hover:border-slate-300 dark:hover:border-[#2b3242] min-w-0">
          <div className="flex items-center justify-between gap-1 text-[9px] sm:text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            <span className="truncate">Diversification Score</span>
            <Shield className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          </div>
          <div className="flex items-baseline space-x-1.5 sm:space-x-2 mt-1.5 sm:mt-2">
            <span className="text-base sm:text-2xl font-bold font-mono tabular-nums tracking-tight text-slate-900 dark:text-white">
              {summary.diversificationScore}
            </span>
            <span className="text-[11px] sm:text-xs font-mono text-slate-400 dark:text-zinc-500">/ 100</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-[#1a1e28] mt-2 overflow-hidden">
            <div
              className="h-full rounded-full bg-sky-500 animate-progress"
              style={{ width: `${summary.diversificationScore}%` }}
            />
          </div>
        </div>
      </div>

      {/* Top Movers Strip */}
      {(summary.bestPerformer || summary.worstPerformer) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {summary.bestPerformer && (
            <button
              type="button"
              onClick={() => onSelectStock?.(summary.bestPerformer!.ticker)}
              className="w-full text-left p-3.5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] hover:border-emerald-300 dark:hover:border-emerald-800/60 flex items-center justify-between transition cursor-pointer"
            >
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">Top Performer</div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">{summary.bestPerformer.name}</div>
                </div>
              </div>
              <div className="text-right font-mono">
                <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">+{summary.bestPerformer.returnPercent}%</div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400 privacy-mask">+{fmt(summary.bestPerformer.ppl)}</div>
              </div>
            </button>
          )}

          {summary.worstPerformer && (
            <button
              type="button"
              onClick={() => onSelectStock?.(summary.worstPerformer!.ticker)}
              className="w-full text-left p-3.5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] hover:border-rose-300 dark:hover:border-rose-800/60 flex items-center justify-between transition cursor-pointer"
            >
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
                  <ArrowDownRight className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">Lagging Holding</div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">{summary.worstPerformer.name}</div>
                </div>
              </div>
              <div className="text-right font-mono">
                <div className={`text-xs font-bold ${summary.worstPerformer.returnPercent >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {summary.worstPerformer.returnPercent >= 0 ? '+' : ''}{summary.worstPerformer.returnPercent}%
                </div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400 privacy-mask">
                  {summary.worstPerformer.ppl >= 0 ? '+' : ''}{fmt(summary.worstPerformer.ppl)}
                </div>
              </div>
            </button>
          )}
        </div>
      )}
    </div>
  );
});
