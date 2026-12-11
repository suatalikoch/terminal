import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, EyeOff, Sun, Moon, Search, FileText, Download, Bell, Activity, Wallet, Coins, Building2, ChevronDown } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { usePrivacy } from '../context/PrivacyContext';
import { useContextMenu } from '../context/ContextMenuContext';
import { NavTab, TerminalWorkspace } from './Sidebar';
import { hapticImpact, hapticTap } from '../utils/haptics';
import { LiquidGlassLayer } from './LiquidGlass';
import { AnimatedNumber, MorphIcon } from './AppleMotion';

interface TopBarProps {
  workspace?: TerminalWorkspace;
  onSwitchWorkspace?: (ws: TerminalWorkspace) => void;
  isMoreOpen?: boolean;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  freeCash?: number;
  currency?: string;
  portfolioYield?: number;
  hasData?: boolean;
  onOpenCommand: () => void;
  onPrintReport: () => void;
  onExportCsv: () => void;
  hideOnMobile?: boolean;
  unreadNotifications?: number;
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
  notifications: 'Notifications & Alerts',
  settings: 'Settings'
};

export const TopBar: React.FC<TopBarProps> = ({
  workspace = 'investing',
  onSwitchWorkspace,
  isMoreOpen = false,
  activeTab,
  onSelectTab,
  freeCash,
  currency = 'EUR',
  portfolioYield,
  hasData = false,
  onOpenCommand,
  onPrintReport,
  onExportCsv,
  hideOnMobile = false,
  unreadNotifications = 0
}) => {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { isPrivacyMode, togglePrivacyMode } = usePrivacy();
  const { openContextMenu } = useContextMenu();
  const [scrolled, setScrolled] = useState(false);
  const [wsMenuOpen, setWsMenuOpen] = useState(false);
  const [wsMenuAnchor, setWsMenuAnchor] = useState<{ top: number; left: number } | null>(null);
  const wsBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 44);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!wsMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setWsMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [wsMenuOpen]);
  const curr = currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency === 'GBP' ? '£' : `${currency} `;

  return (
    <header
      onContextMenu={(e) =>
        openContextMenu(e, 'Top Bar', [
          { id: 'search', label: 'Command Search', icon: <Search className="w-3.5 h-3.5" />, shortcut: '⌘K', onClick: onOpenCommand },
          { type: 'separator' },
          { id: 'privacy', label: isPrivacyMode ? 'Turn Off Privacy Mask' : 'Turn On Privacy Mask', icon: <Eye className="w-3.5 h-3.5" />, checked: isPrivacyMode, onClick: togglePrivacyMode },
          { id: 'theme', label: resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode', icon: <Sun className="w-3.5 h-3.5" />, onClick: toggleTheme },
          { type: 'separator' },
          { id: 'report', label: 'Print / PDF Report', icon: <FileText className="w-3.5 h-3.5" />, disabled: !hasData, onClick: onPrintReport },
          { id: 'export', label: 'Export Portfolio CSV', icon: <Download className="w-3.5 h-3.5" />, disabled: !hasData, onClick: onExportCsv }
        ])
      }
      className={`sticky top-0 z-40 ios-safe-topbar md:h-14 px-3 sm:px-6 ${hideOnMobile ? 'hidden md:flex' : 'flex'} items-center justify-between gap-2 bg-transparent md:bg-white md:dark:bg-[#0b0c10] md:border-b md:border-slate-200 md:dark:border-[#1e222d] pointer-events-none md:pointer-events-auto`}
    >
      {/* Left: Floating Liquid Glass Workspace Pill (mobile) + Title */}
      <div className="flex-1 flex items-center space-x-2.5 min-w-0">
        {onSwitchWorkspace && (
          <>
            <button
              ref={wsBtnRef}
              type="button"
              onClick={() => {
                hapticTap();
                const rect = wsBtnRef.current?.getBoundingClientRect();
                if (rect) {
                  setWsMenuAnchor({
                    top: rect.top,
                    left: Math.max(12, rect.left)
                  });
                }
                setWsMenuOpen(true);
              }}
              aria-label="Switch workspace"
              aria-expanded={wsMenuOpen}
              className={`pointer-events-auto md:hidden relative h-12 px-4 rounded-full bg-transparent shadow-[0_12px_32px_-8px_rgba(0,0,0,0.34)] inline-flex items-center space-x-2 text-[0.8125rem] tracking-tight shrink-0 overflow-hidden select-none cursor-pointer transition-all duration-200 active:scale-[0.94] ${
                wsMenuOpen ? 'opacity-0 scale-75 pointer-events-none' : 'opacity-100 scale-100'
              }`}
            >
              <LiquidGlassLayer variant="dock" workspace={workspace} className="rounded-full" />
              <span className="relative z-10 inline-flex items-center space-x-1.5">
                {workspace === 'finances' ? (
                  <Wallet className="w-4 h-4 text-emerald-500 shrink-0" />
                ) : workspace === 'crypto' ? (
                  <Coins className="w-4 h-4 text-amber-500 shrink-0" />
                ) : workspace === 'realestate' ? (
                  <Building2 className="w-4 h-4 text-indigo-500 shrink-0" />
                ) : (
                  <Activity className="w-4 h-4 text-sky-500 shrink-0" />
                )}
                <span className="text-slate-900 dark:text-white font-semibold capitalize">
                  {workspace === 'realestate' ? 'Real Estate' : workspace}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400 shrink-0" />
              </span>
            </button>

            {typeof document !== 'undefined' && createPortal(
              <>
                {wsMenuOpen && (
                  <div
                    aria-hidden="true"
                    onClick={() => setWsMenuOpen(false)}
                    className="fixed inset-0 z-50 animate-apple-fade"
                  />
                )}
                <div
                  role="menu"
                  aria-label="Workspaces"
                  aria-hidden={!wsMenuOpen}
                  style={{
                    top: wsMenuAnchor ? `${wsMenuAnchor.top}px` : 'max(0.75rem, env(safe-area-inset-top))',
                    left: wsMenuAnchor ? `${wsMenuAnchor.left}px` : '0.75rem',
                    transformOrigin: '24px 24px'
                  }}
                  className={`fixed z-50 w-56 rounded-[24px] bg-transparent shadow-[0_14px_36px_-8px_rgba(0,0,0,0.38)] overflow-hidden md:hidden ${
                    wsMenuOpen
                      ? 'opacity-100 visible pointer-events-auto animate-apple-liquid-menu'
                      : 'opacity-0 scale-[0.3] invisible pointer-events-none transition-[transform,opacity,visibility] duration-180 ease-out'
                  }`}
                >
                  <LiquidGlassLayer variant="dock" workspace={workspace} className="rounded-[24px]" />
                  <div className="relative z-10 p-1.5 divide-y divide-slate-200/40 dark:divide-white/[0.08]">
                    {([
                      { id: 'investing', label: 'Investing', sub: 'Stocks & ETFs', icon: Activity, iconCls: 'text-sky-500', activeCls: 'text-sky-600 dark:text-sky-400' },
                      { id: 'finances', label: 'Finances', sub: 'Household & Debt', icon: Wallet, iconCls: 'text-emerald-500', activeCls: 'text-emerald-600 dark:text-emerald-400' },
                      { id: 'crypto', label: 'Crypto', sub: 'Coins & Staking', icon: Coins, iconCls: 'text-amber-500', activeCls: 'text-amber-600 dark:text-amber-400' },
                      { id: 'realestate', label: 'Real Estate', sub: 'Map & Equity', icon: Building2, iconCls: 'text-indigo-500', activeCls: 'text-indigo-600 dark:text-indigo-400' }
                    ] as const).map((ws) => {
                      const Icon = ws.icon;
                      const isCur = workspace === ws.id;
                      return (
                        <button
                          key={ws.id}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            hapticImpact();
                            onSwitchWorkspace(ws.id);
                            setWsMenuOpen(false);
                          }}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left active:bg-black/5 dark:active:bg-white/10 active:scale-[0.98] transition cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className={`text-[0.8125rem] leading-tight truncate ${isCur ? `font-semibold ${ws.activeCls}` : 'font-medium text-slate-900 dark:text-white'}`}>
                              {ws.label}
                            </div>
                            <div className="text-[0.6875rem] text-slate-500 dark:text-zinc-400 truncate">
                              {ws.sub}
                            </div>
                          </div>
                          <Icon className={`w-4 h-4 shrink-0 ${ws.iconCls}`} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>,
              document.body
            )}
          </>
        )}
        <h1
          className={`text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white truncate min-w-0 drop-shadow-[0_1px_4px_rgba(255,255,255,0.6)] dark:drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)] md:drop-shadow-none transition-all duration-200 ${
            scrolled && !isMoreOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1 md:opacity-100 md:translate-y-0'
          }`}
        >
          {isMoreOpen ? 'More' : TAB_TITLES[activeTab]}
        </h1>
      </div>

      {/* Right: Mobile Floating Circular Liquid Glass Buttons */}
      <div className="pointer-events-auto flex md:hidden items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            hapticTap();
            onSelectTab('notifications');
          }}
          title="Notifications & Alerts"
          aria-label="Notifications"
          className={`relative h-12 w-12 flex items-center justify-center rounded-full bg-transparent shadow-[0_12px_32px_-8px_rgba(0,0,0,0.34)] cursor-pointer active:scale-[0.94] transition-transform ${
            !isMoreOpen && activeTab === 'notifications' ? 'text-sky-600 dark:text-sky-400' : 'text-slate-800 dark:text-white'
          }`}
        >
          <LiquidGlassLayer variant="dock" workspace={workspace} className="rounded-full" />
          <Bell className="relative z-10 w-5 h-5" />
          {unreadNotifications > 0 && (
            <span
              aria-label={`${unreadNotifications} unread notifications`}
              className="absolute -top-0.5 -right-0.5 z-20 min-w-[1.125rem] h-[1.125rem] px-1 rounded-full overflow-hidden shadow-[0_2px_8px_rgba(244,63,94,0.55)] flex items-center justify-center"
            >
              <LiquidGlassLayer
                variant="pill"
                optics={{
                  tintDark: 'rgba(244, 63, 94, 0.85)',
                  tintLight: 'rgba(239, 68, 68, 0.9)',
                  specular: 1.15
                }}
                className="rounded-full"
              />
              <span className="relative z-10 text-[0.6875rem] font-bold leading-none text-white tabular-nums">
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            </span>
          )}
        </button>
      </div>

      {/* Right: Classic Desktop Toolbar */}
      <div className="pointer-events-auto hidden md:flex items-center gap-2 shrink-0">
        <button
          onClick={onOpenCommand}
          title="Command Search (Ctrl+K / ⌘K)"
          className="inline-flex h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white text-xs items-center space-x-2 cursor-pointer"
        >
          <Search className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Search...</span>
          <kbd className="hidden md:inline-block px-1.5 py-0.5 rounded text-[0.625rem] font-mono bg-slate-200/70 dark:bg-[#1e2333] text-slate-600 dark:text-zinc-400">
            ⌘K
          </kbd>
        </button>

        {freeCash !== undefined && (
          <span className="hidden lg:inline-flex h-8 px-3 rounded-lg bg-slate-50 dark:bg-[#141824] border border-slate-200 dark:border-[#242838] items-center space-x-1 text-xs font-mono font-semibold text-slate-700 dark:text-zinc-200">
            <span className="text-slate-500 dark:text-zinc-400 font-normal">Free Cash:</span>
            <span className="privacy-mask">
              <AnimatedNumber
                value={freeCash}
                format={(n) => `${curr}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              />
            </span>
          </span>
        )}

        {portfolioYield !== undefined && (
          <span className="inline-flex h-8 px-3 rounded-lg bg-slate-50 dark:bg-[#141824] border border-slate-200 dark:border-[#242838] items-center space-x-1 text-xs font-mono font-semibold">
            <span className="text-slate-500 dark:text-zinc-400 font-normal">Yield:</span>
            <span className="text-amber-500 dark:text-amber-400">
              <AnimatedNumber value={portfolioYield} format={(n) => `${n.toFixed(2)}%`} />
            </span>
          </span>
        )}

        <button
          onClick={togglePrivacyMode}
          title={isPrivacyMode ? 'Turn Off Privacy Mask (Ctrl+H)' : 'Turn On Privacy Mask (Ctrl+H)'}
          aria-label={isPrivacyMode ? 'Turn Off Privacy Mask' : 'Turn On Privacy Mask'}
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300 cursor-pointer"
        >
          <MorphIcon
            active={isPrivacyMode}
            activeIcon={<EyeOff className="w-4 h-4 text-sky-400" />}
            inactiveIcon={<Eye className="w-4 h-4" />}
          />
        </button>

        <button
          onClick={toggleTheme}
          title="Toggle Theme"
          aria-label={resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300 cursor-pointer"
        >
          <MorphIcon
            active={resolvedTheme === 'dark'}
            activeIcon={<Sun className="w-4 h-4 text-amber-400" />}
            inactiveIcon={<Moon className="w-4 h-4" />}
          />
        </button>

        <button
          onClick={onPrintReport}
          disabled={!hasData}
          title="Print / Save PDF Report"
          className="inline-flex h-8 px-3 rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-200 text-xs font-medium items-center cursor-pointer disabled:opacity-40"
        >
          Report
        </button>

        <button
          onClick={onExportCsv}
          disabled={!hasData}
          title="Export Portfolio CSV"
          className="inline-flex h-8 px-3 rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-200 text-xs font-medium items-center cursor-pointer disabled:opacity-40"
        >
          Export
        </button>
      </div>
    </header>
  );
};
