import {
  AccountCash,
  RawPosition,
  DividendRecord,
  OrderRecord,
  CashTransactionRecord,
  PieRecord,
  T212Environment,
  PortfolioSummary
} from './types.js';
import { enrichPortfolio } from './analytics.js';
import { resolveMetadata, isAccumulatingEtf } from './metadata.js';
import { fetchTrailingDividendYield } from './marketData.js';
import { dbService } from './db.js';
import { emitLog } from './logger.js';

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

export interface EndpointRateSpec {
  id: string;
  pattern: RegExp;
  minIntervalMs: number;
  description: string;
  officialLimit: string;
}

export const ENDPOINT_RATE_SPECS: EndpointRateSpec[] = [
  { id: 'portfolio', pattern: /^\/equity\/portfolio/, minIntervalMs: 1000, description: 'Open Positions', officialLimit: '1 req / 1s' },
  { id: 'cash', pattern: /^\/equity\/account\/cash/, minIntervalMs: 5000, description: 'Account Cash', officialLimit: '1 req / 5s' },
  { id: 'pie_detail', pattern: /^\/equity\/pies\/\d+/, minIntervalMs: 5500, description: 'Pie Details', officialLimit: '1 req / 5s' },
  { id: 'pies', pattern: /^\/equity\/pies/, minIntervalMs: 31000, description: 'AutoInvest Pies', officialLimit: '1 req / 30s' },
  { id: 'history_dividends', pattern: /^\/equity\/history\/dividends/, minIntervalMs: 3000, description: 'Dividends Ledger', officialLimit: '20 req / 60s' },
  { id: 'history_orders', pattern: /^\/equity\/history\/orders/, minIntervalMs: 3000, description: 'Orders Ledger', officialLimit: '20 req / 60s' },
  { id: 'history_transactions', pattern: /^\/equity\/history\/transactions/, minIntervalMs: 3000, description: 'Cash Transactions', officialLimit: '20 req / 60s' },
  { id: 'orders', pattern: /^\/equity\/orders/, minIntervalMs: 3000, description: 'Active Orders', officialLimit: '20 req / 60s' }
];

export interface RateLimitStatusItem {
  id: string;
  description: string;
  officialLimit: string;
  configuredIntervalMs: number;
  dynamicIntervalMs: number;
  lastRequestTime: number;
  lastSuccessfulFetch: number;
  remaining?: number;
  reset?: number;
  totalCallsRequested: number;
  totalNetworkCallsMade: number;
  totalServedFromCacheUnderRateLimit: number;
  total429Backoffs: number;
  status: 'OPTIMAL_MAX_RATE' | 'COOLDOWN' | 'BACKOFF_429';
  retryAfterUntil?: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const BGN_TO_EUR_RATE = 1.95583;
const BULGARIA_EURO_DATE_MS = new Date('2026-01-01T00:00:00Z').getTime();

function normalizeDividendAmountToEur(item: any, paidOn: string): number {
  const paidTime = new Date(paidOn).getTime();
  const isPreEuro = !isNaN(paidTime) && paidTime < BULGARIA_EURO_DATE_MS;
  const rawAmount = Number(item.amount ?? 0) || 0;
  const amountInEuro = Number(item.amountInEuro ?? 0) || 0;
  const itemCurr = String(item.currency || (isPreEuro ? 'BGN' : 'EUR')).toUpperCase();

  if (itemCurr === 'BGN' || isPreEuro) {
    if (amountInEuro > 0) return amountInEuro;
    if (itemCurr !== 'EUR') {
      return Number((rawAmount / BGN_TO_EUR_RATE).toFixed(6));
    }
  }

  return rawAmount > 0 ? rawAmount : amountInEuro;
}

export function cleanT212Path(rawPath: string): string {
  if (!rawPath) return '';
  let path = rawPath.trim();
  try {
    if (path.startsWith('http://') || path.startsWith('https://')) {
      const parsed = new URL(path);
      path = parsed.pathname + parsed.search;
    }
  } catch {
    // ignore
  }
  path = path.replace(/^\/?api\/v0/, '');
  return path.startsWith('/') ? path : `/${path}`;
}

export class Trading212Service {
  private cache = new Map<string, CacheEntry<any>>();
  private inFlight = new Map<string, Promise<any>>();
  private rateLimitTrackers = new Map<string, RateLimitStatusItem>();
  private inMemoryApiKey = process.env.T212_API_KEY || '';
  private inMemoryApiSecret = process.env.T212_API_SECRET || '';
  private inMemoryEnv: T212Environment = (process.env.T212_ENV as T212Environment) || 'demo';

