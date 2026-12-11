import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  CalendarDays,
  CheckCheck,
  Coins,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  ChevronRight,
  Plus,
  Trash2
} from 'lucide-react';
import { PortfolioSummary } from '../types';
import { ApiService } from '../services/api';
import { loadWatchlist } from '../utils/watchlist';
import {
  loadPriceAlerts,
  addPriceAlert,
  removePriceAlert,
  togglePriceAlert,
  PriceAlert,
  AlertAssetType,
  AlertCondition,
  dispatchUnreadNotificationsCount
} from '../utils/alerts';
import { readStorage } from '../utils/storage';
import { currentMonthPrefix, FinanceTransaction, TX_STORAGE_KEY } from '../utils/workspaceStats';
import { SegmentedControl } from './SegmentedControl';
import { LiquidGlassLayer } from './LiquidGlass';
import { MobileSkeleton, SwipeToDeleteRow, showStatusToast } from './AppleMotion';
import { hapticTap } from '../utils/haptics';
import type { NavTab } from './Sidebar';
import { formatCurrency } from '../utils/format';

interface NotificationsViewProps {
  summary: PortfolioSummary | null;
  currency: string;
  onSelectStock: (ticker: string) => void;
  onNavigate: (tab: NavTab) => void;
}

type NotifCategory = 'ALERT' | 'EVENT' | 'PAYOUT';
type NotifFilter = 'ALL' | NotifCategory;

interface NotificationItem {
  id: string;
  category: NotifCategory;
  title: string;
  subtitle: string;
  timeLabel: string;
  ticker?: string;
  targetTab: NavTab;
  tone: 'emerald' | 'amber' | 'sky' | 'rose';
}

const READ_STORAGE_KEY = 'p212_notifications_read';
const DISMISSED_STORAGE_KEY = 'p212_notifications_dismissed';

