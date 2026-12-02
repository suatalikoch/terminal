import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Plus, Trash2, RefreshCw, TrendingUp, TrendingDown } from 'lucide-react';
import { ApiService } from '../services/api';
import { HoldingLogo } from './HoldingLogo';
import { WatchItem, loadWatchlist, saveWatchlist } from '../utils/watchlist';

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
  };

  const handleRemove = (ticker: string) => {
    setItems((prev) => prev.filter((i) => i.ticker !== ticker));
  };

  const currSymbol = (c?: string) => (c === 'EUR' ? '€' : c === 'USD' ? '$' : c === 'GBP' ? '£' : `${c || currency} `);

  return (
    <div className="space-y-4">
      {/* Add Ticker Bar */}
      <form
        onSubmit={handleAdd}
        className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs flex flex-wrap items-center justify-between gap-3"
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
            className="w-36 rounded-lg px-3 py-1.5 text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold inline-flex items-center space-x-1 transition cursor-pointer"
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
        <div className="sm:hidden divide-y divide-slate-100 dark:divide-[#1a1d26]">
          {items.length > 0 ? (
            items.map((item) => {
              const q = quotes[item.ticker];
              const sym = currSymbol(q?.quoteCurrency);
              const hit = typeof q?.price === 'number' && typeof item.targetPrice === 'number' && q.price <= item.targetPrice;
              const distPct =
                typeof q?.price === 'number' && typeof item.targetPrice === 'number' && q.price > 0
                  ? Number((((item.targetPrice - q.price) / q.price) * 100).toFixed(1))
                  : null;

              return (
                <div
                  key={item.ticker}
                  onClick={() => onSelectStock(item.ticker)}
                  className="p-3 flex items-center justify-between gap-2 active:bg-slate-50 dark:active:bg-[#141720] cursor-pointer transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <HoldingLogo ticker={item.ticker} name={q?.name || item.ticker} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold font-mono text-slate-900 dark:text-white">{item.ticker}</span>
                        {hit && (
                          <span className="px-1.5 py-0.2 rounded-full text-[9px] font-mono font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                            HIT
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {q?.name || (q?.loading ? 'Loading...' : item.ticker)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right font-mono">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        {q?.loading
                          ? '...'
                          : typeof q?.price === 'number'
                            ? `${sym}${q.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            : 'N/A'}
                      </div>
                      <div className="text-[10px] flex items-center justify-end gap-1.5">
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
                  </div>
                </div>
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
              <tr className="bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[10px] uppercase border-b border-slate-200 dark:border-[#1e222d]">
                <th className="py-2.5 px-4">Ticker</th>
                <th className="py-2.5 px-4 text-right">Live Price</th>
                <th className="py-2.5 px-4 text-right">1M Change</th>
                <th className="py-2.5 px-4 text-right">Target Price</th>
                <th className="py-2.5 px-4 text-right">Alert Status</th>
                <th className="py-2.5 px-4 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a1d26]">
              {items.length > 0 ? (
                items.map((item) => {
                  const q = quotes[item.ticker];
                  const sym = currSymbol(q?.quoteCurrency);
                  const hit = typeof q?.price === 'number' && typeof item.targetPrice === 'number' && q.price <= item.targetPrice;
                  const distPct =
                    typeof q?.price === 'number' && typeof item.targetPrice === 'number' && q.price > 0
                      ? Number((((item.targetPrice - q.price) / q.price) * 100).toFixed(1))
                      : null;

                  return (
                    <tr
                      key={item.ticker}
                      onClick={() => onSelectStock(item.ticker)}
                      className="hover:bg-slate-50 dark:hover:bg-[#141720] cursor-pointer transition"
                    >
                      <td className="py-2.5 px-4">
                        <div className="flex items-center space-x-2.5">
                          <HoldingLogo ticker={item.ticker} name={q?.name || item.ticker} />
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">{item.ticker}</div>
                            <div className="text-[10px] text-slate-400 truncate max-w-[180px]">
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
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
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
