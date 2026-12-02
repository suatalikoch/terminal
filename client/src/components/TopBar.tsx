import React from 'react';
import { Eye, EyeOff, Sun, Moon, Search, FileText, Download, Bell, Settings, Activity, Wallet, Coins, Building2 } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { usePrivacy } from '../context/PrivacyContext';
import { useContextMenu } from '../context/ContextMenuContext';
import { NavTab, TerminalWorkspace } from './Sidebar';
import { hapticTap } from '../utils/haptics';

interface TopBarProps {
  workspace?: TerminalWorkspace;
  onOpenMobileMenu?: () => void;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  freeCash?: number;
  currency?: string;
  portfolioYield?: number;
  hasData?: boolean;
  onOpenCommand: () => void;
  onPrintReport: () => void;
  onExportCsv: () => void;
}

const TAB_TITLES: Record<NavTab, string> = {
  overview: 'Portfolio Overview',
  analytics: 'Risk & Portfolio Analytics',
  pies: 'AutoInvest Pies',
  watchlist: 'Watchlist & Price Alerts',
  dividends: 'Dividends & Passive Income',
  cashflow: 'Cash Flow & Funding',
  orders: 'Order History Ledger',
  tax: 'Tax & Realized Gains (FIFO)',
  calendar: 'Earnings, Dividends & Macro Calendar',
  news: 'Portfolio Stock News',
  macro: 'Economics, Politics & Central Banks',
  goals: 'Goals & Milestones',
  rebalancer: 'Smart Target Rebalancer',
  simulator: 'Compound Growth & FIRE',
  fin_overview: 'Personal Finances Overview',
  fin_transactions: 'Income & Expenses Ledger',
  fin_household: 'Household & Monthly Budgets',
  fin_savings: 'Savings & Net Worth',
  fin_debt: 'Debt, Mortgage & Loan Payoff',
  crypto_overview: 'Crypto Portfolio Overview',
  crypto_holdings: 'Crypto Wallets & Holdings',
  crypto_staking: 'Crypto Staking & Yield',
  re_overview: 'Real Estate Map & Portfolio',
  re_properties: 'Owned Properties & Assets',
  re_cashflow: 'Rental Cash Flow & Cap Rate',
  settings: 'Terminal Settings'
};

