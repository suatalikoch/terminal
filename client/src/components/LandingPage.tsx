import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Coins,
  Command,
  Download,
  EyeOff,
  LayoutDashboard,
  Moon,
  Newspaper,
  PieChart,
  Receipt,
  Scale,
  Settings,
  ShieldCheck,
  Sun,
  Terminal as TerminalIcon,
  TrendingUp
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { NavTab } from './Sidebar';

interface LandingPageProps {
  onEnter: (initialTab?: NavTab) => void;
}

type PreviewTab = 'overview' | 'analytics' | 'rebalancer' | 'simulator';

const PREVIEW_TABS: Array<{ id: PreviewTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'rebalancer', label: 'Rebalancer' },
  { id: 'simulator', label: 'Simulator' }
];

const SAMPLE_HOLDINGS = [
  { ticker: 'VOO', name: 'Vanguard S&P 500 ETF', weight: '34.2%', value: '€48,620.00', change: '+18.4%', positive: true },
  { ticker: 'MSFT', name: 'Microsoft Corp.', weight: '21.8%', value: '€30,990.50', change: '+24.1%', positive: true },
  { ticker: 'AAPL', name: 'Apple Inc.', weight: '16.5%', value: '€23,455.20', change: '+12.9%', positive: true },
  { ticker: 'ASML', name: 'ASML Holding N.V.', weight: '11.4%', value: '€16,204.80', change: '-2.3%', positive: false }
];

const FEATURES: Array<{
  title: string;
  description: string;
  icon: React.ReactNode;
  tab: NavTab;
}> = [
  {
    title: 'Portfolio & Heatmap',
    description: 'Track live or demo positions, daily movers, sector heatmaps, and individual stock drill-downs.',
    icon: <LayoutDashboard className="w-4 h-4 text-sky-500" />,
    tab: 'overview'
  },
  {
    title: 'Risk & Diversification',
    description: 'Measure portfolio breadth, top-N concentration weights, and asset class exposure at a glance.',
    icon: <BarChart3 className="w-4 h-4 text-emerald-500" />,
    tab: 'analytics'
  },
  {
    title: 'Dividends & Cash Flow',
    description: 'Monitor historical payouts, projected annual passive income, effective yield, and deposit history.',
    icon: <Coins className="w-4 h-4 text-amber-500" />,
    tab: 'dividends'
  },
  {
    title: 'AutoInvest Pies',
    description: 'Inspect target vs. actual slice weights, pie cash reserves, and cumulative slice returns.',
    icon: <PieChart className="w-4 h-4 text-indigo-500" />,
    tab: 'pies'
  },
  {
    title: 'Smart Rebalancer',
    description: 'Compute exact buy, sell, or deposit-only orders against custom targets or built-in templates.',
    icon: <Scale className="w-4 h-4 text-sky-500" />,
    tab: 'rebalancer'
  },
  {
    title: 'Compound Simulator',
    description: 'Model 1 to 35 year wealth trajectories with monthly deposits, DRIP toggling, and yield assumptions.',
    icon: <TrendingUp className="w-4 h-4 text-emerald-500" />,
    tab: 'simulator'
  }
];

const UTILITIES: Array<{ label: string; detail: string; icon: React.ReactNode; tab?: NavTab }> = [
  {
    label: 'FIFO Tax Ledger',
    detail: 'Realized gains & cost basis tracking',
    icon: <Receipt className="w-3.5 h-3.5 text-sky-500" />,
    tab: 'tax'
  },
  {
    label: 'Macro & Stock News',
    detail: 'Curated headlines & central bank updates',
    icon: <Newspaper className="w-3.5 h-3.5 text-amber-500" />,
    tab: 'macro'
  },
  {
    label: 'Command Palette (⌘K)',
    detail: 'Jump to any view or ticker instantly',
    icon: <Command className="w-3.5 h-3.5 text-indigo-500" />
  },
  {
    label: 'Privacy Mask',
    detail: 'Hide balances with a single click',
    icon: <EyeOff className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
  },
  {
    label: 'CSV & PDF Reports',
    detail: 'Export holdings or print executive summaries',
    icon: <Download className="w-3.5 h-3.5 text-emerald-500" />
  },
  {
    label: 'Local-First Proxy',
    detail: 'API keys stay on your own backend server',
    icon: <ShieldCheck className="w-3.5 h-3.5 text-sky-500" />,
    tab: 'settings'
  }
];

