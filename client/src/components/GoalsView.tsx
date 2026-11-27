import React, { useEffect, useMemo, useState } from 'react';
import { Flag, Plus, Trash2, CheckCircle2, Target, TrendingUp } from 'lucide-react';
import { PortfolioSummary } from '../types';

interface GoalsViewProps {
  summary: PortfolioSummary;
}

type GoalMetric = 'PORTFOLIO_VALUE' | 'MONTHLY_DIVIDEND' | 'FREE_CASH' | 'INVESTED_COST';

interface PortfolioGoal {
  id: string;
  title: string;
  metric: GoalMetric;
  targetAmount: number;
  monthlyContribution: number;
}

const GOALS_STORAGE_KEY = 'p212_goals';

const DEFAULT_GOALS: PortfolioGoal[] = [
  { id: 'goal-1', title: 'First €100k Portfolio Milestone', metric: 'PORTFOLIO_VALUE', targetAmount: 100000, monthlyContribution: 1000 },
  { id: 'goal-2', title: 'Monthly Dividend Income Target', metric: 'MONTHLY_DIVIDEND', targetAmount: 300, monthlyContribution: 500 },
  { id: 'goal-3', title: 'Cash Reserve Buffer', metric: 'FREE_CASH', targetAmount: 5000, monthlyContribution: 250 }
];

const METRIC_LABELS: Record<GoalMetric, string> = {
  PORTFOLIO_VALUE: 'Portfolio Value',
  MONTHLY_DIVIDEND: 'Monthly Dividends',
  FREE_CASH: 'Free Cash',
  INVESTED_COST: 'Invested Capital'
};

