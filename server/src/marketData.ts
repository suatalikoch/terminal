// Historical Market Data Service for Benchmark & Equity Reconstruction
import { dbService } from './db.js';
import { isAccumulatingEtf, normalizeSymbol } from './metadata.js';

interface CachedMarketSeries {
  timestamps: number[];
  closes: number[];
  fetchedAt: number;
}

const cache = new Map<string, CachedMarketSeries>();
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours for daily bars
const CACHE_TTL_1D_MS = 1000 * 60 * 5; // 5 minutes for intraday 1D

const RANGE_TO_YAHOO: Record<string, { range: string; interval: string }> = {
  '1D': { range: '1d', interval: '1m' },
  '1W': { range: '5d', interval: '15m' },
  '1M': { range: '1mo', interval: '30m' },
  '3M': { range: '3mo', interval: '1h' },
  '6M': { range: '6mo', interval: '1h' },
  'YTD': { range: 'ytd', interval: '1d' },
  '1Y': { range: '1y', interval: '1d' },
  'MAX': { range: '5y', interval: '1d' }
};

function formatTimestamps(timestamps: number[], rangeStr: string): string[] {
  return timestamps.map((t) => {
    const d = new Date(t * 1000);
    if (rangeStr === '1D') {
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    }
    if (rangeStr === '1W' || rangeStr === '1M' || rangeStr === '3M' || rangeStr === '6M') {
      const monthDay = `${d.getMonth() + 1}/${d.getDate()}`;
      const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
      return `${monthDay} ${time}`;
    }
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  });
}

export async function fetchHistoricalCloseSeries(
  symbol: string,
  rangeStr: string = '1Y',
  maxDays?: number
): Promise<{ dates: string[]; timestamps: number[]; closes: number[] } | null> {
  const cleanSymbol = symbol.trim().toUpperCase();
  const is1D = rangeStr === '1D';
  const isMAX = rangeStr === 'MAX';
  const nowMs = Date.now();
  const nowSec = Math.floor(nowMs / 1000);

  const cacheKey = `${cleanSymbol}_${rangeStr}_${is1D ? nowSec - (nowSec % 300) : (maxDays ?? 'std')}`;
  const cacheTTL = is1D ? CACHE_TTL_1D_MS : CACHE_TTL_MS;

  const cached = cache.get(cacheKey);
  if (cached && nowMs - cached.fetchedAt < cacheTTL) {
    return {
      dates: formatTimestamps(cached.timestamps, rangeStr),
      timestamps: cached.timestamps,
      closes: cached.closes
    };
  }

  const dbCached = dbService.getMarketCache(cacheKey, cacheTTL);
  if (dbCached) {
    cache.set(cacheKey, { timestamps: dbCached.timestamps, closes: dbCached.closes, fetchedAt: nowMs });
    return {
      dates: formatTimestamps(dbCached.timestamps, rangeStr),
      timestamps: dbCached.timestamps,
      closes: dbCached.closes
    };
  }

  let querySymbol: string;
  if (/[.\-=^]/.test(cleanSymbol)) {
    querySymbol = cleanSymbol;
  } else {
    querySymbol = toYahooMarketSymbol(symbol);
    if (querySymbol === 'VUAA' || querySymbol === 'VUSA') querySymbol = 'VUAA.L';
    if (querySymbol === 'SPY' || querySymbol === 'VOO') querySymbol = 'SPY';
    if (querySymbol === 'URTH' || querySymbol === 'SWDA' || querySymbol === 'IWDA') querySymbol = 'URTH';
  }

  const encoded = encodeURIComponent(querySymbol);
  let url: string;
  if (isMAX && maxDays && maxDays > 0) {
    const period1 = nowSec - (maxDays + 5) * 86400;
    url = `https://query1.finance.yahoo.com/v8/finance/chart/${encoded}?period1=${period1}&period2=${nowSec}&interval=1d`;
  } else {
    const cfg = RANGE_TO_YAHOO[rangeStr] || RANGE_TO_YAHOO['1Y'];
    url = `https://query1.finance.yahoo.com/v8/finance/chart/${encoded}?range=${cfg.range}&interval=${cfg.interval}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        Accept: 'application/json'
      }
    });
    clearTimeout(timeoutId);

    if (!res.ok) return null;

    const json: any = await res.json();
    const result = json?.chart?.result?.[0];
    if (!result) return null;

    const rawTimestamps: number[] = result.timestamp || [];
    const rawCloses: (number | null)[] = result.indicators?.quote?.[0]?.close || [];

    const timestamps: number[] = [];
    const closes: number[] = [];
    for (let i = 0; i < rawTimestamps.length; i++) {
      const c = rawCloses[i];
      if (typeof c === 'number' && !isNaN(c) && c > 0) {
        timestamps.push(rawTimestamps[i]);
        closes.push(Number(c.toFixed(2)));
      }
    }

    if (timestamps.length === 0) return null;

    cache.set(cacheKey, { timestamps, closes, fetchedAt: nowMs });
    dbService.setMarketCache(cacheKey, cleanSymbol, rangeStr, timestamps, closes);
    return {
      dates: formatTimestamps(timestamps, rangeStr),
      timestamps,
      closes
    };
  } catch {
    clearTimeout(timeoutId);
    return null;
  }
}

const YIELD_CACHE_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours
const yieldMemCache = new Map<string, { yieldPct: number; fetchedAt: number }>();

const ACC_TO_DIST_PROXY: Record<string, string> = {
  SXR8: 'SPY',
  CSPX: 'SPY',
  VUAA: 'SPY',
  SPYL: 'SPY',
  EUNL: 'URTH',
  SWDA: 'URTH',
  IWDA: 'URTH',
  SXRV: 'QQQ',
  CNDX: 'QQQ',
  VWCE: 'VWRL.L',
  VWRA: 'VWRL.L',
  ISAC: 'URTH',
  WEBN: 'URTH',
  FWRA: 'VWRL.L',
  EIMI: 'EEM',
  MEUD: 'EXSA.DE',
  QDVE: 'XLK'
};

export async function fetchTrailingDividendYield(rawTicker: string, includeAccProxy = false): Promise<number | null> {
  const clean = normalizeSymbol(rawTicker);
  if (isAccumulatingEtf(rawTicker)) {
    if (!includeAccProxy) return 0;
    const proxy = ACC_TO_DIST_PROXY[clean];
    if (!proxy) return 0;
    rawTicker = proxy;
  }

  let querySymbol = normalizeSymbol(rawTicker);
  if (querySymbol === 'FB') querySymbol = 'META';
  if (querySymbol === 'VUSA' || querySymbol === 'VUAA') querySymbol = 'VUSA.L';
  if (querySymbol === 'VWRL') querySymbol = 'VWRL.L';
  if (querySymbol === 'VHYL') querySymbol = 'VHYL.L';
  if (querySymbol === 'EQQQ') querySymbol = 'EQQQ.DE';

  const nowMs = Date.now();
  const mem = yieldMemCache.get(querySymbol);
  if (mem && nowMs - mem.fetchedAt < YIELD_CACHE_TTL_MS) {
    return mem.yieldPct;
  }

  const dbKey = `DIV_YIELD_${querySymbol}`;
  const dbCached = dbService.getMarketCache(dbKey, YIELD_CACHE_TTL_MS);
  if (dbCached && dbCached.closes.length > 0) {
    const yieldPct = dbCached.closes[0];
    yieldMemCache.set(querySymbol, { yieldPct, fetchedAt: nowMs });
    return yieldPct;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(querySymbol)}?range=1y&interval=1d&events=div`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        Accept: 'application/json'
      }
    });
    clearTimeout(timeoutId);
    if (!res.ok) return null;

    const json: any = await res.json();
    const result = json?.chart?.result?.[0];
    if (!result) return null;

    const price = Number(result.meta?.regularMarketPrice) || 0;
    const divMap = result.events?.dividends || {};
    const divEntries = Object.values(divMap) as Array<{ amount?: number }>;
    const annualDiv = divEntries.reduce((sum, d) => sum + (Number(d?.amount) || 0), 0);

    const yieldPct = price > 0 && annualDiv > 0 ? Number(((annualDiv / price) * 100).toFixed(2)) : 0;
    yieldMemCache.set(querySymbol, { yieldPct, fetchedAt: nowMs });
    dbService.setMarketCache(dbKey, querySymbol, '1Y_DIV', [Math.floor(nowMs / 1000)], [yieldPct]);
    return yieldPct;
  } catch {
    clearTimeout(timeoutId);
    return null;
  }
}