function loadIdSet(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return new Set(parsed.map(String));
    }
  } catch {
    // ignore
  }
  return new Set();
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  summary,
  currency,
  onSelectStock,
  onNavigate
}) => {
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<NotifFilter>('ALL');
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(() => loadIdSet(READ_STORAGE_KEY));
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => loadIdSet(DISMISSED_STORAGE_KEY));
  const [priceAlerts, setPriceAlerts] = useState<PriceAlert[]>(() => loadPriceAlerts());
  const [showNewAlert, setShowNewAlert] = useState(false);
  const [alertAssetType, setAlertAssetType] = useState<AlertAssetType>('STOCK');
  const [alertTicker, setAlertTicker] = useState('');
  const [alertCondition, setAlertCondition] = useState<AlertCondition>('BELOW');
  const [alertTarget, setAlertTarget] = useState('');

  useEffect(() => {
    const syncAlerts = () => setPriceAlerts(loadPriceAlerts());
    window.addEventListener('p212_alerts_changed', syncAlerts);
    return () => window.removeEventListener('p212_alerts_changed', syncAlerts);
  }, []);

  const fmt = (n: number) => formatCurrency(n, currency);

  useEffect(() => {
    localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(Array.from(readIds)));
  }, [readIds]);

  useEffect(() => {
    localStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(Array.from(dismissedIds)));
  }, [dismissedIds]);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const watchlist = loadWatchlist();
      const customAlerts = loadPriceAlerts().filter((a) => a.active);
      const hasCryptoAlerts = customAlerts.some((a) => a.assetType === 'CRYPTO');

      const [calRes, divRes, piesRes, cryptoRes] = await Promise.all([
        ApiService.getUnifiedCalendar().catch(() => ({ events: [] })),
        ApiService.getDividends().catch(() => ({ records: [] })),
        ApiService.getPies().catch(() => ({ pies: [] })),
        hasCryptoAlerts ? ApiService.getCryptoPrices(currency).catch(() => ({ quotes: [] })) : Promise.resolve({ quotes: [] })
      ]);

      const next: NotificationItem[] = [];
      const posMap = new Map((summary?.positions || []).map((p) => [p.ticker, p]));
      const cryptoMap = new Map((cryptoRes.quotes || []).map((q) => [q.symbol.toUpperCase(), q]));

      // 0. Custom Actionable Price Alerts (Stocks & Crypto)
      await Promise.all(
        customAlerts.slice(0, 15).map(async (al) => {
          let price: number | undefined;
          let labelName = al.name || al.ticker;
          if (al.assetType === 'CRYPTO') {
            const q = cryptoMap.get(al.ticker.toUpperCase());
            price = q?.price;
            if (q?.name) labelName = q.name;
          } else {
            const pos = posMap.get(al.ticker);
            price = pos?.currentPrice;
            if (pos?.name) labelName = pos.name;
            if (typeof price !== 'number') {
              try {
                const detail = await ApiService.getInstrumentDetail(al.ticker, '1D');
                const pts = detail.market?.points || [];
                price = detail.market?.regularMarketPrice ?? (pts.length > 0 ? pts[pts.length - 1].price : undefined);
                labelName = detail.metadata?.name || labelName;
              } catch {
                // ignore
              }
            }
          }
          if (typeof price === 'number') {
            const triggered = al.condition === 'ABOVE' ? price >= al.targetPrice : price <= al.targetPrice;
            if (triggered) {
              next.push({
                id: `custom-alert-${al.id}`,
                category: 'ALERT',
                title: `${al.ticker} moved ${al.condition === 'ABOVE' ? 'above' : 'below'} ${fmt(al.targetPrice)}`,
                subtitle: `${labelName} is now ${fmt(price)}`,
                timeLabel: 'Price Alert Triggered',
                ticker: al.assetType === 'STOCK' ? al.ticker : undefined,
                targetTab: al.assetType === 'CRYPTO' ? 'crypto_overview' : 'overview',
                tone: al.condition === 'ABOVE' ? 'emerald' : 'rose'
              });
            }
          }
        })
      );

      // 1. Watchlist Price Target Alerts
      const watchWithTargets = watchlist.filter((w) => typeof w.targetPrice === 'number' && w.targetPrice > 0);
      await Promise.all(
        watchWithTargets.slice(0, 10).map(async (w) => {
          let price = posMap.get(w.ticker)?.currentPrice;
          let name = posMap.get(w.ticker)?.name || w.ticker;
          if (typeof price !== 'number') {
            try {
              const detail = await ApiService.getInstrumentDetail(w.ticker, '1M');
              const pts = detail.market?.points || [];
              price = detail.market?.regularMarketPrice ?? (pts.length > 0 ? pts[pts.length - 1].price : undefined);
              name = detail.metadata?.name || w.ticker;
            } catch {
              // ignore individual quote failure
            }
          }
          if (typeof price === 'number' && typeof w.targetPrice === 'number') {
            if (price <= w.targetPrice) {
              next.push({
                id: `watch-hit-${w.ticker}-${w.targetPrice}`,
                category: 'ALERT',
                title: `${w.ticker} hit target buy price`,
                subtitle: `${name} is ${fmt(price)} (target ${fmt(w.targetPrice)})`,
                timeLabel: 'Price Target Hit',
                ticker: w.ticker,
                targetTab: 'watchlist',
                tone: 'emerald'
              });
            } else if ((price - w.targetPrice) / w.targetPrice <= 0.05) {
              const diffPct = (((price - w.targetPrice) / w.targetPrice) * 100).toFixed(1);
              next.push({
                id: `watch-near-${w.ticker}-${w.targetPrice}`,
                category: 'ALERT',
                title: `${w.ticker} within ${diffPct}% of target`,
                subtitle: `${name} at ${fmt(price)} vs target ${fmt(w.targetPrice)}`,
                timeLabel: 'Approaching Target',
                ticker: w.ticker,
                targetTab: 'watchlist',
                tone: 'amber'
              });
            }
          }
        })
      );

      // 2. Portfolio Movers (>= 3% or <= -3% day / recent P&L)
      if (summary?.positions?.length) {
        const bigMovers = [...summary.positions]
          .filter((p) => Math.abs(p.returnPercent) >= 15)
          .sort((a, b) => Math.abs(b.returnPercent) - Math.abs(a.returnPercent))
          .slice(0, 3);
        for (const p of bigMovers) {
          const isPos = p.returnPercent >= 0;
          next.push({
            id: `mover-${p.ticker}`,
            category: 'ALERT',
            title: `${p.ticker} ${isPos ? '+' : ''}${p.returnPercent}% total return`,
            subtitle: `${p.name} • Position ${fmt(p.value)}`,
            timeLabel: 'Portfolio Highlight',
            ticker: p.ticker,
            targetTab: 'overview',
            tone: isPos ? 'emerald' : 'rose'
          });
        }
      }

      // 3. Upcoming Calendar Events (next 14 days)
      const now = Date.now();
      const twoWeeks = 14 * 86400 * 1000;
      const upcoming = (calRes.events || [])
        .filter((ev) => {
          const ts = new Date(`${ev.date}T00:00:00`).getTime();
          return !Number.isNaN(ts) && ts >= now - 86400 * 1000 && ts <= now + twoWeeks;
        })
        .slice(0, 6);

      for (const ev of upcoming) {
        const d = new Date(`${ev.date}T00:00:00`);
        const shortDate = Number.isNaN(d.getTime())
          ? ev.date
          : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        next.push({
          id: `cal-${ev.id}`,
          category: 'EVENT',
          title: ev.title,
          subtitle: `${ev.type}${ev.ticker ? ` • ${ev.ticker}` : ''}`,
          timeLabel: shortDate,
          ticker: ev.ticker,
          targetTab: 'calendar',
          tone: ev.type === 'DIVIDEND' ? 'amber' : ev.type === 'EARNINGS' ? 'sky' : 'emerald'
        });
      }

      // 4. Recent Dividend Payouts
      const recentDivs = (divRes.records || []).slice(0, 5);
      for (const d of recentDivs) {
        const dt = new Date(d.paidOn);
        const shortDate = Number.isNaN(dt.getTime())
          ? d.paidOn
          : dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        next.push({
          id: `div-${d.id}`,
          category: 'PAYOUT',
          title: `+${fmt(d.amount)} dividend from ${d.name || d.ticker}`,
          subtitle: `${d.quantity} shares @ ${fmt(d.grossAmountPerShare)}/sh`,
          timeLabel: shortDate,
          ticker: d.ticker,
          targetTab: 'dividends',
          tone: 'emerald'
        });
      }

      // 5. Pie Drift Alerts (> 5% off target)
      for (const pie of piesRes.pies || []) {
        const pieTotal = (pie.instruments || []).reduce((s, ins) => s + (ins.value || 0), 0);
        if (pieTotal <= 0) continue;
        const maxDrift = (pie.instruments || []).reduce((max, ins) => {
          const actualPct = ins.currentShare || ((ins.value || 0) / pieTotal) * 100;
          const targetPct = ins.targetShare || 0;
          return Math.max(max, Math.abs(actualPct - targetPct));
        }, 0);
        if (maxDrift >= 5) {
          next.push({
            id: `pie-drift-${pie.id}`,
            category: 'ALERT',
            title: `${pie.name} drifted ${maxDrift.toFixed(1)}% from target`,
            subtitle: 'Tap to review allocation or rebalance slices',
            timeLabel: 'Pie Drift',
            targetTab: 'rebalancer',
            tone: 'amber'
          });
        }
      }

      // 6. Monthly Budget Overspend Alerts (>= 90%)
      const budgets = readStorage<Array<{ category: string; monthlyLimit: number }>>('terminal_finances_budgets_v1', []);
      const finTxs = readStorage<FinanceTransaction[]>(TX_STORAGE_KEY, []);
      if (budgets.length > 0 && finTxs.length > 0) {
        const ym = currentMonthPrefix();
        const spendByCat = new Map<string, number>();
        finTxs.forEach((t) => {
          if (t.type === 'EXPENSE' && t.date?.startsWith(ym)) {
            spendByCat.set(t.category, (spendByCat.get(t.category) || 0) + (Number(t.amount) || 0));
          }
        });
        for (const b of budgets) {
          if (!b.monthlyLimit || b.monthlyLimit <= 0) continue;
          const spent = spendByCat.get(b.category) || 0;
          const pct = (spent / b.monthlyLimit) * 100;
          if (pct >= 90) {
            next.push({
              id: `budget-${b.category}-${ym}`,
              category: 'ALERT',
              title: `${b.category} at ${pct.toFixed(0)}% of monthly budget`,
              subtitle: `${fmt(spent)} spent of ${fmt(b.monthlyLimit)} limit`,
              timeLabel: pct >= 100 ? 'Over Budget' : 'Near Limit',
              targetTab: 'fin_household',
              tone: pct >= 100 ? 'rose' : 'amber'
            });
          }
        }
      }

      // 7. Goal Milestone Alerts (>= 90% or 100%)
      const goals = readStorage<Array<{ id: string; title: string; metric: string; targetAmount: number }>>('p212_goals', []);
      if (goals.length > 0 && summary) {
        const metricVal = (m: string) => {
          if (m === 'PORTFOLIO_VALUE') return summary.totalValue;
          if (m === 'FREE_CASH') return summary.freeCash;
          if (m === 'INVESTED_COST') return summary.investedValue;
          if (m === 'MONTHLY_DIVIDEND') return (summary.projectedAnnualDividends || 0) / 12;
          return 0;
        };
        for (const g of goals) {
          if (!g.targetAmount || g.targetAmount <= 0) continue;
          const pct = (metricVal(g.metric) / g.targetAmount) * 100;
          if (pct >= 90) {
            next.push({
              id: `goal-${g.id}`,
              category: 'ALERT',
              title: pct >= 100 ? `Goal reached: ${g.title}` : `Goal ${pct.toFixed(0)}% complete: ${g.title}`,
              subtitle: `Target ${fmt(g.targetAmount)}`,
              timeLabel: pct >= 100 ? 'Milestone Hit' : 'Almost There',
              targetTab: 'goals',
              tone: 'emerald'
            });
          }
        }
      }

      setItems(next);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadNotifications();
  }, [summary?.positions?.length, priceAlerts.length]);

  const handleCreateAlert = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(alertTarget);
    if (!alertTicker.trim() || !target || target <= 0) return;
    hapticTap();
    addPriceAlert({
      ticker: alertTicker.trim().toUpperCase(),
      assetType: alertAssetType,
      condition: alertCondition,
      targetPrice: target,
      currency
    });
    setAlertTicker('');
    setAlertTarget('');
    setShowNewAlert(false);
    showStatusToast('Price alert added');
  };

  const visibleItems = useMemo(() => {
    return items
      .filter((it) => !dismissedIds.has(it.id))
      .filter((it) => (filter === 'ALL' ? true : it.category === filter));
  }, [items, dismissedIds, filter]);

  const unreadCount = useMemo(
    () => items.filter((it) => !dismissedIds.has(it.id) && !readIds.has(it.id)).length,
    [items, dismissedIds, readIds]
  );

  useEffect(() => {
    if (!loading) {
      dispatchUnreadNotificationsCount(unreadCount);
    }
  }, [unreadCount, loading]);

  const markAllRead = () => {
    hapticTap();
    setReadIds(new Set(items.map((i) => i.id)));
    showStatusToast('All marked as read');
  };

  const dismissItem = (id: string) => {
    setDismissedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const handleOpenItem = (item: NotificationItem) => {
    hapticTap();
    setReadIds((prev) => {
      const next = new Set(prev);
      next.add(item.id);
      return next;
    });
    if (item.ticker) {
      onSelectStock(item.ticker);
    } else {
      onNavigate(item.targetTab);
    }
  };

  const iconForItem = (item: NotificationItem) => {
    if (item.category === 'EVENT') return <CalendarDays className="w-4 h-4 text-sky-500" />;
    if (item.category === 'PAYOUT') return <Coins className="w-4 h-4 text-emerald-500" />;
    if (item.tone === 'rose') return <TrendingDown className="w-4 h-4 text-rose-500" />;
    if (item.tone === 'amber') return <Bell className="w-4 h-4 text-amber-500" />;
    return <TrendingUp className="w-4 h-4 text-emerald-500" />;
  };

  if (loading) {
    return (
      <>
        <MobileSkeleton variant="list" />
        <div className="hidden md:flex p-12 items-center justify-center space-x-2 text-xs font-mono text-slate-500">
          <RefreshCw className="w-4 h-4 animate-spin text-sky-500" />
          <span>Loading notifications &amp; alerts...</span>
        </div>
      </>
    );
  }

  return (
    <div className="space-y-4">
      {/* Mobile-Only iOS Large Title + Floating Circular Actions */}
      <div className="md:hidden px-1 pt-1 flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
            Notifications
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'} &bull; Swipe left to dismiss
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              hapticTap();
              setShowNewAlert((p) => !p);
            }}
            aria-label="New Price Alert"
            className="relative h-11 w-11 rounded-full flex items-center justify-center text-sky-600 dark:text-sky-400 shadow-[0_8px_22px_-6px_rgba(0,0,0,0.28)] cursor-pointer active:scale-[0.94] transition-transform overflow-hidden"
          >
            <LiquidGlassLayer variant="dock" className="rounded-full" />
            <Plus className="relative z-10 w-4 h-4" />
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              aria-label="Mark All as Read"
              className="relative h-11 w-11 rounded-full flex items-center justify-center text-sky-600 dark:text-sky-400 shadow-[0_8px_22px_-6px_rgba(0,0,0,0.28)] cursor-pointer active:scale-[0.94] transition-transform overflow-hidden"
            >
              <LiquidGlassLayer variant="dock" className="rounded-full" />
              <CheckCheck className="relative z-10 w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="hidden md:flex items-center gap-2">
          <Bell className="w-4 h-4 text-sky-500" />
          <h2 className="text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
            Notifications &amp; Alerts
          </h2>
          {unreadCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[0.6875rem] font-mono font-semibold bg-sky-500/15 text-sky-600 dark:text-sky-400">
              {unreadCount} unread
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto justify-between md:justify-end">
          <SegmentedControl
            scrollable
            value={filter}
            onChange={setFilter}
            options={[
              { id: 'ALL', label: 'All' },
              { id: 'ALERT', label: 'Alerts' },
              { id: 'EVENT', label: 'Events' },
              { id: 'PAYOUT', label: 'Payouts' }
            ]}
          />
          <button
            type="button"
            onClick={() => {
              hapticTap();
              setShowNewAlert((p) => !p);
            }}
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-500 text-white hover:opacity-95 active:scale-[0.98] transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Alert</span>
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-[#141720] cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5 text-sky-500" />
              <span>Mark All as Read</span>
            </button>
          )}
        </div>
      </div>

      {/* New Price Alert Creator */}
      {showNewAlert && (
        <form
          onSubmit={handleCreateAlert}
          className="p-4 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Create Price Alert
            </span>
            <button
              type="button"
              onClick={() => setShowNewAlert(false)}
              className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <select
              aria-label="Asset Type"
              value={alertAssetType}
              onChange={(e) => setAlertAssetType(e.target.value as AlertAssetType)}
              className="rounded-xl px-3 py-2 text-xs border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
            >
              <option value="STOCK">Stock / ETF</option>
              <option value="CRYPTO">Crypto</option>
            </select>
            <input
              type="text"
              placeholder={alertAssetType === 'CRYPTO' ? 'BTC, ETH, SOL' : 'AAPL, NVDA'}
              value={alertTicker}
              onChange={(e) => setAlertTicker(e.target.value)}
              className="rounded-xl px-3 py-2 text-xs font-mono uppercase border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
              required
            />
            <select
              aria-label="Alert Condition"
              value={alertCondition}
              onChange={(e) => setAlertCondition(e.target.value as AlertCondition)}
              className="rounded-xl px-3 py-2 text-xs border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
            >
              <option value="BELOW">Drops Below</option>
              <option value="ABOVE">Rises Above</option>
            </select>
            <input
              type="number"
              step="any"
              min="0"
              placeholder={`Target (${currency})`}
              value={alertTarget}
              onChange={(e) => setAlertTarget(e.target.value)}
              className="rounded-xl px-3 py-2 text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
              required
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-sky-500 text-white text-xs font-semibold hover:opacity-95 active:scale-[0.98] transition cursor-pointer"
            >
              Save Alert
            </button>
          </div>
        </form>
      )}

      {/* Active Custom Price Alerts */}
      {priceAlerts.length > 0 && (
        <div className="rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] divide-y divide-slate-100 dark:divide-[#1a1d26] overflow-hidden">
          <div className="px-3.5 py-2.5 bg-slate-50/80 dark:bg-[#0d0f14] flex items-center justify-between">
            <span className="text-[0.6875rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Watched Price Alerts ({priceAlerts.length})
            </span>
          </div>
          {priceAlerts.map((al) => (
            <div key={al.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    togglePriceAlert(al.id);
                  }}
                  aria-label={`${al.ticker} alert is ${al.active ? 'active' : 'paused'}. Tap to ${al.active ? 'pause' : 'resume'}`}
                  className={`min-h-[44px] md:min-h-[28px] px-2 -ml-1 rounded-lg inline-flex items-center gap-1.5 shrink-0 cursor-pointer hover:bg-slate-100 dark:hover:bg-[#1a1e28] transition ${
                    al.active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-zinc-400'
                  }`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${al.active ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-zinc-500'}`} />
                  <span className="text-[0.6875rem] font-medium">{al.active ? 'Active' : 'Paused'}</span>
                </button>
                <span className="font-mono font-bold text-slate-900 dark:text-white">{al.ticker}</span>
                <span className="text-[0.6875rem] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#181c26] text-slate-500 dark:text-zinc-400">
                  {al.assetType}
                </span>
                <span className="text-slate-600 dark:text-zinc-300 truncate">
                  {al.condition === 'ABOVE' ? '≥' : '≤'} {formatCurrency(al.targetPrice, al.currency)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  removePriceAlert(al.id);
                }}
                aria-label={`Remove ${al.ticker} alert`}
                className="h-11 w-11 md:h-8 md:w-8 flex items-center justify-center rounded-lg text-slate-500 dark:text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0 transition"
              >
                <Trash2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Notifications List */}
      {visibleItems.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] text-center space-y-2">
          <BellOff className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="text-sm font-semibold text-slate-900 dark:text-white">No Notifications</div>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Price target alerts, upcoming dividends, earnings, and payouts will appear here.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] divide-y divide-slate-100 dark:divide-[#1a1d26] overflow-hidden">
          {visibleItems.map((item) => {
            const isUnread = !readIds.has(item.id);
            return (
              <SwipeToDeleteRow key={item.id} onDelete={() => dismissItem(item.id)} label="Dismiss">
                <button
                  type="button"
                  onClick={() => handleOpenItem(item)}
                  className="w-full px-3.5 py-3.5 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-[#141720] hover:bg-slate-50/70 dark:hover:bg-[#141720]/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="relative mt-0.5 w-8 h-8 rounded-full bg-slate-100 dark:bg-[#1a1e28] flex items-center justify-center shrink-0">
                      {iconForItem(item)}
                      {isUnread && (
                        <>
                          <span aria-hidden="true" className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[#101217]" />
                          <span className="sr-only">Unread</span>
                        </>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className={`text-[0.8125rem] leading-snug truncate ${isUnread ? 'font-bold text-slate-900 dark:text-white' : 'font-medium text-slate-700 dark:text-zinc-300'}`}>
                        {item.title}
                      </div>
                      <div className="text-[0.6875rem] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400">
                      {item.timeLabel}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-400" />
                  </div>
                </button>
              </SwipeToDeleteRow>
            );
          })}
        </div>
      )}
    </div>
  );
};
