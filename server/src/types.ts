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

export interface RawPosition {
  ticker: string;
  quantity: number;
  averagePrice: number;
  currentPrice: number;
  ppl: number;
  fxPpl?: number;
  initialFillDate?: string;
  frontend?: string;
  maxBuy?: number;
  maxSell?: number;
  pieQuantity?: number;
}

export interface EnrichedPosition extends RawPosition {
  name: string;
  value: number;
  invested: number;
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
  executor?: string;
}

export interface CashTransactionRecord {
  id: string | number;
  type: string;
  amount: number;
  currency: string;
  dateTime: string;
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
  /** Annualised volatility of daily portfolio returns (stdDev × √252), in % */
  volatility: number;
  /** Sharpe ratio: (annualised return − risk-free rate) / annualised volatility */
  sharpeRatio: number;
  /** True Money-Weighted Return (XIRR, annualised %) */
  xirr?: number;
  /** Rolling 90-day OLS regression beta vs S&P 500 */
  beta?: number;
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
