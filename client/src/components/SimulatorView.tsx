import React, { useState, useMemo } from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { TrendingUp } from 'lucide-react';
import { PortfolioSummary } from '../types';
import { useTheme } from '../context/ThemeContext';

interface SimulatorViewProps {
  summary: PortfolioSummary;
}

export const SimulatorView: React.FC<SimulatorViewProps> = ({ summary }) => {
  const [initialCapital, setInitialCapital] = useState<number>(Math.round(summary.totalValue || 0));
  const [monthlyDeposit, setMonthlyDeposit] = useState<number>(1000);
  const [growthRate, setGrowthRate] = useState<number>(8.5);
  const [divYield, setDivYield] = useState<number>(summary.portfolioDividendYield || 1.5);
  const [years, setYears] = useState<number>(15);
  const [drip, setDrip] = useState<boolean>(true);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const curr = summary.currency === 'EUR' ? '€' : summary.currency === 'USD' ? '$' : summary.currency === 'GBP' ? '£' : `${summary.currency} `;
  const fmt = (n: number) => `${curr}${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

  const projection = useMemo(() => {
    const points: Array<{ year: string; totalValue: number; principal: number; growth: number }> = [];
    let balance = initialCapital;
    let principal = initialCapital;
    const annualRate = (growthRate + (drip ? divYield : 0)) / 100;
    const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;

    points.push({ year: 'Yr 0', totalValue: Math.round(balance), principal: Math.round(principal), growth: 0 });
    for (let y = 1; y <= years; y++) {
      for (let m = 0; m < 12; m++) {
        balance = (balance + monthlyDeposit) * (1 + monthlyRate);
        principal += monthlyDeposit;
      }
      points.push({
        year: `Yr ${y}`,
        totalValue: Math.round(balance),
        principal: Math.round(principal),
        growth: Math.round(balance - principal)
      });
    }
    return points;
  }, [initialCapital, monthlyDeposit, growthRate, divYield, years, drip]);

  const finalPoint = projection[projection.length - 1];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Controls */}
        <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-4">
          <div className="flex items-center space-x-2">
            <TrendingUp className="w-4 h-4 text-sky-500" />
            <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Projection Parameters
            </h2>
          </div>

          <div className="space-y-3 text-xs">
            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-zinc-400">Initial Capital</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white privacy-mask">{fmt(initialCapital)}</span>
              </div>
              <input
                type="number"
                value={initialCapital}
                onChange={(e) => setInitialCapital(Math.max(0, Number(e.target.value)))}
                className="w-full rounded-lg px-3 py-2 text-xs font-mono border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-zinc-400">Monthly Deposit</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white privacy-mask">{fmt(monthlyDeposit)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={5000}
                step={50}
                value={monthlyDeposit}
                onChange={(e) => setMonthlyDeposit(Number(e.target.value))}
                className="w-full accent-sky-500 h-2 bg-slate-200 dark:bg-[#1a1e28] rounded-lg cursor-pointer appearance-none"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-zinc-400">Annual Growth Rate</span>
                <span className="font-mono font-semibold text-sky-500">{growthRate}%</span>
              </div>
              <input
                type="range"
                min={1}
                max={18}
                step={0.5}
                value={growthRate}
                onChange={(e) => setGrowthRate(Number(e.target.value))}
                className="w-full accent-sky-500 h-2 bg-slate-200 dark:bg-[#1a1e28] rounded-lg cursor-pointer appearance-none"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-zinc-400">Dividend Yield</span>
                <span className="font-mono font-semibold text-emerald-500">{divYield}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={8}
                step={0.25}
                value={divYield}
                onChange={(e) => setDivYield(Number(e.target.value))}
                className="w-full accent-sky-500 h-2 bg-slate-200 dark:bg-[#1a1e28] rounded-lg cursor-pointer appearance-none"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-zinc-400">Horizon</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white">{years} Years</span>
              </div>
              <input
                type="range"
                min={1}
                max={35}
                step={1}
                value={years}
                onChange={(e) => setYears(Number(e.target.value))}
                className="w-full accent-sky-500 h-2 bg-slate-200 dark:bg-[#1a1e28] rounded-lg cursor-pointer appearance-none"
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-[#1e222d]">
              <span className="font-medium text-slate-700 dark:text-zinc-300">Reinvest Dividends (DRIP)</span>
              <button
                type="button"
                onClick={() => setDrip(!drip)}
                className={`h-6 w-11 rounded-full transition-colors p-0.5 cursor-pointer ${drip ? 'bg-sky-500' : 'bg-slate-300 dark:bg-[#242838]'}`}
              >
                <div className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${drip ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </div>
          </div>
        </div>

        {/* Chart & Outcome */}
        <div className="lg:col-span-2 p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
              <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">Projected Value</div>
              <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 privacy-mask">
                {fmt(finalPoint.totalValue)}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
              <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">Total Principal</div>
              <div className="text-lg font-bold font-mono text-cyan-600 dark:text-cyan-400 mt-1 privacy-mask">
                {fmt(finalPoint.principal)}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
              <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">Compound Interest</div>
              <div className="text-lg font-bold font-mono text-sky-600 dark:text-sky-400 mt-1 privacy-mask">
                +{fmt(finalPoint.growth)}
              </div>
            </div>
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={projection} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a1d26' : '#e2e8f0'} vertical={false} />
                <XAxis dataKey="year" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} tickFormatter={(v) => `${curr}${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`} />
                <Tooltip
                  formatter={(v: number) => fmt(v)}
                  contentStyle={{ backgroundColor: '#12141a', borderColor: '#242838', borderRadius: '8px', fontSize: '12px', color: '#fff' }}
                />
                <Area type="linear" dataKey="totalValue" name="Total Portfolio" stroke="#10b981" fill="#10b981" fillOpacity={0.25} isAnimationActive={false} />
                <Area type="linear" dataKey="principal" name="Contributions" stroke="#22d3ee" fill="#22d3ee" fillOpacity={0.15} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
