import {
  PortfolioSummary,
  PerformanceSummaryData,
  DividendsResponse,
  DividendCalendarResponse,
  OrderRecord,
  PieRecord,
  RebalanceTarget,
  RebalanceAction,
  RateLimitStatusItem,
  InstrumentDetailResponse
} from '../types';

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || data.message || `HTTP ${res.status}`);
  }
  return data as T;
}

export const ApiService = {
  clearCache: () => request<{ success: boolean; message: string }>('/api/cache/clear', { method: 'POST' }),

  getPortfolio: (refresh = false) => request<PortfolioSummary>(`/api/portfolio${refresh ? '?refresh=true' : ''}`),

  getPerformance: (range: string) => request<PerformanceSummaryData>(`/api/performance?range=${encodeURIComponent(range)}`),

  getHeatmap: (range: string) =>
    request<{ range: string; changes: Record<string, number> }>(`/api/heatmap?range=${encodeURIComponent(range)}`),

  getDividends: () => request<DividendsResponse>('/api/dividends'),

  getDividendCalendar: () => request<DividendCalendarResponse>('/api/dividends/calendar'),

  getPies: () => request<{ count: number; pies: PieRecord[] }>('/api/pies'),

  getOrders: () => request<{ count: number; orders: OrderRecord[] }>('/api/orders'),

  calculateRebalance: (targets: RebalanceTarget[], additionalCash: number) =>
    request<{ actions: RebalanceAction[] }>('/api/rebalance', {
      method: 'POST',
      body: JSON.stringify({ targets, additionalCash })
    }),

  getRateLimits: () => request<RateLimitStatusItem[]>('/api/rate-limits'),

  getInstrumentDetail: (ticker: string, range: string = '1Y') =>
    request<InstrumentDetailResponse>(`/api/instrument/${encodeURIComponent(ticker)}?range=${encodeURIComponent(range)}`)
};