export const TopBar: React.FC<TopBarProps> = ({
  workspace = 'investing',
  onOpenMobileMenu,
  activeTab,
  onSelectTab,
  freeCash,
  currency = 'EUR',
  portfolioYield,
  hasData = false,
  onOpenCommand,
  onPrintReport,
  onExportCsv
}) => {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { isPrivacyMode, togglePrivacyMode } = usePrivacy();
  const { openContextMenu } = useContextMenu();
  const curr = currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency === 'GBP' ? '£' : `${currency} `;

  return (
    <header
      onContextMenu={(e) =>
        openContextMenu(e, 'Top Bar', [
          { id: 'search', label: 'Command Search', icon: <Search className="w-3.5 h-3.5" />, shortcut: '⌘K', onClick: onOpenCommand },
          { type: 'separator' },
          { id: 'privacy', label: isPrivacyMode ? 'Disable Privacy Mask' : 'Enable Privacy Mask', icon: <Eye className="w-3.5 h-3.5" />, checked: isPrivacyMode, onClick: togglePrivacyMode },
          { id: 'theme', label: resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode', icon: <Sun className="w-3.5 h-3.5" />, onClick: toggleTheme },
          { type: 'separator' },
          { id: 'report', label: 'Print / PDF Report', icon: <FileText className="w-3.5 h-3.5" />, disabled: !hasData, onClick: onPrintReport },
          { id: 'export', label: 'Export Portfolio CSV', icon: <Download className="w-3.5 h-3.5" />, disabled: !hasData, onClick: onExportCsv }
        ])
      }
      className="sticky top-0 z-40 h-14 ios-safe-topbar px-3 sm:px-6 flex items-center justify-between gap-2 bg-gradient-to-b from-[#f8fafc] from-0% via-white/65 via-45% to-white/28 to-100% dark:from-[#0e121b] dark:from-0% dark:via-[#0e121b]/65 dark:via-45% dark:to-[#0e121b]/28 dark:to-100% sm:bg-none sm:bg-white/80 sm:dark:bg-[#0b0c10]/80 backdrop-blur-[6px] backdrop-saturate-150 sm:backdrop-blur-md sm:backdrop-saturate-100 border-b border-slate-200/60 dark:border-white/[0.08] sm:border-slate-200/80 sm:dark:border-[#1e222d]"
    >
      <div className="flex items-center space-x-2 min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={() => {
              hapticTap();
              onOpenMobileMenu();
            }}
            className="md:hidden h-7 px-2 rounded-lg bg-slate-100 dark:bg-[#141824] border border-slate-200 dark:border-[#242838] inline-flex items-center space-x-1.5 text-[10px] font-mono uppercase tracking-wider shrink-0 transition active:scale-[0.96] active:opacity-80 select-none cursor-pointer"
          >
            {workspace === 'finances' ? (
              <Wallet className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            ) : workspace === 'crypto' ? (
              <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            ) : workspace === 'realestate' ? (
              <Building2 className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            ) : (
              <Activity className="w-3.5 h-3.5 text-sky-500 shrink-0" />
            )}
            <span className="text-slate-700 dark:text-zinc-200 font-semibold">
              {workspace === 'realestate' ? 'Real Estate' : workspace}
            </span>
          </button>
        )}
        <h1 className="hidden md:block text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white truncate min-w-0">
          {TAB_TITLES[activeTab]}
        </h1>
      </div>

      <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
        <button
          onClick={onOpenCommand}
          title="Command Search (Ctrl+K / ⌘K)"
          className="hidden md:inline-flex h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white text-xs items-center space-x-2 transition active:scale-[0.98] cursor-pointer"
        >
          <Search className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Search...</span>
          <kbd className="hidden md:inline-block px-1.5 py-0.2 rounded text-[10px] font-mono bg-slate-200/70 dark:bg-[#1e2333] text-slate-600 dark:text-zinc-400">
            ⌘K
          </kbd>
        </button>

        {freeCash !== undefined && (
          <span className="hidden lg:inline-flex h-8 px-3 rounded-lg bg-slate-50 dark:bg-[#141824] border border-slate-200 dark:border-[#242838] items-center space-x-1 text-xs font-mono font-semibold text-slate-700 dark:text-zinc-200">
            <span className="text-slate-500 dark:text-zinc-400 font-normal">Free Cash:</span>
            <span className="privacy-mask">
              {curr}{freeCash.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </span>
        )}

        {portfolioYield !== undefined && (
          <span className="hidden md:inline-flex h-8 px-3 rounded-lg bg-slate-50 dark:bg-[#141824] border border-slate-200 dark:border-[#242838] items-center space-x-1 text-xs font-mono font-semibold">
            <span className="text-slate-500 dark:text-zinc-400 font-normal">Yield:</span>
            <span className="text-amber-500 dark:text-amber-400">{portfolioYield}%</span>
          </span>
        )}
        <button
          onClick={togglePrivacyMode}
          title={isPrivacyMode ? 'Disable Privacy Mask (Ctrl+H)' : 'Enable Privacy Mask (Ctrl+H)'}
          className="hidden md:flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300 transition active:scale-[0.98] cursor-pointer"
        >
          {isPrivacyMode ? <EyeOff className="w-4 h-4 text-sky-400" /> : <Eye className="w-4 h-4" />}
        </button>

        <button
          onClick={toggleTheme}
          title="Toggle Theme"
          className="hidden md:flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300 transition active:scale-[0.98] cursor-pointer"
        >
          {resolvedTheme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={() => {
            hapticTap();
            onSelectTab('watchlist');
          }}
          title="Watchlist & Alerts"
          aria-label="Notifications"
          className={`flex md:hidden h-8 w-8 items-center justify-center rounded-lg border transition active:scale-[0.94] active:opacity-80 cursor-pointer ${
            activeTab === 'watchlist'
              ? 'bg-sky-50 dark:bg-[#161c2c] text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800/50'
              : 'bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300'
          }`}
        >
          <Bell className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            hapticTap();
            onSelectTab('settings');
          }}
          title="Settings"
          aria-label="Settings"
          className={`flex md:hidden h-8 w-8 items-center justify-center rounded-lg border transition active:scale-[0.94] active:opacity-80 cursor-pointer ${
            activeTab === 'settings'
              ? 'bg-sky-50 dark:bg-[#161c2c] text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800/50'
              : 'bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300'
          }`}
        >
          <Settings className="w-4 h-4" />
        </button>

        <button
          onClick={onPrintReport}
          disabled={!hasData}
          title="Print / Save PDF Report"
          className="hidden sm:inline-flex h-8 px-3 rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-200 text-xs font-medium items-center transition active:scale-[0.98] cursor-pointer disabled:opacity-40"
        >
          Report
        </button>

        <button
          onClick={onExportCsv}
          disabled={!hasData}
          title="Export Portfolio CSV"
          className="hidden sm:inline-flex h-8 px-3 rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-200 text-xs font-medium items-center transition active:scale-[0.98] cursor-pointer disabled:opacity-40"
        >
          Export
        </button>
      </div>
    </header>
  );
};