  public setCredentials(apiKey: string, apiSecret: string = '', env: T212Environment) {
    this.inMemoryApiKey = apiKey.trim();
    this.inMemoryApiSecret = apiSecret.trim();
    this.inMemoryEnv = env;
    this.cache.clear();
    this.inFlight.clear();
    this.rateLimitTrackers.clear();
  }

  public clearCache() {
    this.cache.clear();
    this.inFlight.clear();
  }

  private getEffectiveKey(k?: string) {
    return (k ?? this.inMemoryApiKey).trim();
  }
  private getEffectiveSecret(s?: string) {
    return (s ?? this.inMemoryApiSecret).trim();
  }
  private getEffectiveEnv(e?: string): T212Environment {
    const v = (e ?? this.inMemoryEnv).toLowerCase();
    return v === 'live' ? 'live' : 'demo';
  }
  private getBaseUrl(env: T212Environment) {
    return env === 'live' ? 'https://live.trading212.com/api/v0' : 'https://demo.trading212.com/api/v0';
  }

  private buildAuthHeader(apiKey: string, apiSecret?: string): string {
    const key = apiKey.trim();
    const secret = (apiSecret || '').trim();
    if (key.toLowerCase().startsWith('basic ')) return key;
    if (key.includes(':')) return `Basic ${Buffer.from(key).toString('base64')}`;
    if (key && secret) return `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}`;
    return key;
  }

  private getRateTracker(endpoint: string, apiKey: string, env: T212Environment) {
    const spec = ENDPOINT_RATE_SPECS.find((s) => s.pattern.test(endpoint)) || {
      id: 'default',
      pattern: /.*/,
      minIntervalMs: 2000,
      description: 'General Endpoint',
      officialLimit: 'Dynamic'
    };
    const trackerKey = `${apiKey.slice(0, 6)}_${env}_${spec.id}`;
    let tracker = this.rateLimitTrackers.get(trackerKey);
    if (!tracker) {
      tracker = {
        id: spec.id,
        description: spec.description,
        officialLimit: spec.officialLimit,
        configuredIntervalMs: spec.minIntervalMs,
        dynamicIntervalMs: spec.minIntervalMs,
        lastRequestTime: 0,
        lastSuccessfulFetch: 0,
        totalCallsRequested: 0,
        totalNetworkCallsMade: 0,
        totalServedFromCacheUnderRateLimit: 0,
        total429Backoffs: 0,
        status: 'OPTIMAL_MAX_RATE'
      };
      this.rateLimitTrackers.set(trackerKey, tracker);
    }
    return tracker;
  }

  public getAllRateLimitStatuses(apiKey?: string, env?: string): RateLimitStatusItem[] {
    const key = this.getEffectiveKey(apiKey);
    const environment = this.getEffectiveEnv(env);
    return ENDPOINT_RATE_SPECS.map((spec) =>
      this.getRateTracker(spec.pattern.source.replace('^', '').replace(/\\d\+/g, '1').replace(/\\/g, ''), key, environment)
    );
  }

