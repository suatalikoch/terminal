import React, { useEffect, useState, useCallback, useRef, Suspense, lazy } from 'react';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { hapticTap } from './utils/haptics';
import { RefreshCw, AlertCircle, Lock, Search, Eye, Sun, FileText, Download } from 'lucide-react';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { PrivacyProvider, usePrivacy } from './context/PrivacyContext';
import { ContextMenuProvider, useContextMenu } from './context/ContextMenuContext';
import { Sidebar, MobileBottomNav, NavTab, TerminalWorkspace } from './components/Sidebar';
import type { FinanceTab, CryptoTab, RealEstateTab } from './utils/workspaceStats';
import { TopBar } from './components/TopBar';
import { CommandPalette } from './components/CommandPalette';
import { LandingPage } from './components/LandingPage';
import { DocsPage } from './components/DocsPage';
import { ChangelogPage } from './components/ChangelogPage';
import { WebsitePage } from './components/WebsiteLayout';
import { MetricsCards } from './components/MetricsCards';
import { PerformanceChart } from './components/PerformanceChart';
import { PortfolioHeatmap } from './components/PortfolioHeatmap';
import { AllocationCharts } from './components/AllocationCharts';
import { PositionsTable } from './components/PositionsTable';
import { NewsTickerReel } from './components/NewsTickerReel';
import { ApiService } from './services/api';
import { PortfolioSummary } from './types';
import { exportPositionsCsv, printExecutiveReport } from './utils/exportUtils';

const loadPiesView = () => import('./components/PiesView');
const loadDividendsView = () => import('./components/DividendsView');
const loadOrdersView = () => import('./components/OrdersView');
const loadStockDetailView = () => import('./components/StockDetailView');
const loadMacroNewsView = () => import('./components/MacroNewsView');
const loadAnalyticsView = () => import('./components/AnalyticsView');
const loadWatchlistView = () => import('./components/WatchlistView');
const loadSettingsView = () => import('./components/SettingsView');

const PiesView = lazy(() => loadPiesView().then((m) => ({ default: m.PiesView })));
const DividendsView = lazy(() => loadDividendsView().then((m) => ({ default: m.DividendsView })));
const OrdersView = lazy(() => loadOrdersView().then((m) => ({ default: m.OrdersView })));
const RebalancerView = lazy(() => import('./components/RebalancerView').then((m) => ({ default: m.RebalancerView })));
const SimulatorView = lazy(() => import('./components/SimulatorView').then((m) => ({ default: m.SimulatorView })));
const SettingsView = lazy(() => loadSettingsView().then((m) => ({ default: m.SettingsView })));
const StockDetailView = lazy(() => loadStockDetailView().then((m) => ({ default: m.StockDetailView })));
const StockNewsView = lazy(() => import('./components/StockNewsView').then((m) => ({ default: m.StockNewsView })));
const MacroNewsView = lazy(() => loadMacroNewsView().then((m) => ({ default: m.MacroNewsView })));
const CashFlowView = lazy(() => import('./components/CashFlowView').then((m) => ({ default: m.CashFlowView })));
const AnalyticsView = lazy(() => loadAnalyticsView().then((m) => ({ default: m.AnalyticsView })));
const TaxView = lazy(() => import('./components/TaxView').then((m) => ({ default: m.TaxView })));
const WatchlistView = lazy(() => loadWatchlistView().then((m) => ({ default: m.WatchlistView })));
const CalendarView = lazy(() => import('./components/CalendarView').then((m) => ({ default: m.CalendarView })));
const GoalsView = lazy(() => import('./components/GoalsView').then((m) => ({ default: m.GoalsView })));
const FinancesView = lazy(() => import('./components/FinancesView').then((m) => ({ default: m.FinancesView })));
const CryptoView = lazy(() => import('./components/CryptoView').then((m) => ({ default: m.CryptoView })));
const RealEstateView = lazy(() => import('./components/RealEstateView').then((m) => ({ default: m.RealEstateView })));

