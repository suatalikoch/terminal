import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Plus,
  Trash2,
  Home,
  ShoppingCart,
  Zap,
  Car,
  HeartPulse,
  Film,
  Briefcase,
  PiggyBank,
  Repeat,
  Search,
  Download,
  CheckCircle2,
  AlertTriangle,
  CreditCard,
  Flame
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useIsMobile } from '../hooks/useIsMobile';

export type FinanceTab = 'fin_overview' | 'fin_transactions' | 'fin_household' | 'fin_savings' | 'fin_debt';

export interface FinanceTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'INCOME' | 'EXPENSE';
  scope: 'HOUSEHOLD' | 'PERSONAL';
  category: string;
  description: string;
  amount: number;
  recurring?: boolean;
}

export interface HouseholdBudget {
  category: string;
  monthlyLimit: number;
  color: string;
}

export interface FinanceAccount {
  id: string;
  name: string;
  type: 'CHECKING' | 'SAVINGS' | 'EMERGENCY' | 'DEBT';
  balance: number;
}

export interface DebtItem {
  id: string;
  name: string;
  type: 'MORTGAGE' | 'AUTO' | 'CREDIT_CARD' | 'PERSONAL';
  balance: number;
  apr: number;
  minPayment: number;
}

const TX_STORAGE_KEY = 'terminal_finances_tx_v1';
const BUDGET_STORAGE_KEY = 'terminal_finances_budgets_v1';
const ACCOUNTS_STORAGE_KEY = 'terminal_finances_accounts_v1';
const DEBTS_STORAGE_KEY = 'terminal_finances_debts_v1';

const EXPENSE_CATEGORIES = [
  'Housing & Rent',
  'Utilities & Internet',
  'Groceries',
  'Transport & Auto',
  'Dining & Coffee',
  'Health & Pharmacy',
  'Subscriptions',
  'Shopping & Home',
  'Travel & Leisure',
  'Other'
];

const INCOME_CATEGORIES = [
  'Salary',
  'Freelance / Side Income',
  'Dividends & Interest',
  'Rental Income',
  'Refund / Cashback',
  'Other Income'
];

const CATEGORY_COLORS: Record<string, string> = {
  'Housing & Rent': '#38bdf8',
  'Utilities & Internet': '#f59e0b',
  'Groceries': '#10b981',
  'Transport & Auto': '#6366f1',
  'Dining & Coffee': '#ec4899',
  'Health & Pharmacy': '#14b8a6',
  'Subscriptions': '#a855f7',
  'Shopping & Home': '#f97316',
  'Travel & Leisure': '#06b6d4',
  'Other': '#64748b'
};

