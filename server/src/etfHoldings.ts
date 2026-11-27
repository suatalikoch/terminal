import {
  ConstituentHoldingItem,
  CountryExposureItem,
  normalizeSymbol,
  resolveInstrumentDistribution,
  resolveMetadata
} from './metadata.js';

interface Sp500CsvRow {
  ticker: string;
  name: string;
  sector: string;
  country: string;
}

interface ScreenerInfo {
  marketCap: number;
  country: string;
  name: string;
}

const CACHE_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

let sp500CsvCache: { rows: Sp500CsvRow[]; fetchedAt: number } | null = null;
let screenerCache: { map: Map<string, ScreenerInfo>; fetchedAt: number } | null = null;
let nasdaq100Cache: { holdings: ConstituentHoldingItem[]; countries: CountryExposureItem[]; fetchedAt: number } | null = null;

function parseNum(val: unknown): number {
  const n = Number(String(val ?? '').replace(/[^0-9.-]/g, ''));
  return isNaN(n) || n < 0 ? 0 : n;
}

function cleanCompanyName(name: string): string {
  return name
    .replace(/\s+Common Stock$/i, '')
    .replace(/\s+Ordinary Shares$/i, '')
    .replace(/\s+Class [A-C]$/i, '')
    .replace(/\s+American Depositary Shares$/i, '')
    .trim();
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

async function fetchScreenerMap(): Promise<Map<string, ScreenerInfo>> {
  if (screenerCache && Date.now() - screenerCache.fetchedAt < CACHE_TTL_MS) {
    return screenerCache.map;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(
      'https://api.nasdaq.com/api/screener/stocks?tableonly=true&limit=5000&download=true',
      {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
          Accept: 'application/json'
        }
      }
    );
    clearTimeout(timeout);
    if (!res.ok) return screenerCache?.map || new Map();
    const json: any = await res.json();
    const rows: any[] = json?.data?.rows || [];
    const map = new Map<string, ScreenerInfo>();
    rows.forEach((r) => {
      const sym = String(r.symbol || '').trim().toUpperCase();
      if (!sym) return;
      map.set(sym, {
        marketCap: parseNum(r.marketCap),
        country: String(r.country || 'United States').trim() || 'United States',
        name: cleanCompanyName(String(r.name || sym))
      });
    });
    if (map.size > 0) {
      screenerCache = { map, fetchedAt: Date.now() };
    }
    return map;
  } catch {
    clearTimeout(timeout);
    return screenerCache?.map || new Map();
  }
}

async function fetchSp500Constituents(): Promise<Sp500CsvRow[]> {
  if (sp500CsvCache && Date.now() - sp500CsvCache.fetchedAt < CACHE_TTL_MS) {
    return sp500CsvCache.rows;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(
      'https://raw.githubusercontent.com/datasets/s-and-p-500-companies/main/data/constituents.csv',
      { signal: controller.signal }
    );
    clearTimeout(timeout);
    if (!res.ok) return sp500CsvCache?.rows || [];
    const text = await res.text();
    const lines = text.split(/\r?\n/).filter(Boolean);
    const rows: Sp500CsvRow[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      if (cols.length < 3 || !cols[0]) continue;
      rows.push({
        ticker: cols[0].trim(),
        name: cols[1]?.trim() || cols[0].trim(),
        sector: cols[2]?.trim() || 'Other',
        country: 'United States'
      });
    }
    if (rows.length > 0) {
      sp500CsvCache = { rows, fetchedAt: Date.now() };
    }
    return rows;
  } catch {
    clearTimeout(timeout);
    return sp500CsvCache?.rows || [];
  }
}

function buildCountryExposure(holdings: ConstituentHoldingItem[]): CountryExposureItem[] {
  const map = new Map<string, number>();
  holdings.forEach((h) => {
    map.set(h.country, (map.get(h.country) || 0) + h.percentage);
  });
  return Array.from(map.entries())
    .map(([country, pct]) => ({ country, percentage: Number(pct.toFixed(2)) }))
    .sort((a, b) => b.percentage - a.percentage);
}

