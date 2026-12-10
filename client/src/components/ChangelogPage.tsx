import React from 'react';
import { ArrowRight } from 'lucide-react';
import { NavTab } from './Sidebar';
import { WebsiteLayout, WebsitePage } from './WebsiteLayout';

interface ChangelogPageProps {
  onNavigatePage: (page: WebsitePage) => void;
  onEnter: (initialTab?: NavTab) => void;
}

const RELEASES = [
  {
    version: 'v2.1.0',
    date: 'November 2026',
    tag: 'Latest',
    summary: 'Website front door, Docs & Changelog pages, and persistent navigation state.',
    changes: [
      'Added dedicated Landing Page with interactive workspace preview before entering Terminal.',
      'Added Documentation Guide and Changelog website pages with shared navigation.',
      'Persisted active website/terminal view across browser refreshes.',
      'Added one-click return to the Landing Page from the sidebar Terminal brand.'
    ]
  },
  {
    version: 'v2.0.0',
    date: 'November 2026',
    tag: 'Major',
    summary: 'Full Terminal workspace overhaul with Apple HIG design system and 13 analytical views.',
    changes: [
      'Added FIFO Tax & Realized Gains ledger, Watchlist & Price Alerts, and Cash Flow tracking.',
      'Added Macro & Stock News views with interactive ticker reel.',
      'Added Command Palette (⌘K), Privacy Mask, and customizable sidebar folder groups.',
      'Added CSV portfolio export and printable Executive PDF report.'
    ]
  },
  {
    version: 'v1.0.0',
    date: 'Initial Release',
    tag: 'Release',
    summary: 'Core portfolio dashboard, AutoInvest Pies tracker, rebalancer, and growth simulator.',
    changes: [
      'Live & Demo mode connection via local Express proxy with rate-limit protection.',
      'Portfolio Overview with KPI cards, performance chart, heatmap, and positions table.',
      'Smart Target Rebalancer with deposit-only mode and Compound Growth Simulator.'
    ]
  }
];

export const ChangelogPage: React.FC<ChangelogPageProps> = ({ onNavigatePage, onEnter }) => {
  return (
    <WebsiteLayout currentPage="changelog" onNavigatePage={onNavigatePage} onEnter={onEnter}>
      <div className="max-w-4xl mx-auto px-4 sm:px-8 py-10 sm:py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <div className="text-[0.6875rem] font-mono uppercase tracking-wider text-sky-600 dark:text-sky-400">
              Release Notes
            </div>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Changelog
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-zinc-400">
              Recent updates and milestones across the Terminal workspace.
            </p>
          </div>

          <button
            onClick={() => onEnter('overview')}
            className="h-9 px-4 rounded-lg bg-sky-500 text-white font-semibold text-xs inline-flex items-center space-x-1.5 hover:opacity-95 active:scale-[0.98] transition cursor-pointer shrink-0 self-start sm:self-auto"
          >
            <span>Open Terminal</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-5">
          {RELEASES.map((release) => (
            <article
              key={release.version}
              className="p-5 sm:p-6 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center space-x-2.5">
                  <span className="text-base font-bold font-mono text-slate-900 dark:text-white">
                    {release.version}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[0.625rem] font-mono font-semibold uppercase ${
                      release.tag === 'Latest'
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'bg-slate-100 dark:bg-[#141824] text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    {release.tag}
                  </span>
                </div>
                <span className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400">
                  {release.date}
                </span>
              </div>

              <p className="mt-2.5 text-xs sm:text-sm font-medium text-slate-800 dark:text-zinc-200">
                {release.summary}
              </p>

              <ul className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-zinc-400 list-disc list-inside">
                {release.changes.map((item) => (
                  <li key={item} className="leading-relaxed">
                    {item}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </WebsiteLayout>
  );
};
