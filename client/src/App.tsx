import React, { useEffect, useState, useCallback, useRef, useDeferredValue, Suspense, lazy } from 'react';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { hapticImpact, hapticSelection, hapticTap } from './utils/haptics';
import { authenticateBiometric, isBiometricLockEnabled } from './utils/biometric';
import { resolveActiveCurrency } from './utils/fx';
import { countUnreadKnownNotifications } from './utils/alerts';
import { liquidGlassEngine, workspaceToAccentRgb } from './utils/liquidGlass';
import { LiquidGlassLayer } from './components/LiquidGlass';
import { initAppleMotion } from './utils/appleMotion';
import { UndoToastProvider, StatusToastHost, showStatusToast } from './components/AppleMotion';
import { RefreshCw, AlertCircle, Fingerprint, Search, Eye, Sun, FileText, Download, ArrowUp, ArrowLeft, WifiOff } from 'lucide-react';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { PrivacyProvider, usePrivacy } from './context/PrivacyContext';
import { ContextMenuProvider, useContextMenu } from './context/ContextMenuContext';
import { Sidebar, MobileBottomNav, MOBILE_WORKSPACE_TABS, NavTab, TerminalWorkspace } from './components/Sidebar';
import { MoreView } from './components/nav/MoreView';
import type { FinanceTab, CryptoTab, RealEstateTab } from './utils/workspaceStats';
import { TopBar } from './components/TopBar';
import { CommandPalette } from './components/CommandPalette';
import { LandingPage } from './components/LandingPage';
import { DocsPage } from './components/DocsPage';
import { ChangelogPage } from './components/ChangelogPage';
import { WebsitePage } from './components/WebsiteLayout';
import { LegalPages } from './components/LegalPages';
import { ConsentProvider } from './context/ConsentContext';
import { MetricsCards } from './components/MetricsCards';
import { PerformanceChart } from './components/PerformanceChart';
import { PortfolioHeatmap } from './components/PortfolioHeatmap';
import { AllocationCharts } from './components/AllocationCharts';
import { PositionsTable } from './components/PositionsTable';
import { NewsTickerReel } from './components/NewsTickerReel';
import { ApiService, subscribeOfflineStatus, getOfflineStatus, OfflineStatus } from './services/api';
import { PortfolioSummary, PerformancePoint } from './types';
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
const NotificationsView = lazy(() => import('./components/NotificationsView').then((m) => ({ default: m.NotificationsView })));

const VALID_TABS: NavTab[] = ['overview', 'analytics', 'pies', 'watchlist', 'dividends', 'cashflow', 'orders', 'tax', 'calendar', 'goals', 'news', 'macro', 'rebalancer', 'simulator', 'fin_overview', 'fin_transactions', 'fin_household', 'fin_savings', 'fin_debt', 'crypto_overview', 'crypto_holdings', 'crypto_staking', 're_overview', 're_properties', 're_cashflow', 'notifications', 'settings'];

const OverviewHeroSection: React.FC<{
  summary: PortfolioSummary;
  onSelectStock: (ticker: string) => void;
}> = React.memo(({ summary, onSelectStock }) => {
  const [scrubPoint, setScrubPoint] = useState<PerformancePoint | null>(null);
  return (
    <>
      <MetricsCards
        summary={summary}
        scrubPoint={scrubPoint}
        onSelectStock={onSelectStock}
      />
      <PerformanceChart summary={summary} onScrubChange={setScrubPoint} />
    </>
  );
});

