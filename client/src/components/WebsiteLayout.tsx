import React from 'react';
import { ArrowRight, Settings, Terminal as TerminalIcon } from 'lucide-react';
import { NavTab } from './Sidebar';
import { LiquidGlassLayer } from './LiquidGlass';
import { SegmentedControl } from './SegmentedControl';
import { useConsent } from '../context/ConsentContext';

export type WebsitePage = 'home' | 'docs' | 'changelog' | 'privacy' | 'terms' | 'cookies' | 'refunds';

interface WebsiteLayoutProps {
  currentPage: WebsitePage;
  onNavigatePage: (page: WebsitePage) => void;
  onEnter: (initialTab?: NavTab) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: WebsitePage; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'docs', label: 'Docs' },
  { id: 'changelog', label: 'Changelog' }
];

export const WebsiteLayout: React.FC<WebsiteLayoutProps> = ({
  currentPage,
  onNavigatePage,
  onEnter,
  children
}) => {
  const { openPreferences } = useConsent();
  const activeNavTab: 'home' | 'docs' | 'changelog' =
    currentPage === 'docs' || currentPage === 'changelog' ? currentPage : 'home';

  const handleNavClick = (page: WebsitePage) => {
    onNavigatePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[#f8fafc] dark:bg-[#08090c] text-slate-900 dark:text-zinc-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:px-3 focus:py-2 focus:rounded-lg focus:bg-sky-600 focus:text-white focus:text-xs focus:font-semibold"
      >
        Skip to main content
      </a>
      {/* Top Navigation: Floating Liquid Glass pills on mobile, clean solid bar on desktop */}
      <header className="sticky top-0 z-40 ios-safe-topbar md:h-14 px-3 sm:px-8 flex items-center justify-between gap-2 bg-transparent md:bg-white/90 md:dark:bg-[#0b0c10]/90 md:backdrop-blur-md md:border-b md:border-slate-200/80 md:dark:border-[#1e222d] pointer-events-none md:pointer-events-auto">
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="pointer-events-auto relative h-12 px-4 md:h-auto md:px-0 rounded-full md:rounded-none shadow-[0_12px_32px_-8px_rgba(0,0,0,0.34)] md:shadow-none flex items-center space-x-2.5 cursor-pointer hover:opacity-85 transition overflow-hidden"
        >
          <span className="md:hidden">
            <LiquidGlassLayer variant="dock" className="rounded-full" />
          </span>
          <div className="relative z-10 w-6 h-6 md:w-8 md:h-8 rounded-lg bg-sky-500/15 border border-sky-500/25 text-sky-500 flex items-center justify-center">
            <TerminalIcon className="w-3.5 h-3.5 md:w-4 md:h-4" />
          </div>
          <span className="relative z-10 text-sm font-bold tracking-tight text-slate-900 dark:text-white">
            Terminal
          </span>
        </button>

        <div className="hidden md:block md:absolute md:left-1/2 md:-translate-x-1/2 z-10">
          <SegmentedControl
            value={activeNavTab}
            onChange={handleNavClick}
            options={NAV_ITEMS}
          />
        </div>

        <div className="pointer-events-auto relative z-10 flex items-center space-x-2">
          <button
            onClick={() => onEnter('settings')}
            className="hidden sm:inline-flex h-8 px-3 rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white text-xs font-medium items-center space-x-1.5 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>

          <button
            onClick={() => onEnter('overview')}
            data-magnetic="true"
            className="relative h-12 md:h-8 px-4 md:px-3.5 rounded-full md:rounded-lg bg-transparent md:bg-sky-500 text-white font-semibold text-xs inline-flex items-center space-x-1.5 shadow-[0_12px_32px_-8px_rgba(14,165,233,0.55)] md:shadow-none hover:opacity-95 active:scale-[0.95] transition cursor-pointer overflow-hidden"
          >
            <span className="md:hidden">
              <LiquidGlassLayer
                variant="pill"
                optics={{
                  tintDark: 'rgba(14, 165, 233, 0.72)',
                  tintLight: 'rgba(14, 165, 233, 0.82)',
                  specular: 1.15
                }}
                className="rounded-full"
              />
            </span>
            <span className="relative z-10 inline-flex items-center space-x-1.5">
              <span>Open Terminal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>
      </header>

      {/* Mobile Sub-Nav (Floating Glass SegmentedControl without blocky border bar) */}
      <div className="md:hidden px-3 pt-1 pb-2 flex items-center justify-center">
        <SegmentedControl
          size="xs"
          value={activeNavTab}
          onChange={handleNavClick}
          options={NAV_ITEMS}
        />
      </div>

      <main id="main-content" className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 dark:border-[#1e222d] pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:py-6 px-4 sm:px-8">
        <div className="max-w-6xl mx-auto space-y-4 text-[0.6875rem] text-slate-500 dark:text-zinc-400">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative z-10 flex items-center space-x-2">
              <TerminalIcon className="w-3.5 h-3.5 text-sky-500" aria-hidden="true" />
              <span className="font-semibold text-slate-700 dark:text-zinc-300">Terminal</span>
              <span>•</span>
              <span>Local-first portfolio analytics</span>
            </div>
            <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
              <button type="button" onClick={() => handleNavClick('home')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
                Home
              </button>
              <button type="button" onClick={() => handleNavClick('docs')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
                Docs
              </button>
              <button type="button" onClick={() => handleNavClick('changelog')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
                Changelog
              </button>
              <button type="button" onClick={() => handleNavClick('privacy')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
                Privacy Policy
              </button>
              <button type="button" onClick={() => handleNavClick('terms')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
                Terms
              </button>
              <button type="button" onClick={() => handleNavClick('cookies')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
                Cookies
              </button>
              <button type="button" onClick={() => handleNavClick('refunds')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
                Refunds
              </button>
              <button type="button" onClick={openPreferences} className="hover:text-slate-900 dark:hover:text-white underline cursor-pointer">
                Cookie Settings
              </button>
            </nav>
          </div>
          <p className="text-[0.625rem] text-center sm:text-left text-slate-500 dark:text-zinc-500 leading-relaxed border-t border-slate-200/60 dark:border-[#1e222d]/80 pt-3">
            For informational and personal analytics purposes only — not financial, investment, brokerage, or tax advice.
            Independent software; not affiliated with or endorsed by Trading 212 or any listed issuer.
            Operated by [Legal Entity / Operator Name] • [legal@yourdomain.com].
          </p>
        </div>
      </footer>
    </div>
  );
};