function toYahooMarketSymbol(rawTicker: string): string {
  const trimmed = rawTicker.trim();
  const upper = trimmed.toUpperCase();
  if (/[.\-=^]/.test(upper)) return upper;
  const clean = normalizeSymbol(trimmed);
  if (clean === 'FB') return 'META';

  // Check explicit regional suffixes before single-letter T212 lowercase suffixes
  if (/_US_EQ$/i.test(trimmed)) return clean;
  if (/_UK_EQ$/i.test(trimmed)) return `${clean}.L`;
  if (/d_EQ$/.test(trimmed)) return `${clean}.DE`;
  if (/l_EQ$/.test(trimmed)) return `${clean}.L`;
  if (/a_EQ$/.test(trimmed)) return `${clean}.AS`;
  if (/m_EQ$/.test(trimmed)) return `${clean}.MI`;
  if (/p_EQ$/.test(trimmed)) return `${clean}.PA`;
  if (/s_EQ$/.test(trimmed)) return `${clean}.SW`;

  const etfMap: Record<string, string> = {
    SXR8: 'SXR8.DE',
    EUNL: 'EUNL.DE',
    SXRV: 'SXRV.DE',
    VUAA: 'VUAA.DE',
    VWCE: 'VWCE.DE',
    EGLN: 'EGLN.L',
    VUSA: 'VUSA.L',
    VWRL: 'VWRL.L'
  };
  return etfMap[clean] || clean;
}

export async function fetchSymbolRangeChangePercent(rawTicker: string, rangeStr: string): Promise<number | null> {
  const querySymbol = toYahooMarketSymbol(rawTicker);
  const cfg = rangeStr === '1D' || rangeStr === '1W'
    ? { range: '5d', interval: '1d' }
    : RANGE_TO_YAHOO[rangeStr] || RANGE_TO_YAHOO['1M'];
  const nowMs = Date.now();
  const is1D = rangeStr === '1D';
  const ttl = is1D ? CACHE_TTL_1D_MS : CACHE_TTL_MS;
  const dbKey = `CHG3_${querySymbol}_${rangeStr}`;

  const dbCached = dbService.getMarketCache(dbKey, ttl);
  if (dbCached && dbCached.closes.length > 0) {
    return dbCached.closes[0];
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(querySymbol)}?range=${cfg.range}&interval=${cfg.interval}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        Accept: 'application/json'
      }
    });
    clearTimeout(timeoutId);
    if (!res.ok) return null;

    const json: any = await res.json();
    const result = json?.chart?.result?.[0];
    if (!result) return null;

    const closes: number[] = (result.indicators?.quote?.[0]?.close || []).filter(
      (c: unknown): c is number => typeof c === 'number' && !isNaN(c) && c > 0
    );
    if (closes.length === 0) return null;

    const lastClose = closes[closes.length - 1];
    const rawMktPrice = Number(result.meta?.regularMarketPrice) || 0;
    // Guard against LSE GBp/GBP 100x unit mismatches between meta and chart closes
    const sameUnit = rawMktPrice > 0 && rawMktPrice / lastClose > 0.5 && rawMktPrice / lastClose < 2;
    const currentPrice = sameUnit ? rawMktPrice : lastClose;

    const prevClose = is1D
      ? (closes.length >= 2 ? closes[closes.length - 2] : Number(result.meta?.previousClose ?? result.meta?.chartPreviousClose ?? 0))
      : closes[0];

    if (prevClose <= 0 || currentPrice <= 0) return null;

    const pct = Number((((currentPrice - prevClose) / prevClose) * 100).toFixed(2));
    dbService.setMarketCache(dbKey, querySymbol, rangeStr, [Math.floor(nowMs / 1000)], [pct]);
    return pct;
  } catch {
    clearTimeout(timeoutId);
    return null;
  }
}