  private async fetchT212<T>(
    endpoint: string,
    apiKey: string,
    apiSecret: string | undefined,
    env: T212Environment,
    retryCount = 0,
    forceBypassCache = false
  ): Promise<T> {
    const url = `${this.getBaseUrl(env)}${endpoint}`;
    const authHeader = this.buildAuthHeader(apiKey, apiSecret);
    const cacheKey = `${apiKey.slice(0, 6)}_${env}_${endpoint}`;
    const tracker = this.getRateTracker(endpoint, apiKey, env);
    tracker.totalCallsRequested++;

    const now = Date.now();
    const cached = this.cache.get(cacheKey);

    if (tracker.retryAfterUntil && now < tracker.retryAfterUntil) {
      if (cached) {
        tracker.totalServedFromCacheUnderRateLimit++;
        tracker.status = 'BACKOFF_429';
        return cached.data as T;
      }
      const waitMs = tracker.retryAfterUntil - now;
      emitLog('WARN', 'T212', `429 cooldown active for ${endpoint} — waiting ${waitMs}ms`);
      await sleep(waitMs);
    }

    const elapsed = now - tracker.lastRequestTime;
    if (!forceBypassCache && cached && elapsed < tracker.dynamicIntervalMs) {
      tracker.totalServedFromCacheUnderRateLimit++;
      tracker.status = 'OPTIMAL_MAX_RATE';
      return cached.data as T;
    }

    const existingFlight = this.inFlight.get(cacheKey);
    if (existingFlight) return existingFlight as Promise<T>;

    const hasRemainingQuota = tracker.remaining !== undefined ? tracker.remaining > 1 : false;
    if (elapsed < tracker.dynamicIntervalMs && !cached && !hasRemainingQuota) {
      const waitMs = tracker.dynamicIntervalMs - elapsed;
      emitLog('WARN', 'T212', `Rate-limit pacing on ${endpoint} — waiting ${waitMs}ms`);
      await sleep(waitMs);
    }

    const promise = (async () => {
      try {
        tracker.lastRequestTime = Date.now();
        tracker.totalNetworkCallsMade++;

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);
        const response = await fetch(url, {
          method: 'GET',
          signal: controller.signal,
          headers: { Authorization: authHeader, 'Content-Type': 'application/json' }
        });
        clearTimeout(timeoutId);

        const hLimit = response.headers.get('x-ratelimit-limit');
        const hPeriod = response.headers.get('x-ratelimit-period');
        const hRemaining = response.headers.get('x-ratelimit-remaining');
        const hReset = response.headers.get('x-ratelimit-reset');
        const hRetryAfter = response.headers.get('retry-after');

        if (hLimit) tracker.dynamicIntervalMs = tracker.configuredIntervalMs;
        if (hPeriod && hLimit && Number(hLimit) > 0) {
          tracker.dynamicIntervalMs = Math.max(900, Math.ceil((Number(hPeriod) * 1000) / Number(hLimit)) + 50);
        }
        if (hRemaining != null) tracker.remaining = Number(hRemaining);
        if (hReset != null) tracker.reset = Number(hReset);

        if (response.status === 429) {
          tracker.total429Backoffs++;
          tracker.status = 'BACKOFF_429';
          const waitMs = (Number(hRetryAfter) || 5) * 1000 + 400;
          tracker.retryAfterUntil = Date.now() + waitMs;
          emitLog(
            'WARN',
            'T212',
            `429 Rate Limit on ${endpoint} (retry ${retryCount + 1}/2, backoff ${waitMs}ms${cached ? ', serving stale cache' : ''})`
          );
          if (cached) return cached.data as T;
          if (retryCount < 2) {
            await sleep(waitMs);
            return this.fetchT212<T>(endpoint, apiKey, apiSecret, env, retryCount + 1, forceBypassCache);
          }
          throw new Error(`Trading 212 rate limit exceeded (429) on ${endpoint}`);
        }

        if (response.status === 401 || response.status === 403) {
          throw new Error(`Authentication failed (${response.status}) for Trading 212 [${env.toUpperCase()}].`);
        }

        if (!response.ok) {
          throw new Error(`Trading 212 API error ${response.status} on ${endpoint}`);
        }

        const data = (await response.json()) as T;
        tracker.lastSuccessfulFetch = Date.now();
        tracker.status = 'OPTIMAL_MAX_RATE';
        this.cache.set(cacheKey, { data, timestamp: Date.now() });
        return data;
      } finally {
        this.inFlight.delete(cacheKey);
      }
    })();

