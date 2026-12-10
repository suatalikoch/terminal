import React, { useState } from 'react';
import { ArrowRight, BookOpen, Command, KeyRound, ShieldCheck, Calculator } from 'lucide-react';
import { NavTab } from './Sidebar';
import { WebsiteLayout, WebsitePage } from './WebsiteLayout';

interface DocsPageProps {
  onNavigatePage: (page: WebsitePage) => void;
  onEnter: (initialTab?: NavTab) => void;
}

type DocSection = 'quickstart' | 'api' | 'shortcuts' | 'methodology';

const SECTIONS: Array<{ id: DocSection; label: string; icon: React.ReactNode }> = [
  { id: 'quickstart', label: 'Quick Start & Demo', icon: <BookOpen className="w-3.5 h-3.5" /> },
  { id: 'api', label: 'API Key & Privacy', icon: <KeyRound className="w-3.5 h-3.5" /> },
  { id: 'shortcuts', label: 'Shortcuts & Controls', icon: <Command className="w-3.5 h-3.5" /> },
  { id: 'methodology', label: 'Calculations', icon: <Calculator className="w-3.5 h-3.5" /> }
];

const SHORTCUTS = [
  { keys: '⌘K / Ctrl+K', action: 'Open Command Palette (jump to any view, stock, or action)' },
  { keys: 'Ctrl+B', action: 'Collapse or expand the left navigation sidebar' },
  { keys: 'Right-Click', action: 'Open context menu on tables, sidebar, or top bar' },
  { keys: 'Privacy Mask', action: 'Click the eye icon in the top bar to blur all monetary values' }
];

export const DocsPage: React.FC<DocsPageProps> = ({ onNavigatePage, onEnter }) => {
  const [activeSection, setActiveSection] = useState<DocSection>('quickstart');

  return (
    <WebsiteLayout currentPage="docs" onNavigatePage={onNavigatePage} onEnter={onEnter}>
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-10 sm:py-14">
        <div className="mb-8">
          <div className="text-[0.6875rem] font-mono uppercase tracking-wider text-sky-600 dark:text-sky-400">
            Documentation
          </div>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Terminal Guide
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-zinc-400 max-w-2xl">
            How to connect your account, run in Demo Mode, navigate with keyboard shortcuts, and read the analytics models.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {/* Side Section Tabs */}
          <aside className="md:col-span-1 space-y-1">
            {SECTIONS.map((section) => {
              const active = activeSection === section.id;
              return (
                <button
                  key={section.id}
                  onClick={() => setActiveSection(section.id)}
                  className={`w-full px-3 py-2 rounded-lg text-xs flex items-center space-x-2.5 transition cursor-pointer text-left ${
                    active
                      ? 'bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] text-sky-600 dark:text-sky-400 font-semibold shadow-xs'
                      : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-[#141720] hover:text-slate-900 dark:hover:text-zinc-200 font-medium'
                  }`}
                >
                  {section.icon}
                  <span>{section.label}</span>
                </button>
              );
            })}
          </aside>

          {/* Content Panel */}
          <div className="md:col-span-3 space-y-5">
            {activeSection === 'quickstart' && (
              <div className="p-5 sm:p-6 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Quick Start &amp; Demo Mode
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
                  Terminal works out of the box without any API credentials. When no live key is configured, the backend serves a realistic simulated portfolio so you can test every chart, rebalancer rule, and simulator projection immediately.
                </p>

                <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] space-y-2">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    Local Development Commands
                  </div>
                  <pre className="text-[0.6875rem] font-mono text-slate-700 dark:text-zinc-300 overflow-x-auto leading-relaxed">
{`npm install
npm --prefix server install
npm --prefix client install
npm run dev`}
                  </pre>
                </div>

                <div className="pt-2 flex flex-wrap gap-3">
                  <button
                    onClick={() => onEnter('overview')}
                    className="h-9 px-4 rounded-lg bg-sky-500 text-white font-semibold text-xs inline-flex items-center space-x-1.5 hover:opacity-95 active:scale-[0.98] transition cursor-pointer"
                  >
                    <span>Launch Demo Workspace</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => onEnter('simulator')}
                    className="h-9 px-4 rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300 text-xs font-medium active:scale-[0.98] transition cursor-pointer"
                  >
                    Open Simulator
                  </button>
                </div>
              </div>
            )}

            {activeSection === 'api' && (
              <div className="p-5 sm:p-6 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Connecting Your API Key
                </h2>
                <ol className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-zinc-400 list-decimal list-inside leading-relaxed">
                  <li>Generate a read-only API key in your brokerage account settings (Account &amp; Orders permissions).</li>
                  <li>Open Terminal and navigate to <strong className="text-slate-900 dark:text-white">Settings</strong>.</li>
                  <li>Select <strong className="text-slate-900 dark:text-white">Live</strong> or <strong className="text-slate-900 dark:text-white">Practice (Demo)</strong>, paste your key, and click Verify.</li>
                </ol>

                <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] flex items-start space-x-3">
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <div className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
                    <strong className="text-slate-900 dark:text-white">Local-First Architecture:</strong> Requests are proxied through your local Express server (`localhost:3001`) with built-in rate-limit pacing and caching so API keys are never exposed to third-party servers.
                  </div>
                </div>

                <button
                  onClick={() => onEnter('settings')}
                  className="h-9 px-4 rounded-lg bg-sky-500 text-white font-semibold text-xs inline-flex items-center space-x-1.5 hover:opacity-95 active:scale-[0.98] transition cursor-pointer"
                >
                  <span>Go to Settings</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {activeSection === 'shortcuts' && (
              <div className="p-5 sm:p-6 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Keyboard Shortcuts &amp; Controls
                </h2>
                <div className="rounded-lg border border-slate-200 dark:border-[#1e222d] overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-[#0d0f14] border-b border-slate-200 dark:border-[#1e222d] text-[0.625rem] font-semibold uppercase tracking-wider font-mono text-slate-500 dark:text-zinc-400">
                        <th className="py-2.5 px-3.5">Shortcut</th>
                        <th className="py-2.5 px-3.5">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#1a1d26] text-xs">
                      {SHORTCUTS.map((s) => (
                        <tr key={s.keys}>
                          <td className="py-2.5 px-3.5 font-mono font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                            {s.keys}
                          </td>
                          <td className="py-2.5 px-3.5 text-slate-600 dark:text-zinc-400">
                            {s.action}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeSection === 'methodology' && (
              <div className="p-5 sm:p-6 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Analytics &amp; Calculation Models
                </h2>
                <div className="space-y-3">
                  {[
                    {
                      title: 'Diversification Score (0–100)',
                      body: 'Evaluates holding count, single-position concentration risk, and sector spread across your equity and ETF allocations.'
                    },
                    {
                      title: 'FIFO Tax & Realized Gains',
                      body: 'Matches filled sell orders against your earliest buy lots (First-In, First-Out) to estimate realized cost basis and net P&L.'
                    },
                    {
                      title: 'Deposit-Only Rebalancing',
                      body: 'Allocates incoming cash strictly toward underweight positions so you can move toward target weights without triggering taxable sell events.'
                    },
                    {
                      title: 'Compound Growth Simulator',
                      body: 'Projects monthly compounding over 1–35 years using configurable capital growth, dividend yield, and optional DRIP reinvestment.'
                    }
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]"
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">{item.title}</div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">{item.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </WebsiteLayout>
  );
};
