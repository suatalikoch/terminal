import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { LiquidGlassLayer } from '../LiquidGlass';
import { GlassPopover } from '../GlassOverlay';
import { SwipeToDeleteRow, useUndoToast } from '../AppleMotion';
import { hapticTap } from '../../utils/haptics';
import type { FinanceAccount } from '../FinancesView';

interface FinancesSavingsTabProps {
  accounts: FinanceAccount[];
  setAccounts: React.Dispatch<React.SetStateAction<FinanceAccount[]>>;
  cashAssets: number;
  investingTotalValue: number;
  netWorth: number;
  totalDebt: number;
  curr: string;
  fmt: (n: number) => string;
}

export const FinancesSavingsTab: React.FC<FinancesSavingsTabProps> = ({
  accounts,
  setAccounts,
  cashAssets,
  investingTotalValue,
  netWorth,
  totalDebt,
  curr,
  fmt
}) => {
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<FinanceAccount['type']>('SAVINGS');
  const [accBalance, setAccBalance] = useState('');
  const [accSheetOpen, setAccSheetOpen] = useState(false);
  const { showUndo } = useUndoToast();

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

  const handleDeleteAccount = (id: string) => {
    const idx = accounts.findIndex((a) => a.id === id);
    const removed = idx >= 0 ? accounts[idx] : null;
    setAccounts((prev) => prev.filter((a) => a.id !== id));
    if (removed) {
      showUndo(`Removed ${removed.name}`, () => {
        setAccounts((prev) => {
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
      {/* Mobile-Only Apple Wallet Net Worth Hero + Floating + Button & Peek Strip */}
      <div className="md:hidden px-1 pt-1 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
              Savings &amp; Net Worth
            </h1>
            <div className="text-[2rem] leading-none font-bold font-mono tracking-tight text-slate-900 dark:text-white tabular-nums privacy-mask mt-2">
              {fmt(netWorth)}
            </div>
            <div className="text-xs font-mono text-slate-500 dark:text-zinc-400 mt-1">
              {accounts.length} {accounts.length === 1 ? 'account' : 'accounts'} &bull; Swipe left to delete
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              hapticTap();
              setAccSheetOpen(true);
            }}
            aria-label="Add Account"
            className="relative h-10 w-10 rounded-full flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-[0_8px_22px_-6px_rgba(0,0,0,0.28)] cursor-pointer active:scale-[0.94] transition-transform overflow-hidden shrink-0 mt-1"
          >
            <LiquidGlassLayer variant="dock" className="rounded-full" />
            <Plus className="relative z-10 w-5 h-5" />
          </button>
        </div>

        <div className="apple-scroll-peek -mx-3 px-3 flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
          <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
            <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Cash &amp; Savings</div>
            <div className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums privacy-mask">
              {fmt(cashAssets)}
            </div>
          </div>
          <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
            <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Investing Live</div>
            <div className="text-base font-bold font-mono text-sky-600 dark:text-sky-400 mt-1 tabular-nums privacy-mask">
              {fmt(investingTotalValue)}
            </div>
          </div>
          {totalDebt > 0 && (
            <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Total Debt</div>
              <div className="text-base font-bold font-mono text-rose-500 mt-1 tabular-nums privacy-mask">
                -{fmt(totalDebt)}
              </div>
            </div>
          )}
        </div>
      </div>

      <GlassPopover
        open={accSheetOpen}
        onClose={() => setAccSheetOpen(false)}
        title="Add Savings or Cash Account"
        contentClassName="space-y-3"
      >
        <form
          onSubmit={(e) => {
            handleAddAccount(e);
            setAccSheetOpen(false);
          }}
          className="space-y-2.5"
        >
          <input
            type="text"
            value={accName}
            onChange={(e) => setAccName(e.target.value)}
            placeholder="Account name (e.g. Emergency Vault)"
            className="w-full px-3 py-2.5 rounded-xl text-xs border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
            required
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={accType}
              onChange={(e) => setAccType(e.target.value as FinanceAccount['type'])}
              className="px-3 py-2.5 rounded-xl text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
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
              className="px-3 py-2.5 rounded-xl text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
              required
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-emerald-500 text-white text-sm font-semibold active:scale-[0.98] transition cursor-pointer"
          >
            Add Account
          </button>
        </form>
      </GlassPopover>

      {/* Desktop KPI Strip (Unchanged) */}
      <div className="hidden md:grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="text-[0.625rem] sm:text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">Cash &amp; Savings Accounts</div>
          <div className="text-base sm:text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 sm:mt-1.5 truncate privacy-mask">{fmt(cashAssets)}</div>
        </div>
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="text-[0.625rem] sm:text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">Investing Portfolio (Live)</div>
          <div className="text-base sm:text-xl font-bold font-mono text-sky-600 dark:text-sky-400 mt-1 sm:mt-1.5 truncate privacy-mask">{fmt(investingTotalValue)}</div>
        </div>
        <div className="col-span-2 sm:col-span-1 p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="text-[0.625rem] sm:text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">Combined Net Worth</div>
          <div className="text-base sm:text-xl font-bold font-mono text-slate-900 dark:text-white mt-1 sm:mt-1.5 truncate privacy-mask">{fmt(netWorth)}</div>
          {totalDebt > 0 && (
            <div className="text-[0.625rem] font-mono text-rose-500 mt-0.5 truncate privacy-mask">Debt: -{fmt(totalDebt)}</div>
          )}
        </div>
      </div>

      <form
        onSubmit={handleAddAccount}
        className="hidden md:grid p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs grid-cols-1 sm:grid-cols-4 gap-3"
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

      {/* Mobile Inset-Grouped Accounts (Swipe-to-Delete with Undo) */}
      <div className="md:hidden rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] divide-y divide-slate-100 dark:divide-[#1a1d26] overflow-hidden">
        {accounts.map((acc) => (
          <SwipeToDeleteRow key={acc.id} onDelete={() => handleDeleteAccount(acc.id)}>
            <div className="px-3.5 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[0.8125rem] font-semibold text-slate-900 dark:text-white truncate">{acc.name}</div>
                <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 mt-0.5">{acc.type}</div>
              </div>
              <div className={`text-[0.8125rem] font-bold font-mono tabular-nums privacy-mask shrink-0 ${acc.type === 'DEBT' ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'}`}>
                {acc.type === 'DEBT' ? '-' : ''}{fmt(acc.balance)}
              </div>
            </div>
          </SwipeToDeleteRow>
        ))}
      </div>

      {/* Desktop Accounts Grid (Unchanged) */}
      <div className="hidden md:grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {accounts.map((acc) => (
          <div key={acc.id} className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs flex items-center justify-between">
            <div>
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">{acc.type}</div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">{acc.name}</div>
              <div className={`text-base font-bold font-mono mt-1 privacy-mask ${acc.type === 'DEBT' ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'}`}>
                {acc.type === 'DEBT' ? '-' : ''}{fmt(acc.balance)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleDeleteAccount(acc.id)}
              className="h-10 w-10 md:h-auto md:w-auto flex items-center justify-center p-1.5 text-slate-500 dark:text-zinc-400 hover:text-rose-500 transition cursor-pointer"
              aria-label={`Remove ${acc.name}`}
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
