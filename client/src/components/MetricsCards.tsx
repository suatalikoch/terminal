import React from 'react';
import { Wallet, TrendingUp, TrendingDown, Coins, Shield, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { PortfolioSummary, PerformancePoint } from '../types';
import { AnimatedNumber } from './AppleMotion';
import { MetricCard } from './MetricCard';

interface MetricsCardsProps {
  summary: PortfolioSummary;
  scrubPoint?: PerformancePoint | null;
  onSelectStock?: (ticker: string) => void;
}

export const MetricsCards: React.FC<MetricsCardsProps> = React.memo(({ summary, scrubPoint, onSelectStock }) => {
  const curr =
    summary.currency === 'EUR' ? '€' : summary.currency === 'USD' ? '$' : summary.currency === 'GBP' ? '£' : `${summary.currency} `;
  const fmt = (n: number) => `${curr}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const heroVal = scrubPoint ? scrubPoint.portfolioValue : summary.totalValue;
  const heroPpl = scrubPoint ? scrubPoint.unrealizedPpl : summary.totalPpl;
  const heroPct = scrubPoint ? scrubPoint.portfolioReturnPercent : summary.totalReturnPercent;
  const isGain = heroPpl >= 0;

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Mobile (< md): iOS Large Title + Apple Stocks Hero Balance + Horizontal Half-Card Peek Strip */}
      <div className="md:hidden space-y-3.5">
        <div className="px-0.5 space-y-1">
          <div className="text-[1.75rem] font-bold tracking-tight text-slate-900 dark:text-white leading-none">
            Portfolio
          </div>
          <div className="text-[2rem] font-bold font-mono tabular-nums tracking-tight text-slate-900 dark:text-white leading-tight pt-1 privacy-mask">
            {scrubPoint ? fmt(heroVal) : <AnimatedNumber value={summary.totalValue} format={fmt} />}
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs font-mono">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold privacy-mask ${
                isGain
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
              }`}
            >
              {scrubPoint ? (
                <>
                  <span>{`${heroPpl >= 0 ? '+' : ''}${fmt(heroPpl)}`}</span>
                  <span>({`${heroPct >= 0 ? '+' : ''}${heroPct.toFixed(2)}%`})</span>
                </>
              ) : (
                <>
                  <AnimatedNumber value={summary.totalPpl} format={(n) => `${n >= 0 ? '+' : ''}${fmt(n)}`} />
                  <span>
                    (<AnimatedNumber value={summary.totalReturnPercent} format={(n) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`} />)
                  </span>
                </>
              )}
            </span>
            {scrubPoint ? (
              <span className="text-[0.6875rem] font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                {scrubPoint.date}
              </span>
            ) : (
              <span className="text-[0.6875rem] text-slate-500 dark:text-zinc-400 privacy-mask">
                on <AnimatedNumber value={summary.investedValue} format={fmt} /> &bull; {summary.positionsCount} holdings
              </span>
            )}
          </div>
        </div>

        {/* Law of Closure: Horizontal Half-Card Peek Strip (2.3 cards visible) */}
        <div className="flex flex-nowrap overflow-x-auto no-scrollbar apple-scroll-peek gap-2.5 -mx-3 px-3 pr-8 snap-x snap-mandatory">
          <div className="w-[44vw] min-w-[152px] shrink-0 snap-start p-3 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] shadow-xs">
            <div className="flex items-center justify-between gap-1 text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              <span className="truncate">Annual Yield</span>
              <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            </div>
            <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5 truncate privacy-mask">
              <AnimatedNumber value={summary.projectedAnnualDividends} format={fmt} />
            </div>
            <div className="text-[0.6875rem] font-mono text-amber-500 dark:text-amber-400 font-semibold mt-0.5">
              <AnimatedNumber value={summary.portfolioDividendYield} format={(n) => `${n.toFixed(2)}% yield`} />
            </div>
          </div>

          <div className="w-[44vw] min-w-[152px] shrink-0 snap-start p-3 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] shadow-xs">
            <div className="flex items-center justify-between gap-1 text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              <span className="truncate">Diversification</span>
              <Shield className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            </div>
            <div className="flex items-baseline gap-1 mt-1.5">
              <span className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                <AnimatedNumber value={summary.diversificationScore} format={(n) => String(Math.round(n))} />
              </span>
              <span className="text-[0.6875rem] font-mono text-slate-400 dark:text-zinc-500">/ 100</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-[#1a1e28] mt-2 overflow-hidden">
              <div className="h-full rounded-full bg-sky-500 animate-progress" style={{ width: `${summary.diversificationScore}%` }} />
            </div>
          </div>

          {summary.bestPerformer && (
            <button
              type="button"
              onClick={() => onSelectStock?.(summary.bestPerformer!.ticker)}
              className="w-[48vw] min-w-[164px] shrink-0 snap-start p-3 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] text-left cursor-pointer"
            >
              <div className="flex items-center justify-between gap-1 text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                <span className="truncate">Top Mover</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              </div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white mt-1.5 truncate">
                {summary.bestPerformer.name}
              </div>
              <div className="text-xs font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                +{summary.bestPerformer.returnPercent}%
              </div>
            </button>
          )}

          {summary.worstPerformer && (
            <button
              type="button"
              onClick={() => onSelectStock?.(summary.worstPerformer!.ticker)}
              className="w-[48vw] min-w-[164px] shrink-0 snap-start p-3 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] text-left cursor-pointer"
            >
              <div className="flex items-center justify-between gap-1 text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                <span className="truncate">Lagging</span>
                <ArrowDownRight className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              </div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white mt-1.5 truncate">
                {summary.worstPerformer.name}
              </div>
              <div className="text-xs font-bold font-mono text-rose-600 dark:text-rose-400 mt-0.5">
                {summary.worstPerformer.returnPercent >= 0 ? '+' : ''}{summary.worstPerformer.returnPercent}%
              </div>
            </button>
          )}
        </div>
      </div>

      {/* Desktop (md+): Classic 4-Column MetricCard Grid + Top Movers Strip */}
      <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <MetricCard
          label="Total Portfolio Value"
          icon={<Wallet className="w-3.5 h-3.5 text-sky-500" />}
          numericValue={summary.totalValue}
          format={fmt}
          privacyMask
          subtitle={<AnimatedNumber value={summary.positionsCount} format={(n) => `${Math.round(n)} holdings`} />}
        />

        <MetricCard
          label="Unrealized P&L"
          icon={isGain ? <TrendingUp className="w-3.5 h-3.5 text-emerald-500" /> : <TrendingDown className="w-3.5 h-3.5 text-rose-500" />}
          numericValue={summary.totalPpl}
          format={(n) => `${n >= 0 ? '+' : ''}${fmt(n)}`}
          valueClassName={isGain ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}
          privacyMask
          subtitle={
            <span className="flex flex-wrap items-center gap-1 sm:gap-1.5">
              <span
                className={`px-1.5 py-0.5 rounded-md font-semibold border ${
                  isGain
                    ? 'text-emerald-600 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-950/80 dark:border-emerald-800/80'
                    : 'text-rose-600 bg-rose-50 border-rose-200 dark:text-rose-400 dark:bg-rose-950/80 dark:border-rose-800/80'
                }`}
              >
                <AnimatedNumber value={summary.totalReturnPercent} format={(n) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`} />
              </span>
              <span className="truncate privacy-mask">
                on <AnimatedNumber value={summary.investedValue} format={fmt} />
              </span>
            </span>
          }
        />

        <MetricCard
          label="Projected Annual Yield"
          icon={<Coins className="w-3.5 h-3.5 text-amber-500" />}
          numericValue={summary.projectedAnnualDividends}
          format={fmt}
          privacyMask
          subtitle={
            <>
              Effective Yield:{' '}
              <span className="text-amber-500 dark:text-amber-400 font-semibold">
                <AnimatedNumber value={summary.portfolioDividendYield} format={(n) => `${n.toFixed(2)}%`} />
              </span>
            </>
          }
        />

        <MetricCard
          label="Diversification Score"
          icon={<Shield className="w-3.5 h-3.5 text-indigo-500" />}
          value={
            <span className="inline-flex items-baseline space-x-1.5 sm:space-x-2">
              <AnimatedNumber value={summary.diversificationScore} format={(n) => String(Math.round(n))} />
              <span className="text-[0.6875rem] sm:text-xs font-normal text-slate-400 dark:text-zinc-500">/ 100</span>
            </span>
          }
          footer={
            <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-[#1a1e28] mt-2 overflow-hidden">
              <div className="h-full rounded-full bg-sky-500 animate-progress" style={{ width: `${summary.diversificationScore}%` }} />
            </div>
          }
        />
      </div>

      {/* Top Movers Strip (Desktop only — mobile has these in the horizontal peek strip) */}
      {(summary.bestPerformer || summary.worstPerformer) && (
        <div className="hidden md:grid grid-cols-1 sm:grid-cols-2 gap-4">
          {summary.bestPerformer && (
            <button
              type="button"
              data-spotlight="true"
              onClick={() => onSelectStock?.(summary.bestPerformer!.ticker)}
              className="w-full text-left p-3.5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] hover:border-emerald-300 dark:hover:border-emerald-800/60 flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">Top Performer</div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">{summary.bestPerformer.name}</div>
                </div>
              </div>
              <div className="text-right font-mono">
                <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">+{summary.bestPerformer.returnPercent}%</div>
                <div className="text-[0.6875rem] text-slate-500 dark:text-zinc-400 privacy-mask">+{fmt(summary.bestPerformer.ppl)}</div>
              </div>
            </button>
          )}

          {summary.worstPerformer && (
            <button
              type="button"
              data-spotlight="true"
              onClick={() => onSelectStock?.(summary.worstPerformer!.ticker)}
              className="w-full text-left p-3.5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] hover:border-rose-300 dark:hover:border-rose-800/60 flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
                  <ArrowDownRight className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">Lagging Holding</div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">{summary.worstPerformer.name}</div>
                </div>
              </div>
              <div className="text-right font-mono">
                <div className={`text-xs font-bold ${summary.worstPerformer.returnPercent >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {summary.worstPerformer.returnPercent >= 0 ? '+' : ''}{summary.worstPerformer.returnPercent}%
                </div>
                <div className="text-[0.6875rem] text-slate-500 dark:text-zinc-400 privacy-mask">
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
