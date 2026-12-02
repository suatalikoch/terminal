import React from 'react';
import { ArrowRight, Moon, Settings, Sun, Terminal as TerminalIcon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { NavTab } from './Sidebar';

export type WebsitePage = 'home' | 'docs' | 'changelog';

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

  const handleNavClick = (page: WebsitePage) => {
    onNavigatePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc] dark:bg-[#08090c] text-slate-900 dark:text-zinc-100">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 h-14 ios-safe-topbar px-4 sm:px-8 flex items-center justify-between bg-gradient-to-b from-[#f8fafc] from-0% via-white/65 via-45% to-white/28 to-100% dark:from-[#0e121b] dark:from-0% dark:via-[#0e121b]/65 dark:via-45% dark:to-[#0e121b]/28 dark:to-100% sm:bg-none sm:bg-white/80 sm:dark:bg-[#0b0c10]/80 backdrop-blur-[6px] backdrop-saturate-150 sm:backdrop-blur-md sm:backdrop-saturate-100 border-b border-slate-200/60 dark:border-white/[0.08] sm:border-slate-200/80 sm:dark:border-[#1e222d]">
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="flex items-center space-x-2.5 cursor-pointer hover:opacity-85 transition"
        >
          <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/25 text-sky-500 flex items-center justify-center">
            <TerminalIcon className="w-4 h-4" />
          </div>
          <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
            Terminal
          </span>
        </button>

        <nav className="hidden md:flex items-center space-x-1 bg-slate-100 dark:bg-[#141720] border border-slate-200 dark:border-[#242838] rounded-lg p-0.5 md:absolute md:left-1/2 md:-translate-x-1/2">
          {NAV_ITEMS.map((item) => {
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`px-3 py-1 rounded-md text-xs transition cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#202738] text-sky-700 dark:text-sky-400 font-semibold shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 font-medium'
                }`}
              >
                {item.label}
              </button>
            );
          })}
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

      {/* Mobile Sub-Nav */}
      <div className="md:hidden px-4 py-2 border-b border-slate-200/80 dark:border-[#1e222d] bg-white/60 dark:bg-[#0b0c10]/60 flex items-center justify-center space-x-1">
        {NAV_ITEMS.map((item) => {
          const active = currentPage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`px-3 py-1 rounded-md text-xs transition cursor-pointer ${
                active
                  ? 'bg-slate-100 dark:bg-[#202738] text-sky-700 dark:text-sky-400 font-semibold'
                  : 'text-slate-600 dark:text-zinc-400 font-medium'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 dark:border-[#1e222d] pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:py-6 px-4 sm:px-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-zinc-400">
          <div className="flex items-center space-x-2">
            <TerminalIcon className="w-3.5 h-3.5 text-sky-500" />
            <span className="font-semibold text-slate-700 dark:text-zinc-300">Terminal</span>
            <span>•</span>
            <span>Local-first portfolio analytics</span>
          </div>
          <div className="flex items-center space-x-4">
            <button onClick={() => handleNavClick('home')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Home
            </button>
            <button onClick={() => handleNavClick('docs')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Docs
            </button>
            <button onClick={() => handleNavClick('changelog')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Changelog
            </button>
            <button onClick={() => onEnter('overview')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Open Terminal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
