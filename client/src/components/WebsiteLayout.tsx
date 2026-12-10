import React from 'react';
import { ArrowRight, Moon, Settings, Sun, Terminal as TerminalIcon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { NavTab } from './Sidebar';
import { LiquidGlassLayer } from './LiquidGlass';
import { SegmentedControl } from './SegmentedControl';
import { MorphIcon } from './AppleMotion';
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
  const { resolvedTheme, toggleTheme } = useTheme();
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
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 h-14 ios-safe-topbar px-4 sm:px-8 flex items-center justify-between bg-transparent border-b border-slate-200/40 dark:border-white/[0.08] overflow-hidden">
        <LiquidGlassLayer variant="bar" />
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="relative z-10 flex items-center space-x-2.5 cursor-pointer hover:opacity-85 transition"
        >
          <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/25 text-sky-500 flex items-center justify-center">
            <TerminalIcon className="w-4 h-4" />
          </div>
          <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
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

        <div className="relative z-10 flex items-center space-x-2">
          <button
            onClick={toggleTheme}
            title={resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="h-8 w-8 rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-600 dark:text-zinc-300 flex items-center justify-center cursor-pointer"
          >
            <MorphIcon
              active={resolvedTheme === 'dark'}
              activeIcon={<Sun className="w-3.5 h-3.5 text-amber-400" />}
              inactiveIcon={<Moon className="w-3.5 h-3.5" />}
              className="w-3.5 h-3.5"
            />
          </button>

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
            className="h-8 px-3.5 rounded-lg bg-sky-500 text-white font-semibold text-xs inline-flex items-center space-x-1.5 hover:opacity-95 cursor-pointer"
          >
            <span>Open Terminal</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Mobile Sub-Nav */}
      <div className="md:hidden px-4 py-2 border-b border-slate-200/80 dark:border-[#1e222d] bg-white/60 dark:bg-[#0b0c10]/60 flex items-center justify-center">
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
