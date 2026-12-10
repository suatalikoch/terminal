import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Plus, Trash2, RefreshCw, TrendingUp, TrendingDown } from 'lucide-react';
import { ApiService } from '../services/api';
import { HoldingLogo } from './HoldingLogo';
import { WatchItem, loadWatchlist, saveWatchlist } from '../utils/watchlist';
import { SwipeToDeleteRow, useUndoToast, showStatusToast } from './AppleMotion';
import { LiquidGlassLayer } from './LiquidGlass';
import { GlassPopover } from './GlassOverlay';
import { hapticTap } from '../utils/haptics';
import { useFlipList } from '../utils/appleMotion';

interface WatchlistViewProps {
  currency: string;
  onSelectStock: (ticker: string) => void;
}

interface WatchQuote {
  name?: string;
  price?: number;
  changePct?: number;
  quoteCurrency?: string;
  loading: boolean;
  error?: boolean;
}

export const WatchlistView: React.FC<WatchlistViewProps> = ({ currency, onSelectStock }) => {
  const [items, setItems] = useState<WatchItem[]>(loadWatchlist);
  const [quotes, setQuotes] = useState<Record<string, WatchQuote>>({});
  const [newTicker, setNewTicker] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [leavingTickers, setLeavingTickers] = useState<Set<string>>(() => new Set());
  const [returningTickers, setReturningTickers] = useState<Set<string>>(() => new Set());
  const { showUndo } = useUndoToast();
  const orderKey = items.map((i) => i.ticker).join(',');
  const mobileFlipRef = useFlipList<HTMLDivElement>(orderKey);
  const tableFlipRef = useFlipList<HTMLTableSectionElement>(orderKey);

  useEffect(() => {
    saveWatchlist(items);
  }, [items]);

  const fetchQuotes = useCallback(async (list: WatchItem[]) => {
    const initial: Record<string, WatchQuote> = {};
    list.forEach((it) => {
      initial[it.ticker] = { loading: true };
    });
    setQuotes((prev) => ({ ...prev, ...initial }));

    await Promise.all(
      list.map(async (it) => {
        try {
          const detail = await ApiService.getInstrumentDetail(it.ticker, '1M');
          const pts = detail.market?.points || [];
          const lastPrice = detail.market?.regularMarketPrice ?? (pts.length > 0 ? pts[pts.length - 1].price : undefined);
          const changePct =
            typeof detail.market?.periodChangePercent === 'number'
              ? Number(detail.market.periodChangePercent.toFixed(2))
              : undefined;
          setQuotes((prev) => ({
            ...prev,
            [it.ticker]: {
              name: detail.metadata?.name || it.ticker,
              price: lastPrice,
              changePct,
              quoteCurrency: detail.market?.marketCurrency || detail.metadata?.currency || currency,
              loading: false
            }
          }));
        } catch {
          setQuotes((prev) => ({
            ...prev,
            [it.ticker]: { loading: false, error: true }
          }));
        }
      })
    );
  }, [currency]);

  useEffect(() => {
    if (items.length > 0) fetchQuotes(items);
  }, [items, fetchQuotes]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTicker.trim().toUpperCase();
    if (!clean || items.some((i) => i.ticker === clean)) return;
    const targetNum = Number(newTarget);
    const nextItem: WatchItem = {
      ticker: clean,
      targetPrice: newTarget.trim() !== '' && !isNaN(targetNum) && targetNum > 0 ? targetNum : undefined
    };
    setItems((prev) => [nextItem, ...prev]);
    setNewTicker('');
    setNewTarget('');
    showStatusToast(`${clean} added to Watchlist`);
  };

  const handleRemove = (ticker: string) => {
    const idx = items.findIndex((i) => i.ticker === ticker);
    if (idx === -1) return;
    const removedItem = items[idx];

    // 1. Animate item leaving in place
    setLeavingTickers((prev) => new Set(prev).add(ticker));
    window.setTimeout(() => {
      setItems((prev) => prev.filter((i) => i.ticker !== ticker));
      setLeavingTickers((prev) => {
        const next = new Set(prev);
        next.delete(ticker);
        return next;
      });
    }, 210);

    // 2. Show Liquid Glass Undo toast; clicking Undo springs it back to the exact original spot
    showUndo(`Removed ${ticker} from watchlist`, () => {
      setItems((prev) => {
        if (prev.some((i) => i.ticker === removedItem.ticker)) return prev;
        const copy = [...prev];
        copy.splice(Math.min(idx, copy.length), 0, removedItem);
        return copy;
      });
      setReturningTickers((prev) => new Set(prev).add(ticker));
      window.setTimeout(() => {
        setReturningTickers((prev) => {
          const next = new Set(prev);
          next.delete(ticker);
          return next;
        });
      }, 480);
    });
  };

  const currSymbol = (c?: string) => (c === 'EUR' ? '€' : c === 'USD' ? '$' : c === 'GBP' ? '£' : `${c || currency} `);

  return (
    <div className="space-y-4">
      {/* Mobile-Only iOS Large Title + Floating Liquid Glass + / Refresh */}
      <div className="md:hidden px-1 pt-1 flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
            Watchlist
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            {items.length} {items.length === 1 ? 'ticker' : 'tickers'} &bull; Swipe left to remove
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              hapticTap();
              fetchQuotes(items);
            }}
            aria-label="Refresh Quotes"
            className="relative h-10 w-10 rounded-full flex items-center justify-center text-slate-700 dark:text-zinc-200 shadow-[0_8px_22px_-6px_rgba(0,0,0,0.28)] cursor-pointer active:scale-[0.94] transition-transform overflow-hidden"
          >
            <LiquidGlassLayer variant="dock" className="rounded-full" />
            <RefreshCw className="relative z-10 w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              hapticTap();
              setAddSheetOpen(true);
            }}
            aria-label="Add Ticker to Watchlist"
            className="relative h-10 w-10 rounded-full flex items-center justify-center text-sky-600 dark:text-sky-400 shadow-[0_8px_22px_-6px_rgba(0,0,0,0.28)] cursor-pointer active:scale-[0.94] transition-transform overflow-hidden"
          >
            <LiquidGlassLayer variant="dock" className="rounded-full" />
            <Plus className="relative z-10 w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Mobile-Only Liquid Glass Add Ticker Bottom Sheet */}
      <GlassPopover
        open={addSheetOpen}
        onClose={() => setAddSheetOpen(false)}
        title="Add to Watchlist"
        contentClassName="space-y-3"
      >
        <form
          onSubmit={(e) => {
            handleAdd(e);
            setAddSheetOpen(false);
          }}
          className="space-y-3"
        >
          <div className="space-y-1">
            <label htmlFor="m-watch-ticker" className="text-[0.6875rem] font-semibold text-slate-500 dark:text-zinc-400">
              Ticker Symbol
            </label>
            <input
              id="m-watch-ticker"
              type="text"
              value={newTicker}
              onChange={(e) => setNewTicker(e.target.value.toUpperCase())}
              placeholder="e.g. AAPL, MSFT, VWCE"
              className="w-full rounded-xl px-3 py-2.5 text-sm font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="m-watch-target" className="text-[0.6875rem] font-semibold text-slate-500 dark:text-zinc-400">
              Target Buy Price (Optional)
            </label>
            <input
              id="m-watch-target"
              type="number"
              min={0}
              step="any"
              value={newTarget}
              onChange={(e) => setNewTarget(e.target.value)}
              placeholder="Alert when price drops below..."
              className="w-full rounded-xl px-3 py-2.5 text-sm font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-sky-500 text-white font-semibold text-sm active:scale-[0.98] transition cursor-pointer"
          >
            Add to Watchlist
          </button>
        </form>
      </GlassPopover>

      {/* Desktop Add Ticker Bar (Unchanged) */}
      <form
        onSubmit={handleAdd}
        className="hidden md:flex p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center space-x-2">
          <Bell className="w-4 h-4 text-sky-500" />
          <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
            Watchlist &amp; Price Alerts
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={newTicker}
            onChange={(e) => setNewTicker(e.target.value.toUpperCase())}
            placeholder="Ticker (e.g. AAPL)"
            className="w-36 rounded-lg px-3 py-1.5 text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
          />
          <input
            type="number"
            min={0}
            step="any"
            value={newTarget}
            onChange={(e) => setNewTarget(e.target.value)}
            placeholder="Target Buy Price"
            className="w-44 rounded-lg px-3 py-1.5 text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
          />
          <button
            type="submit"
            data-magnetic="true"
            className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold inline-flex items-center space-x-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
          <button
            type="button"
            onClick={() => fetchQuotes(items)}
            title="Refresh Quotes"
            className="h-8 w-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-[#1a1f2b] transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>

      {/* Watchlist Table */}
      <div className="rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
        {/* Mobile Card List */}
        <div ref={mobileFlipRef} className="sm:hidden divide-y divide-slate-100 dark:divide-[#1a1d26]">
          {items.length > 0 ? (
            items.map((item) => {
              const q = quotes[item.ticker];
              const sym = currSymbol(q?.quoteCurrency);
              const hit = typeof q?.price === 'number' && typeof item.targetPrice === 'number' && q.price <= item.targetPrice;
              const distPct =
                typeof q?.price === 'number' && typeof item.targetPrice === 'number' && q.price > 0
                  ? Number((((item.targetPrice - q.price) / q.price) * 100).toFixed(1))
                  : null;
              const isLeaving = leavingTickers.has(item.ticker);
              const isReturning = returningTickers.has(item.ticker);

              return (
                <SwipeToDeleteRow
                  key={item.ticker}
                  flipId={item.ticker}
                  onDelete={() => handleRemove(item.ticker)}
                  className={isLeaving ? 'apple-item-leave' : isReturning ? 'apple-item-return' : ''}
                >
                  <div
                    onClick={() => onSelectStock(item.ticker)}
                    className="p-3 flex items-center justify-between gap-2 active:bg-slate-50 dark:active:bg-[#141720] cursor-pointer transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <HoldingLogo ticker={item.ticker} name={q?.name || item.ticker} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold font-mono text-slate-900 dark:text-white">{item.ticker}</span>
                          {hit && (
                            <span className="px-1.5 py-0.5 rounded-full text-[0.625rem] font-mono font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                              HIT
                            </span>
                          )}
                        </div>
                        <div className="text-[0.625rem] text-slate-400 truncate">
                          {q?.name || (q?.loading ? 'Loading...' : item.ticker)}
                        </div>
                      </div>
                    </div>

                    <div className="text-right font-mono shrink-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        {q?.loading
                          ? '...'
                          : typeof q?.price === 'number'
                            ? `${sym}${q.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            : 'N/A'}
                      </div>
                      <div className="text-[0.625rem] flex items-center justify-end gap-1.5">
                        {typeof q?.changePct === 'number' && (
                          <span className={q.changePct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}>
                            {q.changePct >= 0 ? '+' : ''}{q.changePct}%
                          </span>
                        )}
                        {typeof item.targetPrice === 'number' && (
                          <span className="text-slate-400">
                            {distPct !== null ? `(${distPct > 0 ? `+${distPct}%` : `${distPct}%`})` : `T:${sym}${item.targetPrice}`}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </SwipeToDeleteRow>
              );
            })
          ) : (
            <div className="py-8 px-4 text-center text-xs font-mono text-slate-400">
              Your watchlist is empty. Add a ticker above to track live prices.
            </div>
          )}
        </div>

        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs font-mono">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[0.625rem] uppercase border-b border-slate-200 dark:border-[#1e222d]">
                <th className="py-2.5 px-4">Ticker</th>
                <th className="py-2.5 px-4 text-right">Live Price</th>
                <th className="py-2.5 px-4 text-right">1M Change</th>
                <th className="py-2.5 px-4 text-right">Target Price</th>
                <th className="py-2.5 px-4 text-right">Alert Status</th>
                <th className="py-2.5 px-4 text-right">Remove</th>
              </tr>
            </thead>
            <tbody ref={tableFlipRef} className="divide-y divide-slate-100 dark:divide-[#1a1d26]">
              {items.length > 0 ? (
                items.map((item) => {
                  const q = quotes[item.ticker];
                  const sym = currSymbol(q?.quoteCurrency);
                  const hit = typeof q?.price === 'number' && typeof item.targetPrice === 'number' && q.price <= item.targetPrice;
                  const distPct =
                    typeof q?.price === 'number' && typeof item.targetPrice === 'number' && q.price > 0
                      ? Number((((item.targetPrice - q.price) / q.price) * 100).toFixed(1))
                      : null;
                  const isLeaving = leavingTickers.has(item.ticker);
                  const isReturning = returningTickers.has(item.ticker);

                  return (
                    <tr
                      key={item.ticker}
                      data-flip-id={item.ticker}
                      onClick={() => onSelectStock(item.ticker)}
                      className={`hover:bg-slate-50 dark:hover:bg-[#141720] cursor-pointer transition ${
                        isLeaving ? 'apple-item-leave' : isReturning ? 'apple-item-return' : ''
                      }`}
                    >
                      <td className="py-2.5 px-4">
                        <div className="flex items-center space-x-2.5">
                          <HoldingLogo ticker={item.ticker} name={q?.name || item.ticker} />
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">{item.ticker}</div>
                            <div className="text-[0.625rem] text-slate-400 truncate max-w-44">
                              {q?.name || (q?.loading ? 'Loading...' : item.ticker)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-semibold text-slate-900 dark:text-white">
                        {q?.loading ? (
                          <span className="text-slate-400">...</span>
                        ) : typeof q?.price === 'number' ? (
                          `${sym}${q.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                        ) : (
                          <span className="text-slate-400">N/A</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {typeof q?.changePct === 'number' ? (
                          <span
                            className={`inline-flex items-center space-x-1 font-semibold ${
                              q.changePct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
                            }`}
                          >
                            {q.changePct >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                            <span>{q.changePct >= 0 ? '+' : ''}{q.changePct}%</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right text-slate-600 dark:text-zinc-300">
                        {typeof item.targetPrice === 'number'
                          ? `${sym}${item.targetPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {hit ? (
                          <span className="px-2 py-0.5 rounded-full text-[0.625rem] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                            TARGET HIT
                          </span>
                        ) : distPct !== null ? (
                          <span className="text-slate-500 dark:text-zinc-400">
                            {distPct > 0 ? `+${distPct}%` : `${distPct}%`} to target
                          </span>
                        ) : (
                          <span className="text-slate-400">Tracking</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemove(item.ticker);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition cursor-pointer"
                          title="Remove from watchlist"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Your watchlist is empty. Add a ticker above to track live prices.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