export interface InstrumentMarketDetail {
  yahooSymbol: string;
  exchangeName: string;
  instrumentType: string;
  marketCurrency: string;
  regularMarketPrice: number;
  previousClose: number;
  dayHigh: number;
  dayLow: number;
  fiftyTwoWeekHigh: number;
  fiftyTwoWeekLow: number;
  regularMarketVolume: number;
  timezone: string;
  periodChangePercent: number;
  periodHigh: number;
  periodLow: number;
  points: Array<{ date: string; price: number; open: number; high: number; low: number; close: number }>;
}

const instrumentDetailCache = new Map<string, { data: InstrumentMarketDetail; fetchedAt: number }>();

export async function fetchInstrumentChartAndQuote(
  rawTicker: string,
  rangeStr: string = '1Y'
): Promise<InstrumentMarketDetail | null> {
  const querySymbol = toYahooMarketSymbol(rawTicker);
  const cacheKey = `${querySymbol}_${rangeStr}`;
  const is1D = rangeStr === '1D';
  const ttl = is1D ? CACHE_TTL_1D_MS : CACHE_TTL_MS;
  const cached = instrumentDetailCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < ttl) {
    return cached.data;
  }

  const baseCfg = RANGE_TO_YAHOO[rangeStr] || RANGE_TO_YAHOO['1Y'];
  const cfg =
    rangeStr === '1D'
      ? { range: baseCfg.range, interval: '1m' }
      : rangeStr === '1M'
        ? { range: baseCfg.range, interval: '30m' }
        : rangeStr === '3M' || rangeStr === '6M'
          ? { range: baseCfg.range, interval: '1h' }
          : baseCfg;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(querySymbol)}?range=${cfg.range}&interval=${cfg.interval}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        Accept: 'application/json'
      }
    });
    clearTimeout(timeoutId);
    if (!res.ok) return null;

    const json: any = await res.json();
    const result = json?.chart?.result?.[0];
    if (!result) return null;

    const meta = result.meta || {};
    const rawTimestamps: number[] = Array.isArray(result.timestamp) ? result.timestamp : [];
    const quoteObj = result.indicators?.quote?.[0] || {};
    const rawOpens: Array<number | null> = quoteObj.open || [];
    const rawHighs: Array<number | null> = quoteObj.high || [];
    const rawLows: Array<number | null> = quoteObj.low || [];
    const rawCloses: Array<number | null> = quoteObj.close || [];

    const validTimestamps: number[] = [];
    const validCloses: number[] = [];
    const validOhlc: Array<{ open: number; high: number; low: number; close: number }> = [];
    for (let i = 0; i < Math.min(rawTimestamps.length, rawCloses.length); i++) {
      const c = rawCloses[i];
      if (typeof c === 'number' && !isNaN(c) && c > 0) {
        const close = Number(c.toFixed(4));
        const rawO = rawOpens[i];
        const rawH = rawHighs[i];
        const rawL = rawLows[i];
        const open = typeof rawO === 'number' && !isNaN(rawO) && rawO > 0 ? Number(rawO.toFixed(4)) : close;
        const high = Math.max(
          typeof rawH === 'number' && !isNaN(rawH) && rawH > 0 ? Number(rawH.toFixed(4)) : close,
          open,
          close
        );
        const low = Math.min(
          typeof rawL === 'number' && !isNaN(rawL) && rawL > 0 ? Number(rawL.toFixed(4)) : close,
          open,
          close
        );
        validTimestamps.push(rawTimestamps[i]);
        validCloses.push(close);
        validOhlc.push({ open, high, low, close });
      }
    }

    const dates = formatTimestamps(validTimestamps, rangeStr);
    const points = dates.map((date, idx) => ({
      date,
      price: validCloses[idx],
      ...validOhlc[idx]
    }));

    const regularMarketPrice = Number(meta.regularMarketPrice ?? (validCloses.length > 0 ? validCloses[validCloses.length - 1] : 0)) || 0;
    const previousClose = Number(meta.chartPreviousClose ?? meta.previousClose ?? (validCloses.length > 0 ? validCloses[0] : 0)) || 0;
    const baseForChange = is1D ? previousClose : validCloses[0] || previousClose;
    const periodChangePercent =
      baseForChange > 0 && regularMarketPrice > 0
        ? Number((((regularMarketPrice - baseForChange) / baseForChange) * 100).toFixed(2))
        : 0;

    const periodHigh = validCloses.length > 0 ? Math.max(...validCloses) : regularMarketPrice;
    const periodLow = validCloses.length > 0 ? Math.min(...validCloses) : regularMarketPrice;

    const detail: InstrumentMarketDetail = {
      yahooSymbol: querySymbol,
      exchangeName: String(meta.fullExchangeName || meta.exchangeName || ''),
      instrumentType: String(meta.instrumentType || ''),
      marketCurrency: String(meta.currency || ''),
      regularMarketPrice,
      previousClose,
      dayHigh: Number(meta.regularMarketDayHigh ?? periodHigh) || 0,
      dayLow: Number(meta.regularMarketDayLow ?? periodLow) || 0,
      fiftyTwoWeekHigh: Number(meta.fiftyTwoWeekHigh ?? periodHigh) || 0,
      fiftyTwoWeekLow: Number(meta.fiftyTwoWeekLow ?? periodLow) || 0,
      regularMarketVolume: Number(meta.regularMarketVolume ?? 0) || 0,
      timezone: String(meta.exchangeTimezoneName || meta.timezone || ''),
      periodChangePercent,
      periodHigh,
      periodLow,
      points
    };
    instrumentDetailCache.set(cacheKey, { data: detail, fetchedAt: Date.now() });
    return detail;
  } catch {
    clearTimeout(timeoutId);
    return null;
  }
}

