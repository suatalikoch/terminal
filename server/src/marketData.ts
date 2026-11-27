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
  '1D': { range: '1d', interval: '5m' },
  '1W': { range: '5d', interval: '15m' },
  '1M': { range: '1mo', interval: '1d' },
  '3M': { range: '3mo', interval: '1d' },
  '6M': { range: '6mo', interval: '1d' },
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
    if (rangeStr === '1W') {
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
  points: Array<{ date: string; price: number }>;
}

export async function fetchInstrumentChartAndQuote(
  rawTicker: string,
  rangeStr: string = '1Y'
): Promise<InstrumentMarketDetail | null> {
  const querySymbol = toYahooMarketSymbol(rawTicker);
  const cfg = RANGE_TO_YAHOO[rangeStr] || RANGE_TO_YAHOO['1Y'];
  const is1D = rangeStr === '1D';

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
    const rawCloses: Array<number | null> = result.indicators?.quote?.[0]?.close || [];

    const validTimestamps: number[] = [];
    const validCloses: number[] = [];
    for (let i = 0; i < Math.min(rawTimestamps.length, rawCloses.length); i++) {
      const c = rawCloses[i];
      if (typeof c === 'number' && !isNaN(c) && c > 0) {
        validTimestamps.push(rawTimestamps[i]);
        validCloses.push(Number(c.toFixed(4)));
      }
    }

    const dates = formatTimestamps(validTimestamps, rangeStr);
    const points = dates.map((date, idx) => ({ date, price: validCloses[idx] }));

    const regularMarketPrice = Number(meta.regularMarketPrice ?? (validCloses.length > 0 ? validCloses[validCloses.length - 1] : 0)) || 0;
    const previousClose = Number(meta.chartPreviousClose ?? meta.previousClose ?? (validCloses.length > 0 ? validCloses[0] : 0)) || 0;
    const baseForChange = is1D ? previousClose : validCloses[0] || previousClose;
    const periodChangePercent =
      baseForChange > 0 && regularMarketPrice > 0
        ? Number((((regularMarketPrice - baseForChange) / baseForChange) * 100).toFixed(2))
        : 0;

    const periodHigh = validCloses.length > 0 ? Math.max(...validCloses) : regularMarketPrice;
    const periodLow = validCloses.length > 0 ? Math.min(...validCloses) : regularMarketPrice;

    return {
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
