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
  ChevronRight
} from 'lucide-react';
import { PortfolioSummary } from '../types';
import { ApiService } from '../services/api';
import { loadWatchlist } from '../utils/watchlist';
import { SegmentedControl } from './SegmentedControl';
import { LiquidGlassLayer } from './LiquidGlass';
import { MobileSkeleton, SwipeToDeleteRow, showStatusToast } from './AppleMotion';
import { hapticTap } from '../utils/haptics';
import type { NavTab } from './Sidebar';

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

  const curr = currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency === 'GBP' ? '£' : `${currency} `;
  const fmt = (n: number) => `${curr}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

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
      const [calRes, divRes] = await Promise.all([
        ApiService.getUnifiedCalendar().catch(() => ({ events: [] })),
        ApiService.getDividends().catch(() => ({ records: [] }))
      ]);

      const next: NotificationItem[] = [];

      // 1. Watchlist Price Target Alerts
      const posMap = new Map((summary?.positions || []).map((p) => [p.ticker, p]));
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

      setItems(next);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadNotifications();
  }, [summary?.positions?.length]);

  const visibleItems = useMemo(() => {
    return items
      .filter((it) => !dismissedIds.has(it.id))
      .filter((it) => (filter === 'ALL' ? true : it.category === filter));
  }, [items, dismissedIds, filter]);

  const unreadCount = useMemo(
    () => items.filter((it) => !dismissedIds.has(it.id) && !readIds.has(it.id)).length,
    [items, dismissedIds, readIds]
  );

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
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              aria-label="Mark all read"
              className="relative h-10 w-10 rounded-full flex items-center justify-center text-sky-600 dark:text-sky-400 shadow-[0_8px_22px_-6px_rgba(0,0,0,0.28)] cursor-pointer active:scale-[0.94] transition-transform overflow-hidden"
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
            <span className="px-2 py-0.5 rounded-full text-[0.625rem] font-mono font-semibold bg-sky-500/15 text-sky-600 dark:text-sky-400">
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
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-[#141720] cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5 text-sky-500" />
              <span>Mark all read</span>
            </button>
          )}
        </div>
      </div>

      {/* Notifications List */}
      {visibleItems.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] text-center space-y-2">
          <BellOff className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="text-sm font-semibold text-slate-900 dark:text-white">No notifications</div>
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
                        <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-sky-500 ring-2 ring-white dark:ring-[#101217]" />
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
                    <span className="text-[0.625rem] font-mono text-slate-400 dark:text-zinc-500">
                      {item.timeLabel}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-300 dark:text-zinc-600" />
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