    this.inFlight.set(cacheKey, promise);
    return promise;
  }

  public async verifyConnection(apiKey: string, apiSecret: string = '', env: T212Environment) {
    try {
      const cash = await this.fetchT212<AccountCash>('/equity/account/cash', apiKey, apiSecret, env, 0, true);
      return { success: true, message: `Connected to Trading 212 (${env.toUpperCase()})`, cash };
    } catch (err: any) {
      return { success: false, message: err.message || 'Connection failed' };
    }
  }

  private buildPieRecord(detail: any, fallbackP: any, idx: number, posMap: Map<string, RawPosition>): PieRecord {
    const settings = detail.settings || fallbackP;
    const resultObj = detail.result || fallbackP.result || {};
    const rawInstruments = Array.isArray(detail.instruments) ? detail.instruments : [];

    const instruments = rawInstruments.map((inst: any) => {
      const ticker = inst.ticker || 'UNKNOWN';
      const meta = resolveMetadata(ticker);
      const pos = posMap.get(ticker);
      const ownedQuantity = Number(inst.ownedQuantity ?? pos?.pieQuantity ?? 0);
      const res = inst.result || {};
      const investedValue = Number(res.priceAvgInvestedValue ?? 0);
      const value = Number(res.priceAvgValue ?? (pos ? ownedQuantity * pos.currentPrice : 0));
      const pnl = Number(res.priceAvgResult ?? value - investedValue);
      return {
        ticker,
        name: meta.name,
        targetShare: Number(inst.expectedShare ?? 0),
        currentShare: Number(inst.currentShare ?? 0),
        ownedQuantity: Number(ownedQuantity.toFixed(4)),
        investedValue: Number(investedValue.toFixed(2)),
        value: Number(value.toFixed(2)),
        result: Number(pnl.toFixed(2))
      };
    });

    const invested =
      Number(resultObj.priceAvgInvestedValue ?? 0) ||
      instruments.reduce((s: number, x: any) => s + x.investedValue, 0);
    const value =
      Number(resultObj.priceAvgValue ?? 0) ||
      instruments.reduce((s: number, x: any) => s + x.value, 0);
    const result = Number(resultObj.priceAvgResult ?? value - invested);
    const yieldPct = invested > 0 ? Number(((result / invested) * 100).toFixed(2)) : 0;

    return {
      id: Number(settings.id ?? fallbackP.id ?? idx + 1),
      name: settings.name || `Pie #${idx + 1}`,
      status: String(detail.status || settings.status || 'ACTIVE').toUpperCase(),
      progress: Number(detail.progress ?? 1),
      yield: yieldPct,
      result: Number(result.toFixed(2)),
      cash: Number(detail.cash ?? 0),
      invested: Number(invested.toFixed(2)),
      value: Number(value.toFixed(2)),
      dividendCashAction: settings.dividendCashAction || 'REINVEST',
      instruments
    };
  }

