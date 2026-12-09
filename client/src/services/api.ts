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
const NEWS_CLIENT_CACHE_TTL_MS = 5 * 60 * 1000;

const apiCache = new Map<string, { data: unknown; fetchedAt: number }>();
const inFlightRequests = new Map<string, Promise<unknown>>();

function readStoredPortfolio(): PortfolioSummary | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(PORTFOLIO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data?: PortfolioSummary; fetchedAt?: number };
    if (parsed?.data && Array.isArray(parsed.data.positions)) {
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

function cachedGet<T>(
  key: string,
  url: string,
  ttlMs: number,
  options?: { forceRefresh?: boolean; onSuccess?: (data: T) => void }
): Promise<T> {
  if (!options?.forceRefresh) {
    const cached = apiCache.get(key);
    if (cached && Date.now() - cached.fetchedAt < ttlMs) {
      return Promise.resolve(cached.data as T);
    }
  }

  const existing = inFlightRequests.get(key);
  if (existing && !options?.forceRefresh) {
    return existing as Promise<T>;
  }

  const p = request<T>(url)
    .then((data) => {
      apiCache.set(key, { data, fetchedAt: Date.now() });
      options?.onSuccess?.(data);
      return data;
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

  getPerformance: (range: string) =>
    cachedGet<PerformanceSummaryData>(
      `performance:${range}`,
      `/api/performance?range=${encodeURIComponent(range)}`,
      45_000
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

  getCryptoPrices: (currency: string = 'EUR') =>
    cachedGet<CryptoPricesResponse>(
      `crypto:prices:${currency}`,
      `/api/crypto/prices?currency=${encodeURIComponent(currency)}`,
      30_000
    ),

  getSnapshots: () =>
    cachedGet<{ count: number; snapshots: PortfolioSnapshotRecord[] }>('snapshots', '/api/snapshots', 60_000)
};
