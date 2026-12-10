import React from 'react';
import { AlertTriangle, CheckCircle2, Home, Repeat } from 'lucide-react';
import type { FinanceTransaction, HouseholdBudget } from '../FinancesView';

interface FinancesHouseholdTabProps {
  currentYm: string;
  budgets: HouseholdBudget[];
  setBudgets: React.Dispatch<React.SetStateAction<HouseholdBudget[]>>;
  catMap: Map<string, number>;
  transactions: FinanceTransaction[];
  fmt: (n: number) => string;
  getCategoryIcon: (cat: string) => React.ReactNode;
}

export const FinancesHouseholdTab: React.FC<FinancesHouseholdTabProps> = ({
  currentYm,
  budgets,
  setBudgets,
  catMap,
  transactions,
  fmt,
  getCategoryIcon
}) => {
  const seenBills = new Set<string>();
  const recurringBills = transactions.filter((t) => {
    if (!t.recurring || t.type !== 'EXPENSE') return false;
    const key = `${t.category}|${t.description.trim().toLowerCase()}|${t.amount}`;
    if (seenBills.has(key)) return false;
    seenBills.add(key);
    return true;
  });
  const totalBudgeted = budgets.reduce((s, b) => s + b.monthlyLimit, 0);
  const totalBudgetSpent = budgets.reduce((s, b) => s + (catMap.get(b.category) || 0), 0);
  const recurringTotal = recurringBills.reduce((s, b) => s + b.amount, 0);

  return (
    <div className="space-y-4">
      {/* Mobile-Only iOS Large Title + Peek Summary */}
      <div className="md:hidden px-1 pt-1 space-y-3">
        <div>
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
            Household
          </h1>
          <p className="text-xs font-mono text-slate-500 dark:text-zinc-400 mt-0.5">
            Budgets &amp; Recurring &bull; {currentYm}
          </p>
        </div>

        <div className="apple-scroll-peek -mx-3 px-3 flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
          <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
            <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Spent / Limit</div>
            <div className="text-base font-bold font-mono text-slate-900 dark:text-white mt-1 tabular-nums privacy-mask">
              {fmt(totalBudgetSpent)}
            </div>
            <div className="text-[0.625rem] font-mono text-slate-400 truncate privacy-mask">of {fmt(totalBudgeted)}</div>
          </div>
          <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
            <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Remaining</div>
            <div className={`text-base font-bold font-mono mt-1 tabular-nums privacy-mask ${totalBudgeted - totalBudgetSpent >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
              {fmt(totalBudgeted - totalBudgetSpent)}
            </div>
          </div>
          <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
            <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Recurring Bills</div>
            <div className="text-base font-bold font-mono text-rose-500 mt-1 tabular-nums privacy-mask">
              {fmt(recurringTotal)}/mo
            </div>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-5 rounded-2xl sm:rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white flex items-center space-x-2">
            <Home className="w-4 h-4 text-emerald-500" />
            <span>Monthly Household Budgets ({currentYm})</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {budgets.map((b, idx) => {
            const spent = catMap.get(b.category) || 0;
            const pct = b.monthlyLimit > 0 ? Math.min(100, Math.round((spent / b.monthlyLimit) * 100)) : 0;
            const over = spent > b.monthlyLimit;
            return (
              <div key={b.category} className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-zinc-200 flex items-center space-x-1.5">
                    {getCategoryIcon(b.category)}
                    <span>{b.category}</span>
                  </span>
                  <div className="flex items-center space-x-2 font-mono">
                    <span className={`font-bold privacy-mask ${over ? 'text-rose-500' : 'text-slate-900 dark:text-white'}`}>
                      {fmt(spent)}
                    </span>
                    <span className="text-slate-400">/</span>
                    <input
                      type="number"
                      min="0"
                      step="10"
                      value={b.monthlyLimit}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        setBudgets((prev) => prev.map((item, i) => (i === idx ? { ...item, monthlyLimit: val } : item)));
                      }}
                      className="w-20 px-1.5 py-0.5 text-right rounded border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-700 dark:text-zinc-200"
                    />
                  </div>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-[#1a1e28] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, backgroundColor: over ? '#f43f5e' : b.color }}
                  />
                </div>
                <div className="flex items-center justify-between text-[0.625rem] font-mono">
                  <span className={over ? 'text-rose-500 flex items-center space-x-1' : 'text-emerald-600 dark:text-emerald-400 flex items-center space-x-1'}>
                    {over ? <AlertTriangle className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                    <span>{over ? `Over by ${fmt(spent - b.monthlyLimit)}` : `${fmt(b.monthlyLimit - spent)} remaining`}</span>
                  </span>
                  <span className="text-slate-400">{pct}% used</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3">
        <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white flex items-center space-x-2">
          <Repeat className="w-4 h-4 text-emerald-500" />
          <span>Recurring Household Bills &amp; Subscriptions</span>
        </h3>
        {recurringBills.length === 0 ? (
          <p className="text-xs font-mono text-slate-400">No recurring bills added yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recurringBills.map((bill) => (
              <div key={bill.id} className="p-3 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] flex items-center justify-between text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 dark:text-white truncate">{bill.description}</div>
                  <div className="text-[0.625rem] font-mono text-slate-400">{bill.category}</div>
                </div>
                <span className="font-mono font-bold text-rose-500 privacy-mask shrink-0 ml-2">{fmt(bill.amount)}/mo</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