  public async getPies(
    apiKey?: string,
    apiSecret?: string,
    env?: string,
    positions: RawPosition[] = [],
    forceRefresh = false
  ): Promise<PieRecord[]> {
    const key = this.getEffectiveKey(apiKey);
    const secret = this.getEffectiveSecret(apiSecret);
    const environment = this.getEffectiveEnv(env);
    if (!key) throw new Error('T212_API_KEY is not configured in server/.env');

    const cacheKey = `pies_summary_${key.slice(0, 8)}_${environment}`;
    const PIES_FRESH_MS = 60_000; // 60 seconds (T212 /equity/pies has a ~30s rate limit)
    const PIES_STALE_MS = 900_000; // 15 minutes stale-while-revalidate
    const cached = this.cache.get(cacheKey) as CacheEntry<PieRecord[]> | undefined;
    const age = cached ? Date.now() - cached.timestamp : Infinity;

    if (!forceRefresh && cached && age < PIES_FRESH_MS) {
      return cached.data;
    }

    const posMap = new Map<string, RawPosition>();
    positions.forEach((p) => posMap.set(p.ticker, p));

    const refreshPieDetailsInBg = (piesList: any[]) => {
      const bgKey = `bg_${cacheKey}`;
      if (this.inFlight.has(bgKey)) return;
      const bgPromise = (async () => {
        try {
          const detailed: PieRecord[] = [];
          for (let i = 0; i < piesList.length; i++) {
            const p = piesList[i];
            let detail = p;
            if (p.id != null) {
              try {
                detail = await this.fetchT212<any>(`/equity/pies/${p.id}`, key, secret, environment);
              } catch {
                // fallback to summary
              }
            }
            detailed.push(this.buildPieRecord(detail, p, i, posMap));
          }
          this.cache.set(cacheKey, { data: detailed, timestamp: Date.now() });
          emitLog('INFO', 'T212', `Background pie details refreshed (${detailed.length} pies)`);
        } finally {
          this.inFlight.delete(bgKey);
        }
      })();
      this.inFlight.set(bgKey, bgPromise);
    };

    const fetchAndCache = async (): Promise<PieRecord[]> => {
      const flightKey = `flight_${cacheKey}`;
      const existing = this.inFlight.get(flightKey);
      if (existing) return existing as Promise<PieRecord[]>;

      const promise = (async () => {
        try {
          const piesList = await this.fetchT212<any[]>('/equity/pies', key, secret, environment, 0, forceRefresh);
          if (!Array.isArray(piesList)) return [];

          // Build immediate response from /equity/pies + any cached per-pie details
          // so we NEVER block /api/portfolio for N * 30s waiting on per-pie rate limits.
          const immediate: PieRecord[] = piesList.map((p, i) => {
            const perPieKey = `${key.slice(0, 6)}_${environment}_/equity/pies/${p.id}`;
            const cachedDetail = this.cache.get(perPieKey)?.data;
            return this.buildPieRecord(cachedDetail || p, p, i, posMap);
          });

          const hasAllDetails = piesList.every((p) => {
            if (p.id == null) return true;
            const perPieKey = `${key.slice(0, 6)}_${environment}_/equity/pies/${p.id}`;
            return this.cache.has(perPieKey);
          });

          this.cache.set(cacheKey, { data: immediate, timestamp: Date.now() });
          if (!hasAllDetails || forceRefresh) {
            void refreshPieDetailsInBg(piesList);
          }
          return immediate;
        } catch {
          return cached?.data || [];
        } finally {
          this.inFlight.delete(flightKey);
        }
      })();

      this.inFlight.set(flightKey, promise);
      return promise;
    };

    if (!forceRefresh && cached && age < PIES_STALE_MS) {
      emitLog('INFO', 'T212', `Serving cached pies (${Math.round(age / 1000)}s old) with background refresh`);
      void fetchAndCache();
      return cached.data;
    }

    return fetchAndCache();
  }

  public async getDividends(apiKey?: string, apiSecret?: string, env?: string): Promise<DividendRecord[]> {
    const key = this.getEffectiveKey(apiKey);
    const secret = this.getEffectiveSecret(apiSecret);
    const environment = this.getEffectiveEnv(env);
    if (!key) throw new Error('T212_API_KEY is not configured in server/.env');

    const all: DividendRecord[] = [];
    let endpoint: string | null = '/equity/history/dividends?limit=50';
    let page = 0;

    while (endpoint && page < 10) {
      try {
        const res = await this.fetchT212<any>(endpoint, key, secret, environment);
        const items = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
        items.forEach((item: any, idx: number) => {
          const ticker = item.ticker || item.instrumentCode || 'UNKNOWN';
          const paidOn = item.paidOn || item.paymentDate || item.date || new Date().toISOString();
          const amount = normalizeDividendAmountToEur(item, paidOn);
          const quantity = Number(item.quantity ?? 0) || 0;
          const gross = Number(item.grossAmountPerShare ?? 0) || (amount > 0 && quantity > 0 ? Number((amount / quantity).toFixed(4)) : 0);
          all.push({
            id: item.id || `div-${page}-${idx}`,
            ticker,
            amount,
            grossAmountPerShare: gross,
            paidOn,
            quantity
          });
        });

        if (typeof res?.nextPagePath === 'string' && res.nextPagePath.trim()) {
          endpoint = cleanT212Path(res.nextPagePath);
          page++;
          await sleep(150);
        } else {
          break;
        }
      } catch {
        break;
      }
    }
    if (all.length > 0) dbService.upsertDividends(environment, all);
    const persisted = dbService.getDividends(environment);
    const records = persisted.length > 0 ? persisted : all;
    return records.map((d) => {
      const meta = resolveMetadata(d.ticker);
      return {
        ...d,
        name: d.name || meta.name,
        logoUrl: d.logoUrl || meta.logoUrl
      };
    });
  }