export interface TickerSearchResult {
  symbol: string;
  name: string;
  exchange: string;
  type: string;
  sector?: string;
}

const searchCache = new Map<string, { results: TickerSearchResult[]; fetchedAt: number }>();
const SEARCH_CACHE_TTL_MS = 1000 * 60 * 10; // 10 minutes

export async function searchTickers(query: string): Promise<TickerSearchResult[]> {
  const q = query.trim();
  if (!q) return [];

  const cacheKey = q.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < SEARCH_CACHE_TTL_MS) {
    return cached.results;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4500);

  try {
    const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=12&newsCount=0`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    clearTimeout(timeoutId);
    if (!res.ok) return [];

    const json = (await res.json()) as { quotes?: Array<Record<string, any>> };
    const results: TickerSearchResult[] = (json.quotes || [])
      .filter((item) => typeof item.symbol === 'string' && item.symbol.trim().length > 0)
      .map((item) => ({
        symbol: String(item.symbol),
        name: String(item.shortname || item.longname || item.symbol),
        exchange: String(item.exchDisp || item.exchange || ''),
        type: String(item.typeDisp || item.quoteType || ''),
        sector: item.sectorDisp || item.sector ? String(item.sectorDisp || item.sector) : undefined
      }));

    searchCache.set(cacheKey, { results, fetchedAt: Date.now() });
    return results;
  } catch {
    clearTimeout(timeoutId);
    return [];
  }
}

export interface UnifiedCalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'DIVIDEND' | 'EARNINGS' | 'MACRO';
  title: string;
  subtitle: string;
  ticker?: string;
  estimatedAmount?: number;
  importance?: 'HIGH' | 'MEDIUM';
  isEstimated?: boolean;
}

async function fetchLatestDividendEvent(rawTicker: string): Promise<{ lastTs: number; amount: number; avgIntervalDays: number } | null> {
  const querySymbol = toYahooMarketSymbol(rawTicker);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3500);
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(querySymbol)}?range=2y&interval=1mo&events=div`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    clearTimeout(timeoutId);
    if (!res.ok) return null;
    const json: any = await res.json();
    const divMap = json?.chart?.result?.[0]?.events?.dividends || {};
    const entries = (Object.values(divMap) as Array<{ date?: number; amount?: number }>)
      .filter((d) => typeof d.date === 'number' && typeof d.amount === 'number' && d.amount > 0)
      .sort((a, b) => (a.date || 0) - (b.date || 0));
    if (entries.length === 0) return null;

    const latest = entries[entries.length - 1];
    let avgIntervalDays = 91;
    if (entries.length >= 2) {
      const diffs: number[] = [];
      for (let i = 1; i < entries.length; i++) {
        const days = ((entries[i].date || 0) - (entries[i - 1].date || 0)) / 86400;
        if (days >= 20 && days <= 400) diffs.push(days);
      }
      if (diffs.length > 0) {
        avgIntervalDays = Math.round(diffs.reduce((s, d) => s + d, 0) / diffs.length);
      }
    }
    return {
      lastTs: latest.date || 0,
      amount: Number(latest.amount) || 0,
      avgIntervalDays
    };
  } catch {
    clearTimeout(timeoutId);
    return null;
  }
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildUpcomingMacroEvents(now: Date): UnifiedCalendarEvent[] {
  const events: UnifiedCalendarEvent[] = [];
  for (let offset = 0; offset <= 2; offset++) {
    const year = now.getFullYear();
    const month = now.getMonth() + offset;
    const base = new Date(year, month, 1);
    const ym = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}`;

    // First Friday: US Non-Farm Payrolls
    const firstDay = new Date(base.getFullYear(), base.getMonth(), 1);
    const daysToFriday = (5 - firstDay.getDay() + 7) % 7;
    const nfpDate = new Date(base.getFullYear(), base.getMonth(), 1 + daysToFriday);
    if (nfpDate >= now) {
      events.push({
        id: `macro-nfp-${ym}`,
        date: toIsoDate(nfpDate),
        type: 'MACRO',
        title: 'US Non-Farm Payrolls (NFP)',
        subtitle: 'Bureau of Labor Statistics • Employment & Unemployment Rate',
        importance: 'HIGH'
      });
    }

    // ~13th (or next weekday): US CPI Release
    const cpiDate = new Date(base.getFullYear(), base.getMonth(), 13);
    if (cpiDate.getDay() === 0) cpiDate.setDate(14);
    if (cpiDate.getDay() === 6) cpiDate.setDate(15);
    if (cpiDate >= now) {
      events.push({
        id: `macro-cpi-${ym}`,
        date: toIsoDate(cpiDate),
        type: 'MACRO',
        title: 'US Consumer Price Index (CPI)',
        subtitle: 'Monthly Inflation Print • Core & Headline YoY',
        importance: 'HIGH'
      });
    }

    // ~18th: FOMC / ECB Policy Window
    if (base.getMonth() % 2 === 0 || offset === 0) {
      const fomcDate = new Date(base.getFullYear(), base.getMonth(), 18);
      if (fomcDate.getDay() === 0) fomcDate.setDate(19);
      if (fomcDate.getDay() === 6) fomcDate.setDate(20);
      if (fomcDate >= now) {
        events.push({
          id: `macro-cb-${ym}`,
          date: toIsoDate(fomcDate),
          type: 'MACRO',
          title: base.getMonth() % 2 === 0 ? 'FOMC Rate Decision & Press Conference' : 'ECB Monetary Policy Decision',
          subtitle: base.getMonth() % 2 === 0 ? 'Federal Reserve • Target Rate & Dot Plot' : 'European Central Bank • Deposit Facility Rate',
          importance: 'HIGH'
        });
      }
    }
  }
  return events;
}

export async function fetchUnifiedCalendarEvents(
  positions: Array<{ ticker: string; name: string; quantity: number; assetClass?: string }>
): Promise<UnifiedCalendarEvent[]> {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const horizonMs = now.getTime() + 90 * 86400 * 1000;
  const events: UnifiedCalendarEvent[] = [...buildUpcomingMacroEvents(now)];

  const topPositions = positions.slice(0, 14);
  const divInfos = await Promise.all(
    topPositions.map(async (p) => ({
      pos: p,
      div: await fetchLatestDividendEvent(p.ticker)
    }))
  );

  for (const { pos, div } of divInfos) {
    if (div && div.lastTs > 0) {
      let nextMs = div.lastTs * 1000;
      const stepMs = Math.max(25, div.avgIntervalDays) * 86400 * 1000;
      while (nextMs < now.getTime()) {
        nextMs += stepMs;
      }
      if (nextMs <= horizonMs) {
        events.push({
          id: `div-${pos.ticker}-${Math.round(nextMs / 86400000)}`,
          date: toIsoDate(new Date(nextMs)),
          type: 'DIVIDEND',
          title: `${pos.name} (${pos.ticker}) Ex-Dividend`,
          subtitle: `Projected cadence (~${div.avgIntervalDays}d) • Est. $${div.amount.toFixed(2)}/sh`,
          ticker: pos.ticker,
          estimatedAmount: Number((div.amount * pos.quantity).toFixed(2)),
          importance: 'MEDIUM',
          isEstimated: true
        });
      }
    }

    if (pos.assetClass !== 'ETF') {
      // Project next quarterly earnings window (Jan/Apr/Jul/Oct or Feb/May/Aug/Nov)
      const hash = pos.ticker.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const baseMonthOffset = hash % 3;
      const dayOfMonth = 16 + (hash % 12);
      for (let m = 0; m <= 3; m++) {
        const d = new Date(now.getFullYear(), now.getMonth() + m, dayOfMonth);
        if (d.getMonth() % 3 === baseMonthOffset && d.getTime() >= now.getTime() && d.getTime() <= horizonMs) {
          if (d.getDay() === 0) d.setDate(d.getDate() + 1);
          if (d.getDay() === 6) d.setDate(d.getDate() + 2);
          events.push({
            id: `earn-${pos.ticker}-${toIsoDate(d)}`,
            date: toIsoDate(d),
            type: 'EARNINGS',
            title: `${pos.name} (${pos.ticker}) Earnings`,
            subtitle: 'Quarterly Results & Guidance Call (Projected Window)',
            ticker: pos.ticker,
            importance: 'HIGH',
            isEstimated: true
          });
          break;
        }
      }
    }
  }

  return events.sort((a, b) => a.date.localeCompare(b.date));
}

export interface FearGreedIndicator {
  name: string;
  score: number;
  rating: string;
}

export interface FearGreedData {
  score: number;
  rating: string;
  source: 'CNN' | 'VIX_COMPOSITE';
  updatedAt: string;
  previousClose: number | null;
  previous1Week: number | null;
  previous1Month: number | null;
  previous1Year: number | null;
  history: Array<{ date: string; score: number }>;
  indicators: FearGreedIndicator[];
  crypto?: {
    score: number;
    rating: string;
    previousClose: number | null;
  };
}

const FEAR_GREED_TTL_MS = 1000 * 60 * 15; // 15 minutes
let fearGreedCache: { data: FearGreedData; fetchedAt: number } | null = null;

function scoreToRating(score: number): string {
  if (score <= 24) return 'Extreme Fear';
  if (score <= 44) return 'Fear';
  if (score <= 55) return 'Neutral';
  if (score <= 74) return 'Greed';
  return 'Extreme Greed';
}

function formatCnnRating(raw?: string, score?: number): string {
  if (raw) {
    return raw
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }
  return scoreToRating(score ?? 50);
}

export async function fetchFearAndGreedIndex(): Promise<FearGreedData> {
  if (fearGreedCache && Date.now() - fearGreedCache.fetchedAt < FEAR_GREED_TTL_MS) {
    return fearGreedCache.data;
  }

  // Fetch CNN Stock Fear & Greed + Alternative.me Crypto Fear & Greed in parallel
  const fetchCnn = async (): Promise<FearGreedData | null> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch('https://production.dataviz.cnn.io/index/fearandgreed/graphdata', {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
          Accept: 'application/json',
          Referer: 'https://edition.cnn.com/'
        }
      });
      clearTimeout(timeoutId);
      if (!res.ok) return null;
      const json: any = await res.json();
      const fg = json?.fear_and_greed;
      if (!fg || typeof fg.score !== 'number') return null;

      const rawHist: Array<{ x?: number; y?: number }> = json?.fear_and_greed_historical?.data || [];
      const history = rawHist
        .slice(-45)
        .filter((p) => typeof p.x === 'number' && typeof p.y === 'number')
        .map((p) => ({
          date: toIsoDate(new Date(p.x!)),
          score: Math.round(p.y!)
        }));

      const indicatorKeys: Array<{ key: string; label: string }> = [
        { key: 'market_momentum_sp500', label: 'Market Momentum' },
        { key: 'stock_price_strength', label: 'Price Strength' },
        { key: 'stock_price_breadth', label: 'Price Breadth' },
        { key: 'put_call_options', label: 'Put / Call Ratio' },
        { key: 'market_volatility_vix', label: 'Volatility (VIX)' },
        { key: 'junk_bond_demand', label: 'Junk Bond Demand' },
        { key: 'safe_haven_demand', label: 'Safe Haven Demand' }
      ];

      const indicators: FearGreedIndicator[] = indicatorKeys
        .map(({ key, label }) => {
          const item = json?.[key];
          if (!item || typeof item.score !== 'number') return null;
          return {
            name: label,
            score: Math.round(item.score),
            rating: formatCnnRating(item.rating, item.score)
          };
        })
        .filter((x): x is FearGreedIndicator => x !== null);

      return {
        score: Math.round(fg.score),
        rating: formatCnnRating(fg.rating, fg.score),
        source: 'CNN',
        updatedAt: fg.timestamp || new Date().toISOString(),
        previousClose: typeof fg.previous_close === 'number' ? Math.round(fg.previous_close) : null,
        previous1Week: typeof fg.previous_1_week === 'number' ? Math.round(fg.previous_1_week) : null,
        previous1Month: typeof fg.previous_1_month === 'number' ? Math.round(fg.previous_1_month) : null,
        previous1Year: typeof fg.previous_1_year === 'number' ? Math.round(fg.previous_1_year) : null,
        history,
        indicators
      };
    } catch {
      clearTimeout(timeoutId);
      return null;
    }
  };

  const fetchCryptoFg = async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch('https://api.alternative.me/fng/?limit=2', { signal: controller.signal });
      clearTimeout(timeoutId);
      if (!res.ok) return undefined;
      const json: any = await res.json();
      const list = json?.data;
      if (!Array.isArray(list) || list.length === 0) return undefined;
      const latest = list[0];
      const prev = list[1];
      const score = Number(latest?.value);
      if (isNaN(score)) return undefined;
      return {
        score: Math.round(score),
        rating: String(latest?.value_classification || scoreToRating(score)),
        previousClose: prev && !isNaN(Number(prev.value)) ? Math.round(Number(prev.value)) : null
      };
    } catch {
      clearTimeout(timeoutId);
      return undefined;
    }
  };

  const [cnnData, cryptoData] = await Promise.all([fetchCnn(), fetchCryptoFg()]);

  if (cnnData) {
    const result: FearGreedData = { ...cnnData, crypto: cryptoData };
    fearGreedCache = { data: result, fetchedAt: Date.now() };
    return result;
  }

  // Fallback: compute VIX + S&P 500 6M momentum composite from Yahoo Finance
  const [vixSeries, spySeries] = await Promise.all([
    fetchHistoricalCloseSeries('^VIX', '3M').catch(() => null),
    fetchHistoricalCloseSeries('SPY', '6M').catch(() => null)
  ]);

  const vixNow = vixSeries?.closes[vixSeries.closes.length - 1] ?? 18;
  const vixScore = Math.max(0, Math.min(100, Math.round(100 - ((vixNow - 12) / 26) * 100)));

  let momScore = 50;
  if (spySeries && spySeries.closes.length > 10) {
    const avg = spySeries.closes.reduce((s, c) => s + c, 0) / spySeries.closes.length;
    const latest = spySeries.closes[spySeries.closes.length - 1];
    const diffPct = avg > 0 ? ((latest - avg) / avg) * 100 : 0;
    momScore = Math.max(0, Math.min(100, Math.round(50 + diffPct * 5)));
  }

  const composite = Math.round(vixScore * 0.55 + momScore * 0.45);
  const history = (vixSeries?.dates || []).slice(-30).map((date, idx, arr) => {
    const v = vixSeries!.closes[vixSeries!.closes.length - arr.length + idx] ?? vixNow;
    return { date, score: Math.max(0, Math.min(100, Math.round(100 - ((v - 12) / 26) * 100))) };
  });

  const fallback: FearGreedData = {
    score: composite,
    rating: scoreToRating(composite),
    source: 'VIX_COMPOSITE',
    updatedAt: new Date().toISOString(),
    previousClose: history.length >= 2 ? history[history.length - 2].score : null,
    previous1Week: history.length >= 6 ? history[history.length - 6].score : null,
    previous1Month: history.length >= 22 ? history[history.length - 22].score : null,
    previous1Year: null,
    history,
    indicators: [
      { name: 'Volatility (VIX)', score: vixScore, rating: scoreToRating(vixScore) },
      { name: 'Market Momentum', score: momScore, rating: scoreToRating(momScore) }
    ],
    crypto: cryptoData
  };

  fearGreedCache = { data: fallback, fetchedAt: Date.now() };
  return fallback;
}

export interface CryptoAssetQuote {
  id: string;
  symbol: string;
  name: string;
  price: number;
  change24h: number;
  marketCap: number;
}

const CRYPTO_COINGECKO_MAP: Array<{ id: string; symbol: string; name: string }> = [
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

const cryptoCache = new Map<string, { quotes: CryptoAssetQuote[]; fetchedAt: number }>();
const CRYPTO_CACHE_TTL_MS = 60_000; // 60 seconds

export async function fetchCryptoMarketPrices(currency = 'EUR'): Promise<{ currency: string; quotes: CryptoAssetQuote[] }> {
  const vs = ['EUR', 'USD', 'GBP'].includes(currency.toUpperCase()) ? currency.toLowerCase() : 'eur';
  const cached = cryptoCache.get(vs);
  if (cached && Date.now() - cached.fetchedAt < CRYPTO_CACHE_TTL_MS) {
    return { currency: vs.toUpperCase(), quotes: cached.quotes };
  }

  const ids = CRYPTO_COINGECKO_MAP.map((c) => c.id).join(',');
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=${vs}&include_24hr_change=true&include_market_cap=true`;
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    clearTimeout(timeoutId);
    if (res.ok) {
      const json: any = await res.json();
      const quotes: CryptoAssetQuote[] = CRYPTO_COINGECKO_MAP.map((c) => {
        const entry = json?.[c.id] || {};
        return {
          id: c.id,
          symbol: c.symbol,
          name: c.name,
          price: Number(entry[vs]) || 0,
          change24h: Number((Number(entry[`${vs}_24h_change`]) || 0).toFixed(2)),
          marketCap: Number(entry[`${vs}_market_cap`]) || 0
        };
      }).filter((q) => q.price > 0);
      if (quotes.length > 0) {
        cryptoCache.set(vs, { quotes, fetchedAt: Date.now() });
        return { currency: vs.toUpperCase(), quotes };
      }
    }
  } catch {
    clearTimeout(timeoutId);
  }

  // Fallback to stale cache if available
  if (cached) {
    return { currency: vs.toUpperCase(), quotes: cached.quotes };
  }

  // Fallback via Yahoo Finance for top coins
  const yahooList = CRYPTO_COINGECKO_MAP.slice(0, 6);
  const seriesList = await Promise.all(
    yahooList.map((c) => fetchHistoricalCloseSeries(`${c.symbol}-${vs.toUpperCase()}`, '1W').catch(() => null))
  );
  const quotes: CryptoAssetQuote[] = yahooList
    .map((c, idx) => {
      const s = seriesList[idx];
      if (!s || s.closes.length === 0) return null;
      const last = s.closes[s.closes.length - 1];
      const prev = s.closes.length >= 2 ? s.closes[s.closes.length - 2] : last;
      const change24h = prev > 0 ? Number((((last - prev) / prev) * 100).toFixed(2)) : 0;
      return { id: c.id, symbol: c.symbol, name: c.name, price: last, change24h, marketCap: 0 };
    })
    .filter((q): q is CryptoAssetQuote => q !== null);

  if (quotes.length > 0) {
    cryptoCache.set(vs, { quotes, fetchedAt: Date.now() });
  }
  return { currency: vs.toUpperCase(), quotes };
}

