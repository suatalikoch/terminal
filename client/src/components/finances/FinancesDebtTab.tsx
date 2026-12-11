import React, { useState } from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { CreditCard, Flame, Plus, Trash2, TrendingDown, Wallet } from 'lucide-react';
import { LiquidGlassChartTooltip, LiquidGlassLayer } from '../LiquidGlass';
import { GlassPopover } from '../GlassOverlay';
import { SegmentedControl } from '../SegmentedControl';
import { SwipeToDeleteRow, useUndoToast } from '../AppleMotion';
import { hapticTap } from '../../utils/haptics';
import type { DebtItem } from '../FinancesView';

function simulateDebtPayoff(
  debts: DebtItem[],
  extraMonthly: number,
  strategy: 'AVALANCHE' | 'SNOWBALL'
): { months: number; totalInterest: number; schedule: Array<{ month: number; balance: number }> } {
  if (debts.length === 0) return { months: 0, totalInterest: 0, schedule: [] };
  const active = debts
    .filter((d) => d.balance > 0)
    .map((d) => ({ ...d, rem: d.balance }));

  if (active.length === 0) return { months: 0, totalInterest: 0, schedule: [{ month: 0, balance: 0 }] };

  const totalMin = active.reduce((s, d) => s + Math.max(1, d.minPayment), 0);
  const monthlyBudget = totalMin + Math.max(0, extraMonthly);
  const schedule: Array<{ month: number; balance: number }> = [
    { month: 0, balance: Number(active.reduce((s, d) => s + d.rem, 0).toFixed(2)) }
  ];

  let totalInterest = 0;
  let month = 0;
  const MAX_MONTHS = 480;

  while (month < MAX_MONTHS && active.some((d) => d.rem > 0.01)) {
    month++;
    for (const d of active) {
      if (d.rem <= 0) continue;
      const interest = (d.rem * (d.apr / 100)) / 12;
      totalInterest += interest;
      d.rem += interest;
    }

    let remainingBudget = monthlyBudget;
    for (const d of active) {
      if (d.rem <= 0) continue;
      const pay = Math.min(d.rem, Math.max(1, d.minPayment), remainingBudget);
      d.rem -= pay;
      remainingBudget -= pay;
    }

    const ordered = active
      .filter((d) => d.rem > 0.01)
      .sort((a, b) => (strategy === 'AVALANCHE' ? b.apr - a.apr : a.rem - b.rem));

    for (const d of ordered) {
      if (remainingBudget <= 0) break;
      const pay = Math.min(d.rem, remainingBudget);
      d.rem -= pay;
      remainingBudget -= pay;
    }

    const totalRem = active.reduce((s, d) => s + Math.max(0, d.rem), 0);
    if (month <= 24 || month % 3 === 0 || totalRem <= 0.01) {
      schedule.push({ month, balance: Number(totalRem.toFixed(2)) });
    }
  }

  return { months: month, totalInterest: Number(totalInterest.toFixed(2)), schedule };
}

interface FinancesDebtTabProps {
  debts: DebtItem[];
  setDebts: React.Dispatch<React.SetStateAction<DebtItem[]>>;
  curr: string;
  fmt: (n: number) => string;
  isDark: boolean;
}