function currentMonthPrefix(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function defaultTransactions(): FinanceTransaction[] {
  const ym = currentMonthPrefix();
  const prevDate = new Date();
  prevDate.setMonth(prevDate.getMonth() - 1);
  const pym = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
  return [
    { id: 'tx-1', date: `${ym}-01`, type: 'INCOME', scope: 'PERSONAL', category: 'Salary', description: 'Monthly Net Salary', amount: 3400, recurring: true },
    { id: 'tx-2', date: `${ym}-02`, type: 'EXPENSE', scope: 'HOUSEHOLD', category: 'Housing & Rent', description: 'Apartment Rent', amount: 950, recurring: true },
    { id: 'tx-3', date: `${ym}-03`, type: 'EXPENSE', scope: 'HOUSEHOLD', category: 'Utilities & Internet', description: 'Electricity, Water & Fiber', amount: 145, recurring: true },
    { id: 'tx-4', date: `${ym}-05`, type: 'EXPENSE', scope: 'HOUSEHOLD', category: 'Groceries', description: 'Supermarket Weekly Run', amount: 260, recurring: false },
    { id: 'tx-5', date: `${ym}-08`, type: 'EXPENSE', scope: 'PERSONAL', category: 'Transport & Auto', description: 'Fuel & Transit Pass', amount: 110, recurring: false },
    { id: 'tx-6', date: `${ym}-10`, type: 'EXPENSE', scope: 'HOUSEHOLD', category: 'Subscriptions', description: 'Streaming, Cloud & Mobile', amount: 52, recurring: true },
    { id: 'tx-7', date: `${ym}-12`, type: 'EXPENSE', scope: 'PERSONAL', category: 'Dining & Coffee', description: 'Restaurants & Coffee', amount: 135, recurring: false },
    { id: 'tx-8', date: `${pym}-01`, type: 'INCOME', scope: 'PERSONAL', category: 'Salary', description: 'Monthly Net Salary', amount: 3400, recurring: true },
    { id: 'tx-9', date: `${pym}-02`, type: 'EXPENSE', scope: 'HOUSEHOLD', category: 'Housing & Rent', description: 'Apartment Rent', amount: 950, recurring: true },
    { id: 'tx-10', date: `${pym}-06`, type: 'EXPENSE', scope: 'HOUSEHOLD', category: 'Groceries', description: 'Groceries & Household', amount: 310, recurring: false }
  ];
}

const DEFAULT_BUDGETS: HouseholdBudget[] = [
  { category: 'Housing & Rent', monthlyLimit: 1000, color: CATEGORY_COLORS['Housing & Rent'] },
  { category: 'Groceries', monthlyLimit: 450, color: CATEGORY_COLORS['Groceries'] },
  { category: 'Utilities & Internet', monthlyLimit: 200, color: CATEGORY_COLORS['Utilities & Internet'] },
  { category: 'Transport & Auto', monthlyLimit: 180, color: CATEGORY_COLORS['Transport & Auto'] },
  { category: 'Dining & Coffee', monthlyLimit: 200, color: CATEGORY_COLORS['Dining & Coffee'] },
  { category: 'Subscriptions', monthlyLimit: 80, color: CATEGORY_COLORS['Subscriptions'] }
];

const DEFAULT_ACCOUNTS: FinanceAccount[] = [
  { id: 'acc-1', name: 'Main Checking', type: 'CHECKING', balance: 2850 },
  { id: 'acc-2', name: 'Emergency Fund', type: 'EMERGENCY', balance: 8500 },
  { id: 'acc-3', name: 'High-Yield Savings', type: 'SAVINGS', balance: 4200 }
];

const DEFAULT_DEBTS: DebtItem[] = [
  { id: 'debt-1', name: 'Home Mortgage', type: 'MORTGAGE', balance: 145000, apr: 3.4, minPayment: 740 },
  { id: 'debt-2', name: 'Auto Loan', type: 'AUTO', balance: 11200, apr: 5.9, minPayment: 280 }
];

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
  const MAX_MONTHS = 480; // 40-year cap

  while (month < MAX_MONTHS && active.some((d) => d.rem > 0.01)) {
    month++;
    // 1. Accrue monthly interest
    for (const d of active) {
      if (d.rem <= 0) continue;
      const interest = (d.rem * (d.apr / 100)) / 12;
      totalInterest += interest;
      d.rem += interest;
    }

    // 2. Pay minimum on each debt first
    let remainingBudget = monthlyBudget;
    for (const d of active) {
      if (d.rem <= 0) continue;
      const pay = Math.min(d.rem, Math.max(1, d.minPayment), remainingBudget);
      d.rem -= pay;
      remainingBudget -= pay;
    }

    // 3. Apply remaining budget (extra + freed minimums) by strategy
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

export function loadFinanceSummaryStats(): { monthlyIncome: number; monthlyExpenses: number; monthlyNet: number } {
  try {
    const raw = localStorage.getItem(TX_STORAGE_KEY);
    const txs: FinanceTransaction[] = raw ? JSON.parse(raw) : defaultTransactions();
    const ym = currentMonthPrefix();
    let monthlyIncome = 0;
    let monthlyExpenses = 0;
    txs.forEach((t) => {
      if (t.date?.startsWith(ym)) {
        if (t.type === 'INCOME') monthlyIncome += Number(t.amount) || 0;
        else monthlyExpenses += Number(t.amount) || 0;
      }
    });
    return {
      monthlyIncome,
      monthlyExpenses,
      monthlyNet: monthlyIncome - monthlyExpenses
    };
  } catch {
    return { monthlyIncome: 0, monthlyExpenses: 0, monthlyNet: 0 };
  }
}

interface FinancesViewProps {
  activeTab: FinanceTab;
  currency?: string;
  investingTotalValue?: number;
  onFinancesChanged?: () => void;
}

export const FinancesView: React.FC<FinancesViewProps> = ({
  activeTab,
  currency = 'EUR',
  investingTotalValue = 0,
  onFinancesChanged
}) => {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const isMobile = useIsMobile();
  const curr = currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency === 'GBP' ? '£' : `${currency} `;
  const fmt = (n: number) => `${curr}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const [transactions, setTransactions] = useState<FinanceTransaction[]>(() => {
    try {
      const raw = localStorage.getItem(TX_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch { /* ignore */ }
    return defaultTransactions();
  });

  const [budgets, setBudgets] = useState<HouseholdBudget[]>(() => {
    try {
      const raw = localStorage.getItem(BUDGET_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch { /* ignore */ }
    return DEFAULT_BUDGETS;
  });

  const [accounts, setAccounts] = useState<FinanceAccount[]>(() => {
    try {
      const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch { /* ignore */ }
    return DEFAULT_ACCOUNTS;
  });

  const [debts, setDebts] = useState<DebtItem[]>(() => {
    try {
      const raw = localStorage.getItem(DEBTS_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch { /* ignore */ }
    return DEFAULT_DEBTS;
  });
  const [debtStrategy, setDebtStrategy] = useState<'AVALANCHE' | 'SNOWBALL'>('AVALANCHE');
  const [extraMonthly, setExtraMonthly] = useState<number>(250);
  const [debtName, setDebtName] = useState('');
  const [debtType, setDebtType] = useState<DebtItem['type']>('MORTGAGE');
  const [debtBalance, setDebtBalance] = useState('');
  const [debtApr, setDebtApr] = useState('');
  const [debtMinPay, setDebtMinPay] = useState('');

  // Form states for adding transaction
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [txType, setTxType] = useState<'INCOME' | 'EXPENSE'>('EXPENSE');
  const [txScope, setTxScope] = useState<'HOUSEHOLD' | 'PERSONAL'>('HOUSEHOLD');
  const [txCategory, setTxCategory] = useState('Groceries');
  const [txDesc, setTxDesc] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txRecurring, setTxRecurring] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');
  const [scopeFilter, setScopeFilter] = useState<'ALL' | 'HOUSEHOLD' | 'PERSONAL'>('ALL');

  // Account form
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<FinanceAccount['type']>('SAVINGS');
  const [accBalance, setAccBalance] = useState('');

  const isFirstTxEffect = useRef(true);
  const onFinancesChangedRef = useRef(onFinancesChanged);
  onFinancesChangedRef.current = onFinancesChanged;

  useEffect(() => {
    localStorage.setItem(TX_STORAGE_KEY, JSON.stringify(transactions));
    if (isFirstTxEffect.current) {
      isFirstTxEffect.current = false;
      return;
    }
    onFinancesChangedRef.current?.();
  }, [transactions]);

  useEffect(() => {
    localStorage.setItem(BUDGET_STORAGE_KEY, JSON.stringify(budgets));
  }, [budgets]);

  useEffect(() => {
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  }, [accounts]);

  useEffect(() => {
    localStorage.setItem(DEBTS_STORAGE_KEY, JSON.stringify(debts));
  }, [debts]);

  const currentYm = currentMonthPrefix();

  const stats = useMemo(() => {
    let monthIncome = 0;
    let monthExpense = 0;
    let householdExpense = 0;
    const catMap = new Map<string, number>();
    const monthMap = new Map<string, { month: string; income: number; expense: number }>();

    transactions.forEach((t) => {
      const amt = Number(t.amount) || 0;
      const ym = t.date.slice(0, 7);
      if (!monthMap.has(ym)) monthMap.set(ym, { month: ym, income: 0, expense: 0 });
      const mEntry = monthMap.get(ym)!;
      if (t.type === 'INCOME') mEntry.income += amt;
      else mEntry.expense += amt;

      if (ym === currentYm) {
        if (t.type === 'INCOME') {
          monthIncome += amt;
        } else {
          monthExpense += amt;
          if (t.scope === 'HOUSEHOLD') householdExpense += amt;
          catMap.set(t.category, (catMap.get(t.category) || 0) + amt);
        }
      }
    });

    const netCashFlow = monthIncome - monthExpense;
    const savingsRate = monthIncome > 0 ? Number(((netCashFlow / monthIncome) * 100).toFixed(1)) : 0;

    const categoryBreakdown = Array.from(catMap.entries())
      .map(([name, value]) => ({
        name,
        value: Number(value.toFixed(2)),
        color: CATEGORY_COLORS[name] || '#64748b'
      }))
      .sort((a, b) => b.value - a.value);

    const monthlySeries = Array.from(monthMap.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6);

    const cashAssets = accounts
      .filter((a) => a.type !== 'DEBT')
      .reduce((s, a) => s + a.balance, 0);
    const totalDebt = accounts
      .filter((a) => a.type === 'DEBT')
      .reduce((s, a) => s + a.balance, 0);
    const netWorth = cashAssets + investingTotalValue - totalDebt;

    return {
      monthIncome,
      monthExpense,
      householdExpense,
      netCashFlow,
      savingsRate,
      categoryBreakdown,
      monthlySeries,
      cashAssets,
      totalDebt,
      netWorth,
      catMap
    };
  }, [transactions, accounts, investingTotalValue, currentYm]);

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...transactions]
      .filter((t) => (typeFilter === 'ALL' ? true : t.type === typeFilter))
      .filter((t) => (scopeFilter === 'ALL' ? true : t.scope === scopeFilter))
      .filter((t) => {
        if (!q) return true;
        return t.description.toLowerCase().includes(q) || t.category.toLowerCase().includes(q);
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, search, typeFilter, scopeFilter]);

  const handleAddTx = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(txAmount);
    if (!amt || amt <= 0 || !txDesc.trim()) return;
    const next: FinanceTransaction = {
      id: `tx-${Date.now()}`,
      date: txDate,
      type: txType,
      scope: txScope,
      category: txCategory,
      description: txDesc.trim(),
      amount: Number(amt.toFixed(2)),
      recurring: txRecurring
    };
    setTransactions((prev) => [next, ...prev]);
    setTxDesc('');
    setTxAmount('');
    setTxRecurring(false);
  };

  const handleDeleteTx = (id: string) => {
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  };

  const handleExportCsv = () => {
    const headers = ['Date', 'Type', 'Scope', 'Category', 'Description', 'Amount', 'Recurring'];
    const rows = filteredTx.map((t) => [
      t.date,
      t.type,
      t.scope,
      `"${t.category}"`,
      `"${t.description.replace(/"/g, '""')}"`,
      t.amount,
      t.recurring ? 'Yes' : 'No'
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `personal-finances-${currentYm}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const bal = Number(accBalance);
    if (!accName.trim() || isNaN(bal)) return;
    setAccounts((prev) => [
      ...prev,
      { id: `acc-${Date.now()}`, name: accName.trim(), type: accType, balance: Number(bal.toFixed(2)) }
    ]);
    setAccName('');
    setAccBalance('');
  };

  const getCategoryIcon = (cat: string) => {
    if (cat.includes('Housing')) return <Home className="w-3.5 h-3.5 text-sky-500" />;
    if (cat.includes('Groceries')) return <ShoppingCart className="w-3.5 h-3.5 text-emerald-500" />;
    if (cat.includes('Utilities')) return <Zap className="w-3.5 h-3.5 text-amber-500" />;
    if (cat.includes('Transport')) return <Car className="w-3.5 h-3.5 text-indigo-500" />;
    if (cat.includes('Health')) return <HeartPulse className="w-3.5 h-3.5 text-teal-500" />;
    if (cat.includes('Subscriptions')) return <Film className="w-3.5 h-3.5 text-purple-500" />;
    if (cat.includes('Salary') || cat.includes('Freelance')) return <Briefcase className="w-3.5 h-3.5 text-emerald-500" />;
    return <Wallet className="w-3.5 h-3.5 text-slate-400" />;
  };

  const renderAddTransactionForm = () => (
    <form
      onSubmit={handleAddTx}
      className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white flex items-center space-x-2">
          <Plus className="w-4 h-4 text-emerald-500" />
          <span>Add Income or Expense</span>
        </h3>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
        <select
          value={txType}
          onChange={(e) => {
            const nextType = e.target.value as 'INCOME' | 'EXPENSE';
            setTxType(nextType);
            setTxCategory(nextType === 'INCOME' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
          }}
          className="px-2.5 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
        >
          <option value="EXPENSE">Expense</option>
          <option value="INCOME">Income</option>
        </select>

        <select
          value={txScope}
          onChange={(e) => setTxScope(e.target.value as 'HOUSEHOLD' | 'PERSONAL')}
          className="px-2.5 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
        >
          <option value="HOUSEHOLD">Household</option>
          <option value="PERSONAL">Personal</option>
        </select>

        <select
          value={txCategory}
          onChange={(e) => setTxCategory(e.target.value)}
          className="px-2.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
        >
          {(txType === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <input
          type="text"
          value={txDesc}
          onChange={(e) => setTxDesc(e.target.value)}
          placeholder="Description (e.g. Electricity bill)"
          className="px-3 py-2 rounded-lg text-xs border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
          required
        />

        <input
          type="number"
          step="0.01"
          min="0.01"
          value={txAmount}
          onChange={(e) => setTxAmount(e.target.value)}
          placeholder={`Amount (${curr.trim()})`}
          className="px-3 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
          required
        />

        <div className="flex items-center space-x-2">
          <input
            type="date"
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            className="flex-1 min-w-0 px-2 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold transition active:scale-[0.98] cursor-pointer shrink-0"
          >
            Add
          </button>
        </div>
      </div>

      <label className="inline-flex items-center space-x-2 text-xs text-slate-600 dark:text-zinc-400 cursor-pointer">
        <input
          type="checkbox"
          checked={txRecurring}
          onChange={(e) => setTxRecurring(e.target.checked)}
          className="rounded border-slate-300 dark:border-zinc-700"
        />
        <span>Monthly recurring item (rent, salary, bills, subscriptions)</span>
      </label>
    </form>
  );

  // ─── OVERVIEW TAB ──────────────────────────────────────────────────────────
  if (activeTab === 'fin_overview') {
    return (
      <div className="space-y-4">
        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
          <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
            <div className="flex items-center justify-between gap-1 text-[9px] sm:text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span className="truncate">Monthly Income</span>
              <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            </div>
            <div className="text-base sm:text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 sm:mt-1.5 truncate privacy-mask">
              {fmt(stats.monthIncome)}
            </div>
            <div className="text-[10px] sm:text-[11px] font-mono text-slate-400 mt-0.5 truncate">{currentYm}</div>
          </div>

          <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
            <div className="flex items-center justify-between gap-1 text-[9px] sm:text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span className="truncate">Monthly Expenses</span>
              <TrendingDown className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            </div>
            <div className="text-base sm:text-xl font-bold font-mono text-rose-600 dark:text-rose-400 mt-1 sm:mt-1.5 truncate privacy-mask">
              {fmt(stats.monthExpense)}
            </div>
            <div className="text-[10px] sm:text-[11px] font-mono text-slate-400 mt-0.5 truncate privacy-mask">
              Household: {fmt(stats.householdExpense)}
            </div>
          </div>

          <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
            <div className="flex items-center justify-between gap-1 text-[9px] sm:text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span className="truncate">Net Cash Flow</span>
              <Wallet className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            </div>
            <div className={`text-base sm:text-xl font-bold font-mono mt-1 sm:mt-1.5 truncate privacy-mask ${stats.netCashFlow >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {stats.netCashFlow >= 0 ? '+' : ''}{fmt(stats.netCashFlow)}
            </div>
            <div className="text-[10px] sm:text-[11px] font-mono text-slate-400 mt-0.5 truncate">
              Savings Rate: <span className="text-emerald-500 font-semibold">{stats.savingsRate}%</span>
            </div>
          </div>

          <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
            <div className="flex items-center justify-between gap-1 text-[9px] sm:text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span className="truncate">Total Net Worth</span>
              <PiggyBank className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            </div>
            <div className="text-base sm:text-xl font-bold font-mono text-slate-900 dark:text-white mt-1 sm:mt-1.5 truncate privacy-mask">
              {fmt(stats.netWorth)}
            </div>
            <div className="text-[10px] sm:text-[11px] font-mono text-slate-400 mt-0.5 truncate privacy-mask">
              Cash + Investing − Debt
            </div>
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3">
            <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Monthly Income vs Expenses
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.monthlySeries} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a1d26' : '#e2e8f0'} vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} tickFormatter={(v) => `${curr}${v}`} />
                  <Tooltip
                    formatter={(val) => fmt(Number(val ?? 0))}
                    contentStyle={{
                      backgroundColor: isDark ? '#12141a' : '#ffffff',
                      borderColor: isDark ? '#242838' : '#e2e8f0',
                      borderRadius: '10px',
                      fontSize: '12px',
                      fontFamily: 'monospace'
                    }}
                  />
                  <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} isAnimationActive={isMobile} animationDuration={650} animationEasing="ease-out" />
                  <Bar dataKey="expense" name="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} isAnimationActive={isMobile} animationDuration={650} animationEasing="ease-out" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3">
            <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              This Month by Category
            </h2>
            {stats.categoryBreakdown.length === 0 ? (
              <div className="h-52 flex items-center justify-center text-xs font-mono text-slate-400">
                No expenses logged for {currentYm}
              </div>
            ) : (
              <>
                <div className="h-40">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.categoryBreakdown}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={38}
                        outerRadius={62}
                        paddingAngle={2}
                        isAnimationActive={isMobile}
                        animationDuration={700}
                        animationEasing="ease-out"
                      >
                        {stats.categoryBreakdown.map((c) => (
                          <Cell key={c.name} fill={c.color} stroke="transparent" />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val) => fmt(Number(val ?? 0))} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
                  {stats.categoryBreakdown.map((c) => (
                    <div key={c.name} className="flex items-center justify-between text-xs font-mono">
                      <span className="flex items-center space-x-1.5 truncate">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                        <span className="text-slate-700 dark:text-zinc-300 truncate">{c.name}</span>
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white privacy-mask">{fmt(c.value)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {renderAddTransactionForm()}
      </div>
    );
  }

  // ─── TRANSACTIONS LEDGER TAB ───────────────────────────────────────────────
  if (activeTab === 'fin_transactions') {
    return (
      <div className="space-y-4">
        {renderAddTransactionForm()}

        <div className="rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="p-4 border-b border-slate-200 dark:border-[#1e222d] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center space-x-2">
              <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
                Income &amp; Expenses Ledger ({filteredTx.length})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
                />
              </div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as any)}
                className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
              >
                <option value="ALL">All Types</option>
                <option value="INCOME">Income</option>
                <option value="EXPENSE">Expense</option>
              </select>
              <select
                value={scopeFilter}
                onChange={(e) => setScopeFilter(e.target.value as any)}
                className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
              >
                <option value="ALL">All Scopes</option>
                <option value="HOUSEHOLD">Household</option>
                <option value="PERSONAL">Personal</option>
              </select>
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] text-xs font-mono inline-flex items-center space-x-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          {/* Mobile Card List */}
          <div className="sm:hidden divide-y divide-slate-100 dark:divide-[#1a1d26]">
            {filteredTx.map((t) => (
              <div key={t.id} className="p-3 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="shrink-0 text-slate-600 dark:text-zinc-300">{getCategoryIcon(t.category)}</div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-medium text-slate-900 dark:text-white truncate">{t.description}</span>
                      {t.recurring && (
                        <Repeat className="w-3 h-3 text-emerald-500 shrink-0" />
                      )}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                      {t.date} &bull; {t.category} &bull; {t.scope}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`text-xs font-mono font-bold privacy-mask ${t.type === 'INCOME' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {t.type === 'INCOME' ? '+' : '-'}{fmt(t.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteTx(t.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-500 transition cursor-pointer"
                    title="Delete entry"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[10px] font-mono uppercase border-b border-slate-200 dark:border-[#1e222d]">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Description</th>
                  <th className="py-2.5 px-4">Scope</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1a1d26]">
                {filteredTx.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-[#141720]">
                    <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-zinc-400">{t.date}</td>
                    <td className="py-2.5 px-4">
                      <span className="inline-flex items-center space-x-1.5 text-slate-800 dark:text-zinc-200 font-medium">
                        {getCategoryIcon(t.category)}
                        <span>{t.category}</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 dark:text-zinc-300">
                      <span className="inline-flex items-center space-x-1.5">
                        <span>{t.description}</span>
                        {t.recurring && (
                          <span title="Recurring monthly" className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-mono bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                            <Repeat className="w-2.5 h-2.5 mr-0.5" /> Monthly
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="py-2.5 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                        t.scope === 'HOUSEHOLD'
                          ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400'
                          : 'bg-slate-100 text-slate-600 dark:bg-[#1a1e28] dark:text-zinc-300'
                      }`}>
                        {t.scope}
                      </span>
                    </td>
                    <td className={`py-2.5 px-4 text-right font-mono font-bold privacy-mask ${t.type === 'INCOME' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      {t.type === 'INCOME' ? '+' : '-'}{fmt(t.amount)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteTx(t.id)}
                        className="p-1 text-slate-400 hover:text-rose-500 transition cursor-pointer"
                        title="Delete entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ─── HOUSEHOLD & BUDGETS TAB ───────────────────────────────────────────────
  if (activeTab === 'fin_household') {
    const recurringBills = transactions.filter((t) => t.recurring && t.type === 'EXPENSE');
    return (
      <div className="space-y-4">
        <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white flex items-center space-x-2">
              <Home className="w-4 h-4 text-emerald-500" />
              <span>Monthly Household Budgets ({currentYm})</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {budgets.map((b, idx) => {
              const spent = stats.catMap.get(b.category) || 0;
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
                  <div className="flex items-center justify-between text-[10px] font-mono">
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {recurringBills.map((bill) => (
                <div key={bill.id} className="p-3 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] flex items-center justify-between text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white truncate">{bill.description}</div>
                    <div className="text-[10px] font-mono text-slate-400">{bill.category}</div>
                  </div>
                  <span className="font-mono font-bold text-rose-500 privacy-mask shrink-0 ml-2">{fmt(bill.amount)}/mo</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ─── DEBT & MORTGAGE PAYOFF TAB ────────────────────────────────────────────
  if (activeTab === 'fin_debt') {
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

    return (
      <div className="space-y-4">
        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span>Total Debt Balance</span>
              <CreditCard className="w-3.5 h-3.5 text-rose-500" />
            </div>
            <div className="text-xl font-bold font-mono text-rose-600 dark:text-rose-400 mt-1.5 privacy-mask">
              {fmt(totalDebtBalance)}
            </div>
            <div className="text-[11px] font-mono text-slate-400 mt-0.5">
              Weighted APR: <span className="font-semibold text-slate-700 dark:text-zinc-300">{weightedApr}%</span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span>Monthly Payment</span>
              <Wallet className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1.5 privacy-mask">
              {fmt(totalMinPayments + extraMonthly)}
            </div>
            <div className="text-[11px] font-mono text-slate-400 mt-0.5 privacy-mask">
              Min {fmt(totalMinPayments)} + Extra {fmt(extraMonthly)}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span>Debt-Free Target</span>
              <Flame className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1.5">
              {payoffLabel}
            </div>
            <div className="text-[11px] font-mono text-slate-400 mt-0.5">
              {accelerated.months} mos ({monthsSaved} mos faster)
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span>Interest Saved</span>
              <TrendingDown className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1.5 privacy-mask">
              {fmt(interestSaved)}
            </div>
            <div className="text-[11px] font-mono text-slate-400 mt-0.5 privacy-mask">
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
              <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">Strategy</div>
              <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-[#141720] p-0.5 rounded-lg">
                <button
                  type="button"
                  onClick={() => setDebtStrategy('AVALANCHE')}
                  className={`py-1.5 rounded-md text-xs font-mono transition cursor-pointer ${
                    debtStrategy === 'AVALANCHE'
                      ? 'bg-white dark:bg-[#202738] text-emerald-600 dark:text-emerald-400 font-semibold shadow-xs'
                      : 'text-slate-600 dark:text-zinc-400'
                  }`}
                >
                  Avalanche (APR)
                </button>
                <button
                  type="button"
                  onClick={() => setDebtStrategy('SNOWBALL')}
                  className={`py-1.5 rounded-md text-xs font-mono transition cursor-pointer ${
                    debtStrategy === 'SNOWBALL'
                      ? 'bg-white dark:bg-[#202738] text-emerald-600 dark:text-emerald-400 font-semibold shadow-xs'
                      : 'text-slate-600 dark:text-zinc-400'
                  }`}
                >
                  Snowball (Bal)
                </button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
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
              <div className="flex justify-between text-[10px] font-mono text-slate-400">
                <span>{curr}0</span>
                <span>{curr}1,000</span>
                <span>{curr}2,000</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3">
            <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Remaining Balance Trajectory
            </h2>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="debtAccGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a1d26' : '#e2e8f0'} vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#94a3b8' }} tickFormatter={(m) => `${m}m`} />
                  <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} tickFormatter={(v) => `${curr}${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`} />
                  <Tooltip
                    formatter={(val, name) => [fmt(Number(val ?? 0)), name === 'accelerated' ? `${debtStrategy} (+Extra)` : 'Minimums Only']}
                    labelFormatter={(m) => `Month ${m}`}
                    contentStyle={{
                      backgroundColor: isDark ? '#12141a' : '#ffffff',
                      borderColor: isDark ? '#242838' : '#e2e8f0',
                      borderRadius: '10px',
                      fontSize: '12px',
                      fontFamily: 'monospace'
                    }}
                  />
                  <Area type="monotone" dataKey="baseline" stroke="#94a3b8" strokeDasharray="4 4" fill="none" strokeWidth={1.6} isAnimationActive={isMobile} animationDuration={750} animationEasing="ease-out" connectNulls />
                  <Area type="monotone" dataKey="accelerated" stroke="#10b981" fill="url(#debtAccGrad)" strokeWidth={2.2} isAnimationActive={isMobile} animationDuration={750} animationEasing="ease-out" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Add Loan / Mortgage Form */}
        <form
          onSubmit={handleAddDebt}
          className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5"
        >
          <input
            type="text"
            value={debtName}
            onChange={(e) => setDebtName(e.target.value)}
            placeholder="Loan name (e.g. Home Mortgage)"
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

        {/* Active Loans List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {debts.map((d) => (
            <div key={d.id} className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs flex items-center justify-between">
              <div className="space-y-1">
                <div className="flex items-center space-x-2">
                  <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#1a1e28] text-slate-500 dark:text-zinc-400">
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
                onClick={() => setDebts((prev) => prev.filter((item) => item.id !== d.id))}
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
  }

  // ─── SAVINGS & NET WORTH TAB ───────────────────────────────────────────────
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3.5">
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="text-[9px] sm:text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">Cash &amp; Savings Accounts</div>
          <div className="text-base sm:text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 sm:mt-1.5 truncate privacy-mask">{fmt(stats.cashAssets)}</div>
        </div>
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="text-[9px] sm:text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">Investing Portfolio (Live)</div>
          <div className="text-base sm:text-xl font-bold font-mono text-sky-600 dark:text-sky-400 mt-1 sm:mt-1.5 truncate privacy-mask">{fmt(investingTotalValue)}</div>
        </div>
        <div className="col-span-2 sm:col-span-1 p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="text-[9px] sm:text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">Combined Net Worth</div>
          <div className="text-base sm:text-xl font-bold font-mono text-slate-900 dark:text-white mt-1 sm:mt-1.5 truncate privacy-mask">{fmt(stats.netWorth)}</div>
          {stats.totalDebt > 0 && (
            <div className="text-[10px] font-mono text-rose-500 mt-0.5 truncate privacy-mask">Debt: -{fmt(stats.totalDebt)}</div>
          )}
        </div>
      </div>

      <form
        onSubmit={handleAddAccount}
        className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs grid grid-cols-1 sm:grid-cols-4 gap-2.5"
      >
        <input
          type="text"
          value={accName}
          onChange={(e) => setAccName(e.target.value)}
          placeholder="Account name (e.g. Emergency Vault)"
          className="px-3 py-2 rounded-lg text-xs border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
          required
        />
        <select
          value={accType}
          onChange={(e) => setAccType(e.target.value as FinanceAccount['type'])}
          className="px-2.5 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
        >
          <option value="CHECKING">Checking</option>
          <option value="SAVINGS">Savings</option>
          <option value="EMERGENCY">Emergency Fund</option>
          <option value="DEBT">Debt / Loan</option>
        </select>
        <input
          type="number"
          step="0.01"
          value={accBalance}
          onChange={(e) => setAccBalance(e.target.value)}
          placeholder={`Balance (${curr.trim()})`}
          className="px-3 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
          required
        />
        <button
          type="submit"
          className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold transition cursor-pointer"
        >
          Add Account
        </button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {accounts.map((acc) => (
          <div key={acc.id} className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs flex items-center justify-between">
            <div>
              <div className="text-[10px] font-mono uppercase text-slate-400">{acc.type}</div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">{acc.name}</div>
              <div className={`text-base font-bold font-mono mt-1 privacy-mask ${acc.type === 'DEBT' ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'}`}>
                {acc.type === 'DEBT' ? '-' : ''}{fmt(acc.balance)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAccounts((prev) => prev.filter((a) => a.id !== acc.id))}
              className="p-1.5 text-slate-400 hover:text-rose-500 transition cursor-pointer"
              title="Remove account"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