function loadGoals(): PortfolioGoal[] {
  try {
    const raw = localStorage.getItem(GOALS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return DEFAULT_GOALS;
}

function estimateMonthsToTarget(current: number, target: number, monthlyContribution: number, metric: GoalMetric): number | null {
  if (current >= target) return 0;
  if (monthlyContribution <= 0) return null;

  if (metric === 'MONTHLY_DIVIDEND') {
    // Assume ~3.2% average yield on new contributions to estimate monthly dividend growth
    const monthlyDividendGain = (monthlyContribution * 0.032) / 12;
    if (monthlyDividendGain <= 0) return null;
    return Math.ceil((target - current) / monthlyDividendGain);
  }

  // Assume 7% annualized return for portfolio value, 0% for cash/invested cost
  const monthlyRate = metric === 'PORTFOLIO_VALUE' ? 0.07 / 12 : 0;
  if (monthlyRate === 0) {
    return Math.ceil((target - current) / monthlyContribution);
  }

  let balance = current;
  let months = 0;
  while (balance < target && months < 600) {
    balance = balance * (1 + monthlyRate) + monthlyContribution;
    months += 1;
  }
  return months < 600 ? months : null;
}

export const GoalsView: React.FC<GoalsViewProps> = ({ summary }) => {
  const [goals, setGoals] = useState<PortfolioGoal[]>(loadGoals);
  const [title, setTitle] = useState('');
  const [metric, setMetric] = useState<GoalMetric>('PORTFOLIO_VALUE');
  const [targetAmount, setTargetAmount] = useState('');
  const [monthlyContribution, setMonthlyContribution] = useState('500');

  useEffect(() => {
    localStorage.setItem(GOALS_STORAGE_KEY, JSON.stringify(goals));
  }, [goals]);

  const curr = summary.currency === 'EUR' ? '€' : summary.currency === 'USD' ? '$' : summary.currency === 'GBP' ? '£' : `${summary.currency} `;
  const fmt = (n: number) => `${curr}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const currentMetricValue = (m: GoalMetric): number => {
    switch (m) {
      case 'PORTFOLIO_VALUE':
        return summary.totalValue || 0;
      case 'MONTHLY_DIVIDEND':
        return (summary.projectedAnnualDividends || 0) / 12;
      case 'FREE_CASH':
        return summary.freeCash || 0;
      case 'INVESTED_COST':
        return summary.investedValue || 0;
    }
  };

  const enrichedGoals = useMemo(() => {
    return goals.map((g) => {
      const current = currentMetricValue(g.metric);
      const pct = g.targetAmount > 0 ? Math.min(100, Math.max(0, (current / g.targetAmount) * 100)) : 0;
      const remaining = Math.max(0, g.targetAmount - current);
      const months = estimateMonthsToTarget(current, g.targetAmount, g.monthlyContribution, g.metric);
      return { ...g, current, pct, remaining, months };
    });
  }, [goals, summary]);

  const completedCount = enrichedGoals.filter((g) => g.pct >= 100).length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = Number(targetAmount);
    const contribNum = Math.max(0, Number(monthlyContribution) || 0);
    if (!title.trim() || !Number.isFinite(targetNum) || targetNum <= 0) return;

    setGoals((prev) => [
      ...prev,
      {
        id: `goal-${Date.now()}`,
        title: title.trim(),
        metric,
        targetAmount: targetNum,
        monthlyContribution: contribNum
      }
    ]);
    setTitle('');
    setTargetAmount('');
  };

  const handleRemove = (id: string) => {
    setGoals((prev) => prev.filter((g) => g.id !== id));
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">Active Goals</div>
          <div className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-1">{goals.length}</div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">
            {completedCount} completed
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">Current Portfolio</div>
          <div className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-1 privacy-mask">
            {fmt(summary.totalValue || 0)}
          </div>
          <div className="text-[11px] font-mono text-sky-600 dark:text-sky-400 mt-0.5">Net liquidation value</div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">Monthly Dividends</div>
          <div className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-1 privacy-mask">
            {fmt((summary.projectedAnnualDividends || 0) / 12)}
          </div>
          <div className="text-[11px] font-mono text-amber-600 dark:text-amber-400 mt-0.5">Projected avg / mo</div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">Free Cash</div>
          <div className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-1 privacy-mask">
            {fmt(summary.freeCash || 0)}
          </div>
          <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">Available liquidity</div>
        </div>
      </div>

      {/* Add Goal Form */}
      <form
        onSubmit={handleAdd}
        className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3"
      >
        <div className="flex items-center space-x-2">
          <Target className="w-4 h-4 text-sky-500" />
          <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
            Add Milestone
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Goal title (e.g. €250k FIRE)"
            className="lg:col-span-2 px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200 dark:border-[#242838] text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
          />

          <select
            value={metric}
            onChange={(e) => setMetric(e.target.value as GoalMetric)}
            className="px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200 dark:border-[#242838] text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
          >
            {Object.entries(METRIC_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>

          <input
            type="number"
            min="1"
            step="any"
            value={targetAmount}
            onChange={(e) => setTargetAmount(e.target.value)}
            placeholder={`Target (${curr.trim()})`}
            className="px-3 py-2 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200 dark:border-[#242838] text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
          />

          <div className="flex space-x-2">
            <input
              type="number"
              min="0"
              step="any"
              value={monthlyContribution}
              onChange={(e) => setMonthlyContribution(e.target.value)}
              title="Monthly contribution for ETA projection"
              placeholder="Monthly +"
              className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200 dark:border-[#242838] text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-lg bg-sky-500 text-white font-semibold text-xs inline-flex items-center space-x-1.5 hover:opacity-95 active:scale-[0.98] transition cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>
        </div>
      </form>

      {/* Goals List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {enrichedGoals.map((g) => {
          const done = g.pct >= 100;
          const etaLabel =
            g.months === 0
              ? 'Reached'
              : g.months === null
                ? 'Set monthly deposit for ETA'
                : g.months < 12
                  ? `~${g.months} mo`
                  : `~${(g.months / 12).toFixed(1)} yrs`;

          return (
            <div
              key={g.id}
              className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center space-x-2">
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <Flag className="w-4 h-4 text-sky-500 shrink-0" />
                    )}
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">{g.title}</h3>
                  </div>
                  <div className="mt-1 flex items-center space-x-2 text-[11px] font-mono text-slate-500 dark:text-zinc-400">
                    <span>{METRIC_LABELS[g.metric]}</span>
                    <span>•</span>
                    <span className="inline-flex items-center space-x-1">
                      <TrendingUp className="w-3 h-3 text-sky-500" />
                      <span>ETA: {etaLabel}</span>
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => handleRemove(g.id)}
                  title="Delete goal"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-semibold text-slate-900 dark:text-white privacy-mask">
                    {fmt(g.current)} / {fmt(g.targetAmount)}
                  </span>
                  <span className={`font-bold ${done ? 'text-emerald-600 dark:text-emerald-400' : 'text-sky-600 dark:text-sky-400'}`}>
                    {g.pct.toFixed(1)}%
                  </span>
                </div>

                <div className="h-2 rounded-full bg-slate-100 dark:bg-[#1a1e28] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${done ? 'bg-emerald-500' : 'bg-sky-500'}`}
                    style={{ width: `${g.pct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-zinc-400">
                  <span className="privacy-mask">
                    {done ? 'Target achieved' : `${fmt(g.remaining)} remaining`}
                  </span>
                  <span className="privacy-mask">+{fmt(g.monthlyContribution)}/mo</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