export interface InstrumentFinancialYear {
  asOfDate: string;
  fiscalYear: string;
  currency: string;
  revenue: number | null;
  costOfRevenue: number | null;
  grossProfit: number | null;
  operatingIncome: number | null;
  netIncome: number | null;
  researchAndDev: number | null;
  operatingCashFlow: number | null;
  capEx: number | null;
  freeCashFlow: number | null;
  totalAssets: number | null;
  totalDebt: number | null;
  stockholdersEquity: number | null;
  cashAndEquivalents: number | null;
  grossMarginPct: number | null;
  operatingMarginPct: number | null;
  netMarginPct: number | null;
  fcfMarginPct: number | null;
  roePct: number | null;
  roaPct: number | null;
  debtToEquity: number | null;
}

export interface InstrumentFinancials {
  yahooSymbol: string;
  currency: string;
  years: InstrumentFinancialYear[];
  quarters: InstrumentFinancialYear[];
}

const financialsCache = new Map<string, { data: InstrumentFinancials; fetchedAt: number }>();
const FINANCIALS_CACHE_TTL_MS = 60 * 60 * 1000;

async function fetchFundamentalsPeriod(
  querySymbol: string,
  prefix: 'annual' | 'quarterly'
): Promise<{ currency: string; periods: InstrumentFinancialYear[] }> {
  const period1 = Math.floor(Date.now() / 1000) - (prefix === 'annual' ? 6 : 3) * 365 * 86400;
  const period2 = Math.floor(Date.now() / 1000) + 86400;
  const incomeTypes = [
    `${prefix}TotalRevenue`,
    `${prefix}CostOfRevenue`,
    `${prefix}GrossProfit`,
    `${prefix}OperatingIncome`,
    `${prefix}NetIncome`,
    `${prefix}ResearchAndDevelopment`
  ].join(',');
  const balanceCashTypes = [
    `${prefix}OperatingCashFlow`,
    `${prefix}CapitalExpenditure`,
    `${prefix}FreeCashFlow`,
    `${prefix}TotalAssets`,
    `${prefix}TotalDebt`,
    `${prefix}StockholdersEquity`,
    `${prefix}CashAndCashEquivalents`
  ].join(',');

  const fetchBatch = async (types: string) => {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 7000);
    try {
      const url = `https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(querySymbol)}?type=${types}&period1=${period1}&period2=${period2}`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
          Accept: 'application/json'
        }
      });
      clearTimeout(tid);
      if (!res.ok) return [];
      const json: any = await res.json();
      return Array.isArray(json?.timeseries?.result) ? json.timeseries.result : [];
    } catch {
      clearTimeout(tid);
      return [];
    }
  };

  const [incomeResults, balanceResults] = await Promise.all([
    fetchBatch(incomeTypes),
    fetchBatch(balanceCashTypes)
  ]);

  const allSeries = [...incomeResults, ...balanceResults];
  if (allSeries.length === 0) return { currency: 'USD', periods: [] };

  const byDate = new Map<string, Record<string, number> & { __curr?: string }>();
  for (const item of allSeries) {
    const typeName = item?.meta?.type?.[0];
    if (!typeName || !Array.isArray(item[typeName])) continue;
    for (const pt of item[typeName]) {
      const asOf = pt?.asOfDate;
      const val = pt?.reportedValue?.raw;
      if (!asOf || typeof val !== 'number' || !isFinite(val)) continue;
      const entry = byDate.get(asOf) || {};
      entry[typeName] = val;
      if (pt?.currencyCode) entry.__curr = String(pt.currencyCode);
      byDate.set(asOf, entry);
    }
  }

  const limit = prefix === 'annual' ? 4 : 8;
  const sortedDates = Array.from(byDate.keys()).sort().slice(-limit);
  if (sortedDates.length === 0) return { currency: 'USD', periods: [] };

  let mainCurrency = 'USD';
  const periods: InstrumentFinancialYear[] = sortedDates.map((asOfDate) => {
    const row = byDate.get(asOfDate)!;
    if (row.__curr) mainCurrency = row.__curr;
    const costOfRevenue = row[`${prefix}CostOfRevenue`] ?? null;
    const grossProfit = row[`${prefix}GrossProfit`] ?? null;
    const revenue =
      row[`${prefix}TotalRevenue`] ??
      (costOfRevenue !== null && grossProfit !== null ? costOfRevenue + grossProfit : null);
    const operatingIncome = row[`${prefix}OperatingIncome`] ?? null;
    const netIncome = row[`${prefix}NetIncome`] ?? null;
    const researchAndDev = row[`${prefix}ResearchAndDevelopment`] ?? null;
    const operatingCashFlow = row[`${prefix}OperatingCashFlow`] ?? null;
    const rawCapex = row[`${prefix}CapitalExpenditure`] ?? null;
    const capEx = rawCapex !== null ? Math.abs(rawCapex) : null;
    const freeCashFlow =
      row[`${prefix}FreeCashFlow`] ??
      (operatingCashFlow !== null && capEx !== null ? operatingCashFlow - capEx : null);
    const totalAssets = row[`${prefix}TotalAssets`] ?? null;
    const totalDebt = row[`${prefix}TotalDebt`] ?? null;
    const stockholdersEquity = row[`${prefix}StockholdersEquity`] ?? null;
    const cashAndEquivalents = row[`${prefix}CashAndCashEquivalents`] ?? null;

    const pct = (num: number | null, den: number | null) =>
      num !== null && den !== null && den > 0 ? Number(((num / den) * 100).toFixed(2)) : null;

    const month = Number(asOfDate.slice(5, 7)) || 1;
    const qNum = Math.ceil(month / 3);
    const fiscalYear =
      prefix === 'annual' ? `FY${asOfDate.slice(0, 4)}` : `Q${qNum} '${asOfDate.slice(2, 4)}`;

    return {
      asOfDate,
      fiscalYear,
      currency: row.__curr || mainCurrency,
      revenue,
      costOfRevenue,
      grossProfit,
      operatingIncome,
      netIncome,
      researchAndDev,
      operatingCashFlow,
      capEx,
      freeCashFlow,
      totalAssets,
      totalDebt,
      stockholdersEquity,
      cashAndEquivalents,
      grossMarginPct: pct(grossProfit, revenue),
      operatingMarginPct: pct(operatingIncome, revenue),
      netMarginPct: pct(netIncome, revenue),
      fcfMarginPct: pct(freeCashFlow, revenue),
      roePct: pct(netIncome, stockholdersEquity),
      roaPct: pct(netIncome, totalAssets),
      debtToEquity:
        totalDebt !== null && stockholdersEquity !== null && stockholdersEquity > 0
          ? Number((totalDebt / stockholdersEquity).toFixed(2))
          : null
    };
  });

  return { currency: mainCurrency, periods };
}

export async function fetchInstrumentFinancials(rawTicker: string): Promise<InstrumentFinancials | null> {
  const querySymbol = toYahooMarketSymbol(rawTicker);
  const cached = financialsCache.get(querySymbol);
  if (cached && Date.now() - cached.fetchedAt < FINANCIALS_CACHE_TTL_MS) {
    return cached.data;
  }

  const [annualRes, quarterlyRes] = await Promise.all([
    fetchFundamentalsPeriod(querySymbol, 'annual'),
    fetchFundamentalsPeriod(querySymbol, 'quarterly')
  ]);

  if (annualRes.periods.length === 0 && quarterlyRes.periods.length === 0) {
    return null;
  }

  const payload: InstrumentFinancials = {
    yahooSymbol: querySymbol,
    currency: annualRes.periods.length > 0 ? annualRes.currency : quarterlyRes.currency,
    years: annualRes.periods,
    quarters: quarterlyRes.periods
  };
  financialsCache.set(querySymbol, { data: payload, fetchedAt: Date.now() });
  return payload;
}