export const FinancesDebtTab: React.FC<FinancesDebtTabProps> = ({
  debts,
  setDebts,
  curr,
  fmt,
  isDark
}) => {
  const [debtStrategy, setDebtStrategy] = useState<'AVALANCHE' | 'SNOWBALL'>('AVALANCHE');
  const [extraMonthly, setExtraMonthly] = useState<number>(250);
  const [debtName, setDebtName] = useState('');
  const [debtType, setDebtType] = useState<DebtItem['type']>('MORTGAGE');
  const [debtBalance, setDebtBalance] = useState('');
  const [debtApr, setDebtApr] = useState('');
  const [debtMinPay, setDebtMinPay] = useState('');
  const [debtSheetOpen, setDebtSheetOpen] = useState(false);
  const { showUndo } = useUndoToast();

  const totalDebtBalance = debts.reduce((s, d) => s + d.balance, 0);
  const totalMinPayments = debts.reduce((s, d) => s + d.minPayment, 0);
  const weightedApr =
    totalDebtBalance > 0
      ? Number((debts.reduce((s, d) => s + d.balance * d.apr, 0) / totalDebtBalance).toFixed(2))
      : 0;

  const baseline = simulateDebtPayoff(debts, 0, debtStrategy);
  const accelerated = simulateDebtPayoff(debts, extraMonthly, debtStrategy);
  const interestSaved = Math.max(0, Number((baseline.totalInterest - accelerated.totalInterest).toFixed(2)));
  const monthsSaved = Math.max(0, baseline.months - accelerated.months);

  const payoffDate = new Date();
  payoffDate.setMonth(payoffDate.getMonth() + accelerated.months);
  const payoffLabel =
    accelerated.months === 0
      ? 'Debt-Free'
      : payoffDate.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });

  const chartData = accelerated.schedule.map((pt) => {
    const basePt = baseline.schedule.find((b) => b.month === pt.month);
    return {
      month: pt.month,
      accelerated: pt.balance,
      baseline: basePt ? basePt.balance : undefined
    };
  });

  const handleAddDebt = (e: React.FormEvent) => {
    e.preventDefault();
    const bal = Number(debtBalance);
    const aprVal = Number(debtApr);
    const minVal = Number(debtMinPay);
    if (!debtName.trim() || isNaN(bal) || bal <= 0 || isNaN(aprVal) || isNaN(minVal) || minVal <= 0) return;
    setDebts((prev) => [
      ...prev,
      {
        id: `debt-${Date.now()}`,
        name: debtName.trim(),
        type: debtType,
        balance: Number(bal.toFixed(2)),
        apr: Number(aprVal.toFixed(2)),
        minPayment: Number(minVal.toFixed(2))
      }
    ]);
    setDebtName('');
    setDebtBalance('');
    setDebtApr('');
    setDebtMinPay('');
  };

  const handleDeleteDebt = (id: string) => {
    const idx = debts.findIndex((item) => item.id === id);
    const removed = idx >= 0 ? debts[idx] : null;
    setDebts((prev) => prev.filter((item) => item.id !== id));
    if (removed) {
      showUndo(`Removed ${removed.name}`, () => {
        setDebts((prev) => {
          if (prev.some((x) => x.id === removed.id)) return prev;
          const copy = [...prev];
          copy.splice(Math.min(idx, copy.length), 0, removed);
          return copy;
        });
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* Mobile-Only iOS Large Title + Floating Liquid Glass + Button & Peek Strip */}
      <div className="md:hidden px-1 pt-1 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
              Debt &amp; Loans
            </h1>
            <div className="text-[2rem] leading-none font-bold font-mono tracking-tight text-rose-600 dark:text-rose-400 tabular-nums privacy-mask mt-2">
              {fmt(totalDebtBalance)}
            </div>
            <div className="text-xs font-mono text-slate-500 dark:text-zinc-400 mt-1">
              {payoffLabel} &bull; {weightedApr}% avg APR
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              hapticTap();
              setDebtSheetOpen(true);
            }}
            aria-label="Add Loan"
            className="relative h-10 w-10 rounded-full flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-[0_8px_22px_-6px_rgba(0,0,0,0.28)] cursor-pointer active:scale-[0.94] transition-transform overflow-hidden shrink-0 mt-1"
          >
            <LiquidGlassLayer variant="dock" className="rounded-full" />
            <Plus className="relative z-10 w-5 h-5" />
          </button>
        </div>

        <div className="apple-scroll-peek -mx-3 px-3 flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
          <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
            <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Monthly Pay</div>
            <div className="text-base font-bold font-mono text-slate-900 dark:text-white mt-1 tabular-nums privacy-mask">
              {fmt(totalMinPayments + extraMonthly)}
            </div>
          </div>
          <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
            <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Interest Saved</div>
            <div className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums privacy-mask">
              {fmt(interestSaved)}
            </div>
          </div>
          <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
            <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Time Saved</div>
            <div className="text-base font-bold font-mono text-sky-600 dark:text-sky-400 mt-1 tabular-nums">
              {monthsSaved} mos
            </div>
          </div>
        </div>
      </div>

      <GlassPopover
        open={debtSheetOpen}
        onClose={() => setDebtSheetOpen(false)}
        title="Add Loan or Mortgage"
        contentClassName="space-y-3"
      >
        <form
          onSubmit={(e) => {
            handleAddDebt(e);
            setDebtSheetOpen(false);
          }}
          className="space-y-2.5"
        >
          <input
            type="text"
            value={debtName}
            onChange={(e) => setDebtName(e.target.value)}
            placeholder="Loan name (e.g. Mortgage)"
            className="w-full px-3 py-2.5 rounded-xl text-xs border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
            required
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={debtType}
              onChange={(e) => setDebtType(e.target.value as DebtItem['type'])}
              className="px-3 py-2.5 rounded-xl text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
            >
              <option value="MORTGAGE">Mortgage</option>
              <option value="AUTO">Auto Loan</option>
              <option value="CREDIT_CARD">Credit Card</option>
              <option value="PERSONAL">Personal Loan</option>
            </select>
            <input
              type="number"
              step="0.01"
              min="1"
              value={debtBalance}
              onChange={(e) => setDebtBalance(e.target.value)}
              placeholder={`Balance (${curr.trim()})`}
              className="px-3 py-2.5 rounded-xl text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              step="0.01"
              min="0"
              value={debtApr}
              onChange={(e) => setDebtApr(e.target.value)}
              placeholder="APR %"
              className="px-3 py-2.5 rounded-xl text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
              required
            />
            <input
              type="number"
              step="0.01"
              min="1"
              value={debtMinPay}
              onChange={(e) => setDebtMinPay(e.target.value)}
              placeholder={`Min/mo (${curr.trim()})`}
              className="px-3 py-2.5 rounded-xl text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
              required
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-emerald-500 text-white text-sm font-semibold active:scale-[0.98] transition cursor-pointer"
          >
            Add Loan
          </button>
        </form>
      </GlassPopover>

      {/* Desktop KPI Row (Unchanged) */}
      <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="flex items-center justify-between text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
            <span>Total Debt Balance</span>
            <CreditCard className="w-3.5 h-3.5 text-rose-500" />
          </div>
          <div className="text-xl font-bold font-mono text-rose-600 dark:text-rose-400 mt-1.5 privacy-mask">
            {fmt(totalDebtBalance)}
          </div>
          <div className="text-[0.6875rem] font-mono text-slate-400 mt-0.5">
            Weighted APR: <span className="font-semibold text-slate-700 dark:text-zinc-300">{weightedApr}%</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="flex items-center justify-between text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
            <span>Monthly Payment</span>
            <Wallet className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1.5 privacy-mask">
            {fmt(totalMinPayments + extraMonthly)}
          </div>
          <div className="text-[0.6875rem] font-mono text-slate-400 mt-0.5 privacy-mask">
            Min {fmt(totalMinPayments)} + Extra {fmt(extraMonthly)}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="flex items-center justify-between text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
            <span>Debt-Free Target</span>
            <Flame className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1.5">
            {payoffLabel}
          </div>
          <div className="text-[0.6875rem] font-mono text-slate-400 mt-0.5">
            {accelerated.months} mos ({monthsSaved} mos faster)
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="flex items-center justify-between text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
            <span>Interest Saved</span>
            <TrendingDown className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1.5 privacy-mask">
            {fmt(interestSaved)}
          </div>
          <div className="text-[0.6875rem] font-mono text-slate-400 mt-0.5 privacy-mask">
            Total Interest: {fmt(accelerated.totalInterest)}
          </div>
        </div>
      </div>

      {/* Strategy & Payoff Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-4">
          <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
            Payoff Simulator
          </h2>

          <div className="space-y-1.5">
            <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Strategy</div>
            <SegmentedControl
              fullWidth
              size="sm"
              value={debtStrategy}
              onChange={setDebtStrategy}
              options={[
                { id: 'AVALANCHE', label: 'Avalanche (APR)' },
                { id: 'SNOWBALL', label: 'Snowball (Bal)' }
              ]}
            />
            <p className="text-[0.6875rem] text-slate-500 dark:text-zinc-400">
              {debtStrategy === 'AVALANCHE'
                ? 'Targets highest interest rate first to minimize total interest paid.'
                : 'Targets smallest balance first to eliminate individual loans faster.'}
            </p>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-[#1e222d]">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-slate-600 dark:text-zinc-300">Extra Monthly Payment</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400 privacy-mask">+{fmt(extraMonthly)}/mo</span>
            </div>
            <input
              type="range"
              min="0"
              max="2000"
              step="25"
              value={extraMonthly}
              onChange={(e) => setExtraMonthly(Number(e.target.value))}
              className="w-full accent-emerald-500 cursor-pointer"
            />
            <div className="flex justify-between text-[0.625rem] font-mono text-slate-400">
              <span>{curr}0</span>
              <span>{curr}1,000</span>
              <span>{curr}2,000</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 md:p-5 md:rounded-xl md:bg-white md:dark:bg-[#101217] md:border md:border-slate-200 md:dark:border-[#1e222d] md:shadow-xs space-y-3">
          <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
            Remaining Balance Trajectory
          </h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="debtAccGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a1d26' : '#e2e8f0'} vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={(m) => `${m}m`} />
                <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${curr}${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`} />
                <Tooltip
                  wrapperStyle={{ pointerEvents: 'none', zIndex: 20 }}
                  content={(p: any) => (
                    <LiquidGlassChartTooltip
                      {...p}
                      label={p.label !== undefined ? `Month ${p.label}` : undefined}
                      payload={p.payload?.map((entry: any) => ({
                        ...entry,
                        name: entry.dataKey === 'accelerated' ? `${debtStrategy} (+Extra)` : 'Minimums Only'
                      }))}
                      valueFormatter={(v) => fmt(v)}
                    />
                  )}
                />
                <Area type="monotone" dataKey="baseline" stroke="#94a3b8" strokeDasharray="4 4" fill="none" strokeWidth={1.6} isAnimationActive animationDuration={750} animationEasing="ease-out" connectNulls />
                <Area type="monotone" dataKey="accelerated" stroke="#10b981" fill="url(#debtAccGrad)" strokeWidth={2.2} isAnimationActive animationDuration={750} animationEasing="ease-out" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Desktop Add Loan / Mortgage Form (Unchanged) */}
      <form
        onSubmit={handleAddDebt}
        className="hidden md:grid p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
      >
        <input
          type="text"
          value={debtName}
          onChange={(e) => setDebtName(e.target.value)}
          placeholder="Loan name (e.g. Mortgage)"
          className="px-3 py-2 rounded-lg text-xs border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
          required
        />
        <select
          value={debtType}
          onChange={(e) => setDebtType(e.target.value as DebtItem['type'])}
          className="px-2.5 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
        >
          <option value="MORTGAGE">Mortgage</option>
          <option value="AUTO">Auto Loan</option>
          <option value="CREDIT_CARD">Credit Card</option>
          <option value="PERSONAL">Personal Loan</option>
        </select>
        <input
          type="number"
          step="0.01"
          min="1"
          value={debtBalance}
          onChange={(e) => setDebtBalance(e.target.value)}
          placeholder={`Balance (${curr.trim()})`}
          className="px-3 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
          required
        />
        <input
          type="number"
          step="0.01"
          min="0"
          value={debtApr}
          onChange={(e) => setDebtApr(e.target.value)}
          placeholder="APR %"
          className="px-3 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
          required
        />
        <input
          type="number"
          step="0.01"
          min="1"
          value={debtMinPay}
          onChange={(e) => setDebtMinPay(e.target.value)}
          placeholder={`Min/mo (${curr.trim()})`}
          className="px-3 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
          required
        />
        <button
          type="submit"
          className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold transition cursor-pointer"
        >
          Add Loan
        </button>
      </form>

      {/* Mobile Inset-Grouped Loans (Swipe-to-Delete with Undo) */}
      <div className="md:hidden rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] divide-y divide-slate-100 dark:divide-[#1a1d26] overflow-hidden">
        {debts.map((d) => (
          <SwipeToDeleteRow key={d.id} onDelete={() => handleDeleteDebt(d.id)}>
            <div className="px-3.5 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[0.8125rem] font-semibold text-slate-900 dark:text-white truncate">{d.name}</span>
                  <span className="text-[0.625rem] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#1a1e28] text-slate-500 dark:text-zinc-400 shrink-0">
                    {d.type.replace('_', ' ')}
                  </span>
                </div>
                <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">
                  {d.apr}% APR &bull; <span className="privacy-mask">{fmt(d.minPayment)}/mo</span>
                </div>
              </div>
              <div className="text-[0.8125rem] font-bold font-mono text-rose-500 tabular-nums privacy-mask shrink-0">
                {fmt(d.balance)}
              </div>
            </div>
          </SwipeToDeleteRow>
        ))}
      </div>

      {/* Desktop Active Loans List (Unchanged) */}
      <div className="hidden md:grid grid-cols-1 md:grid-cols-2 gap-4">
        {debts.map((d) => (
          <div key={d.id} className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs flex items-center justify-between">
            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <span className="text-[0.625rem] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#1a1e28] text-slate-500 dark:text-zinc-400">
                  {d.type.replace('_', ' ')}
                </span>
                <span className="text-sm font-semibold text-slate-900 dark:text-white">{d.name}</span>
              </div>
              <div className="flex items-center space-x-3 text-xs font-mono">
                <span className="font-bold text-rose-500 privacy-mask">{fmt(d.balance)}</span>
                <span className="text-slate-400">&bull;</span>
                <span className="text-amber-500">{d.apr}% APR</span>
                <span className="text-slate-400">&bull;</span>
                <span className="text-slate-600 dark:text-zinc-300 privacy-mask">{fmt(d.minPayment)}/mo min</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleDeleteDebt(d.id)}
              className="p-1.5 text-slate-400 hover:text-rose-500 transition cursor-pointer"
              title="Delete loan"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