async function fetchNasdaq100Holdings(): Promise<{
  holdings: ConstituentHoldingItem[];
  countries: CountryExposureItem[];
} | null> {
  if (nasdaq100Cache && Date.now() - nasdaq100Cache.fetchedAt < CACHE_TTL_MS) {
    return { holdings: nasdaq100Cache.holdings, countries: nasdaq100Cache.countries };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const [res, screener] = await Promise.all([
      fetch('https://api.nasdaq.com/api/quote/list-type/nasdaq100', {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
          Accept: 'application/json'
        }
      }),
      fetchScreenerMap()
    ]);
    clearTimeout(timeout);
    if (!res.ok) return null;

    const json: any = await res.json();
    const rows: any[] = json?.data?.data?.rows || [];
    if (rows.length === 0) return null;

    const parsed = rows.map((r) => {
      const ticker = String(r.symbol || '').trim().toUpperCase();
      const cap = parseNum(r.marketCap) || screener.get(ticker)?.marketCap || 0;
      const country = screener.get(ticker)?.country || 'United States';
      const name = cleanCompanyName(String(r.companyName || screener.get(ticker)?.name || ticker));
      return { ticker, name, cap, country };
    });

    const totalCap = parsed.reduce((s, x) => s + x.cap, 0);
    const holdings: ConstituentHoldingItem[] = parsed
      .map((x) => ({
        ticker: x.ticker,
        name: x.name,
        percentage: totalCap > 0 ? Number(((x.cap / totalCap) * 100).toFixed(2)) : Number((100 / parsed.length).toFixed(2)),
        country: x.country,
        logoUrl: resolveMetadata(x.ticker).logoUrl
      }))
      .sort((a, b) => b.percentage - a.percentage);

    const countries = buildCountryExposure(holdings);
    nasdaq100Cache = { holdings, countries, fetchedAt: Date.now() };
    return { holdings, countries };
  } catch {
    clearTimeout(timeout);
    return nasdaq100Cache ? { holdings: nasdaq100Cache.holdings, countries: nasdaq100Cache.countries } : null;
  }
}

export async function getFullInstrumentDistribution(rawTicker: string) {
  const base = resolveInstrumentDistribution(rawTicker);
  const meta = resolveMetadata(rawTicker);
  if (meta.assetClass !== 'ETF') return base;

  const clean = normalizeSymbol(rawTicker);
  const isNasdaq100 = ['SXRV', 'CNDX', 'EQQQ', 'QQQ', 'JEPQ'].includes(clean);
  const isSp500 = ['VUAA', 'VUSA', 'VUSD', 'CSPX', 'SXR8', 'SPYL', 'IUSA', 'SPY', 'VOO'].includes(clean);
  const isSp500Tech = clean === 'QDVE';
  const isWorldOrAllWorld = ['EUNL', 'SWDA', 'IWDA', 'VWCE', 'VWRA', 'VWRL', 'ISAC', 'WEBN', 'FWRA'].includes(clean);

  if (isNasdaq100) {
    const nq = await fetchNasdaq100Holdings();
    if (nq && nq.holdings.length > 0) {
      return nq;
    }
  }

  if (isSp500 || isSp500Tech || isWorldOrAllWorld) {
    const [allSp500, screener] = await Promise.all([fetchSp500Constituents(), fetchScreenerMap()]);
    if (allSp500.length > 0) {
      const filtered = isSp500Tech
        ? allSp500.filter((r) => r.sector.toLowerCase().includes('information technology'))
        : allSp500;

      const enriched = filtered.map((r) => {
        const key = r.ticker.toUpperCase();
        const sc = screener.get(key) || screener.get(key.replace('.', '-'));
        return {
          ticker: r.ticker,
          name: r.name,
          cap: sc?.marketCap || 0,
          country: sc?.country || r.country
        };
      });

      const totalCap = enriched.reduce((s, x) => s + x.cap, 0);
      const worldScale = isWorldOrAllWorld ? (['EUNL', 'SWDA', 'IWDA'].includes(clean) ? 0.715 : 0.634) : 1;

      const mergedHoldings: ConstituentHoldingItem[] = enriched.map((x) => {
        const rawPct = totalCap > 0 && x.cap > 0 ? (x.cap / totalCap) * 100 : 100 / enriched.length;
        return {
          ticker: x.ticker,
          name: x.name,
          percentage: Number((rawPct * worldScale).toFixed(2)),
          country: x.country,
          logoUrl: resolveMetadata(x.ticker).logoUrl
        };
      });

      if (isWorldOrAllWorld) {
        const seen = new Set(mergedHoldings.map((h) => h.ticker.toUpperCase()));
        base.holdings.forEach((h) => {
          if (!seen.has(h.ticker.toUpperCase())) {
            mergedHoldings.push(h);
          }
        });
      }

      mergedHoldings.sort((a, b) => b.percentage - a.percentage);
      return {
        countries: isSp500 || isSp500Tech ? buildCountryExposure(mergedHoldings) : base.countries,
        holdings: mergedHoldings
      };
    }
  }

  return base;
}
