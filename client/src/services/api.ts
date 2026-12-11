import {
  PortfolioSummary,
  PerformanceSummaryData,
  DividendsResponse,
  DividendCalendarResponse,
  UnifiedCalendarEvent,
  OrderRecord,
  PieRecord,
  CashTransactionRecord,
  RebalanceTarget,
  RebalanceAction,
  RateLimitStatusItem,
  InstrumentDetailResponse,
  InstrumentFinancials,
  NewsArticle,
  FearGreedResponse,
  CryptoPricesResponse,
  PortfolioSnapshotRecord
} from '../types';

const API_URL_STORAGE_KEY = 'p212_api_base_url';

const DEFAULT_API_BASE = (
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL || ''
).replace(/\/+$/, '');

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

export function getDefaultApiBaseUrl(): string {
  return DEFAULT_API_BASE;
}

export function getApiBaseUrl(): string {
  try {
    const stored = normalizeBaseUrl(localStorage.getItem(API_URL_STORAGE_KEY) || '');
    return stored || DEFAULT_API_BASE;
  } catch {
    return DEFAULT_API_BASE;
  }
}

export function setApiBaseUrl(url: string): void {
  const cleaned = normalizeBaseUrl(url);
  try {
    if (!cleaned || cleaned === DEFAULT_API_BASE) {
      localStorage.removeItem(API_URL_STORAGE_KEY);
    } else {
      localStorage.setItem(API_URL_STORAGE_KEY, cleaned);
    }
  } catch {
    // ignore storage errors
  }
  apiCache.clear();
}

