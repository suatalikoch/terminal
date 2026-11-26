export interface TickerMetadata {
  name: string;
  sector: string;
  assetClass: 'Stock' | 'ETF';
  currency: string;
  dividendYield: number;
  expenseRatio?: number;
  logoUrl?: string;
}

export const SECTOR_COLORS: Record<string, string> = {
  Technology: '#38bdf8',
  'Broad ETFs': '#10b981',
  Financials: '#818cf8',
  Healthcare: '#f43f5e',
  'Consumer Discretionary': '#f59e0b',
  'Consumer Staples': '#a855f7',
  Industrials: '#64748b',
  Energy: '#f97316',
  'Real Estate': '#14b8a6',
  'Communication Services': '#ec4899',
  Cash: '#94a3b8',
  Other: '#475569'
};

const KNOWN_TICKERS: Record<string, TickerMetadata> = {
  // Accumulating UCITS ETFs (never project dividends)
  VUAA: { name: 'Vanguard S&P 500 UCITS ETF (Acc)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'EUR', dividendYield: 0, expenseRatio: 0.07 },
  VWCE: { name: 'Vanguard FTSE All-World UCITS ETF (Acc)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'EUR', dividendYield: 0, expenseRatio: 0.22 },
  VWRA: { name: 'Vanguard FTSE All-World UCITS ETF (Acc)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'USD', dividendYield: 0, expenseRatio: 0.22 },
  EUNL: { name: 'iShares Core MSCI World UCITS ETF (Acc)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'EUR', dividendYield: 0, expenseRatio: 0.20 },
  SWDA: { name: 'iShares Core MSCI World UCITS ETF (Acc)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'EUR', dividendYield: 0, expenseRatio: 0.20 },
  IWDA: { name: 'iShares Core MSCI World UCITS ETF (Acc)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'EUR', dividendYield: 0, expenseRatio: 0.20 },
  CSPX: { name: 'iShares Core S&P 500 UCITS ETF (Acc)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'USD', dividendYield: 0, expenseRatio: 0.07 },
  SXR8: { name: 'iShares Core S&P 500 UCITS ETF (Acc)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'EUR', dividendYield: 0, expenseRatio: 0.07 },
  SPYL: { name: 'SPDR S&P 500 UCITS ETF (Acc)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'EUR', dividendYield: 0, expenseRatio: 0.03 },
  ISAC: { name: 'iShares MSCI ACWI UCITS ETF (Acc)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'USD', dividendYield: 0, expenseRatio: 0.20 },
  WEBN: { name: 'Amundi Prime All Country World UCITS ETF (Acc)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'EUR', dividendYield: 0, expenseRatio: 0.07 },
  FWRA: { name: 'Invesco FTSE All-World UCITS ETF (Acc)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'USD', dividendYield: 0, expenseRatio: 0.15 },
  QDVE: { name: 'iShares S&P 500 Information Technology UCITS ETF (Acc)', sector: 'Technology', assetClass: 'ETF', currency: 'EUR', dividendYield: 0, expenseRatio: 0.15 },
  SXRV: { name: 'iShares Nasdaq 100 UCITS ETF (Acc)', sector: 'Technology', assetClass: 'ETF', currency: 'EUR', dividendYield: 0, expenseRatio: 0.33 },
  CNDX: { name: 'iShares Nasdaq 100 UCITS ETF (Acc)', sector: 'Technology', assetClass: 'ETF', currency: 'USD', dividendYield: 0, expenseRatio: 0.33 },
  EIMI: { name: 'iShares Core MSCI EM IMI UCITS ETF (Acc)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'USD', dividendYield: 0, expenseRatio: 0.18 },
  MEUD: { name: 'Amundi Stoxx Europe 600 UCITS ETF (Acc)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'EUR', dividendYield: 0, expenseRatio: 0.07 },
  ZPRV: { name: 'SPDR MSCI USA Small Cap Value Weighted UCITS ETF (Acc)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'EUR', dividendYield: 0, expenseRatio: 0.30 },
  ZPRX: { name: 'SPDR MSCI Europe Small Cap Value Weighted UCITS ETF (Acc)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'EUR', dividendYield: 0, expenseRatio: 0.30 },
  EGLN: { name: 'iShares Physical Gold ETC', sector: 'Other', assetClass: 'ETF', currency: 'EUR', dividendYield: 0, expenseRatio: 0.12 },

  // Distributing ETFs
  VUSA: { name: 'Vanguard S&P 500 UCITS ETF (Dist)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'EUR', dividendYield: 1.35, expenseRatio: 0.07 },
  VUSD: { name: 'Vanguard S&P 500 UCITS ETF (Dist)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'USD', dividendYield: 1.35, expenseRatio: 0.07 },
  VWRL: { name: 'Vanguard FTSE All-World UCITS ETF (Dist)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'EUR', dividendYield: 1.65, expenseRatio: 0.22 },
  VHYL: { name: 'Vanguard FTSE All-World High Dividend Yield UCITS ETF (Dist)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'EUR', dividendYield: 3.15, expenseRatio: 0.29 },
  TDIV: { name: 'VanEck Morningstar Developed Markets Dividend Leaders (Dist)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'EUR', dividendYield: 4.10, expenseRatio: 0.38 },
  IDVY: { name: 'iShares Euro Dividend UCITS ETF (Dist)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'EUR', dividendYield: 4.85, expenseRatio: 0.40 },
  IUSA: { name: 'iShares Core S&P 500 UCITS ETF (Dist)', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'EUR', dividendYield: 1.25, expenseRatio: 0.07 },
  EQQQ: { name: 'Invesco EQQQ Nasdaq-100 UCITS ETF (Dist)', sector: 'Technology', assetClass: 'ETF', currency: 'EUR', dividendYield: 0.45, expenseRatio: 0.30 },
  SPY: { name: 'SPDR S&P 500 ETF Trust', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'USD', dividendYield: 1.25, expenseRatio: 0.09 },
  VOO: { name: 'Vanguard S&P 500 ETF', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'USD', dividendYield: 1.28, expenseRatio: 0.03 },
  QQQ: { name: 'Invesco QQQ Trust', sector: 'Technology', assetClass: 'ETF', currency: 'USD', dividendYield: 0.58, expenseRatio: 0.20 },
  SCHD: { name: 'Schwab U.S. Dividend Equity ETF', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'USD', dividendYield: 3.45, expenseRatio: 0.06 },
  JEPI: { name: 'JPMorgan Equity Premium Income ETF', sector: 'Broad ETFs', assetClass: 'ETF', currency: 'USD', dividendYield: 7.40, expenseRatio: 0.35 },
  JEPQ: { name: 'JPMorgan Nasdaq Equity Premium Income ETF', sector: 'Technology', assetClass: 'ETF', currency: 'USD', dividendYield: 9.20, expenseRatio: 0.35 },
  AAPL: { name: 'Apple Inc.', sector: 'Technology', assetClass: 'Stock', currency: 'USD', dividendYield: 0.48 },
  MSFT: { name: 'Microsoft Corporation', sector: 'Technology', assetClass: 'Stock', currency: 'USD', dividendYield: 0.72 },
  NVDA: { name: 'NVIDIA Corporation', sector: 'Technology', assetClass: 'Stock', currency: 'USD', dividendYield: 0.03 },
  AMZN: { name: 'Amazon.com Inc.', sector: 'Consumer Discretionary', assetClass: 'Stock', currency: 'USD', dividendYield: 0 },
  GOOGL: { name: 'Alphabet Inc.', sector: 'Communication Services', assetClass: 'Stock', currency: 'USD', dividendYield: 0.45 },
  META: { name: 'Meta Platforms Inc.', sector: 'Communication Services', assetClass: 'Stock', currency: 'USD', dividendYield: 0.35 },
  FB: { name: 'Meta Platforms Inc.', sector: 'Communication Services', assetClass: 'Stock', currency: 'USD', dividendYield: 0.35 },
  AVGO: { name: 'Broadcom Inc.', sector: 'Technology', assetClass: 'Stock', currency: 'USD', dividendYield: 1.32 },
  TSM: { name: 'Taiwan Semiconductor Manufacturing Co.', sector: 'Technology', assetClass: 'Stock', currency: 'USD', dividendYield: 1.45 },
  AMD: { name: 'Advanced Micro Devices Inc.', sector: 'Technology', assetClass: 'Stock', currency: 'USD', dividendYield: 0 },
  TSLA: { name: 'Tesla Inc.', sector: 'Consumer Discretionary', assetClass: 'Stock', currency: 'USD', dividendYield: 0 },
  ASML: { name: 'ASML Holding N.V.', sector: 'Technology', assetClass: 'Stock', currency: 'EUR', dividendYield: 0.92 },
  SAP: { name: 'SAP SE', sector: 'Technology', assetClass: 'Stock', currency: 'EUR', dividendYield: 1.15 },
  JPM: { name: 'JPMorgan Chase & Co.', sector: 'Financials', assetClass: 'Stock', currency: 'USD', dividendYield: 2.25 },
  V: { name: 'Visa Inc.', sector: 'Financials', assetClass: 'Stock', currency: 'USD', dividendYield: 0.75 },
  O: { name: 'Realty Income Corp.', sector: 'Real Estate', assetClass: 'Stock', currency: 'USD', dividendYield: 5.45 },
  KO: { name: 'The Coca-Cola Company', sector: 'Consumer Staples', assetClass: 'Stock', currency: 'USD', dividendYield: 2.95 },
  PG: { name: 'Procter & Gamble Co.', sector: 'Consumer Staples', assetClass: 'Stock', currency: 'USD', dividendYield: 2.38 },
  JNJ: { name: 'Johnson & Johnson', sector: 'Healthcare', assetClass: 'Stock', currency: 'USD', dividendYield: 3.12 },
  LLY: { name: 'Eli Lilly and Co.', sector: 'Healthcare', assetClass: 'Stock', currency: 'USD', dividendYield: 0.65 },
  XOM: { name: 'Exxon Mobil Corp.', sector: 'Energy', assetClass: 'Stock', currency: 'USD', dividendYield: 3.35 }
};

export function normalizeSymbol(rawTicker: string): string {
  if (!rawTicker) return 'UNKNOWN';
  return rawTicker
    .trim()
    .replace(/_US_EQ$/i, '')
    .replace(/_EU_EQ$/i, '')
    .replace(/_UK_EQ$/i, '')
    .replace(/[a-z]?_EQ$/i, '')
    .replace(/\.[A-Z]+$/i, '')
    .toUpperCase();
}

const ACC_ETFS = new Set([
  'VUAA', 'VWCE', 'VWRA', 'EUNL', 'SWDA', 'IWDA', 'CSPX', 'SXR8',
  'SPYL', 'ISAC', 'WEBN', 'FWRA', 'QDVE', 'SXRV', 'CNDX', 'EIMI',
  'MEUD', 'ZPRV', 'ZPRX', 'EGLN', 'SGLN', '4GLD', 'AGGH', 'VAGF'
]);

export function isAccumulatingEtf(rawTicker: string): boolean {
  const clean = normalizeSymbol(rawTicker);
  if (ACC_ETFS.has(clean)) return true;
  const meta = KNOWN_TICKERS[clean];
  return Boolean(meta && /\(Acc\)|Physical Gold/i.test(meta.name));
}

function resolveLogoSymbol(rawTicker: string, clean: string): string {
  if (clean === 'FB') return 'META';
  const upper = rawTicker.trim().toUpperCase();
  if (/D_EQ$/.test(upper)) return `${clean}.DE`;
  if (/L_EQ$/.test(upper)) return `${clean}.L`;
  if (/A_EQ$/.test(upper)) return `${clean}.AS`;
  if (/M_EQ$/.test(upper)) return `${clean}.MI`;
  if (/P_EQ$/.test(upper)) return `${clean}.PA`;
  if (/S_EQ$/.test(upper)) return `${clean}.SW`;

  const etfExchangeMap: Record<string, string> = {
    SXR8: 'SXR8.DE',
    EUNL: 'EUNL.DE',
    SXRV: 'SXRV.DE',
    VUAA: 'VUAA.DE',
    VWCE: 'VWCE.DE',
    QDVE: 'QDVE.DE',
    MEUD: 'MEUD.PA',
    EGLN: 'EGLN.L',
    VUSA: 'VUSA.L',
    VWRL: 'VWRL.L',
    VHYL: 'VHYL.L',
    CSPX: 'CSPX.L',
    IWDA: 'IWDA.L',
    SWDA: 'SWDA.L'
  };
  return etfExchangeMap[clean] || clean;
}

export function resolveMetadata(rawTicker: string): TickerMetadata {
  const clean = normalizeSymbol(rawTicker);
  const found = KNOWN_TICKERS[clean];
  const logoSymbol = resolveLogoSymbol(rawTicker, clean);
  const logoUrl = `https://assets.parqet.com/logos/symbol/${encodeURIComponent(logoSymbol)}?format=png`;

  if (found) {
    return { ...found, logoUrl };
  }

  const isLikelyEtf = /(ETF|UCITS|VUSA|VUSD|VUAA|VWCE|VWRL|VWRA|VHYL|EUNL|ISAC|CSPX|SXR8|SPYL|SPYM|WEBN|FWRA|QDVE|SXRV|CNDX|EIMI|MEUD|ZPRV|ZPRX|TDIV|IDVY|IUSA)/.test(rawTicker.toUpperCase());
  const isEur = /(_EU_|_DE_|_NL_|_FR_|_IT_|_EQ$)/.test(rawTicker.toUpperCase()) && !rawTicker.toUpperCase().includes('_US_');

  return {
    name: clean,
    sector: isLikelyEtf ? 'Broad ETFs' : 'Other',
    assetClass: isLikelyEtf ? 'ETF' : 'Stock',
    currency: isEur ? 'EUR' : 'USD',
    // Never project dividends for unknown/accumulating ETFs or unverified tickers
    dividendYield: 0,
    expenseRatio: isLikelyEtf ? 0.2 : undefined,
    logoUrl
  };
}

export interface CountryExposureItem {
  country: string;
  percentage: number;
}

export interface ConstituentHoldingItem {
  ticker: string;
  name: string;
  percentage: number;
  country: string;
  logoUrl?: string;
}

export interface InstrumentDistribution {
  countries: CountryExposureItem[];
  holdings: ConstituentHoldingItem[];
}

function makeHolding(ticker: string, percentage: number, country: string): ConstituentHoldingItem {
  const meta = resolveMetadata(ticker);
  return {
    ticker,
    name: meta.name,
    percentage,
    country,
    logoUrl: meta.logoUrl
  };
}

const SP500_COUNTRIES: CountryExposureItem[] = [{ country: 'United States', percentage: 100 }];
const SP500_HOLDINGS = (): ConstituentHoldingItem[] => [
  makeHolding('AAPL', 7.1, 'United States'),
  makeHolding('MSFT', 6.4, 'United States'),
  makeHolding('NVDA', 6.1, 'United States'),
  makeHolding('AMZN', 3.8, 'United States'),
  makeHolding('META', 2.6, 'United States'),
  makeHolding('GOOGL', 2.1, 'United States'),
  makeHolding('AVGO', 1.9, 'United States'),
  makeHolding('TSLA', 1.7, 'United States'),
  makeHolding('JPM', 1.4, 'United States'),
  makeHolding('V', 1.1, 'United States')
];

const MSCI_WORLD_COUNTRIES: CountryExposureItem[] = [
  { country: 'United States', percentage: 71.5 },
  { country: 'Japan', percentage: 5.5 },
  { country: 'United Kingdom', percentage: 3.6 },
  { country: 'Canada', percentage: 3.0 },
  { country: 'France', percentage: 2.8 },
  { country: 'Switzerland', percentage: 2.4 },
  { country: 'Germany', percentage: 2.3 },
  { country: 'Other', percentage: 8.9 }
];
const MSCI_WORLD_HOLDINGS = (): ConstituentHoldingItem[] => [
  makeHolding('AAPL', 4.9, 'United States'),
  makeHolding('MSFT', 4.4, 'United States'),
  makeHolding('NVDA', 4.2, 'United States'),
  makeHolding('AMZN', 2.7, 'United States'),
  makeHolding('META', 1.8, 'United States'),
  makeHolding('GOOGL', 1.5, 'United States'),
  makeHolding('AVGO', 1.3, 'United States'),
  makeHolding('TSLA', 1.2, 'United States'),
  makeHolding('JPM', 1.0, 'United States'),
  makeHolding('ASML', 0.6, 'Netherlands')
];

const ALL_WORLD_COUNTRIES: CountryExposureItem[] = [
  { country: 'United States', percentage: 63.4 },
  { country: 'Japan', percentage: 5.6 },
  { country: 'United Kingdom', percentage: 3.4 },
  { country: 'China', percentage: 2.9 },
  { country: 'Canada', percentage: 2.7 },
  { country: 'Taiwan', percentage: 2.1 },
  { country: 'Switzerland', percentage: 2.1 },
  { country: 'Germany', percentage: 2.0 },
  { country: 'Other', percentage: 15.8 }
];
const ALL_WORLD_HOLDINGS = (): ConstituentHoldingItem[] => [
  makeHolding('AAPL', 4.3, 'United States'),
  makeHolding('MSFT', 3.9, 'United States'),
  makeHolding('NVDA', 3.7, 'United States'),
  makeHolding('AMZN', 2.3, 'United States'),
  makeHolding('META', 1.6, 'United States'),
  makeHolding('GOOGL', 1.3, 'United States'),
  makeHolding('AVGO', 1.1, 'United States'),
  makeHolding('TSM', 1.0, 'Taiwan'),
  makeHolding('TSLA', 1.0, 'United States'),
  makeHolding('ASML', 0.5, 'Netherlands')
];

const NASDAQ_COUNTRIES: CountryExposureItem[] = [
  { country: 'United States', percentage: 97.4 },
  { country: 'Netherlands', percentage: 1.5 },
  { country: 'Other', percentage: 1.1 }
];
const NASDAQ_HOLDINGS = (): ConstituentHoldingItem[] => [
  makeHolding('AAPL', 8.9, 'United States'),
  makeHolding('MSFT', 8.1, 'United States'),
  makeHolding('NVDA', 7.8, 'United States'),
  makeHolding('AVGO', 5.2, 'United States'),
  makeHolding('AMZN', 5.1, 'United States'),
  makeHolding('META', 4.7, 'United States'),
  makeHolding('TSLA', 3.4, 'United States'),
  makeHolding('GOOGL', 2.8, 'United States'),
  makeHolding('AMD', 1.5, 'United States'),
  makeHolding('ASML', 0.9, 'Netherlands')
];

const STOCK_COUNTRIES: Record<string, string> = {
  ASML: 'Netherlands',
  SAP: 'Germany',
  TSM: 'Taiwan'
};

export function resolveInstrumentDistribution(rawTicker: string): InstrumentDistribution {
  const meta = resolveMetadata(rawTicker);
  if (meta.assetClass !== 'ETF') {
    return { countries: [], holdings: [] };
  }

  const clean = normalizeSymbol(rawTicker);

  if (['VUAA', 'VUSA', 'VUSD', 'CSPX', 'SXR8', 'SPYL', 'IUSA', 'SPY', 'VOO'].includes(clean)) {
    return { countries: SP500_COUNTRIES, holdings: SP500_HOLDINGS() };
  }
  if (['EUNL', 'SWDA', 'IWDA'].includes(clean)) {
    return { countries: MSCI_WORLD_COUNTRIES, holdings: MSCI_WORLD_HOLDINGS() };
  }
  if (['VWCE', 'VWRA', 'VWRL', 'ISAC', 'WEBN', 'FWRA'].includes(clean)) {
    return { countries: ALL_WORLD_COUNTRIES, holdings: ALL_WORLD_HOLDINGS() };
  }
  if (['SXRV', 'CNDX', 'EQQQ', 'QQQ', 'JEPQ'].includes(clean)) {
    return { countries: NASDAQ_COUNTRIES, holdings: NASDAQ_HOLDINGS() };
  }
  if (clean === 'QDVE') {
    return {
      countries: SP500_COUNTRIES,
      holdings: [
        makeHolding('AAPL', 21.8, 'United States'),
        makeHolding('MSFT', 20.4, 'United States'),
        makeHolding('NVDA', 19.6, 'United States'),
        makeHolding('AVGO', 5.4, 'United States'),
        makeHolding('AMD', 2.2, 'United States')
      ]
    };
  }
  if (clean === 'EIMI') {
    return {
      countries: [
        { country: 'China', percentage: 26.5 },
        { country: 'India', percentage: 19.2 },
        { country: 'Taiwan', percentage: 18.8 },
        { country: 'South Korea', percentage: 11.2 },
        { country: 'Brazil', percentage: 4.6 },
        { country: 'Other', percentage: 19.7 }
      ],
      holdings: [makeHolding('TSM', 9.4, 'Taiwan')]
    };
  }
  if (['MEUD', 'ZPRX', 'IDVY'].includes(clean)) {
    return {
      countries: [
        { country: 'United Kingdom', percentage: 22.8 },
        { country: 'France', percentage: 17.2 },
        { country: 'Switzerland', percentage: 14.5 },
        { country: 'Germany', percentage: 13.4 },
        { country: 'Netherlands', percentage: 7.6 },
        { country: 'Other', percentage: 24.5 }
      ],
      holdings: [
        makeHolding('ASML', 2.6, 'Netherlands'),
        makeHolding('SAP', 2.1, 'Germany')
      ]
    };
  }
  if (['VHYL', 'TDIV', 'SCHD', 'JEPI'].includes(clean)) {
    return {
      countries:
        clean === 'SCHD' || clean === 'JEPI'
          ? SP500_COUNTRIES
          : [
              { country: 'United States', percentage: 44.2 },
              { country: 'United Kingdom', percentage: 8.6 },
              { country: 'Japan', percentage: 8.1 },
              { country: 'Switzerland', percentage: 5.4 },
              { country: 'Germany', percentage: 4.8 },
              { country: 'Other', percentage: 28.9 }
            ],
      holdings: [
        makeHolding('JPM', 3.4, 'United States'),
        makeHolding('XOM', 3.1, 'United States'),
        makeHolding('AVGO', 2.9, 'United States'),
        makeHolding('JNJ', 2.6, 'United States'),
        makeHolding('PG', 2.5, 'United States'),
        makeHolding('KO', 2.4, 'United States')
      ]
    };
  }
  if (clean === 'EGLN') {
    return {
      countries: [{ country: 'Switzerland (Physical Vault)', percentage: 100 }],
      holdings: []
    };
  }

  return {
    countries: [],
    holdings: []
  };
}
