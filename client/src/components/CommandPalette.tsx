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
  Bell
} from 'lucide-react';
import { NavTab } from './Sidebar';
import { PortfolioSummary } from '../types';

interface CommandItem {
  id: string;
  label: string;
  category: 'Navigation' | 'Actions' | 'Holdings';
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  summary: PortfolioSummary | null;
  onNavigate: (tab: NavTab) => void;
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
  onTogglePrivacy,
  onToggleTheme,
  onPrintReport,
  onExportCsv
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const commands = useMemo<CommandItem[]>(() => {
    const navItems: CommandItem[] = [
      { id: 'nav-overview', label: 'Overview', category: 'Navigation', icon: LayoutDashboard, onSelect: () => onNavigate('overview') },
      { id: 'nav-analytics', label: 'Risk & Portfolio Analytics', category: 'Navigation', icon: BarChart3, onSelect: () => onNavigate('analytics') },
      { id: 'nav-pies', label: 'AutoInvest Pies', category: 'Navigation', icon: PieChart, onSelect: () => onNavigate('pies') },
      { id: 'nav-watchlist', label: 'Watchlist & Price Alerts', category: 'Navigation', icon: Bell, onSelect: () => onNavigate('watchlist') },
      { id: 'nav-dividends', label: 'Dividends & Passive Income', category: 'Navigation', icon: Coins, onSelect: () => onNavigate('dividends') },
      { id: 'nav-cashflow', label: 'Cash Flow & Funding', category: 'Navigation', icon: Wallet, onSelect: () => onNavigate('cashflow') },
      { id: 'nav-tax', label: 'Tax & Realized Gains (FIFO)', category: 'Navigation', icon: Receipt, onSelect: () => onNavigate('tax') },
      { id: 'nav-news', label: 'Portfolio Stock News', category: 'Navigation', icon: Coins, onSelect: () => onNavigate('news') },
      { id: 'nav-macro', label: 'Economics, Politics & Central Banks', category: 'Navigation', icon: Coins, onSelect: () => onNavigate('macro') },
      { id: 'nav-orders', label: 'Order History Ledger', category: 'Navigation', icon: History, onSelect: () => onNavigate('orders') },
      { id: 'nav-rebalancer', label: 'Smart Target Rebalancer', category: 'Navigation', icon: Scale, onSelect: () => onNavigate('rebalancer') },
      { id: 'nav-simulator', label: 'Compound Growth & FIRE Simulator', category: 'Navigation', icon: TrendingUp, onSelect: () => onNavigate('simulator') },
      { id: 'nav-settings', label: 'Terminal Settings', category: 'Navigation', icon: Settings, onSelect: () => onNavigate('settings') }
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
      category: 'Holdings',
      icon: TrendingUp,
      onSelect: () => onNavigate('overview')
    }));

    return [...navItems, ...actionItems, ...holdingItems];
  }, [summary, onNavigate, onTogglePrivacy, onToggleTheme, onPrintReport, onExportCsv]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands.slice(0, 14);
    return commands.filter(
      (c) => c.label.toLowerCase().includes(q) || c.category.toLowerCase().includes(q) || (c.subtitle || '').toLowerCase().includes(q)
    );
  }, [commands, query]);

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
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="p-3.5 border-b border-slate-200 dark:border-[#1e222d] flex items-center space-x-2.5">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search views, holdings, or commands..."
            className="flex-1 bg-transparent text-xs text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 rounded-md text-[10px] font-mono bg-slate-100 dark:bg-[#1a1e28] text-slate-500 dark:text-zinc-400 border border-slate-200 dark:border-[#242838]">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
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
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs transition cursor-pointer ${
                  active
                    ? 'bg-sky-50 dark:bg-[#161c2c] text-sky-700 dark:text-sky-400'
                    : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-[#141720]'
                }`}
              >
                <div className="flex items-center space-x-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <div className="truncate">
                    <div className="font-medium truncate">{item.label}</div>
                    {item.subtitle && (
                      <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 privacy-mask">{item.subtitle}</div>
                    )}
                  </div>
                </div>
                <span className="text-[10px] font-mono text-slate-400 dark:text-zinc-500 shrink-0 ml-2">
                  {item.category}
                </span>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-zinc-400">
              No matching commands or holdings.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
