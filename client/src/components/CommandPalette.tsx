import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  LayoutDashboard,
  PieChart,
  Coins,
  History,
  Scale,
  TrendingUp,
  Settings,
  Eye,
  Sun,
  FileText,
  Download,
  BarChart3,
  Wallet,
  Receipt,
  Bell,
  Globe,
  RefreshCw,
  CalendarDays,
  Target,
  X
} from 'lucide-react';
import { NavTab } from './Sidebar';
import { PortfolioSummary } from '../types';
import { ApiService } from '../services/api';
import { HoldingLogo } from './HoldingLogo';
import { LiquidGlassLayer } from './LiquidGlass';

interface CommandItem {
  id: string;
  label: string;
  category: 'Navigation' | 'Actions' | 'Holdings' | 'Global Market';
  subtitle?: string;
  maskSubtitle?: boolean;
  ticker?: string;
  logoUrl?: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  summary: PortfolioSummary | null;
  onNavigate: (tab: NavTab) => void;
  onSelectStock: (ticker: string) => void;
  onTogglePrivacy: () => void;
  onToggleTheme: () => void;
  onPrintReport: () => void;
  onExportCsv: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  summary,
  onNavigate,
  onSelectStock,
  onTogglePrivacy,
  onToggleTheme,
  onPrintReport,
  onExportCsv
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [remoteResults, setRemoteResults] = useState<
    Array<{ symbol: string; name: string; exchange: string; type: string; sector?: string }>
  >([]);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [vvBox, setVvBox] = useState<{ top: number; height: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') {
      setVvBox(null);
      return;
    }
    const vv = window.visualViewport;
    if (!vv || window.innerWidth >= 768) {
      setVvBox(null);
      return;
    }
    const syncVv = () => {
      if (window.innerWidth >= 768) {
        setVvBox(null);
        return;
      }
      setVvBox({ top: vv.offsetTop, height: vv.height });
    };
    syncVv();
    vv.addEventListener('resize', syncVv);
    vv.addEventListener('scroll', syncVv);
    return () => {
      vv.removeEventListener('resize', syncVv);
      vv.removeEventListener('scroll', syncVv);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    const prevPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setRemoteResults([]);
      setSearchingRemote(false);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const q = query.trim();
    if (!q) {
      setRemoteResults([]);
      setSearchingRemote(false);
      return;
    }

    let cancelled = false;
    setSearchingRemote(true);
    const timer = setTimeout(async () => {
      try {
        const res = await ApiService.searchTickers(q);
        if (!cancelled) {
          setRemoteResults(res.results || []);
        }
      } catch {
        if (!cancelled) {
          setRemoteResults([]);
        }
      } finally {
        if (!cancelled) {
          setSearchingRemote(false);
        }
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, isOpen]);

  const commands = useMemo<CommandItem[]>(() => {
    const navItems: CommandItem[] = [
      { id: 'nav-overview', label: 'Overview', category: 'Navigation', icon: LayoutDashboard, onSelect: () => onNavigate('overview') },
      { id: 'nav-analytics', label: 'Risk & Portfolio Analytics', category: 'Navigation', icon: BarChart3, onSelect: () => onNavigate('analytics') },
      { id: 'nav-pies', label: 'AutoInvest Pies', category: 'Navigation', icon: PieChart, onSelect: () => onNavigate('pies') },
      { id: 'nav-watchlist', label: 'Watchlist & Price Alerts', category: 'Navigation', icon: Bell, onSelect: () => onNavigate('watchlist') },
      { id: 'nav-dividends', label: 'Dividends & Passive Income', category: 'Navigation', icon: Coins, onSelect: () => onNavigate('dividends') },
      { id: 'nav-cashflow', label: 'Cash Flow & Funding', category: 'Navigation', icon: Wallet, onSelect: () => onNavigate('cashflow') },
      { id: 'nav-tax', label: 'Tax & Realized Gains (FIFO)', category: 'Navigation', icon: Receipt, onSelect: () => onNavigate('tax') },
      { id: 'nav-calendar', label: 'Events Calendar', category: 'Navigation', icon: CalendarDays, onSelect: () => onNavigate('calendar') },
      { id: 'nav-news', label: 'Portfolio Stock News', category: 'Navigation', icon: Coins, onSelect: () => onNavigate('news') },
      { id: 'nav-macro', label: 'Economics, Politics & Central Banks', category: 'Navigation', icon: Coins, onSelect: () => onNavigate('macro') },
      { id: 'nav-orders', label: 'Order History Ledger', category: 'Navigation', icon: History, onSelect: () => onNavigate('orders') },
      { id: 'nav-goals', label: 'Goals & Milestones', category: 'Navigation', icon: Target, onSelect: () => onNavigate('goals') },
      { id: 'nav-rebalancer', label: 'Smart Target Rebalancer', category: 'Navigation', icon: Scale, onSelect: () => onNavigate('rebalancer') },
      { id: 'nav-simulator', label: 'Compound Growth & FIRE Simulator', category: 'Navigation', icon: TrendingUp, onSelect: () => onNavigate('simulator') },
      { id: 'nav-settings', label: 'Settings', category: 'Navigation', icon: Settings, onSelect: () => onNavigate('settings') }
    ];

    const actionItems: CommandItem[] = [
      { id: 'act-privacy', label: 'Toggle Privacy Mask', category: 'Actions', icon: Eye, onSelect: onTogglePrivacy },
      { id: 'act-theme', label: 'Toggle Dark / Light Theme', category: 'Actions', icon: Sun, onSelect: onToggleTheme },
      ...(summary
        ? [
            { id: 'act-report', label: 'Print / Save PDF Report', category: 'Actions' as const, icon: FileText, onSelect: onPrintReport },
            { id: 'act-export', label: 'Export Portfolio CSV', category: 'Actions' as const, icon: Download, onSelect: onExportCsv }
          ]
        : [])
    ];

    const curr =
      summary?.currency === 'EUR' ? '€' : summary?.currency === 'USD' ? '$' : summary?.currency === 'GBP' ? '£' : `${summary?.currency || 'EUR'} `;

    const holdingItems: CommandItem[] = (summary?.positions || []).map((p) => ({
      id: `hold-${p.ticker}`,
      label: `${p.name} (${p.ticker})`,
      subtitle: `${p.weight}% weight • ${curr}${p.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      maskSubtitle: true,
      ticker: p.ticker,
      logoUrl: p.logoUrl,
      category: 'Holdings',
      icon: TrendingUp,
      onSelect: () => onSelectStock(p.ticker)
    }));

    return [...navItems, ...actionItems, ...holdingItems];
  }, [summary, onNavigate, onSelectStock, onTogglePrivacy, onToggleTheme, onPrintReport, onExportCsv]);

  const filtered = useMemo(() => {
    const raw = query.trim();
    const q = raw.toLowerCase();
    if (!q) {
      const topHoldings = commands.filter((c) => c.category === 'Holdings').slice(0, 6);
      const topNav = commands.filter((c) => c.category === 'Navigation').slice(0, 8);
      return [...topHoldings, ...topNav];
    }

    const localMatches = commands.filter(
      (c) => c.label.toLowerCase().includes(q) || c.category.toLowerCase().includes(q) || (c.subtitle || '').toLowerCase().includes(q)
    );

    const heldTickers = new Set((summary?.positions || []).map((p) => p.ticker.toUpperCase()));
    const remoteItems: CommandItem[] = remoteResults
      .filter((r) => !heldTickers.has(r.symbol.toUpperCase()))
      .map((r) => ({
        id: `global-${r.symbol}`,
        label: `${r.name} (${r.symbol})`,
        subtitle: [r.type, r.exchange, r.sector].filter(Boolean).join(' • ') || 'Global Market',
        ticker: r.symbol,
        category: 'Global Market',
        icon: Globe,
        onSelect: () => onSelectStock(r.symbol)
      }));

    const upper = raw.toUpperCase();
    const looksLikeTicker = /^[A-Z0-9.^=\-_]{1,15}$/.test(upper);
    const hasExactTicker =
      heldTickers.has(upper) || remoteResults.some((r) => r.symbol.toUpperCase() === upper);

    const directLookup: CommandItem[] =
      looksLikeTicker && !hasExactTicker
        ? [
            {
              id: `lookup-${upper}`,
              label: `Open ticker "${upper}"`,
              subtitle: 'Load live quote, chart & details',
              category: 'Global Market',
              icon: Search,
              onSelect: () => onSelectStock(upper)
            }
          ]
        : [];

    return [...localMatches, ...remoteItems, ...directLookup];
  }, [commands, query, remoteResults, summary, onSelectStock]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault();
      filtered[selectedIndex].onSelect();
      onClose();
    }
  };

  return (
    <div
      style={vvBox ? { top: `${vvBox.top}px`, height: `${vvBox.height}px`, bottom: 'auto' } : undefined}
      className="fixed inset-0 z-[70] flex items-stretch md:items-start justify-center md:pt-20 md:p-4"
      onClick={onClose}
    >
      {/* Desktop Figure & Ground dimmed backdrop */}
      <div aria-hidden="true" className="hidden md:block absolute inset-0 bg-black/55 dark:bg-black/68 animate-apple-fade" />

      {/* Mobile: Full-Screen iOS Spotlight Search (bottom-anchored bar above keyboard) | Desktop: Centered Command Palette */}
      <div
        className="relative w-full h-full md:h-auto md:max-w-xl md:rounded-2xl bg-[#f8fafc] dark:bg-[#08090c] md:bg-transparent md:dark:bg-transparent md:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.55)] overflow-hidden flex flex-col animate-sheet-up md:animate-apple-modal"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="hidden md:block">
          <LiquidGlassLayer variant="modal" className="rounded-2xl" />
        </div>

        {/* Search Bar: Bottom above keyboard on mobile (order-2), Top on desktop (md:order-1) */}
        <div className="order-2 md:order-1 relative z-10 px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:p-3.5 border-t md:border-t-0 md:border-b border-slate-200/70 dark:border-white/[0.08] flex items-center gap-2.5 shrink-0">
          <div className="relative flex-1 flex items-center gap-2.5 px-3.5 py-2.5 md:p-0 rounded-full md:rounded-none bg-transparent md:bg-transparent overflow-hidden shadow-[0_8px_24px_-8px_rgba(0,0,0,0.22)] md:shadow-none">
            <div className="md:hidden">
              <LiquidGlassLayer variant="dock" className="rounded-full" />
            </div>
            <Search className="relative z-10 w-4 h-4 text-slate-500 dark:text-zinc-400 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tickers, holdings, or views…"
              className="relative z-10 flex-1 bg-transparent text-sm md:text-xs text-slate-900 dark:text-zinc-100 placeholder-slate-500 dark:placeholder-zinc-400 focus:outline-none focus-visible:outline-none px-1"
            />
            {searchingRemote && (
              <RefreshCw className="relative z-10 w-3.5 h-3.5 animate-spin text-sky-500 shrink-0" />
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel"
            className="md:hidden relative h-11 w-11 rounded-full bg-transparent shadow-[0_8px_24px_-8px_rgba(0,0,0,0.28)] flex items-center justify-center text-slate-800 dark:text-white shrink-0 overflow-hidden cursor-pointer active:scale-[0.94] transition-transform"
          >
            <LiquidGlassLayer variant="dock" className="rounded-full" />
            <X className="relative z-10 w-5 h-5" />
          </button>

          <kbd className="hidden md:inline-block px-1.5 py-0.5 rounded-md text-[0.625rem] font-mono bg-slate-100/80 dark:bg-white/[0.06] text-slate-500 dark:text-zinc-400 border border-slate-200/70 dark:border-white/[0.1]">
            ESC
          </kbd>
        </div>

        {/* Results list: Above bottom bar on mobile (order-1), below top bar on desktop (md:order-2) */}
        <div className="order-1 md:order-2 relative z-10 flex-1 md:flex-none md:max-h-80 overflow-y-auto overscroll-contain px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 md:p-2 space-y-1.5 md:space-y-1">
          {filtered.map((item, idx) => {
            const Icon = item.icon;
            const active = idx === selectedIndex;
            return (
              <button
                key={item.id}
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => {
                  item.onSelect();
                  onClose();
                }}
                className={`w-full flex items-center justify-between px-3.5 py-3 md:px-3 md:py-2 rounded-xl md:rounded-lg text-left text-sm md:text-xs transition cursor-pointer ${
                  active
                    ? 'bg-white/70 dark:bg-[#101217] text-slate-700 dark:text-zinc-300 md:bg-sky-500/12 md:dark:bg-sky-500/15 md:text-sky-700 md:dark:text-sky-400'
                    : 'bg-white/70 dark:bg-[#101217] md:bg-transparent md:dark:bg-transparent text-slate-700 dark:text-zinc-300 hover:bg-slate-900/5 dark:hover:bg-white/[0.05]'
                }`}
              >
                <div className="flex items-center space-x-3 md:space-x-2.5 min-w-0">
                  {item.ticker ? (
                    <HoldingLogo ticker={item.ticker} logoUrl={item.logoUrl} name={item.label} />
                  ) : (
                    <Icon className="w-4 h-4 shrink-0" />
                  )}
                  <div className="truncate">
                    <div className="font-medium truncate">{item.label}</div>
                    {item.subtitle && (
                      <div
                        className={`text-[0.6875rem] md:text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400 ${
                          item.maskSubtitle ? 'privacy-mask' : ''
                        }`}
                      >
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                </div>
                <span className="text-[0.625rem] font-mono text-slate-400 dark:text-zinc-500 shrink-0 ml-2">
                  {item.category}
                </span>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="py-12 md:py-8 text-center text-xs text-slate-500 dark:text-zinc-400">
              No matching commands or holdings.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