export function buildApiUrl(path: string): string {
  const base = getApiBaseUrl();
  return base && path.startsWith('/') ? `${base}${path}` : path;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const fullUrl = buildApiUrl(url);
  const res = await fetch(fullUrl, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  const text = await res.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText || 'Server error'}`);
      }
      throw new Error('Invalid JSON response from server');
    }
  }
  if (!res.ok) {
    throw new Error(data?.error || data?.message || `HTTP ${res.status}`);
  }
  return data as T;
}

const PORTFOLIO_STORAGE_KEY = 'p212_cache_portfolio_v1';
const SNAPSHOT_PREFIX = 'p212_snap_v1:';
const NEWS_CLIENT_CACHE_TTL_MS = 5 * 60 * 1000;

export interface OfflineStatus {
  isOffline: boolean;
  lastSyncedAt: number | null;
}

let offlineStatus: OfflineStatus = {
  isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
  lastSyncedAt: null
};
const offlineListeners = new Set<(status: OfflineStatus) => void>();

function notifyOfflineStatus(next: Partial<OfflineStatus>): void {
  const merged: OfflineStatus = {
    isOffline: next.isOffline ?? offlineStatus.isOffline,
    lastSyncedAt: next.lastSyncedAt !== undefined ? next.lastSyncedAt : offlineStatus.lastSyncedAt
  };
  if (merged.isOffline === offlineStatus.isOffline && merged.lastSyncedAt === offlineStatus.lastSyncedAt) {
    return;
  }
  offlineStatus = merged;
  offlineListeners.forEach((cb) => cb(offlineStatus));
}

export function getOfflineStatus(): OfflineStatus {
  return offlineStatus;
}

export function subscribeOfflineStatus(cb: (status: OfflineStatus) => void): () => void {
  offlineListeners.add(cb);
  cb(offlineStatus);
  return () => {
    offlineListeners.delete(cb);
  };
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => notifyOfflineStatus({ isOffline: false }));
  window.addEventListener('offline', () => notifyOfflineStatus({ isOffline: true }));
}

const apiCache = new Map<string, { data: unknown; fetchedAt: number }>();
const inFlightRequests = new Map<string, Promise<unknown>>();

function readStoredPortfolio(): PortfolioSummary | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(PORTFOLIO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data?: PortfolioSummary; fetchedAt?: number };
    if (parsed?.data && Array.isArray(parsed.data.positions)) {
      if (parsed.fetchedAt && !offlineStatus.lastSyncedAt) {
        offlineStatus = { ...offlineStatus, lastSyncedAt: parsed.fetchedAt };
      }
      return parsed.data;
    }
  } catch {
    // ignore corrupt cache
  }
  return null;
}

function writeStoredPortfolio(data: PortfolioSummary): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PORTFOLIO_STORAGE_KEY, JSON.stringify({ data, fetchedAt: Date.now() }));
  } catch {
    // ignore quota errors
  }
}

function readSnapshot<T>(key: string): { data: T; fetchedAt: number } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${SNAPSHOT_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data?: T; fetchedAt?: number };
    if (parsed && parsed.data !== undefined) {
      return { data: parsed.data, fetchedAt: parsed.fetchedAt || Date.now() };
    }
  } catch {
    // ignore corrupt cache
  }
  return null;
}

function writeSnapshot<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  const payload = JSON.stringify({ data, fetchedAt: Date.now() });
  try {
    localStorage.setItem(`${SNAPSHOT_PREFIX}${key}`, payload);
  } catch {
    // Evict older instrument snapshots on quota exceeded and retry once
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (k && k.startsWith(`${SNAPSHOT_PREFIX}instrument:`)) {
          toRemove.push(k);
        }
      }
      toRemove.slice(0, 10).forEach((k) => localStorage.removeItem(k));
      localStorage.setItem(`${SNAPSHOT_PREFIX}${key}`, payload);
    } catch {
      // ignore if still full
    }
  }
}

function cachedGet<T>(
  key: string,
  url: string,
  ttlMs: number,
  options?: { forceRefresh?: boolean; persistSnapshot?: boolean; onSuccess?: (data: T) => void }
): Promise<T> {
  const persist = options?.persistSnapshot !== false;

  if (!options?.forceRefresh) {
    const cached = apiCache.get(key);
    if (cached && Date.now() - cached.fetchedAt < ttlMs) {
      return Promise.resolve(cached.data as T);
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false && persist) {
      const snap = readSnapshot<T>(key);
      if (snap) {
        apiCache.set(key, { data: snap.data, fetchedAt: Date.now() });
        notifyOfflineStatus({ isOffline: true, lastSyncedAt: snap.fetchedAt });
        return Promise.resolve(snap.data);
      }
    }
  }

  const existing = inFlightRequests.get(key);
  if (existing && !options?.forceRefresh) {
    return existing as Promise<T>;
  }

  const p = request<T>(url)
    .then((data) => {
      const now = Date.now();
      apiCache.set(key, { data, fetchedAt: now });
      if (persist) writeSnapshot(key, data);
      notifyOfflineStatus({ isOffline: false, lastSyncedAt: now });
      options?.onSuccess?.(data);
      return data;
    })
    .catch((err) => {
      if (persist) {
        const snap = readSnapshot<T>(key);
        if (snap) {
          apiCache.set(key, { data: snap.data, fetchedAt: Date.now() });
          notifyOfflineStatus({ isOffline: true, lastSyncedAt: snap.fetchedAt });
          return snap.data;
        }
      }
      throw err;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, p);
  return p;
}

export const ApiService = {
  clearCache: () => {
    apiCache.clear();
    inFlightRequests.clear();
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(PORTFOLIO_STORAGE_KEY);
        const snapKeys: string[] = [];
        for (let i = 0; i < localStorage.length; i += 1) {
          const k = localStorage.key(i);
          if (k && k.startsWith(SNAPSHOT_PREFIX)) snapKeys.push(k);
        }
        snapKeys.forEach((k) => localStorage.removeItem(k));
      } catch {
        // ignore
      }
    }
    return request<{ success: boolean; message: string }>('/api/cache/clear', { method: 'POST' });
  },

  getCachedPortfolio: (): PortfolioSummary | null => {
    const mem = apiCache.get('portfolio');
    if (mem) return mem.data as PortfolioSummary;
    return readStoredPortfolio();
  },

  getPortfolio: (refresh = false) =>
    cachedGet<PortfolioSummary>(
      'portfolio',
      `/api/portfolio${refresh ? '?refresh=true' : ''}`,
      8_000,
      {
        forceRefresh: refresh,
        onSuccess: writeStoredPortfolio
      }
    ),

  getCachedPerformanceLocal: (range: string): PerformanceSummaryData | null => {
    try {
      const raw = localStorage.getItem(`p212_perf_cache_${range}`);
      return raw ? (JSON.parse(raw) as PerformanceSummaryData) : null;
    } catch {
      return null;
    }
  },

  getPerformance: (range: string) =>
    cachedGet<PerformanceSummaryData>(
      `performance:${range}`,
      `/api/performance?range=${encodeURIComponent(range)}`,
      180_000,
      {
        onSuccess: (data) => {
          try {
            localStorage.setItem(`p212_perf_cache_${range}`, JSON.stringify(data));
          } catch {
            // ignore quota errors
          }
        }
      }
    ),

  getHeatmap: (range: string) =>
    cachedGet<{ range: string; changes: Record<string, number> }>(
      `heatmap:${range}`,
      `/api/heatmap?range=${encodeURIComponent(range)}`,
      45_000
    ),

  getDividends: () => cachedGet<DividendsResponse>('dividends', '/api/dividends', 60_000),

  getDividendCalendar: () =>
    cachedGet<DividendCalendarResponse>('dividends:calendar', '/api/dividends/calendar', 60_000),

  getUnifiedCalendar: () =>
    cachedGet<{ count: number; events: UnifiedCalendarEvent[] }>('calendar', '/api/calendar', 60_000),

  getPies: () => cachedGet<{ count: number; pies: PieRecord[] }>('pies', '/api/pies', 60_000),

  getOrders: () => cachedGet<{ count: number; orders: OrderRecord[] }>('orders', '/api/orders', 60_000),

  getTransactions: () =>
    cachedGet<{ count: number; transactions: CashTransactionRecord[] }>('transactions', '/api/transactions', 60_000),

  calculateRebalance: (targets: RebalanceTarget[], additionalCash: number) =>
    request<{ actions: RebalanceAction[] }>('/api/rebalance', {
      method: 'POST',
      body: JSON.stringify({ targets, additionalCash })
    }),

  getRateLimits: () => request<RateLimitStatusItem[]>('/api/rate-limits'),

  getInstrumentDetail: (ticker: string, range: string = '1Y') =>
    cachedGet<InstrumentDetailResponse>(
      `instrument:${ticker}:${range}`,
      `/api/instrument/${encodeURIComponent(ticker)}?range=${encodeURIComponent(range)}`,
      range === '1D' ? 30_000 : 120_000
    ),

  getInstrumentFinancials: (ticker: string) =>
    cachedGet<InstrumentFinancials>(
      `instrument_fin:${ticker}`,
      `/api/instrument/${encodeURIComponent(ticker)}/financials`,
      300_000
    ),

  searchTickers: (query: string) =>
    request<{
      results: Array<{ symbol: string; name: string; exchange: string; type: string; sector?: string }>;
    }>(`/api/tickers/search?q=${encodeURIComponent(query)}`),

  getStockNews: () =>
    cachedGet<{ articles: NewsArticle[] }>('news:stocks', '/api/news/stocks', NEWS_CLIENT_CACHE_TTL_MS),

  getMacroNews: () =>
    cachedGet<{ articles: NewsArticle[] }>('news:macro', '/api/news/macro', NEWS_CLIENT_CACHE_TTL_MS),

  getFearGreed: () =>
    cachedGet<FearGreedResponse>('market:fear-greed', '/api/market/fear-greed', 5 * 60 * 1000),

  getCryptoPrices: async (currency: string = 'EUR'): Promise<CryptoPricesResponse> => {
    const key = `crypto:prices:${currency}`;
    const cached = apiCache.get(key);
    if (cached && Date.now() - cached.fetchedAt < 30_000) {
      return cached.data as CryptoPricesResponse;
    }
    try {
      const res = await request<CryptoPricesResponse>(
        `/api/crypto/prices?currency=${encodeURIComponent(currency)}`
      );
      if (res?.quotes?.length) {
        apiCache.set(key, { data: res, fetchedAt: Date.now() });
        writeSnapshot(key, res);
        return res;
      }
    } catch {
      // Fallback to direct CoinGecko spot API below
    }

    try {
      const vs = currency.toLowerCase();
      const map: Array<{ id: string; symbol: string; name: string }> = [
        { id: 'bitcoin', symbol: 'BTC', name: 'Bitcoin' },
        { id: 'ethereum', symbol: 'ETH', name: 'Ethereum' },
        { id: 'solana', symbol: 'SOL', name: 'Solana' },
        { id: 'binancecoin', symbol: 'BNB', name: 'BNB' },
        { id: 'ripple', symbol: 'XRP', name: 'XRP' },
        { id: 'cardano', symbol: 'ADA', name: 'Cardano' },
        { id: 'avalanche-2', symbol: 'AVAX', name: 'Avalanche' },
        { id: 'chainlink', symbol: 'LINK', name: 'Chainlink' },
        { id: 'polkadot', symbol: 'DOT', name: 'Polkadot' },
        { id: 'sui', symbol: 'SUI', name: 'Sui' }
      ];
      const ids = map.map((m) => m.id).join(',');
      const cgRes = await fetch(
        `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=${encodeURIComponent(vs)}&include_24hr_change=true&include_market_cap=true`
      );
      if (cgRes.ok) {
        const json = (await cgRes.json()) as Record<string, Record<string, number>>;
        const quotes = map
          .filter((m) => typeof json[m.id]?.[vs] === 'number')
          .map((m) => ({
            id: m.id,
            symbol: m.symbol,
            name: m.name,
            price: Number(json[m.id][vs]),
            change24h: Number((json[m.id][`${vs}_24h_change`] ?? 0).toFixed(2)),
            marketCap: Number(json[m.id][`${vs}_market_cap`] ?? 0)
          }));
        if (quotes.length > 0) {
          const out: CryptoPricesResponse = { currency: currency.toUpperCase(), quotes };
          apiCache.set(key, { data: out, fetchedAt: Date.now() });
          writeSnapshot(key, out);
          return out;
        }
      }
    } catch {
      // ignore direct CoinGecko failure; fallback to offline snapshot
    }

    const snap = readSnapshot<CryptoPricesResponse>(key);
    if (snap) {
      notifyOfflineStatus({ isOffline: true, lastSyncedAt: snap.fetchedAt });
      return snap.data;
    }
    return { currency: currency.toUpperCase(), quotes: [] };
  },

  getSnapshots: () =>
    cachedGet<{ count: number; snapshots: PortfolioSnapshotRecord[] }>('snapshots', '/api/snapshots', 60_000)
};
