export type T212Environment = 'live' | 'demo';

export interface AccountCash {
  free: number;
  total: number;
  ppl: number;
  result: number;
  invested: number;
  pieCash: number;
  currency: string;
}

export interface EnrichedPosition {
  ticker: string;
  name: string;
  quantity: number;
  averagePrice: number;
  currentPrice: number;
  value: number;
  invested: number;
  ppl: number;
  returnPercent: number;
  weight: number;
  sector: string;
  assetClass: 'Stock' | 'ETF' | 'Cash' | 'Other';
  currency: string;
  estimatedDividendYield: number;
  projectedAnnualDividend: number;
  underlyingAnnualDividend?: number;
  expenseRatio?: number;
  logoUrl?: string;
}

export interface SectorAllocation {
  name: string;
  value: number;
  percentage: number;
  color: string;
}

export interface AssetAllocation {
  name: string;
  value: number;
  percentage: number;
  color: string;
}

export interface PieInstrument {
  ticker: string;
  name: string;
  targetShare: number;
  currentShare: number;
  ownedQuantity: number;
  investedValue: number;
  value: number;
  result: number;
}

export interface PieRecord {
  id: number;
  name: string;
  status: string;
  progress: number;
  yield: number;
  result: number;
  cash: number;
  invested: number;
  value: number;
  dividendCashAction: string;
  instruments: PieInstrument[];
}

export interface PortfolioSummary {
  isDemoData: boolean;
  environment: T212Environment;
  connected: boolean;
  currency: string;
  totalValue: number;
  freeCash: number;
  investedValue: number;
  totalPpl: number;
  totalReturnPercent: number;
  diversificationScore: number;
  positionsCount: number;
  sectors: SectorAllocation[];
  assetClasses: AssetAllocation[];
  projectedAnnualDividends: number;
  portfolioDividendYield: number;
  topHoldingsConcentration: {
    top3: number;
    top5: number;
    top10: number;
  };
  bestPerformer?: {
    ticker: string;
    name: string;
    returnPercent: number;
    ppl: number;
  };
  worstPerformer?: {
    ticker: string;
    name: string;
    returnPercent: number;
    ppl: number;
  };
  positions: EnrichedPosition[];
  pies: PieRecord[];
  cash: AccountCash;
}

export interface PerformancePoint {
  date: string;
  portfolioValue: number;
  investedCapital: number;
  netDeposits: number;
  unrealizedPpl: number;
  unrealizedPplPercent: number;
  portfolioReturnPercent: number;
  sp500ReturnPercent: number;
  msciWorldReturnPercent: number;
  sp500Value: number;
  msciWorldValue: number;
  sp500LumpSumValue?: number;
  sp500LumpSumReturnPercent?: number;
  msciWorldLumpSumValue?: number;
  msciWorldLumpSumReturnPercent?: number;
}

export interface PerformanceSummaryData {
  range: string;
  points: PerformancePoint[];
  startValue: number;
  endValue: number;
  netDeposits: number;
  unrealizedPpl: number;
  totalReturn: number;
  totalReturnPercent: number;
  benchmarkReturnPercent: {
    sp500: number;
    msciWorld: number;
  };
  alpha: {
    sp500: number;
    msciWorld: number;
  };
  periodHigh: number;
  periodLow: number;
  maxDrawdown: number;
  volatility?: number;
  sharpeRatio?: number;
  xirr?: number;
  beta?: number;
}

export interface CashTransactionRecord {
  id: string | number;
  type: string;
  amount: number;
  currency: string;
  dateTime: string;
}

export interface DividendRecord {
  id: string | number;
  ticker: string;
  name?: string;
  logoUrl?: string;
  amount: number;
  grossAmountPerShare: number;
  paidOn: string;
  quantity: number;
}

export interface DividendsResponse {
  totalDividendsReceived: number;
  count: number;
  monthlyBreakdown: Array<{ month: string; amount: number }>;
  records: DividendRecord[];
}