const VALID_TABS: NavTab[] = ['overview', 'analytics', 'pies', 'watchlist', 'dividends', 'cashflow', 'orders', 'tax', 'calendar', 'goals', 'news', 'macro', 'rebalancer', 'simulator', 'fin_overview', 'fin_transactions', 'fin_household', 'fin_savings', 'fin_debt', 'crypto_overview', 'crypto_holdings', 'crypto_staking', 're_overview', 're_properties', 're_cashflow', 'settings'];

function TerminalApp() {
  const [workspace, setWorkspace] = useState<TerminalWorkspace>(() => {
    const saved = localStorage.getItem('p212_workspace');
    return saved === 'finances' || saved === 'crypto' || saved === 'realestate' ? saved : 'investing';
  });
  const [financeTick, setFinanceTick] = useState(0);
  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    const saved = localStorage.getItem('p212_active_tab') as NavTab | null;
    return saved && VALID_TABS.includes(saved) ? saved : 'overview';
  });
  const [summary, setSummary] = useState<PortfolioSummary | null>(() => ApiService.getCachedPortfolio());
  const [loading, setLoading] = useState<boolean>(() => !ApiService.getCachedPortfolio());
  const [error, setError] = useState('');
  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [websitePage, setWebsitePage] = useState<WebsitePage | null>(() => {
    const saved = localStorage.getItem('terminal_website_page');
    if (saved === 'app') return null;
    if (saved === 'home' || saved === 'docs' || saved === 'changelog') return saved;
    const legacy = localStorage.getItem('terminal_show_landing');
    if (legacy === 'false') return null;
    return 'home';
  });
  const [exited, setExited] = useState(false);
  const [selectedStockStack, setSelectedStockStack] = useState<Array<{ ticker: string; fromLabel: string; pieName?: string }>>([]);
  const [selectedPieId, setSelectedPieId] = useState<string | number | null>(null);
  const historyInitRef = useRef(false);
  const isPoppingRef = useRef(false);
  const lastNavKeyRef = useRef('');
  const lastScrollYRef = useRef(0);
  const pendingScrollRestoreRef = useRef<number | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [pullRefreshing, setPullRefreshing] = useState(false);
  const pullStartRef = useRef<{ x: number; y: number } | null>(null);
  const pullDistRef = useRef(0);
  const [swipeBackX, setSwipeBackX] = useState(0);
  const swipeBackStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipeBackXRef = useRef(0);
  const scrollPositionsRef = useRef<Record<string, number>>({});
  const { toggleTheme, resolvedTheme } = useTheme();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let backHandle: PluginListenerHandle | null = null;
    let cancelled = false;
    CapApp.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack) {
        window.history.back();
      } else {
        void CapApp.exitApp();
      }
    })
      .then((handle) => {
        if (cancelled) {
          void handle.remove();
        } else {
          backHandle = handle;
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (backHandle) void backHandle.remove();
    };
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    void StatusBar.show().catch(() => {});
    void StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
    void StatusBar.setStyle({
      style: resolvedTheme === 'dark' ? Style.Dark : Style.Light,
    }).catch(() => {});
  }, [resolvedTheme]);
  const { togglePrivacyMode, isPrivacyMode } = usePrivacy();
  const { openContextMenu } = useContextMenu();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const loadPortfolio = useCallback(async (forceRefresh = false, silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const data = await ApiService.getPortfolio(forceRefresh);
      setSummary(data);
      if (silent) setError('');
    } catch (err: any) {
      if (!silent) setError(err.message || 'Failed to load portfolio');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const hasCached = Boolean(ApiService.getCachedPortfolio());
    loadPortfolio(false, hasCached);
  }, [loadPortfolio]);

  // Preload primary lazy view chunks during browser idle time for instant tab switches
  useEffect(() => {
    if (websitePage !== null || exited || loading) return;
    const preload = () => {
      void Promise.allSettled([
        loadAnalyticsView(),
        loadPiesView(),
        loadMacroNewsView(),
        loadStockDetailView(),
        loadDividendsView(),
        loadOrdersView(),
        loadWatchlistView(),
        loadSettingsView()
      ]);
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(preload, { timeout: 2500 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(preload, 1200);
    return () => window.clearTimeout(timer);
  }, [websitePage, exited, loading]);

  useEffect(() => {
    if (websitePage !== null || exited) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadPortfolio(false, true);
      }
    }, 10_000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadPortfolio(false, true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [websitePage, exited, loadPortfolio]);

  useEffect(() => {
    localStorage.setItem('p212_active_tab', activeTab);
  }, [activeTab]);

  useEffect(() => {
    localStorage.setItem('p212_workspace', workspace);
  }, [workspace]);

  // Custom pull-to-refresh for iOS Safari / iOS PWA (Android Chrome uses native pull-to-refresh)
  useEffect(() => {
    if (websitePage !== null || exited || typeof window === 'undefined' || typeof navigator === 'undefined') return;
    const isIos =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!isIos) return;

    const PULL_THRESHOLD = 56;
    const MAX_PULL = 84;

    const onTouchStart = (e: TouchEvent) => {
      if (mobileMenuOpen || commandOpen || pullRefreshing) return;
      if (window.scrollY > 0 || e.touches.length !== 1) return;
      pullStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!pullStartRef.current || e.touches.length !== 1) return;
      if (window.scrollY > 0) {
        pullStartRef.current = null;
        if (pullDistRef.current !== 0) {
          pullDistRef.current = 0;
          setPullDistance(0);
        }
        return;
      }
      const dx = e.touches[0].clientX - pullStartRef.current.x;
      const dy = e.touches[0].clientY - pullStartRef.current.y;
      if (dy <= 0 || Math.abs(dx) > dy) {
        if (pullDistRef.current === 0) pullStartRef.current = null;
        return;
      }
      const next = Math.min(MAX_PULL, dy * 0.45);
      pullDistRef.current = next;
      setPullDistance(next);
      if (next > 8 && e.cancelable) {
        e.preventDefault();
      }
    };

    const onTouchEnd = () => {
      if (!pullStartRef.current) return;
      pullStartRef.current = null;
      const dist = pullDistRef.current;
      if (dist >= PULL_THRESHOLD && !pullRefreshing) {
        setPullRefreshing(true);
        pullDistRef.current = 44;
        setPullDistance(44);
        loadPortfolio(true, true).finally(() => {
          setPullRefreshing(false);
          pullDistRef.current = 0;
          setPullDistance(0);
        });
      } else {
        pullDistRef.current = 0;
        setPullDistance(0);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [websitePage, exited, mobileMenuOpen, commandOpen, pullRefreshing, loadPortfolio]);

  // In-app left-edge swipe-back gesture with visual feedback
  useEffect(() => {
    if (websitePage !== null || exited) return;
    const EDGE_PX = 28;
    const THRESHOLD_PX = 72;

    const onTouchStart = (e: TouchEvent) => {
      if (mobileMenuOpen || commandOpen || e.touches.length !== 1) return;
      const t = e.touches[0];
      if (t.clientX <= EDGE_PX) {
        swipeBackStartRef.current = { x: t.clientX, y: t.clientY };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!swipeBackStartRef.current || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - swipeBackStartRef.current.x;
      const dy = t.clientY - swipeBackStartRef.current.y;
      if (dx <= 0 || Math.abs(dy) > dx * 0.8) {
        if (swipeBackXRef.current === 0) swipeBackStartRef.current = null;
        return;
      }
      const next = Math.min(140, dx * 0.65);
      swipeBackXRef.current = next;
      setSwipeBackX(next);
    };

    const finishSwipe = (shouldTrigger: boolean) => {
      const dist = swipeBackXRef.current;
      swipeBackStartRef.current = null;
      swipeBackXRef.current = 0;
      setSwipeBackX(0);
      if (shouldTrigger && dist >= THRESHOLD_PX) {
        hapticTap();
        window.history.back();
      }
    };

    const onTouchEnd = () => finishSwipe(true);
    const onTouchCancel = () => finishSwipe(false);

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchCancel, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchCancel);
    };
  }, [websitePage, exited, mobileMenuOpen, commandOpen]);

  // Sync in-app navigation with browser history so mobile swipe-back navigates inside the app
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    let rafId = 0;
    const onScroll = () => {
      if (isPoppingRef.current || pendingScrollRestoreRef.current !== null) return;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        lastScrollYRef.current = window.scrollY;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    if (websitePage !== null || exited) return;

    const snapshot = {
      __terminalNav: true as const,
      workspace,
      activeTab,
      selectedStockStack,
      selectedPieId,
      mobileMenuOpen,
      commandOpen
    };
    const key = JSON.stringify(snapshot);

    if (!historyInitRef.current) {
      historyInitRef.current = true;
      lastNavKeyRef.current = key;
      window.history.replaceState({ ...snapshot, scrollY: window.scrollY }, '');
      return;
    }

    if (isPoppingRef.current) {
      isPoppingRef.current = false;
      lastNavKeyRef.current = key;
      const targetY = pendingScrollRestoreRef.current;
      pendingScrollRestoreRef.current = null;
      if (targetY !== null) {
        const restore = () => {
          window.scrollTo(0, targetY);
          lastScrollYRef.current = targetY;
        };
        requestAnimationFrame(() => {
          requestAnimationFrame(restore);
        });
        window.setTimeout(() => {
          if (Math.abs(window.scrollY - targetY) > 8) {
            restore();
          }
        }, 90);
      }
      return;
    }

    if (key !== lastNavKeyRef.current) {
      // Save the pre-navigation scroll position on the outgoing history entry
      if (window.history.state?.__terminalNav) {
        window.history.replaceState({ ...window.history.state, scrollY: lastScrollYRef.current }, '');
      }
      lastNavKeyRef.current = key;
      window.history.pushState({ ...snapshot, scrollY: 0 }, '');
      // Scroll to top when opening a stock/pie detail or switching tabs (unless only drawer/command toggled)
      if (!mobileMenuOpen && !commandOpen) {
        lastScrollYRef.current = 0;
        window.scrollTo(0, 0);
      }
    }
  }, [websitePage, exited, workspace, activeTab, selectedStockStack, selectedPieId, mobileMenuOpen, commandOpen]);

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      const state = e.state;
      if (!state || !state.__terminalNav) return;
      isPoppingRef.current = true;
      pendingScrollRestoreRef.current = typeof state.scrollY === 'number' ? state.scrollY : 0;
      setWorkspace(state.workspace ?? 'investing');
      setActiveTab(state.activeTab ?? 'overview');
      setSelectedStockStack(Array.isArray(state.selectedStockStack) ? state.selectedStockStack : []);
      setSelectedPieId(state.selectedPieId ?? null);
      setMobileMenuOpen(Boolean(state.mobileMenuOpen));
      setCommandOpen(Boolean(state.commandOpen));
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleFinancesChanged = useCallback(() => {
    setFinanceTick((t) => t + 1);
  }, []);

  const handleSelectOverviewStock = useCallback((ticker: string) => {
    setSelectedStockStack([{ ticker, fromLabel: 'Portfolio Overview' }]);
  }, []);

  const handleSwitchWorkspace = (ws: TerminalWorkspace) => {
    setSelectedStockStack([]);
    setSelectedPieId(null);
    setWorkspace(ws);
    if (ws === 'finances' && !activeTab.startsWith('fin_') && activeTab !== 'settings') {
      setActiveTab('fin_overview');
    } else if (ws === 'crypto' && !activeTab.startsWith('crypto_') && activeTab !== 'settings') {
      setActiveTab('crypto_overview');
    } else if (ws === 'realestate' && !activeTab.startsWith('re_') && activeTab !== 'settings') {
      setActiveTab('re_overview');
    } else if (ws === 'investing' && (activeTab.startsWith('fin_') || activeTab.startsWith('crypto_') || activeTab.startsWith('re_'))) {
      setActiveTab('overview');
    }
  };

  useEffect(() => {
    localStorage.setItem('terminal_website_page', websitePage === null ? 'app' : websitePage);
  }, [websitePage]);

  const enterTerminal = (initialTab?: NavTab) => {
    if (initialTab) {
      setSelectedStockStack([]);
      setSelectedPieId(null);
      setActiveTab(initialTab);
    }
    setWebsitePage(null);
  };

  const handleResumeSession = useCallback(async () => {
    if (!Capacitor.isNativePlatform()) {
      setExited(false);
      return;
    }
    try {
      const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth');
      const info = await BiometricAuth.checkBiometry();
      if (!info.isAvailable && !info.deviceIsSecure) {
        setExited(false);
        return;
      }
      await BiometricAuth.authenticate({
        reason: 'Unlock Terminal',
        cancelTitle: 'Cancel',
        allowDeviceCredential: true,
      });
      setExited(false);
    } catch {
      // User cancelled or authentication failed; stay locked
    }
  }, []);

  useEffect(() => {
    if (exited && Capacitor.isNativePlatform()) {
      void handleResumeSession();
    }
  }, [exited, handleResumeSession]);

  const currentViewKey = selectedStockStack.length > 0
    ? `stock:${selectedStockStack[selectedStockStack.length - 1].ticker}`
    : activeTab;

  useEffect(() => {
    if (websitePage !== null || exited) return;
    const savedY = scrollPositionsRef.current[currentViewKey] ?? 0;
    const raf = requestAnimationFrame(() => {
      window.scrollTo({ top: savedY, behavior: 'instant' as ScrollBehavior });
    });
    return () => cancelAnimationFrame(raf);
  }, [currentViewKey, websitePage, exited]);

  if (websitePage === 'home') {
    return <LandingPage onNavigatePage={setWebsitePage} onEnter={enterTerminal} />;
  }

  if (websitePage === 'docs') {
    return <DocsPage onNavigatePage={setWebsitePage} onEnter={enterTerminal} />;
  }

  if (websitePage === 'changelog') {
    return <ChangelogPage onNavigatePage={setWebsitePage} onEnter={enterTerminal} />;
  }

  if (exited) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8fafc] dark:bg-[#08090c] p-4">
        <div className="p-6 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs text-center space-y-4 max-w-sm w-full">
          <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-500 flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Session Locked</h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
              You exited Terminal.
            </p>
          </div>
          <div className="space-y-2">
            <button
              onClick={() => void handleResumeSession()}
              className="w-full py-2 rounded-lg bg-sky-500 text-white font-semibold text-xs hover:opacity-95 active:scale-[0.98] transition cursor-pointer"
            >
              {Capacitor.isNativePlatform() ? 'Unlock with Biometrics' : 'Resume Session'}
            </button>
            <button
              onClick={() => {
                setExited(false);
                setWebsitePage('home');
              }}
              className="w-full py-2 rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300 font-medium text-xs active:scale-[0.98] transition cursor-pointer"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSelectTab = (tab: NavTab) => {
    if (tab === activeTab && selectedStockStack.length === 0 && selectedPieId === null) {
      scrollPositionsRef.current[tab] = 0;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    scrollPositionsRef.current[currentViewKey] = window.scrollY;
    setSelectedStockStack([]);
    setSelectedPieId(null);
    setActiveTab(tab);
  };

  const currentStock = selectedStockStack.length > 0 ? selectedStockStack[selectedStockStack.length - 1] : null;

  return (
    <div
      onContextMenu={(e) =>
        openContextMenu(e, 'Terminal Page', [
          { id: 'refresh', label: 'Refresh Portfolio', icon: <RefreshCw className="w-3.5 h-3.5" />, onClick: () => loadPortfolio(true) },
          { id: 'cmd', label: 'Command Palette', icon: <Search className="w-3.5 h-3.5" />, shortcut: '⌘K', onClick: () => setCommandOpen(true) },
          { type: 'separator' },
          { id: 'privacy', label: isPrivacyMode ? 'Disable Privacy Mask' : 'Enable Privacy Mask', icon: <Eye className="w-3.5 h-3.5" />, checked: isPrivacyMode, onClick: togglePrivacyMode },
          { id: 'theme', label: resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode', icon: <Sun className="w-3.5 h-3.5" />, onClick: toggleTheme },
          { type: 'separator' },
          { id: 'report', label: 'Print / PDF Report', icon: <FileText className="w-3.5 h-3.5" />, disabled: !summary, onClick: () => summary && printExecutiveReport(summary) },
          { id: 'export', label: 'Export Portfolio CSV', icon: <Download className="w-3.5 h-3.5" />, disabled: !summary, onClick: () => summary && exportPositionsCsv(summary.positions, summary.currency) }
        ])
      }
      className="min-h-screen flex overflow-x-clip bg-[#f8fafc] dark:bg-[#08090c] text-slate-900 dark:text-zinc-100"
      style={
        swipeBackX > 0
          ? { transform: `translateX(${swipeBackX * 0.22}px)`, transition: 'none' }
          : undefined
      }
    >
      {swipeBackX > 6 && (
        <div
          className="fixed left-2 top-1/2 -translate-y-1/2 z-50 pointer-events-none flex items-center justify-center w-9 h-9 rounded-full bg-slate-900/80 dark:bg-white/90 text-white dark:text-slate-900 shadow-lg backdrop-blur-md"
          style={{
            opacity: Math.min(1, swipeBackX / 72),
            transform: `translate(${Math.min(16, swipeBackX * 0.18)}px, -50%) scale(${0.75 + Math.min(0.25, (swipeBackX / 72) * 0.25)})`,
          }}
        >
          <span className="text-sm font-bold leading-none">←</span>
        </div>
      )}
      <Sidebar
        workspace={workspace}
        onSwitchWorkspace={handleSwitchWorkspace}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        summary={summary}
        onExit={() => setExited(true)}
        onGoHome={() => setWebsitePage('home')}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          workspace={workspace}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          freeCash={summary?.freeCash}
          currency={summary?.currency}
          portfolioYield={summary?.portfolioDividendYield}
          hasData={Boolean(summary)}
          onOpenCommand={() => setCommandOpen(true)}
          onPrintReport={() => summary && printExecutiveReport(summary)}
          onExportCsv={() => summary && exportPositionsCsv(summary.positions, summary.currency)}
        />

        <main className="flex-1 p-3 sm:p-6 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-6 w-full space-y-4 sm:space-y-5">
          {(pullDistance > 0 || pullRefreshing) && (
            <div
              style={{ height: `${pullDistance}px` }}
              className="flex items-center justify-center overflow-hidden transition-[height] duration-150 ease-out"
            >
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/90 dark:bg-[#141720]/90 border border-slate-200 dark:border-[#242838] shadow-sm text-[11px] font-mono text-slate-600 dark:text-zinc-300">
                <RefreshCw
                  className={`w-3.5 h-3.5 text-sky-500 ${pullRefreshing ? 'animate-spin' : ''}`}
                  style={!pullRefreshing ? { transform: `rotate(${Math.min(180, pullDistance * 3)}deg)` } : undefined}
                />
                <span>
                  {pullRefreshing
                    ? 'Refreshing...'
                    : pullDistance >= 56
                      ? 'Release to refresh'
                      : 'Pull to refresh'}
                </span>
              </div>
            </div>
          )}
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-400 text-xs flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              {activeTab !== 'settings' && (
                <button
                  type="button"
                  onClick={() => handleSelectTab('settings')}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold text-[11px] hover:opacity-95 active:scale-[0.98] transition cursor-pointer shrink-0"
                >
                  Server Settings
                </button>
              )}
            </div>
          )}

          {activeTab === 'settings' ? (
            <Suspense
              fallback={
                <div className="h-72 flex items-center justify-center space-x-2 text-xs font-mono text-slate-500 dark:text-zinc-400">
                  <RefreshCw className="w-4 h-4 animate-spin text-sky-500" />
                  <span>Loading settings...</span>
                </div>
              }
            >
              <div key="settings" className="animate-apple-view">
                <SettingsView onCacheCleared={() => loadPortfolio(true)} />
              </div>
            </Suspense>
          ) : loading || !summary ? (
            <div className="space-y-4 animate-pulse">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] space-y-2.5">
                    <div className="h-3 w-24 rounded bg-slate-200 dark:bg-[#1e222d]" />
                    <div className="h-7 w-32 rounded bg-slate-200 dark:bg-[#1e222d]" />
                    <div className="h-3 w-20 rounded bg-slate-100 dark:bg-[#161a24]" />
                  </div>
                ))}
              </div>
              <div className="p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] space-y-4">
                <div className="flex items-center justify-between">
                  <div className="h-4 w-56 rounded bg-slate-200 dark:bg-[#1e222d]" />
                  <div className="h-7 w-48 rounded-lg bg-slate-100 dark:bg-[#161a24]" />
                </div>
                <div className="h-56 rounded-lg bg-slate-100/80 dark:bg-[#141720]" />
              </div>
              <div className="p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] space-y-3">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-10 rounded-lg bg-slate-100/70 dark:bg-[#141720]" />
                ))}
              </div>
            </div>
          ) : (
            <Suspense
              fallback={
                <div className="space-y-4 animate-pulse">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] space-y-2">
                        <div className="h-3 w-20 rounded bg-slate-200 dark:bg-[#1e222d]" />
                        <div className="h-6 w-28 rounded bg-slate-200 dark:bg-[#1e222d]" />
                      </div>
                    ))}
                  </div>
                  <div className="h-64 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]" />
                </div>
              }
            >
              <div key={currentStock ? `stock:${currentStock.ticker}` : activeTab} className="animate-apple-view">
              {currentStock ? (
                <StockDetailView
                  ticker={currentStock.ticker}
                  currency={summary.currency}
                  breadcrumbItems={[
                    ...(currentStock.pieName
                      ? [
                          { label: 'AutoInvest Pies', onClick: () => setSelectedStockStack([]) },
                          { label: currentStock.pieName, onClick: () => setSelectedStockStack([]) }
                        ]
                      : [{ label: currentStock.fromLabel, onClick: () => setSelectedStockStack([]) }]),
                    ...selectedStockStack.map((item, idx) =>
                      idx < selectedStockStack.length - 1
                        ? { label: item.ticker, onClick: () => setSelectedStockStack((prev) => prev.slice(0, idx + 1)) }
                        : { label: item.ticker }
                    )
                  ]}
                  onBack={() => setSelectedStockStack((prev) => prev.slice(0, -1))}
                  onSelectStock={(nextTicker) =>
                    setSelectedStockStack((prev) => [
                      ...prev,
                      { ticker: nextTicker, fromLabel: currentStock.fromLabel, pieName: currentStock.pieName }
                    ])
                  }
                  onSelectPie={(pieId) => {
                    setSelectedStockStack([]);
                    setSelectedPieId(pieId);
                    setActiveTab('pies');
                  }}
                />
              ) : (
                <>
                  {activeTab === 'overview' && (
                    <div className="space-y-5">
                      <NewsTickerReel onSelectStock={handleSelectOverviewStock} />
                      <MetricsCards
                        summary={summary}
                        onSelectStock={handleSelectOverviewStock}
                      />
                      <PerformanceChart summary={summary} />
                      <PortfolioHeatmap
                        positions={summary.positions}
                        currency={summary.currency}
                        onSelectStock={handleSelectOverviewStock}
                      />
                      <AllocationCharts summary={summary} />
                      <PositionsTable
                        positions={summary.positions}
                        currency={summary.currency}
                        onSelectStock={handleSelectOverviewStock}
                      />
                    </div>
                  )}

                  {activeTab === 'analytics' && (
                    <AnalyticsView
                      summary={summary}
                      onSelectStock={(ticker) => setSelectedStockStack([{ ticker, fromLabel: 'Risk & Analytics' }])}
                    />
                  )}
                  {activeTab === 'pies' && (
                    <PiesView
                      pies={summary.pies}
                      currency={summary.currency}
                      initialPieId={selectedPieId}
                      onSelectPie={setSelectedPieId}
                      onSelectStock={(ticker, pieName) =>
                        setSelectedStockStack([{ ticker, fromLabel: 'AutoInvest Pies', pieName }])
                      }
                    />
                  )}
                  {activeTab === 'dividends' && (
                    <DividendsView
                      currency={summary.currency}
                      onSelectStock={(ticker) => setSelectedStockStack([{ ticker, fromLabel: 'Dividends & Passive Income' }])}
                    />
                  )}
                  {activeTab === 'cashflow' && <CashFlowView currency={summary.currency} />}
                  {activeTab === 'watchlist' && (
                    <WatchlistView
                      currency={summary.currency}
                      onSelectStock={(ticker) => setSelectedStockStack([{ ticker, fromLabel: 'Watchlist & Alerts' }])}
                    />
                  )}
                  {activeTab === 'tax' && (
                    <TaxView
                      currency={summary.currency}
                      onSelectStock={(ticker) => setSelectedStockStack([{ ticker, fromLabel: 'Tax & Realized P&L' }])}
                    />
                  )}
                  {activeTab === 'orders' && (
                    <OrdersView
                      currency={summary.currency}
                      onSelectStock={(ticker) => setSelectedStockStack([{ ticker, fromLabel: 'Order History Ledger' }])}
                    />
                  )}
                  {activeTab === 'news' && (
                    <StockNewsView
                      onSelectStock={(ticker) => setSelectedStockStack([{ ticker, fromLabel: 'Portfolio Stock News' }])}
                    />
                  )}
                  {activeTab === 'macro' && <MacroNewsView />}
                  {activeTab === 'calendar' && (
                    <CalendarView
                      currency={summary.currency}
                      onSelectStock={(ticker) => setSelectedStockStack([{ ticker, fromLabel: 'Events Calendar' }])}
                    />
                  )}
                  {activeTab === 'goals' && <GoalsView summary={summary} />}
                  {activeTab === 'rebalancer' && <RebalancerView summary={summary} />}
                  {activeTab === 'simulator' && <SimulatorView summary={summary} />}
                  {(activeTab === 'fin_overview' || activeTab === 'fin_transactions' || activeTab === 'fin_household' || activeTab === 'fin_savings' || activeTab === 'fin_debt') && (
                    <FinancesView
                      activeTab={activeTab as FinanceTab}
                      currency={summary.currency}
                      investingTotalValue={summary.totalValue}
                      onFinancesChanged={handleFinancesChanged}
                    />
                  )}
                  {(activeTab === 'crypto_overview' || activeTab === 'crypto_holdings' || activeTab === 'crypto_staking') && (
                    <CryptoView
                      activeTab={activeTab as CryptoTab}
                      currency={summary.currency}
                      onCryptoChanged={handleFinancesChanged}
                    />
                  )}
                  {(activeTab === 're_overview' || activeTab === 're_properties' || activeTab === 're_cashflow') && (
                    <RealEstateView
                      activeTab={activeTab as RealEstateTab}
                      currency={summary.currency}
                      onRealEstateChanged={handleFinancesChanged}
                    />
                  )}
                </>
              )}
              </div>
            </Suspense>
          )}
        </main>
      </div>

      <CommandPalette
        isOpen={commandOpen}
        onClose={() => setCommandOpen(false)}
        summary={summary}
        onNavigate={handleSelectTab}
        onSelectStock={(ticker) => setSelectedStockStack([{ ticker, fromLabel: 'Search' }])}
        onTogglePrivacy={togglePrivacyMode}
        onToggleTheme={toggleTheme}
        onPrintReport={() => summary && printExecutiveReport(summary)}
        onExportCsv={() => summary && exportPositionsCsv(summary.positions, summary.currency)}
      />

      <MobileBottomNav
        workspace={workspace}
        onSwitchWorkspace={handleSwitchWorkspace}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        drawerOpen={mobileMenuOpen}
        onSetDrawerOpen={setMobileMenuOpen}
        onExit={() => setExited(true)}
        onGoHome={() => setWebsitePage('home')}
      />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <PrivacyProvider>
        <ContextMenuProvider>
          <TerminalApp />
        </ContextMenuProvider>
      </PrivacyProvider>
    </ThemeProvider>
  );
}