export const LandingPage: React.FC<LandingPageProps> = ({ onEnter }) => {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [previewTab, setPreviewTab] = useState<PreviewTab>('overview');

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc] dark:bg-[#08090c] text-slate-900 dark:text-zinc-100">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 h-14 px-4 sm:px-8 flex items-center justify-between relative bg-white/80 dark:bg-[#0b0c10]/80 backdrop-blur-md border-b border-slate-200/80 dark:border-[#1e222d]">
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/25 text-sky-500 flex items-center justify-center">
            <TerminalIcon className="w-4 h-4" />
          </div>
          <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
            Terminal
          </span>
        </div>

        <nav className="hidden md:flex items-center space-x-6 text-xs font-medium text-slate-600 dark:text-zinc-400 md:absolute md:left-1/2 md:-translate-x-1/2">
          <a href="#preview" className="hover:text-slate-900 dark:hover:text-white transition">
            Preview
          </a>
          <a href="#features" className="hover:text-slate-900 dark:hover:text-white transition">
            Features
          </a>
          <a href="#tools" className="hover:text-slate-900 dark:hover:text-white transition">
            Utilities
          </a>
          <a href="#workflow" className="hover:text-slate-900 dark:hover:text-white transition">
            Workflow
          </a>
        </nav>

        <div className="flex items-center space-x-2">
          <button
            onClick={toggleTheme}
            title={resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="h-8 w-8 rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-600 dark:text-zinc-300 flex items-center justify-center transition active:scale-[0.98] cursor-pointer"
          >
            {resolvedTheme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          <button
            onClick={() => onEnter('settings')}
            className="hidden sm:inline-flex h-8 px-3 rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white text-xs font-medium items-center space-x-1.5 transition active:scale-[0.98] cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>

          <button
            onClick={() => onEnter('overview')}
            className="h-8 px-3.5 rounded-lg bg-sky-500 text-white font-semibold text-xs inline-flex items-center space-x-1.5 hover:opacity-95 active:scale-[0.98] transition cursor-pointer"
          >
            <span>Open Terminal</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-6xl mx-auto px-4 sm:px-8 pt-12 sm:pt-20 pb-12 sm:pb-16 text-center">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] text-[11px] font-medium text-slate-600 dark:text-zinc-400 mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>Local-First Portfolio Workspace • Live &amp; Demo Mode</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white max-w-3xl mx-auto leading-[1.12]">
            Your portfolio, structured like a real terminal.
          </h1>

          <p className="mt-4 text-sm sm:text-base text-slate-600 dark:text-zinc-400 max-w-2xl mx-auto leading-relaxed">
            Track positions, inspect risk concentration, forecast dividend income, rebalance target weights, and model long-term compounding in one fast workspace.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => onEnter('overview')}
              className="h-10 px-5 rounded-lg bg-sky-500 text-white font-semibold text-xs sm:text-sm inline-flex items-center space-x-2 hover:opacity-95 active:scale-[0.98] transition cursor-pointer"
            >
              <span>Enter Portfolio</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => onEnter('settings')}
              className="h-10 px-5 rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white font-medium text-xs sm:text-sm inline-flex items-center space-x-2 active:scale-[0.98] transition cursor-pointer"
            >
              <span>Connect API Key</span>
            </button>
          </div>

          {/* Interactive Preview Window */}
          <div
            id="preview"
            className="mt-12 sm:mt-14 text-left rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs overflow-hidden"
          >
            {/* Preview Window Chrome */}
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-[#0d0f14] border-b border-slate-200 dark:border-[#1e222d] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center space-x-2">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-[#242838]" />
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-[#242838]" />
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-[#242838]" />
                <span className="ml-2 text-[11px] font-mono text-slate-500 dark:text-zinc-400">
                  terminal / sample-workspace
                </span>
              </div>

              {/* Segmented Control */}
              <div className="bg-slate-100 dark:bg-[#141720] border border-slate-200 dark:border-[#242838] rounded-lg p-0.5 flex items-center space-x-0.5">
                {PREVIEW_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setPreviewTab(tab.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] transition cursor-pointer ${
                      previewTab === tab.id
                        ? 'bg-white dark:bg-[#202738] text-sky-700 dark:text-sky-400 font-semibold shadow-xs'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Preview Body */}
            <div className="p-4 sm:p-5 space-y-4">
              {/* KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Portfolio Value
                  </div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    €142,180.50
                  </div>
                  <div className="mt-0.5 text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                    +€21,490.20 (+17.8%)
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Projected Dividends
                  </div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    €3,140.00
                  </div>
                  <div className="mt-0.5 text-[11px] font-mono text-amber-600 dark:text-amber-400">
                    2.21% avg yield
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Diversification
                  </div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    84 / 100
                  </div>
                  <div className="mt-0.5 text-[11px] font-mono text-sky-600 dark:text-sky-400">
                    6 sectors • 18 holdings
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Free Cash
                  </div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    €4,850.00
                  </div>
                  <div className="mt-0.5 text-[11px] font-mono text-slate-500 dark:text-zinc-400">
                    Ready to deploy
                  </div>
                </div>
              </div>

              {/* Tab-Specific Preview Content */}
              {previewTab === 'overview' && (
                <div className="rounded-lg border border-slate-200 dark:border-[#1e222d] overflow-hidden">
                  <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-[#0d0f14] border-b border-slate-200 dark:border-[#1e222d] flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
                      Sample Positions
                    </span>
                    <button
                      onClick={() => onEnter('overview')}
                      className="text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      Open live view →
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-[#1e222d] text-[10px] font-semibold uppercase tracking-wider font-mono text-slate-500 dark:text-zinc-400">
                          <th className="py-2.5 px-3.5">Ticker</th>
                          <th className="py-2.5 px-3.5 hidden sm:table-cell">Asset</th>
                          <th className="py-2.5 px-3.5 text-right">Weight</th>
                          <th className="py-2.5 px-3.5 text-right">Value</th>
                          <th className="py-2.5 px-3.5 text-right">Return</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[#1a1d26] text-xs">
                        {SAMPLE_HOLDINGS.map((row) => (
                          <tr
                            key={row.ticker}
                            className="hover:bg-slate-50 dark:hover:bg-[#141720] transition-colors duration-100"
                          >
                            <td className="py-2.5 px-3.5 font-mono font-semibold text-slate-900 dark:text-white">
                              {row.ticker}
                            </td>
                            <td className="py-2.5 px-3.5 hidden sm:table-cell text-slate-600 dark:text-zinc-400">
                              {row.name}
                            </td>
                            <td className="py-2.5 px-3.5 text-right font-mono tabular-nums text-slate-700 dark:text-zinc-300">
                              {row.weight}
                            </td>
                            <td className="py-2.5 px-3.5 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                              {row.value}
                            </td>
                            <td
                              className={`py-2.5 px-3.5 text-right font-mono tabular-nums font-medium ${
                                row.positive
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {row.change}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {previewTab === 'analytics' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
                        Sector Exposure
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-zinc-400">100% allocated</span>
                    </div>
                    {[
                      { name: 'Broad Index ETFs', pct: 42, color: 'bg-sky-500' },
                      { name: 'Technology', pct: 33, color: 'bg-indigo-500' },
                      { name: 'Semiconductors', pct: 15, color: 'bg-emerald-500' },
                      { name: 'Healthcare & Cash', pct: 10, color: 'bg-amber-500' }
                    ].map((s) => (
                      <div key={s.name} className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-600 dark:text-zinc-400">{s.name}</span>
                          <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                            {s.pct}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-200 dark:bg-[#1e222d] overflow-hidden">
                          <div className={`h-full rounded-full ${s.color}`} style={{ width: `${s.pct}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] flex flex-col justify-between space-y-3">
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
                        Concentration Check
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400">
                        Inspect top 3, top 5, and top 10 holding weights to catch single-stock risk before it compounds.
                      </p>
                    </div>
                    <div className="grid grid-cols-3 gap-2 font-mono">
                      <div className="p-2.5 rounded-md bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
                        <div className="text-[10px] text-slate-500 dark:text-zinc-400">TOP 3</div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white">72.5%</div>
                      </div>
                      <div className="p-2.5 rounded-md bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
                        <div className="text-[10px] text-slate-500 dark:text-zinc-400">TOP 5</div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white">83.9%</div>
                      </div>
                      <div className="p-2.5 rounded-md bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
                        <div className="text-[10px] text-slate-500 dark:text-zinc-400">BETA</div>
                        <div className="text-sm font-bold text-sky-600 dark:text-sky-400">1.08</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {previewTab === 'rebalancer' && (
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
                        Deposit-Only Rebalance Preview (€1,500.00 Incoming)
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                        Deploy new cash to restore target weights without triggering sell events.
                      </div>
                    </div>
                    <button
                      onClick={() => onEnter('rebalancer')}
                      className="text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      Open Rebalancer →
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs font-mono">
                    <div className="p-3 rounded-md bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] flex items-center justify-between">
                      <span className="font-semibold text-slate-900 dark:text-white">VOO</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                        BUY +€820.00
                      </span>
                    </div>
                    <div className="p-3 rounded-md bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] flex items-center justify-between">
                      <span className="font-semibold text-slate-900 dark:text-white">ASML</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                        BUY +€680.00
                      </span>
                    </div>
                    <div className="p-3 rounded-md bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] flex items-center justify-between">
                      <span className="font-semibold text-slate-900 dark:text-white">MSFT</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#1a1d26] text-slate-600 dark:text-zinc-400">
                        HOLD
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {previewTab === 'simulator' && (
                <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
                      20-Year Compounding Model (DRIP Enabled)
                    </div>
                    <p className="text-xs text-slate-600 dark:text-zinc-400">
                      €142,180 starting capital + €1,000/mo at 8.0% growth &amp; 2.2% dividend yield.
                    </p>
                  </div>
                  <div className="flex items-center space-x-4 font-mono shrink-0">
                    <div>
                      <div className="text-[10px] text-slate-500 dark:text-zinc-400">CONTRIBUTED</div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">€382,180</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 dark:text-zinc-400">PROJECTED</div>
                      <div className="text-base font-bold text-emerald-600 dark:text-emerald-400">€1,482,910</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Core Features Grid */}
        <section id="features" className="max-w-6xl mx-auto px-4 sm:px-8 py-12 sm:py-16 border-t border-slate-200/80 dark:border-[#1e222d]">
          <div className="max-w-2xl mb-8">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Everything you need to read your portfolio clearly.
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-zinc-400">
              Each module is built around clean tabular numbers, fast client-side filtering, and zero visual clutter.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((feature) => (
              <button
                key={feature.title}
                onClick={() => onEnter(feature.tab)}
                className="text-left p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs hover:border-slate-300 dark:hover:border-[#2b3242] transition duration-150 ease-out active:scale-[0.99] cursor-pointer group"
              >
                <div className="w-8 h-8 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] flex items-center justify-center mb-3">
                  {feature.icon}
                </div>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs sm:text-sm font-semibold tracking-tight text-slate-900 dark:text-white">
                    {feature.title}
                  </h3>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 group-hover:text-sky-500 group-hover:translate-x-0.5 transition" />
                </div>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                  {feature.description}
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* Utilities Strip */}
        <section id="tools" className="max-w-6xl mx-auto px-4 sm:px-8 py-12 sm:py-16 border-t border-slate-200/80 dark:border-[#1e222d]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Built for daily workflow.
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-zinc-400">
                Keyboard shortcuts, privacy masking, tax ledgers, and clean exports out of the box.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {UTILITIES.map((item) => (
              <div
                key={item.label}
                onClick={item.tab ? () => onEnter(item.tab) : undefined}
                className={`p-3.5 rounded-lg bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] flex items-start space-x-3 ${
                  item.tab
                    ? 'hover:border-slate-300 dark:hover:border-[#2b3242] transition cursor-pointer'
                    : ''
                }`}
              >
                <div className="w-7 h-7 rounded-md bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] flex items-center justify-center shrink-0 mt-0.5">
                  {item.icon}
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">{item.label}</div>
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">{item.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Workflow Steps */}
        <section id="workflow" className="max-w-6xl mx-auto px-4 sm:px-8 py-12 sm:py-16 border-t border-slate-200/80 dark:border-[#1e222d]">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white mb-8">
            How it works
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                step: '01',
                title: 'Start in Demo or Live',
                body: 'Explore immediately with simulated holdings, or paste a read-only brokerage API key into your local server.'
              },
              {
                step: '02',
                title: 'Inspect & Rebalance',
                body: 'Review sector concentration, dividend forecasts, and target drift across your pies and individual positions.'
              },
              {
                step: '03',
                title: 'Export & Archive',
                body: 'Download clean CSV position tables, print executive PDF summaries, or review FIFO realized gains.'
              }
            ].map((item) => (
              <div
                key={item.step}
                className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs"
              >
                <div className="text-[11px] font-mono font-semibold text-sky-600 dark:text-sky-400">
                  STEP {item.step}
                </div>
                <h3 className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">{item.title}</h3>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>

          {/* Bottom CTA */}
          <div className="mt-12 p-5 sm:p-6 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                Ready to open your portfolio?
              </h3>
              <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1">
                Launch Terminal in Demo Mode or connect your account in Settings.
              </p>
            </div>
            <div className="flex items-center space-x-2.5 shrink-0">
              <button
                onClick={() => onEnter('simulator')}
                className="h-9 px-4 rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300 text-xs font-medium active:scale-[0.98] transition cursor-pointer"
              >
                Open Simulator
              </button>
              <button
                onClick={() => onEnter('overview')}
                className="h-9 px-4 rounded-lg bg-sky-500 text-white font-semibold text-xs inline-flex items-center space-x-1.5 hover:opacity-95 active:scale-[0.98] transition cursor-pointer"
              >
                <span>Launch Terminal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 dark:border-[#1e222d] py-6 px-4 sm:px-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-zinc-400">
          <div className="flex items-center space-x-2">
            <TerminalIcon className="w-3.5 h-3.5 text-sky-500" />
            <span className="font-semibold text-slate-700 dark:text-zinc-300">Terminal</span>
            <span>•</span>
            <span>Local-first portfolio analytics</span>
          </div>
          <div className="flex items-center space-x-4">
            <button onClick={() => onEnter('overview')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Overview
            </button>
            <button onClick={() => onEnter('analytics')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Analytics
            </button>
            <button onClick={() => onEnter('simulator')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Simulator
            </button>
            <button onClick={() => onEnter('settings')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Settings
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