export interface DividendCalendarResponse {
  projectedAnnual: number;
  monthlyAverage: number;
  portfolioYield: number;
  monthlyForecast: Array<{ month: string; monthIndex: number; projected: number; historical: number }>;
}

export interface UnifiedCalendarEvent {
  id: string;
  date: string;
  type: 'DIVIDEND' | 'EARNINGS' | 'MACRO';
  title: string;
  subtitle: string;
  ticker?: string;
  estimatedAmount?: number;
  importance?: 'HIGH' | 'MEDIUM';
  isEstimated?: boolean;
}

export interface FearGreedIndicator {
  name: string;
  score: number;
  rating: string;
}

export interface FearGreedResponse {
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

export interface CryptoAssetQuote {
  id: string;
  symbol: string;
  name: string;
  price: number;
  change24h: number;
  marketCap: number;
}

export interface CryptoPricesResponse {
  currency: string;
  quotes: CryptoAssetQuote[];
}

export interface OrderRecord {
  id: string | number;
  ticker: string;
  name: string;
  logoUrl?: string;
  side?: 'BUY' | 'SELL';
  type: string;
  status: string;
  orderedQuantity: number;
  filledQuantity: number;
  filledValue: number;
  orderedValue: number;
  price: number;
  realizedPnl?: number;
  dateCreated: string;
  dateExecuted?: string;
}

export interface RebalanceTarget {
  ticker: string;
  targetPercent: number;
}

export interface RebalanceAction {
  ticker: string;
  name: string;
  currentValue: number;
  currentPercent: number;
  targetPercent: number;
  targetValue: number;
  differenceValue: number;
  action: 'BUY' | 'SELL' | 'HOLD';
  estimatedShares: number;
  currentPrice: number;
}

export interface RateLimitStatusItem {
  id: string;
  description: string;
  officialLimit: string;
  configuredIntervalMs: number;
  dynamicIntervalMs: number;
  totalCallsRequested: number;
  totalNetworkCallsMade: number;
  totalServedFromCacheUnderRateLimit: number;
  total429Backoffs: number;
  status: 'OPTIMAL_MAX_RATE' | 'COOLDOWN' | 'BACKOFF_429';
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
  points: Array<{ date: string; price: number; open?: number; high?: number; low?: number; close?: number }>;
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
  quarters?: InstrumentFinancialYear[];
}

export interface PortfolioSnapshotRecord {
  date: string;
  totalValue: number;
  investedValue: number;
  freeCash: number;
  totalPpl: number;
  currency: string;
  updatedAt: number;
}

export interface InstrumentDetailResponse {
  ticker: string;
  metadata: {
    name: string;
    sector: string;
    assetClass: 'Stock' | 'ETF';
    currency: string;
    dividendYield: number;
    expenseRatio?: number;
    logoUrl?: string;
    isAccumulatingEtf: boolean;
  };
  position: EnrichedPosition | null;
  market: InstrumentMarketDetail | null;
  orders: OrderRecord[];
  dividends: DividendRecord[];
  totalDividendsReceived: number;
  pies: Array<{
    id: number;
    name: string;
    status: string;
    slice: PieInstrument;
  }>;
  distribution?: {
    countries: Array<{ country: string; percentage: number }>;
    holdings: Array<{
      ticker: string;
      name: string;
      percentage: number;
      country: string;
      logoUrl?: string;
    }>;
  };
}

export type NewsSentiment = 'BULLISH' | 'NEUTRAL' | 'BEARISH';
export type MacroCategory = 'CENTRAL_BANKS' | 'ECONOMICS' | 'POLITICS' | 'MARKETS';

export interface NewsArticle {
  id: string;
  title: string;
  publisher: string;
  link: string;
  publishedAt: string;
  thumbnail?: string;
  ticker?: string;
  sentiment: NewsSentiment;
  category?: MacroCategory;
}