  public async getTransactions(apiKey?: string, apiSecret?: string, env?: string): Promise<CashTransactionRecord[]> {
    const key = this.getEffectiveKey(apiKey);
    const secret = this.getEffectiveSecret(apiSecret);
    const environment = this.getEffectiveEnv(env);
    if (!key) throw new Error('T212_API_KEY is not configured in server/.env');

    const cacheKey = `tx_${key.slice(0, 8)}_${environment}`;
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < 60000) return cached.data as CashTransactionRecord[];

    const allTx: CashTransactionRecord[] = [];
    let endpoint: string | null = '/equity/history/transactions?limit=50';
    let page = 0;

    while (endpoint && page < 50) {
      try {
        const res = await this.fetchT212<any>(endpoint, key, secret, environment);
        const items = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
        items.forEach((item: any, idx: number) => {
          const dt = item.dateTime || item.date || item.createdTime || new Date().toISOString();
          const dtMs = new Date(dt).getTime();
          const rawCurr = String(item.currency || 'EUR').toUpperCase();
          const isBgn = rawCurr === 'BGN' || (!rawCurr && !isNaN(dtMs) && dtMs < BULGARIA_EURO_DATE_MS);
          let amt = Number(item.amount) || 0;
          if (isBgn) {
            amt = Number((amt / BGN_TO_EUR_RATE).toFixed(6));
          }
          allTx.push({
            id: item.id || `tx-${page}-${idx}`,
            type: String(item.type || 'DEPOSIT').toUpperCase(),
            amount: amt,
            currency: isBgn ? 'EUR' : rawCurr,
            dateTime: dt
          });
        });
        if (typeof res?.nextPagePath === 'string' && res.nextPagePath.trim()) {
          endpoint = cleanT212Path(res.nextPagePath);
          page++;
          await sleep(150);
        } else {
          break;
        }
      } catch {
        break;
      }
    }
    if (allTx.length > 0) dbService.upsertTransactions(environment, allTx);
    const persisted = dbService.getTransactions(environment);
    const result = persisted.length > 0 ? persisted : allTx;
    this.cache.set(cacheKey, { data: result, timestamp: Date.now() });
    return result;
  }

  public async getOrders(apiKey?: string, apiSecret?: string, env?: string): Promise<OrderRecord[]> {
    const key = this.getEffectiveKey(apiKey);
    const secret = this.getEffectiveSecret(apiSecret);
    const environment = this.getEffectiveEnv(env);
    if (!key) throw new Error('T212_API_KEY is not configured in server/.env');

    const cacheKey = `orders_${key.slice(0, 8)}_${environment}`;
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < 60000) return cached.data as OrderRecord[];

    const orderMap = new Map<string | number, OrderRecord>();
    let endpoint: string | null = '/equity/history/orders?limit=50';
    let page = 0;

    while (endpoint && page < 50) {
      try {
        const res = await this.fetchT212<any>(endpoint, key, secret, environment);
        const items = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
        items.forEach((item: any, idx: number) => {
          const orderObj = item.order || item;
          const fillObj = item.fill || {};
          const id = orderObj.id || item.id || `ord-${page}-${idx}`;
          const ticker = orderObj.ticker || item.ticker || 'ORDER';
          const meta = resolveMetadata(ticker);
          const dtStr = orderObj.createdAt || item.dateCreated || fillObj.filledAt || new Date().toISOString();
          const dtMs = new Date(dtStr).getTime();
          const orderCurr = String(fillObj.walletImpact?.currency || orderObj.currency || item.currency || '').toUpperCase();
          const isBgn = orderCurr === 'BGN' || (!orderCurr && !isNaN(dtMs) && dtMs < BULGARIA_EURO_DATE_MS);
          const fxDiv = isBgn ? BGN_TO_EUR_RATE : 1;

          const hasOrderTotalQty = orderObj.filledQuantity !== undefined && orderObj.filledQuantity !== null;
          const hasOrderTotalVal = orderObj.filledValue !== undefined && orderObj.filledValue !== null;
          const fillQty = Number(fillObj.quantity ?? orderObj.filledQuantity ?? item.filledQuantity ?? 0);
          const fillVal = Number(fillObj.walletImpact?.netValue ?? orderObj.filledValue ?? item.filledValue ?? 0) / fxDiv;
          const totalQty = hasOrderTotalQty ? Number(orderObj.filledQuantity) : fillQty;
          const totalVal = (hasOrderTotalVal ? Number(orderObj.filledValue) : Number(fillObj.walletImpact?.netValue ?? item.filledValue ?? 0)) / fxDiv;
          const rawOrderedVal = Number(orderObj.orderedValue ?? (hasOrderTotalVal ? orderObj.filledValue : fillObj.walletImpact?.netValue ?? item.filledValue ?? 0)) / fxDiv;
          const rawFillPnl = fillObj.walletImpact?.realisedProfitLoss;
          const fillPnl = typeof rawFillPnl === 'number' ? rawFillPnl / fxDiv : undefined;
          const existing = orderMap.get(id);

          if (existing) {
            if (!hasOrderTotalQty) {
              existing.filledQuantity = Number((existing.filledQuantity + fillQty).toFixed(8));
            }
            if (!hasOrderTotalVal) {
              existing.filledValue = Number((existing.filledValue + fillVal).toFixed(6));
            }
            if (fillPnl !== undefined) {
              existing.realizedPnl = Number(((existing.realizedPnl ?? 0) + fillPnl).toFixed(6));
            }
            if (!existing.dateExecuted && (fillObj.filledAt || item.dateExecuted)) {
              existing.dateExecuted = fillObj.filledAt || item.dateExecuted;
            }
            return;
          }

          const price =
            Number(fillObj.price ?? orderObj.fillPrice ?? item.fillPrice ?? 0) ||
            (Math.abs(totalQty) > 0 && Math.abs(totalVal) > 0 ? Math.abs(totalVal / totalQty) : 0);

          orderMap.set(id, {
            id,
            ticker,
            name: meta.name,
            side: (orderObj.side || item.side || 'BUY').toUpperCase() as 'BUY' | 'SELL',
            type: orderObj.type || item.type || 'MARKET',
            status: String(orderObj.status || item.status || 'FILLED').toUpperCase(),
            orderedQuantity: Number(orderObj.orderedQuantity ?? totalQty),
            filledQuantity: totalQty,
            filledValue: Number(totalVal.toFixed(6)),
            orderedValue: Number(rawOrderedVal.toFixed(6)),
            price: Number(price.toFixed(2)),
            realizedPnl: fillPnl !== undefined ? Number(fillPnl.toFixed(6)) : undefined,
            dateCreated: dtStr,
            dateExecuted: fillObj.filledAt || item.dateExecuted,
            executor: orderObj.initiatedFrom || item.executor
          });
        });

        if (typeof res?.nextPagePath === 'string' && res.nextPagePath.trim()) {
          endpoint = cleanT212Path(res.nextPagePath);
          page++;
          await sleep(150);
        } else {
          break;
        }
      } catch {
        break;
      }
    }

    const allOrders = Array.from(orderMap.values());
    if (allOrders.length > 0) dbService.upsertOrders(environment, allOrders);
    const persisted = dbService.getOrders(environment);
    const result = (persisted.length > 0 ? persisted : allOrders).map((o) => ({
      ...o,
      logoUrl: o.logoUrl || resolveMetadata(o.ticker).logoUrl
    }));
    result.sort((a, b) => new Date(b.dateCreated).getTime() - new Date(a.dateCreated).getTime());
    this.cache.set(cacheKey, { data: result, timestamp: Date.now() });
    return result;
  }

  public async getFullPortfolio(headerKey?: string, headerSecret?: string, headerEnv?: string, forceRefresh = false): Promise<PortfolioSummary> {
    const key = this.getEffectiveKey(headerKey);
    const secret = this.getEffectiveSecret(headerSecret);
    const env = this.getEffectiveEnv(headerEnv);

    if (!key) {
      throw new Error('T212_API_KEY is not configured in server/.env');
    }

    const cacheKey = `portfolio_summary_${key.slice(0, 8)}_${env}`;
    const PORTFOLIO_FRESH_MS = 8_000; // 8 seconds (respects T212 5s /equity/account/cash limit)
    const PORTFOLIO_STALE_MS = 900_000; // 15 minutes stale-while-revalidate
    const cached = this.cache.get(cacheKey) as CacheEntry<PortfolioSummary> | undefined;
    const age = cached ? Date.now() - cached.timestamp : Infinity;

    if (!forceRefresh && cached && age < PORTFOLIO_FRESH_MS) {
      return cached.data;
    }

    const fetchAndBuild = async (): Promise<PortfolioSummary> => {
      const flightKey = `flight_${cacheKey}`;
      const existing = this.inFlight.get(flightKey);
      if (existing) return existing as Promise<PortfolioSummary>;

      const promise = (async () => {
        try {
          const [cash, positions] = await Promise.all([
            this.fetchT212<AccountCash>('/equity/account/cash', key, secret, env, 0, forceRefresh),
            this.fetchT212<RawPosition[]>('/equity/portfolio', key, secret, env, 0, forceRefresh)
          ]);
          const [pies, yieldEntries] = await Promise.all([
            this.getPies(key, secret, env, positions, forceRefresh).catch(() => []),
            Promise.all(
              positions.map(async (p) => {
                if (isAccumulatingEtf(p.ticker)) {
                  const u = await fetchTrailingDividendYield(p.ticker, true).catch(() => 0);
                  return { ticker: p.ticker, distYield: 0, underlyingYield: u ?? 0 };
                }
                const y = await fetchTrailingDividendYield(p.ticker, false).catch(() => null);
                return { ticker: p.ticker, distYield: y, underlyingYield: y };
              })
            )
          ]);
          const liveYieldMap = new Map<string, number>();
          const underlyingYieldMap = new Map<string, number>();
          yieldEntries.forEach(({ ticker, distYield, underlyingYield }) => {
            if (typeof distYield === 'number') liveYieldMap.set(ticker, distYield);
            if (typeof underlyingYield === 'number') underlyingYieldMap.set(ticker, underlyingYield);
          });
          const summary = enrichPortfolio(cash, positions, pies, false, env, true, liveYieldMap, underlyingYieldMap);
          this.cache.set(cacheKey, { data: summary, timestamp: Date.now() });
          dbService.savePortfolioSnapshot(summary);
          return summary;
        } finally {
          this.inFlight.delete(flightKey);
        }
      })();

      this.inFlight.set(flightKey, promise);
      return promise;
    };

    if (!forceRefresh && cached && age < PORTFOLIO_STALE_MS) {
      emitLog('INFO', 'T212', `Serving stale portfolio (${Math.round(age / 1000)}s old) & refreshing in background`);
      void fetchAndBuild().catch((err) =>
        emitLog('WARN', 'T212', `Background portfolio refresh failed: ${err?.message || 'unknown error'}`)
      );
      return cached.data;
    }

    return fetchAndBuild();
  }
}

export const trading212Service = new Trading212Service();