function TerminalApp() {
  const [workspace, setWorkspace] = useState<TerminalWorkspace>(() => {
    const saved = localStorage.getItem('p212_workspace');
    return saved === 'finances' || saved === 'crypto' || saved === 'realestate' ? saved : 'investing';
  });

  useEffect(() => {
    liquidGlassEngine.setGlobalAccent(workspaceToAccentRgb(workspace));
  }, [workspace]);
  const [financeTick, setFinanceTick] = useState(0);
  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    const saved = localStorage.getItem('p212_active_tab') as NavTab | null;
    return saved && VALID_TABS.includes(saved) ? saved : 'overview';
  });
  const [summary, setSummary] = useState<PortfolioSummary | null>(() => ApiService.getCachedPortfolio());
  const [loading, setLoading] = useState<boolean>(() => !ApiService.getCachedPortfolio());
  const [error, setError] = useState('');
  const [currencyTick, setCurrencyTick] = useState(0);
  useEffect(() => {
    const onCurr = () => setCurrencyTick((t) => t + 1);
    window.addEventListener('p212_currency_changed', onCurr);
    return () => window.removeEventListener('p212_currency_changed', onCurr);
  }, []);
  const activeCurrency = resolveActiveCurrency(summary?.currency);
  void currencyTick;
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  useEffect(() => {
    const onUnread = (e: Event) => {
      const count = (e as CustomEvent<number>).detail;
      if (typeof count === 'number') setUnreadNotifications(count);
    };
    window.addEventListener('p212_unread_notifications', onUnread);
    return () => window.removeEventListener('p212_unread_notifications', onUnread);
  }, []);

  const [offlineStatus, setOfflineStatus] = useState<OfflineStatus>(() => getOfflineStatus());
  useEffect(() => subscribeOfflineStatus(setOfflineStatus), []);
  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const deferredTab = useDeferredValue(activeTab);
  const deferredMobileMenuOpen = useDeferredValue(mobileMenuOpen);
  const [websitePage, setWebsitePage] = useState<WebsitePage | null>(() => {
    const saved = localStorage.getItem('terminal_website_page');
    if (saved === 'app') return null;
    if (saved === 'home' || saved === 'docs' || saved === 'changelog' || saved === 'privacy' || saved === 'terms' || saved === 'cookies' || saved === 'refunds') return saved;
    const legacy = localStorage.getItem('terminal_show_landing');
    if (legacy === 'false') return null;
    return 'home';
  });
  const [biometricLocked, setBiometricLocked] = useState<boolean>(() => isBiometricLockEnabled());
  const [biometricFailed, setBiometricFailed] = useState(false);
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
  const [tabSwipeX, setTabSwipeX] = useState(0);
  const tabSwipeStartRef = useRef<{ x: number; y: number; time: number; locked: 'x' | 'y' | null } | null>(null);
  const tabSwipeXRef = useRef(0);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const scrollPositionsRef = useRef<Record<string, number>>({});
  const prevDepthRef = useRef<number>(0);
  const prevTabIdxRef = useRef<number>(VALID_TABS.indexOf(activeTab));
  const navDirectionRef = useRef<'forward' | 'back' | 'tab'>('tab');
  const { toggleTheme, resolvedTheme } = useTheme();

  useEffect(() => initAppleMotion(), []);

  // Idle-preload primary lazy views once portfolio data is ready
  useEffect(() => {
    if (!summary) return;
    let cancelled = false;
    const loaders = [
      loadAnalyticsView,
      loadPiesView,
      loadStockDetailView,
      loadDividendsView,
      loadWatchlistView,
      loadSettingsView
    ];
    const run = () => {
      if (cancelled) return;
      loaders.forEach((fn, idx) => {
        window.setTimeout(() => {
          if (!cancelled) void fn().catch(() => {});
        }, idx * 250);
      });
    };
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(run, { timeout: 2000 });
      return () => {
        cancelled = true;
        w.cancelIdleCallback?.(id);
      };
    }
    const timer = window.setTimeout(run, 1000);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [Boolean(summary)]);

  useEffect(() => {
    if (!summary || biometricLocked || websitePage !== null) return;
    let cancelled = false;
    const refreshBadge = async () => {
      const [calRes, divRes] = await Promise.all([
        ApiService.getUnifiedCalendar().catch(() => ({ events: [] })),
        ApiService.getDividends().catch(() => ({ records: [] }))
      ]);
      if (cancelled) return;
      const now = Date.now();
      const twoWeeks = 14 * 86400 * 1000;
      const calIds = (calRes.events || [])
        .filter((ev) => {
          const ts = new Date(`${ev.date}T00:00:00`).getTime();
          return !Number.isNaN(ts) && ts >= now - 86400 * 1000 && ts <= now + twoWeeks;
        })
        .slice(0, 6)
        .map((ev) => String(ev.id));
      const divIds = (divRes.records || []).slice(0, 5).map((d) => String(d.id));
      const posMap = new Map((summary.positions || []).map((p) => [p.ticker, p.currentPrice]));
      setUnreadNotifications(countUnreadKnownNotifications(posMap, calIds, divIds));
    };
    void refreshBadge();
    const onAlertsChanged = () => void refreshBadge();
    window.addEventListener('p212_alerts_changed', onAlertsChanged);
    return () => {
      cancelled = true;
      window.removeEventListener('p212_alerts_changed', onAlertsChanged);
    };
  }, [summary, biometricLocked, websitePage]);

  useEffect(() => {
    const onOpenLegal = (e: Event) => {
      const page = (e as CustomEvent<WebsitePage>).detail;
      if (page) setWebsitePage(page);
    };
    window.addEventListener('terminal_open_legal', onOpenLegal);
    return () => window.removeEventListener('terminal_open_legal', onOpenLegal);
  }, []);

  // Compute directional slide whenever stack depth or tab index changes
  const curDepth = selectedStockStack.length;
  const curTabIdx = mobileMenuOpen ? VALID_TABS.length : VALID_TABS.indexOf(activeTab);
  if (curDepth !== prevDepthRef.current) {
    navDirectionRef.current = curDepth > prevDepthRef.current ? 'forward' : 'back';
    prevDepthRef.current = curDepth;
  } else if (curTabIdx !== prevTabIdxRef.current) {
    navDirectionRef.current = curTabIdx > prevTabIdxRef.current ? 'forward' : 'back';
    prevTabIdxRef.current = curTabIdx;
  }
  const viewAnimClass =
    navDirectionRef.current === 'forward'
      ? 'animate-apple-slide-forward'
      : navDirectionRef.current === 'back'
        ? 'animate-apple-slide-back'
        : 'animate-apple-view';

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
    if (websitePage !== null || biometricLocked || loading) return;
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
  }, [websitePage, biometricLocked, loading]);

  useEffect(() => {
    if (websitePage !== null || biometricLocked) return;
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
  }, [websitePage, biometricLocked, loadPortfolio]);

  useEffect(() => {
    localStorage.setItem('p212_active_tab', activeTab);
  }, [activeTab]);

  useEffect(() => {
    localStorage.setItem('p212_workspace', workspace);
  }, [workspace]);

  // Custom pull-to-refresh for iOS Safari / iOS PWA (Android Chrome uses native pull-to-refresh)
  useEffect(() => {
    if (websitePage !== null || biometricLocked || typeof window === 'undefined' || typeof navigator === 'undefined') return;
    const isIos =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!isIos) return;

    const PULL_THRESHOLD = 64;
    const MAX_PULL = 92;
    let thresholdHit = false;

    const onTouchStart = (e: TouchEvent) => {
      if (mobileMenuOpen || commandOpen || pullRefreshing) return;
      if (window.scrollY > 0 || e.touches.length !== 1) return;
      thresholdHit = false;
      pullStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!pullStartRef.current || e.touches.length !== 1) return;
      if (window.scrollY > 0) {
        pullStartRef.current = null;
        thresholdHit = false;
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
      if (next >= PULL_THRESHOLD && !thresholdHit) {
        thresholdHit = true;
        hapticImpact();
      } else if (next < PULL_THRESHOLD && thresholdHit) {
        thresholdHit = false;
      }
      if (next > 8 && e.cancelable) {
        e.preventDefault();
      }
    };

    const onTouchEnd = () => {
      if (!pullStartRef.current) return;
      pullStartRef.current = null;
      thresholdHit = false;
      const dist = pullDistRef.current;
      if (dist >= PULL_THRESHOLD && !pullRefreshing) {
        setPullRefreshing(true);
        pullDistRef.current = 52;
        setPullDistance(52);
        loadPortfolio(true, true).finally(() => {
          setPullRefreshing(false);
          pullDistRef.current = 0;
          setPullDistance(0);
          showStatusToast('Portfolio Refreshed');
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
  }, [websitePage, biometricLocked, mobileMenuOpen, commandOpen, pullRefreshing, loadPortfolio]);

  // In-app left-edge swipe-back gesture with visual feedback
  useEffect(() => {
    if (websitePage !== null || biometricLocked) return;
    const EDGE_PX = 28;
    const THRESHOLD_PX = 72;
    let backThresholdHit = false;

    const onTouchStart = (e: TouchEvent) => {
      if (mobileMenuOpen || commandOpen || e.touches.length !== 1) return;
      const t = e.touches[0];
      if (t.clientX <= EDGE_PX) {
        backThresholdHit = false;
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
      if (next >= THRESHOLD_PX && !backThresholdHit) {
        backThresholdHit = true;
        hapticImpact();
      } else if (next < THRESHOLD_PX && backThresholdHit) {
        backThresholdHit = false;
      }
    };

    const finishSwipe = (shouldTrigger: boolean) => {
      const dist = swipeBackXRef.current;
      swipeBackStartRef.current = null;
      backThresholdHit = false;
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
  }, [websitePage, biometricLocked, mobileMenuOpen, commandOpen]);

  // Mobile horizontal screen-swipe to switch between bottom nav pill tabs (and More)
  useEffect(() => {
    if (websitePage !== null || biometricLocked || commandOpen) return;
    if (selectedStockStack.length > 0 || selectedPieId !== null) return;

    const EDGE_GUARD = 28;
    const SWITCH_THRESHOLD = 58;

    const isBlockedTarget = (target: EventTarget | null): boolean => {
      let node = target as HTMLElement | null;
      while (node && node !== document.body) {
        const tag = node.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'NAV') return true;
        if (
          node.dataset?.swipeRow === 'true' ||
          node.dataset?.noTabSwipe === 'true' ||
          node.classList?.contains('recharts-wrapper') ||
          node.classList?.contains('leaflet-container') ||
          node.classList?.contains('apple-scroll-peek')
        ) {
          return true;
        }
        if (node.scrollWidth > node.clientWidth + 4) {
          const ov = window.getComputedStyle(node).overflowX;
          if (ov === 'auto' || ov === 'scroll') return true;
        }
        node = node.parentElement;
      }
      return false;
    };

    const primaryTabs = MOBILE_WORKSPACE_TABS[workspace];
    const currentSlotIdx = mobileMenuOpen
      ? primaryTabs.length
      : primaryTabs.findIndex((t) => t.id === activeTab);

    let thresholdHit = false;

    const onTouchStart = (e: TouchEvent) => {
      if (window.innerWidth >= 768 || e.touches.length !== 1) return;
      if (currentSlotIdx === -1) return;
      const t = e.touches[0];
      if (t.clientX <= EDGE_GUARD || t.clientX >= window.innerWidth - EDGE_GUARD) return;
      if (isBlockedTarget(e.target)) return;
      thresholdHit = false;
      tabSwipeStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now(), locked: null };
    };

    const onTouchMove = (e: TouchEvent) => {
      const start = tabSwipeStartRef.current;
      if (!start || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;

      if (!start.locked) {
        if (Math.abs(dx) < 14 && Math.abs(dy) < 14) return;
        start.locked = Math.abs(dx) > Math.abs(dy) * 1.35 ? 'x' : 'y';
      }
      if (start.locked !== 'x') return;

      // Apply rubber-band resistance at first / last slot boundaries
      const atStart = currentSlotIdx === 0 && dx > 0;
      const atEnd = currentSlotIdx === primaryTabs.length && dx < 0;
      const damped = atStart || atEnd ? dx * 0.14 : Math.max(-140, Math.min(140, dx * 0.55));

      tabSwipeXRef.current = damped;
      setTabSwipeX(damped);

      if (!atStart && !atEnd && Math.abs(dx) >= SWITCH_THRESHOLD && !thresholdHit) {
        thresholdHit = true;
        hapticSelection();
      } else if (Math.abs(dx) < SWITCH_THRESHOLD && thresholdHit) {
        thresholdHit = false;
      }
    };

    const finishTabSwipe = (shouldCommit: boolean) => {
      const start = tabSwipeStartRef.current;
      const moved = tabSwipeXRef.current;
      tabSwipeStartRef.current = null;
      tabSwipeXRef.current = 0;
      thresholdHit = false;
      setTabSwipeX(0);

      if (!shouldCommit || !start || start.locked !== 'x') return;
      const rawDx = moved / 0.55;
      const elapsed = Math.max(1, Date.now() - start.time);
      const velocity = Math.abs(rawDx) / elapsed;
      const passed = Math.abs(rawDx) >= SWITCH_THRESHOLD || (velocity > 0.45 && Math.abs(rawDx) >= 30);
      if (!passed) return;

      if (rawDx < 0) {
        // Swipe left -> next tab (or open More)
        if (currentSlotIdx < primaryTabs.length - 1) {
          hapticTap();
          handleSelectTab(primaryTabs[currentSlotIdx + 1].id);
        } else if (currentSlotIdx === primaryTabs.length - 1) {
          hapticTap();
          setMobileMenuOpen(true);
        }
      } else {
        // Swipe right -> previous tab (or close More)
        if (mobileMenuOpen) {
          hapticTap();
          setMobileMenuOpen(false);
        } else if (currentSlotIdx > 0) {
          hapticTap();
          handleSelectTab(primaryTabs[currentSlotIdx - 1].id);
        }
      }
    };

    const onTouchEnd = () => finishTabSwipe(true);
    const onTouchCancel = () => finishTabSwipe(false);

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
  }, [websitePage, biometricLocked, commandOpen, mobileMenuOpen, workspace, activeTab, selectedStockStack.length, selectedPieId]);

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
        setShowScrollTop(window.scrollY > 420);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    if (websitePage !== null || biometricLocked) return;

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
  }, [websitePage, biometricLocked, workspace, activeTab, selectedStockStack, selectedPieId, mobileMenuOpen, commandOpen]);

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
    setMobileMenuOpen(false);
    setSelectedStockStack([]);
    setSelectedPieId(null);
    setWorkspace(ws);
    if (ws === 'finances' && !activeTab.startsWith('fin_') && activeTab !== 'settings' && activeTab !== 'notifications') {
      setActiveTab('fin_overview');
    } else if (ws === 'crypto' && !activeTab.startsWith('crypto_') && activeTab !== 'settings' && activeTab !== 'notifications') {
      setActiveTab('crypto_overview');
    } else if (ws === 'realestate' && !activeTab.startsWith('re_') && activeTab !== 'settings' && activeTab !== 'notifications') {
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

  const handleBiometricUnlock = useCallback(async () => {
    setBiometricFailed(false);
    const ok = await authenticateBiometric('Unlock Terminal');
    if (ok) {
      setBiometricLocked(false);
    } else {
      setBiometricFailed(true);
    }
  }, []);

  useEffect(() => {
    if (biometricLocked && websitePage === null) {
      void handleBiometricUnlock();
    }
  }, [biometricLocked, websitePage, handleBiometricUnlock]);

  const currentViewKey = mobileMenuOpen
    ? 'more'
    : selectedStockStack.length > 0
      ? `stock:${selectedStockStack[selectedStockStack.length - 1].ticker}`
      : activeTab;

  useEffect(() => {
    if (websitePage !== null || biometricLocked) return;
    const savedY = scrollPositionsRef.current[currentViewKey] ?? 0;
    const raf = requestAnimationFrame(() => {
      window.scrollTo({ top: savedY, behavior: 'instant' as ScrollBehavior });
    });
    return () => cancelAnimationFrame(raf);
  }, [currentViewKey, websitePage, biometricLocked]);

  if (websitePage === 'home') {
    return <LandingPage onNavigatePage={setWebsitePage} onEnter={enterTerminal} />;
  }

  if (websitePage === 'docs') {
    return <DocsPage onNavigatePage={setWebsitePage} onEnter={enterTerminal} />;
  }

  if (websitePage === 'changelog') {
    return <ChangelogPage onNavigatePage={setWebsitePage} onEnter={enterTerminal} />;
  }
  if (websitePage === 'privacy' || websitePage === 'terms' || websitePage === 'cookies' || websitePage === 'refunds') {
    return <LegalPages page={websitePage} onNavigatePage={setWebsitePage} onEnter={enterTerminal} />;
  }

  if (biometricLocked) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#f8fafc] dark:bg-[#08090c] p-6">
        <div className="p-7 rounded-3xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-sm text-center space-y-5 max-w-xs w-full">
          <div className="w-14 h-14 rounded-2xl bg-sky-500/15 text-sky-500 flex items-center justify-center mx-auto">
            <Fingerprint className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">Terminal</h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
              {biometricFailed ? 'Authentication cancelled or failed. Try again.' : 'Verify with biometrics to open your portfolio.'}
            </p>
          </div>
          <button
            onClick={() => void handleBiometricUnlock()}
            className="w-full py-2.5 rounded-xl bg-sky-500 text-white font-semibold text-xs hover:opacity-95 active:scale-[0.98] transition cursor-pointer"
          >
            Unlock with Biometrics
          </button>
        </div>
      </div>
    );
  }

  const handleSelectTab = (tab: NavTab) => {
    setMobileMenuOpen(false);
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
          { id: 'privacy', label: isPrivacyMode ? 'Turn Off Privacy Mask' : 'Turn On Privacy Mask', icon: <Eye className="w-3.5 h-3.5" />, checked: isPrivacyMode, onClick: togglePrivacyMode },
          { id: 'theme', label: resolvedTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode', icon: <Sun className="w-3.5 h-3.5" />, onClick: toggleTheme },
          { type: 'separator' },
          { id: 'report', label: 'Print / PDF Report', icon: <FileText className="w-3.5 h-3.5" />, disabled: !summary, onClick: () => summary && printExecutiveReport(summary) },
          { id: 'export', label: 'Export Portfolio CSV', icon: <Download className="w-3.5 h-3.5" />, disabled: !summary, onClick: () => summary && exportPositionsCsv(summary.positions, summary.currency) }
        ])
      }
      className="min-h-dvh flex overflow-x-clip bg-[#f8fafc] dark:bg-[#08090c] text-slate-900 dark:text-zinc-100"
      style={
        swipeBackX > 0
          ? { transform: `translateX(${swipeBackX * 0.22}px)`, transition: 'none' }
          : undefined
      }
    >
      {swipeBackX > 6 && (
        <div
          className="md:hidden fixed left-2 top-1/2 z-50 pointer-events-none flex items-center justify-center w-11 h-11 rounded-full shadow-[0_10px_28px_-6px_rgba(0,0,0,0.38)] overflow-hidden"
          style={{
            opacity: Math.min(1, swipeBackX / 72),
            transform: `translate(${Math.min(18, swipeBackX * 0.2)}px, -50%) scale(${0.76 + Math.min(0.28, (swipeBackX / 72) * 0.28)})`,
          }}
        >
          <LiquidGlassLayer variant="dock" className="rounded-full" />
          <ArrowLeft
            className={`relative z-10 w-5 h-5 transition-colors ${
              swipeBackX >= 72 ? 'text-sky-500' : 'text-slate-800 dark:text-zinc-100'
            }`}
          />
        </div>
      )}
      <Sidebar
        workspace={workspace}
        onSwitchWorkspace={handleSwitchWorkspace}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        summary={summary}
        onGoHome={() => setWebsitePage('home')}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          workspace={workspace}
          onSwitchWorkspace={handleSwitchWorkspace}
          isMoreOpen={mobileMenuOpen}
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          freeCash={summary?.freeCash}
          currency={summary?.currency}
          portfolioYield={summary?.portfolioDividendYield}
          hasData={Boolean(summary)}
          onOpenCommand={() => setCommandOpen(true)}
          onPrintReport={() => summary && printExecutiveReport(summary)}
          onExportCsv={() => summary && exportPositionsCsv(summary.positions, summary.currency)}
          hideOnMobile={currentStock !== null || selectedPieId !== null}
          unreadNotifications={unreadNotifications}
        />

        <main
          className="flex-1 py-3 md:py-6 ios-safe-x pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-6 w-full space-y-4 sm:space-y-5"
          style={
            tabSwipeX !== 0
              ? { transform: `translate3d(${tabSwipeX * 0.38}px, 0, 0)`, transition: 'none' }
              : undefined
          }
        >
          {(pullDistance > 0 || pullRefreshing) && (() => {
            const progress = Math.min(1, pullDistance / 64);
            const scale = pullRefreshing ? 1 : 0.78 + progress * 0.22;
            const opacity = pullRefreshing ? 1 : Math.min(1, progress * 1.25);
            return (
              <div
                style={{ height: `${pullDistance}px` }}
                className="md:hidden flex items-center justify-center overflow-visible transition-[height] duration-200 ease-out"
              >
                <div
                  style={{
                    transform: `scale(${scale})`,
                    opacity,
                    transition: pullRefreshing ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease' : 'none',
                  }}
                  className="relative inline-flex items-center space-x-2 px-3.5 py-2 rounded-full shadow-[0_10px_28px_-8px_rgba(0,0,0,0.35)] text-[0.6875rem] font-semibold text-slate-800 dark:text-zinc-100 overflow-hidden"
                >
                  <LiquidGlassLayer variant="dock" className="rounded-full" />
                  <RefreshCw
                    className={`relative z-10 w-3.5 h-3.5 text-sky-500 ${pullRefreshing ? 'animate-spin' : ''}`}
                    style={!pullRefreshing ? { transform: `rotate(${Math.round(progress * 210)}deg)` } : undefined}
                  />
                  <span className="relative z-10 tracking-tight">
                    {pullRefreshing
                      ? 'Refreshing…'
                      : pullDistance >= 64
                        ? 'Release to refresh'
                        : 'Pull to refresh'}
                  </span>
                </div>
              </div>
            );
          })()}
          {offlineStatus.isOffline && (
            <div className="px-3.5 py-2 rounded-xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/40 text-amber-800 dark:text-amber-300 text-xs flex items-center justify-between gap-2">
              <div className="flex items-center space-x-2 min-w-0">
                <WifiOff className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  Offline Snapshot
                  {offlineStatus.lastSyncedAt
                    ? ` • Synced ${Math.max(1, Math.round((Date.now() - offlineStatus.lastSyncedAt) / 60000))}m ago`
                    : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void loadPortfolio(true)}
                className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 font-semibold text-[0.6875rem] active:scale-[0.98] transition cursor-pointer shrink-0"
              >
                Retry
              </button>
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
                  className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold text-[0.6875rem] hover:opacity-95 active:scale-[0.98] transition cursor-pointer shrink-0"
                >
                  Server Settings
                </button>
              )}
            </div>
          )}

          {deferredMobileMenuOpen && currentStock === null ? (
            <div key="more" className={`md:hidden ${viewAnimClass}`}>
              <MoreView
                workspace={workspace}
                activeTab={activeTab}
                onSelectTab={handleSelectTab}
                onCloseMore={() => setMobileMenuOpen(false)}
                onGoHome={() => setWebsitePage('home')}
              />
            </div>
          ) : deferredTab === 'settings' ? (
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
          ) : activeTab === 'notifications' && currentStock === null ? (
            <Suspense
              fallback={
                <div className="h-72 flex items-center justify-center space-x-2 text-xs font-mono text-slate-500 dark:text-zinc-400">
                  <RefreshCw className="w-4 h-4 animate-spin text-sky-500" />
                  <span>Loading notifications...</span>
                </div>
              }
            >
              <div key="notifications" className="animate-apple-view">
                <NotificationsView
                  summary={summary}
                  currency={summary?.currency || 'EUR'}
                  onSelectStock={(ticker) => setSelectedStockStack([{ ticker, fromLabel: 'Notifications' }])}
                  onNavigate={handleSelectTab}
                />
              </div>
            </Suspense>
          ) : loading || !summary ? (
            <div className="space-y-4 animate-pulse">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] space-y-3">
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
              <div key={currentStock ? `stock:${currentStock.ticker}` : activeTab} className={viewAnimClass}>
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
                  {deferredTab === 'overview' && (
                    <div className="space-y-4 sm:space-y-5">
                      <NewsTickerReel onSelectStock={handleSelectOverviewStock} />
                      <OverviewHeroSection
                        summary={summary}
                        onSelectStock={handleSelectOverviewStock}
                      />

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

                  {deferredTab === 'analytics' && (
                    <AnalyticsView
                      summary={summary}
                      onSelectStock={(ticker) => setSelectedStockStack([{ ticker, fromLabel: 'Risk & Analytics' }])}
                    />
                  )}
                  {deferredTab === 'pies' && (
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
                  {deferredTab === 'dividends' && (
                    <DividendsView
                      currency={summary.currency}
                      onSelectStock={(ticker) => setSelectedStockStack([{ ticker, fromLabel: 'Dividends & Passive Income' }])}
                    />
                  )}
                  {deferredTab === 'cashflow' && <CashFlowView currency={summary.currency} />}
                  {deferredTab === 'watchlist' && (
                    <WatchlistView
                      currency={summary.currency}
                      onSelectStock={(ticker) => setSelectedStockStack([{ ticker, fromLabel: 'Watchlist & Alerts' }])}
                    />
                  )}
                  {deferredTab === 'notifications' && (
                    <NotificationsView
                      summary={summary}
                      currency={summary.currency}
                      onSelectStock={(ticker) => setSelectedStockStack([{ ticker, fromLabel: 'Notifications' }])}
                      onNavigate={handleSelectTab}
                    />
                  )}
                  {deferredTab === 'tax' && (
                    <TaxView
                      currency={summary.currency}
                      onSelectStock={(ticker) => setSelectedStockStack([{ ticker, fromLabel: 'Tax & Realized P&L' }])}
                    />
                  )}
                  {deferredTab === 'orders' && (
                    <OrdersView
                      currency={summary.currency}
                      onSelectStock={(ticker) => setSelectedStockStack([{ ticker, fromLabel: 'Order History Ledger' }])}
                    />
                  )}
                  {deferredTab === 'news' && (
                    <StockNewsView
                      onSelectStock={(ticker) => setSelectedStockStack([{ ticker, fromLabel: 'Portfolio Stock News' }])}
                    />
                  )}
                  {deferredTab === 'macro' && <MacroNewsView />}
                  {deferredTab === 'calendar' && (
                    <CalendarView
                      currency={summary.currency}
                      onSelectStock={(ticker) => setSelectedStockStack([{ ticker, fromLabel: 'Events Calendar' }])}
                    />
                  )}
                  {deferredTab === 'goals' && <GoalsView summary={summary} />}
                  {deferredTab === 'rebalancer' && <RebalancerView summary={summary} />}
                  {deferredTab === 'simulator' && <SimulatorView summary={summary} />}
                  {(deferredTab === 'fin_overview' || deferredTab === 'fin_transactions' || deferredTab === 'fin_household' || deferredTab === 'fin_savings' || deferredTab === 'fin_debt') && (
                    <FinancesView
                      activeTab={deferredTab as FinanceTab}
                      currency={activeCurrency}
                      investingTotalValue={summary.totalValue}
                      onFinancesChanged={handleFinancesChanged}
                    />
                  )}
                  {(deferredTab === 'crypto_overview' || deferredTab === 'crypto_holdings' || deferredTab === 'crypto_staking') && (
                    <CryptoView
                      activeTab={deferredTab as CryptoTab}
                      currency={activeCurrency}
                      onCryptoChanged={handleFinancesChanged}
                    />
                  )}
                  {(deferredTab === 're_overview' || deferredTab === 're_properties' || deferredTab === 're_cashflow') && (
                    <RealEstateView
                      activeTab={deferredTab as RealEstateTab}
                      currency={activeCurrency}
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

      {/* Mobile-Only Floating Liquid Glass Scroll-to-Top Button */}
      {showScrollTop && !mobileMenuOpen && !commandOpen && (
        <button
          type="button"
          onClick={() => {
            hapticTap();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          aria-label="Scroll to top"
          className="md:hidden fixed right-[max(0.75rem,env(safe-area-inset-right))] bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 h-12 w-12 rounded-full flex items-center justify-center text-slate-800 dark:text-zinc-100 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.34)] cursor-pointer active:scale-[0.92] transition-transform animate-apple-pop overflow-hidden"
        >
          <LiquidGlassLayer variant="dock" className="rounded-full" />
          <ArrowUp className="relative z-10 w-5 h-5" />
        </button>
      )}

      <StatusToastHost />

      <MobileBottomNav
        workspace={workspace}
        onSwitchWorkspace={handleSwitchWorkspace}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        drawerOpen={mobileMenuOpen}
        onSetDrawerOpen={setMobileMenuOpen}
        onOpenSearch={() => setCommandOpen(true)}
        onGoHome={() => setWebsitePage('home')}
        swipeProgress={tabSwipeX !== 0 ? Math.max(-1, Math.min(1, -tabSwipeX / 68)) : 0}
        onPopToRoot={() => {
          setSelectedStockStack([]);
          setSelectedPieId(null);
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <PrivacyProvider>
        <ContextMenuProvider>
          <UndoToastProvider>
            <ConsentProvider
              onNavigateLegal={(page) => {
                localStorage.setItem('terminal_website_page', page);
                window.dispatchEvent(new CustomEvent('terminal_open_legal', { detail: page }));
              }}
            >
              <TerminalApp />
            </ConsentProvider>
          </UndoToastProvider>
        </ContextMenuProvider>
      </PrivacyProvider>
    </ThemeProvider>
  );
}
