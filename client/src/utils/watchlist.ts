export interface WatchItem {
  ticker: string;
  targetPrice?: number;
}

const WATCHLIST_STORAGE_KEY = 'p212_watchlist';

export const DEFAULT_WATCHLIST: WatchItem[] = [
  { ticker: 'AAPL', targetPrice: 210 },
  { ticker: 'MSFT', targetPrice: 400 },
  { ticker: 'NVDA', targetPrice: 120 },
  { ticker: 'SPY', targetPrice: 550 }
];

export function loadWatchlist(): WatchItem[] {
  try {
    const raw = localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return DEFAULT_WATCHLIST;
}

export function saveWatchlist(items: WatchItem[]): void {
  localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(items));
}

export function isInWatchlist(ticker: string, items: WatchItem[] = loadWatchlist()): boolean {
  const upper = ticker.trim().toUpperCase();
  return items.some((item) => item.ticker.trim().toUpperCase() === upper);
}

export function toggleWatchlistTicker(ticker: string, targetPrice?: number): boolean {
  const upper = ticker.trim().toUpperCase();
  const current = loadWatchlist();
  const exists = current.some((item) => item.ticker.trim().toUpperCase() === upper);
  const next = exists
    ? current.filter((item) => item.ticker.trim().toUpperCase() !== upper)
    : [...current, { ticker: upper, ...(targetPrice && targetPrice > 0 ? { targetPrice } : {}) }];
  saveWatchlist(next);
  return !exists;
}
