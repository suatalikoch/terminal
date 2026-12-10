import React, { useState, useMemo, useEffect, useRef } from 'react';
import { SwipeToDeleteRow, useUndoToast } from './AppleMotion';
import { LiquidGlassLayer } from './LiquidGlass';
import { GlassPopover } from './GlassOverlay';
import { hapticTap } from '../utils/haptics';
import { currencySymbol, formatCurrency, groupByMonth } from '../utils/format';
import { FinancesHouseholdTab } from './finances/FinancesHouseholdTab';
import { FinancesDebtTab } from './finances/FinancesDebtTab';
import { FinancesSavingsTab } from './finances/FinancesSavingsTab';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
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
  Download
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { RoundedBarCursor } from './RoundedBarCursor';
import { SegmentedControl } from './SegmentedControl';
import { LiquidGlassChartTooltip } from './LiquidGlass';

import {
  FinanceTab,
  FinanceTransaction,
  TX_STORAGE_KEY,
  currentMonthPrefix,
  defaultFinanceTransactions
} from '../utils/workspaceStats';
export type { FinanceTab, FinanceTransaction };
const defaultTransactions = defaultFinanceTransactions;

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
  const curr = currencySymbol(currency);
  const fmt = (n: number) => formatCurrency(n, currency);
  const { showUndo } = useUndoToast();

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
  const [txSheetOpen, setTxSheetOpen] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');
  const [scopeFilter, setScopeFilter] = useState<'ALL' | 'HOUSEHOLD' | 'PERSONAL'>('ALL');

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
    const idx = transactions.findIndex((t) => t.id === id);
    const removed = idx >= 0 ? transactions[idx] : null;
    setTransactions((prev) => prev.filter((t) => t.id !== id));
    if (removed) {
      showUndo(`Deleted ${removed.description}`, () => {
        setTransactions((prev) => {
          if (prev.some((x) => x.id === removed.id)) return prev;
          const copy = [...prev];
          copy.splice(Math.min(idx, copy.length), 0, removed);
          return copy;
        });
      });
    }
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
    <>
      <GlassPopover
        open={txSheetOpen}
        onClose={() => setTxSheetOpen(false)}
        title="Add Income or Expense"
        contentClassName="space-y-3"
      >
        <form
          onSubmit={(e) => {
            handleAddTx(e);
            setTxSheetOpen(false);
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-2">
            <select
              value={txType}
              onChange={(e) => {
                const nextType = e.target.value as 'INCOME' | 'EXPENSE';
                setTxType(nextType);
                setTxCategory(nextType === 'INCOME' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
              }}
              className="px-3 py-2.5 rounded-xl text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
            >
              <option value="EXPENSE">Expense</option>
              <option value="INCOME">Income</option>
            </select>
            <select
              value={txScope}
              onChange={(e) => setTxScope(e.target.value as 'HOUSEHOLD' | 'PERSONAL')}
              className="px-3 py-2.5 rounded-xl text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
            >
              <option value="HOUSEHOLD">Household</option>
              <option value="PERSONAL">Personal</option>
            </select>
          </div>
          <select
            value={txCategory}
            onChange={(e) => setTxCategory(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
          >
            {(txType === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Description (e.g. Monthly Rent, Groceries)"
            value={txDesc}
            onChange={(e) => setTxDesc(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl text-sm border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={txDate}
              onChange={(e) => setTxDate(e.target.value)}
              className="px-3 py-2.5 rounded-xl text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
            />
            <input
              type="number"
              min={0}
              step="any"
              placeholder={`Amount (${curr.trim()})`}
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
              className="px-3 py-2.5 rounded-xl text-sm font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <label className="flex items-center space-x-2 text-xs text-slate-600 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={txRecurring}
              onChange={(e) => setTxRecurring(e.target.checked)}
              className="h-4 w-4 rounded accent-emerald-500"
            />
            <span>Monthly recurring item</span>
          </label>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-emerald-500 text-white text-sm font-semibold active:scale-[0.98] transition cursor-pointer"
          >
            Add Transaction
          </button>
        </form>
      </GlassPopover>

      <form
        onSubmit={handleAddTx}
        className="hidden md:block p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white flex items-center space-x-2">
            <Plus className="w-4 h-4 text-emerald-500" />
            <span>Add Income or Expense</span>
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          <select
            value={txType}
            onChange={(e) => {
              const nextType = e.target.value as 'INCOME' | 'EXPENSE';
              setTxType(nextType);
              setTxCategory(nextType === 'INCOME' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
            }}
            className="lg:col-span-2 px-2.5 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
          >
            <option value="EXPENSE">Expense</option>
            <option value="INCOME">Income</option>
          </select>

          <select
            value={txScope}
            onChange={(e) => setTxScope(e.target.value as 'HOUSEHOLD' | 'PERSONAL')}
            className="lg:col-span-2 px-2.5 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
          >
            <option value="HOUSEHOLD">Household</option>
            <option value="PERSONAL">Personal</option>
          </select>

          <select
            value={txCategory}
            onChange={(e) => setTxCategory(e.target.value)}
            className="lg:col-span-2 px-2.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
          >
            {(txType === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <input
            type="text"
            value={txDesc}
            onChange={(e) => setTxDesc(e.target.value)}
            placeholder="Description (e.g. Electricity)"
            className="lg:col-span-2 px-3 py-2 rounded-lg text-xs border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
            required
          />

          <input
            type="number"
            step="0.01"
            min="0.01"
            value={txAmount}
            onChange={(e) => setTxAmount(e.target.value)}
            placeholder={`Amount (${curr.trim()})`}
            className="lg:col-span-1 px-2.5 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
            required
          />

          <div className="lg:col-span-3 flex items-center space-x-2">
            <input
              type="date"
              value={txDate}
              onChange={(e) => setTxDate(e.target.value)}
              className="flex-1 min-w-32 px-2.5 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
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
    </>
  );

  // ─── OVERVIEW TAB ──────────────────────────────────────────────────────────
  if (activeTab === 'fin_overview') {
    return (
      <div className="space-y-4">
        {/* Mobile-Only Apple Wallet Hero Header + Half-Card Peek Strip */}
        <div className="md:hidden px-1 pt-1 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
                Finances
              </h1>
              <div className="text-[2rem] leading-none font-bold font-mono tracking-tight text-slate-900 dark:text-white tabular-nums privacy-mask mt-2">
                {fmt(stats.netWorth)}
              </div>
              <div className="text-xs font-mono text-slate-500 dark:text-zinc-400 mt-1">
                Total Net Worth &bull; <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{stats.savingsRate}% saved</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                hapticTap();
                setTxSheetOpen(true);
              }}
              aria-label="Add Transaction"
              className="relative h-10 w-10 rounded-full flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-[0_8px_22px_-6px_rgba(0,0,0,0.28)] cursor-pointer active:scale-[0.94] transition-transform overflow-hidden shrink-0 mt-1"
            >
              <LiquidGlassLayer variant="dock" className="rounded-full" />
              <Plus className="relative z-10 w-5 h-5" />
            </button>
          </div>

          <div className="apple-scroll-peek -mx-3 px-3 flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
            <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Monthly Income</div>
              <div className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums privacy-mask">
                {fmt(stats.monthIncome)}
              </div>
            </div>
            <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Monthly Expenses</div>
              <div className="text-base font-bold font-mono text-rose-600 dark:text-rose-400 mt-1 tabular-nums privacy-mask">
                {fmt(stats.monthExpense)}
              </div>
            </div>
            <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Net Cash Flow</div>
              <div className={`text-base font-bold font-mono mt-1 tabular-nums privacy-mask ${stats.netCashFlow >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {stats.netCashFlow >= 0 ? '+' : ''}{fmt(stats.netCashFlow)}
              </div>
            </div>
          </div>
        </div>

        {/* Desktop KPI Row (Unchanged) */}
        <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
            <div className="flex items-center justify-between gap-1 text-[0.625rem] sm:text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span className="truncate">Monthly Income</span>
              <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            </div>
            <div className="text-base sm:text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 sm:mt-1.5 truncate privacy-mask">
              {fmt(stats.monthIncome)}
            </div>
            <div className="text-[0.625rem] sm:text-[0.6875rem] font-mono text-slate-400 mt-0.5 truncate">{currentYm}</div>
          </div>

          <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
            <div className="flex items-center justify-between gap-1 text-[0.625rem] sm:text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span className="truncate">Monthly Expenses</span>
              <TrendingDown className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            </div>
            <div className="text-base sm:text-xl font-bold font-mono text-rose-600 dark:text-rose-400 mt-1 sm:mt-1.5 truncate privacy-mask">
              {fmt(stats.monthExpense)}
            </div>
            <div className="text-[0.625rem] sm:text-[0.6875rem] font-mono text-slate-400 mt-0.5 truncate privacy-mask">
              Household: {fmt(stats.householdExpense)}
            </div>
          </div>

          <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
            <div className="flex items-center justify-between gap-1 text-[0.625rem] sm:text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span className="truncate">Net Cash Flow</span>
              <Wallet className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            </div>
            <div className={`text-base sm:text-xl font-bold font-mono mt-1 sm:mt-1.5 truncate privacy-mask ${stats.netCashFlow >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {stats.netCashFlow >= 0 ? '+' : ''}{fmt(stats.netCashFlow)}
            </div>
            <div className="text-[0.625rem] sm:text-[0.6875rem] font-mono text-slate-400 mt-0.5 truncate">
              Savings Rate: <span className="text-emerald-500 font-semibold">{stats.savingsRate}%</span>
            </div>
          </div>

          <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
            <div className="flex items-center justify-between gap-1 text-[0.625rem] sm:text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span className="truncate">Total Net Worth</span>
              <PiggyBank className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            </div>
            <div className="text-base sm:text-xl font-bold font-mono text-slate-900 dark:text-white mt-1 sm:mt-1.5 truncate privacy-mask">
              {fmt(stats.netWorth)}
            </div>
            <div className="text-[0.625rem] sm:text-[0.6875rem] font-mono text-slate-400 mt-0.5 truncate privacy-mask">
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
                <BarChart data={stats.monthlySeries} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a1d26' : '#e2e8f0'} vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${curr}${v}`} />
                  <Tooltip
                    wrapperStyle={{ pointerEvents: 'none', zIndex: 20 }}
                    cursor={<RoundedBarCursor isDark={isDark} />}
                    content={(p: any) => <LiquidGlassChartTooltip {...p} valueFormatter={(v) => fmt(v)} />}
                  />
                  <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={650} animationEasing="ease-out" />
                  <Bar dataKey="expense" name="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={650} animationEasing="ease-out" />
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
                        isAnimationActive
                        animationDuration={700}
                        animationEasing="ease-out"
                      >
                        {stats.categoryBreakdown.map((c) => (
                          <Cell key={c.name} fill={c.color} stroke="transparent" />
                        ))}
                      </Pie>
                      <Tooltip
                        wrapperStyle={{ pointerEvents: 'none', zIndex: 20 }}
                        content={(p: any) => <LiquidGlassChartTooltip {...p} valueFormatter={(v) => fmt(v)} />}
                      />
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
    const groupedMobileTx = groupByMonth(filteredTx, (t) => t.date);

    return (
      <div className="space-y-4">
        {/* Mobile-Only iOS Large Title + Floating Liquid Glass + Button */}
        <div className="md:hidden px-1 pt-1 flex items-end justify-between gap-3">
          <div>
            <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
              Transactions
            </h1>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              {filteredTx.length} entries &bull; Swipe left to delete
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              hapticTap();
              setTxSheetOpen(true);
            }}
            aria-label="Add Transaction"
            className="relative h-10 w-10 rounded-full flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-[0_8px_22px_-6px_rgba(0,0,0,0.28)] cursor-pointer active:scale-[0.94] transition-transform overflow-hidden shrink-0"
          >
            <LiquidGlassLayer variant="dock" className="rounded-full" />
            <Plus className="relative z-10 w-5 h-5" />
          </button>
        </div>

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
              <SegmentedControl
                value={typeFilter}
                onChange={setTypeFilter}
                options={[
                  { id: 'ALL', label: 'All Types' },
                  { id: 'INCOME', label: 'Income' },
                  { id: 'EXPENSE', label: 'Expense' }
                ]}
              />
              <SegmentedControl
                value={scopeFilter}
                onChange={setScopeFilter}
                options={[
                  { id: 'ALL', label: 'All Scopes' },
                  { id: 'HOUSEHOLD', label: 'Household' },
                  { id: 'PERSONAL', label: 'Personal' }
                ]}
              />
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

          {/* Mobile Apple Wallet Month-Grouped List (iOS Swipe-to-Delete) */}
          <div className="sm:hidden p-3 space-y-4 bg-slate-50/70 dark:bg-[#090b10]">
            {groupedMobileTx.length === 0 ? (
              <div className="py-8 text-center text-xs font-mono text-slate-400">
                No matching transactions found.
              </div>
            ) : (
              groupedMobileTx.map((group) => (
                <div key={group.key} className="space-y-1.5">
                  <div className="px-1.5 flex items-center justify-between">
                    <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
                      {group.label}
                    </span>
                    <span className="text-[0.6875rem] font-mono text-slate-400 dark:text-zinc-500">
                      {group.items.length}
                    </span>
                  </div>
                  <div className="rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] divide-y divide-slate-100 dark:divide-[#1a1d26] overflow-hidden">
                    {group.items.map((t) => (
                      <SwipeToDeleteRow key={t.id} onDelete={() => handleDeleteTx(t.id)}>
                        <div className="px-3.5 py-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="shrink-0 text-slate-600 dark:text-zinc-300">{getCategoryIcon(t.category)}</div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-[0.8125rem] font-medium text-slate-900 dark:text-white truncate">{t.description}</span>
                                {t.recurring && (
                                  <Repeat className="w-3 h-3 text-emerald-500 shrink-0" />
                                )}
                              </div>
                              <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                                {t.date} &bull; {t.category}
                              </div>
                            </div>
                          </div>
                          <span className={`text-[0.8125rem] font-mono font-bold tabular-nums privacy-mask shrink-0 ${t.type === 'INCOME' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                            {t.type === 'INCOME' ? '+' : '-'}{fmt(t.amount)}
                          </span>
                        </div>
                      </SwipeToDeleteRow>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[0.625rem] font-mono uppercase border-b border-slate-200 dark:border-[#1e222d]">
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
                          <span title="Recurring monthly" className="inline-flex items-center px-1.5 py-0.5 rounded text-[0.625rem] font-mono bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                            <Repeat className="w-2.5 h-2.5 mr-0.5" /> Monthly
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="py-2.5 px-4">
                      <span className={`px-2 py-0.5 rounded text-[0.625rem] font-mono ${t.scope === 'HOUSEHOLD'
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

  if (activeTab === 'fin_household') {
    return (
      <FinancesHouseholdTab
        currentYm={currentYm}
        budgets={budgets}
        setBudgets={setBudgets}
        catMap={stats.catMap}
        transactions={transactions}
        fmt={fmt}
        getCategoryIcon={getCategoryIcon}
      />
    );
  }

  if (activeTab === 'fin_debt') {
    return (
      <FinancesDebtTab
        debts={debts}
        setDebts={setDebts}
        curr={curr}
        fmt={fmt}
        isDark={isDark}
      />
    );
  }

  return (
    <FinancesSavingsTab
      accounts={accounts}
      setAccounts={setAccounts}
      cashAssets={stats.cashAssets}
      investingTotalValue={investingTotalValue}
      netWorth={stats.netWorth}
      totalDebt={stats.totalDebt}
      curr={curr}
      fmt={fmt}
    />
  );
};