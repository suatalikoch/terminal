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
  NewsArticle,
  FearGreedResponse,
  CryptoPricesResponse
} from '../types';

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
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

const NEWS_CLIENT_CACHE_TTL_MS = 5 * 60 * 1000;
const newsClientCache = new Map<string, { data: { articles: NewsArticle[] }; fetchedAt: number }>();
const newsInFlight = new Map<string, Promise<{ articles: NewsArticle[] }>>();

function cachedNewsRequest(key: string, url: string): Promise<{ articles: NewsArticle[] }> {
  const cached = newsClientCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < NEWS_CLIENT_CACHE_TTL_MS) {
    return Promise.resolve(cached.data);
  }
  const existing = newsInFlight.get(key);
  if (existing) return existing;

  const p = request<{ articles: NewsArticle[] }>(url)
    .then((data) => {
      newsClientCache.set(key, { data, fetchedAt: Date.now() });
      return data;
    })
    .finally(() => {
      newsInFlight.delete(key);
    });
  newsInFlight.set(key, p);
  return p;
}

export const ApiService = {
  clearCache: () => {
    newsClientCache.clear();
    newsInFlight.clear();
    return request<{ success: boolean; message: string }>('/api/cache/clear', { method: 'POST' });
  },

  getPortfolio: (refresh = false) => request<PortfolioSummary>(`/api/portfolio${refresh ? '?refresh=true' : ''}`),

  getPerformance: (range: string) => request<PerformanceSummaryData>(`/api/performance?range=${encodeURIComponent(range)}`),

  getHeatmap: (range: string) =>
    request<{ range: string; changes: Record<string, number> }>(`/api/heatmap?range=${encodeURIComponent(range)}`),

  getDividends: () => request<DividendsResponse>('/api/dividends'),

  getDividendCalendar: () => request<DividendCalendarResponse>('/api/dividends/calendar'),

  getUnifiedCalendar: () => request<{ count: number; events: UnifiedCalendarEvent[] }>('/api/calendar'),

  getPies: () => request<{ count: number; pies: PieRecord[] }>('/api/pies'),

  getOrders: () => request<{ count: number; orders: OrderRecord[] }>('/api/orders'),

  getTransactions: () => request<{ count: number; transactions: CashTransactionRecord[] }>('/api/transactions'),

  calculateRebalance: (targets: RebalanceTarget[], additionalCash: number) =>
    request<{ actions: RebalanceAction[] }>('/api/rebalance', {
      method: 'POST',
      body: JSON.stringify({ targets, additionalCash })
    }),

  getRateLimits: () => request<RateLimitStatusItem[]>('/api/rate-limits'),

  getInstrumentDetail: (ticker: string, range: string = '1Y') =>
    request<InstrumentDetailResponse>(`/api/instrument/${encodeURIComponent(ticker)}?range=${encodeURIComponent(range)}`),

  searchTickers: (query: string) =>
    request<{
      results: Array<{ symbol: string; name: string; exchange: string; type: string; sector?: string }>;
    }>(`/api/tickers/search?q=${encodeURIComponent(query)}`),

  getStockNews: () => cachedNewsRequest('stocks', '/api/news/stocks'),

  getMacroNews: () => cachedNewsRequest('macro', '/api/news/macro'),

  getFearGreed: () => request<FearGreedResponse>('/api/market/fear-greed'),

  getCryptoPrices: (currency: string = 'EUR') =>
    request<CryptoPricesResponse>(`/api/crypto/prices?currency=${encodeURIComponent(currency)}`)
};
