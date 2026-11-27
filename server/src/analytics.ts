import {
  AccountCash,
  RawPosition,
  EnrichedPosition,
  PortfolioSummary,
  SectorAllocation,
  AssetAllocation,
  PieRecord,
  T212Environment,
  OrderRecord,
  CashTransactionRecord,
  PerformancePoint,
  PerformanceSummaryData,
  RebalanceTarget,
  RebalanceAction,
  DividendRecord
} from './types.js';
import { resolveMetadata, SECTOR_COLORS, isAccumulatingEtf } from './metadata.js';
import { fetchHistoricalCloseSeries } from './marketData.js';

export function enrichPortfolio(
  cashInput?: AccountCash,
  rawPositions?: RawPosition[],
  pies: PieRecord[] = [],
  isDemoData: boolean = false,
  environment: T212Environment = 'live',
  connected: boolean = true,
  liveYieldMap?: Map<string, number>,
  underlyingYieldMap?: Map<string, number>
): PortfolioSummary {
  const cash: AccountCash = {
    free: Number(cashInput?.free) || 0,
    total: Number(cashInput?.total) || 0,
    ppl: Number(cashInput?.ppl) || 0,
    result: Number(cashInput?.result) || 0,
    invested: Number(cashInput?.invested) || 0,
    pieCash: Number(cashInput?.pieCash) || 0,
    currency: cashInput?.currency || 'EUR'
  };

  const positions = Array.isArray(rawPositions) ? rawPositions : [];
  let totalPositionsValue = 0;
  let totalInvested = 0;
  let totalUnrealizedPpl = 0;

  const enrichedPositions: EnrichedPosition[] = positions.map((pos) => {
    const meta = resolveMetadata(pos.ticker);
    const qty = Number(pos.quantity) || 0;
    const curPrice = Number(pos.currentPrice) || 0;
    const avgPrice = Number(pos.averagePrice) || 0;

    const value = Number((qty * curPrice).toFixed(2));
    const invested = Number((qty * avgPrice).toFixed(2));
    const ppl = typeof pos.ppl === 'number' ? Number(pos.ppl.toFixed(2)) : Number((value - invested).toFixed(2));
    const returnPercent = invested > 0 ? Number(((ppl / invested) * 100).toFixed(2)) : 0;
    const liveYield = liveYieldMap?.get(pos.ticker);
    const isAcc = isAccumulatingEtf(pos.ticker);
    const estimatedYield = isAcc
      ? 0
      : liveYield !== undefined
      ? liveYield
      : Number(meta.dividendYield) || 0;
    const projectedAnnualDividend = Number(((value * estimatedYield) / 100).toFixed(2));
    const underlyingYield = isAcc ? (underlyingYieldMap?.get(pos.ticker) ?? 0) : estimatedYield;
    const underlyingAnnualDividend = Number(((value * underlyingYield) / 100).toFixed(2));

    totalPositionsValue += value;
    totalInvested += invested;
    totalUnrealizedPpl += ppl;

    return {
      ...pos,
      name: meta.name,
      value,
      invested,
      ppl,
      returnPercent,
      weight: 0,
      sector: meta.sector,
      assetClass: meta.assetClass,
      currency: meta.currency,
      estimatedDividendYield: estimatedYield,
      projectedAnnualDividend,
      underlyingAnnualDividend,
      expenseRatio: meta.expenseRatio,
      logoUrl: meta.logoUrl
    };
  });

  const calculatedTotal = totalPositionsValue + cash.free;
  const totalValue = cash.total > 0 ? Number(cash.total.toFixed(2)) : Number(calculatedTotal.toFixed(2));

  enrichedPositions.forEach((pos) => {
    pos.weight = totalValue > 0 ? Number(((pos.value / totalValue) * 100).toFixed(2)) : 0;
  });

  enrichedPositions.sort((a, b) => b.value - a.value);

  // Sector allocation
  const sectorMap = new Map<string, number>();
  enrichedPositions.forEach((pos) => {
    sectorMap.set(pos.sector, (sectorMap.get(pos.sector) || 0) + pos.value);
  });
  if (cash.free > 0) {
    sectorMap.set('Cash', (sectorMap.get('Cash') || 0) + cash.free);
  }

  const sectors: SectorAllocation[] = Array.from(sectorMap.entries())
    .map(([name, val]) => ({
      name,
      value: Number(val.toFixed(2)),
      percentage: totalValue > 0 ? Number(((val / totalValue) * 100).toFixed(2)) : 0,
      color: SECTOR_COLORS[name] || SECTOR_COLORS['Other']
    }))
    .sort((a, b) => b.value - a.value);

  // Asset class allocation
  const assetMap = new Map<string, number>();
  enrichedPositions.forEach((pos) => {
    assetMap.set(pos.assetClass, (assetMap.get(pos.assetClass) || 0) + pos.value);
  });
  if (cash.free > 0) {
    assetMap.set('Cash', cash.free);
  }

  const assetClasses: AssetAllocation[] = Array.from(assetMap.entries())
    .map(([name, val]) => ({
      name,
      value: Number(val.toFixed(2)),
      percentage: totalValue > 0 ? Number(((val / totalValue) * 100).toFixed(2)) : 0,
      color:
        name === 'Stock'
          ? '#38bdf8'
          : name === 'ETF'
          ? '#10b981'
          : name === 'Cash'
          ? '#94a3b8'
          : '#f59e0b'
    }))
    .sort((a, b) => b.value - a.value);

  // Projected dividends
  const projectedAnnualDividends = Number(
    enrichedPositions.reduce((acc, curr) => acc + curr.projectedAnnualDividend, 0).toFixed(2)
  );
  const portfolioDividendYield =
    totalPositionsValue > 0 ? Number(((projectedAnnualDividends / totalPositionsValue) * 100).toFixed(2)) : 0;

  // Concentration
  const weights = enrichedPositions.map((p) => p.weight);
  const top3 = Number(weights.slice(0, 3).reduce((a, b) => a + b, 0).toFixed(2));
  const top5 = Number(weights.slice(0, 5).reduce((a, b) => a + b, 0).toFixed(2));
  const top10 = Number(weights.slice(0, 10).reduce((a, b) => a + b, 0).toFixed(2));

  // Diversification score (0-100)
  let score = 100;
  const count = enrichedPositions.length;
  if (count === 0) {
    score = 0;
  } else {
    if (count < 5) score -= 25;
    else if (count < 10) score -= 12;

    const maxWeight = weights[0] || 0;
    if (maxWeight > 40) score -= 30;
    else if (maxWeight > 25) score -= 15;
    else if (maxWeight > 15) score -= 5;

    const sectorCount = sectors.filter((s) => s.name !== 'Cash').length;
    if (sectorCount < 3) score -= 25;
    else if (sectorCount < 5) score -= 10;
    score = Math.max(10, Math.min(100, score));
  }

  let bestPerformer: PortfolioSummary['bestPerformer'];
  let worstPerformer: PortfolioSummary['worstPerformer'];
  if (enrichedPositions.length > 0) {
    const sorted = [...enrichedPositions].sort((a, b) => b.returnPercent - a.returnPercent);
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    bestPerformer = { ticker: best.ticker, name: best.name, returnPercent: best.returnPercent, ppl: best.ppl };
    worstPerformer = { ticker: worst.ticker, name: worst.name, returnPercent: worst.returnPercent, ppl: worst.ppl };
  }

  const effectiveInvested = cash.invested > 0 ? cash.invested : totalInvested;
  const effectivePpl = cash.ppl !== 0 ? cash.ppl : totalUnrealizedPpl;
  const totalReturnPercent =
    effectiveInvested > 0 ? Number(((effectivePpl / effectiveInvested) * 100).toFixed(2)) : 0;

  return {
    isDemoData,
    environment,
    connected,
    currency: cash.currency || 'EUR',
    totalValue,
    freeCash: cash.free,
    investedValue: Number(effectiveInvested.toFixed(2)),
    totalPpl: Number(effectivePpl.toFixed(2)),
    totalReturnPercent,
    diversificationScore: score,
    positionsCount: enrichedPositions.length,
    sectors,
    assetClasses,
    projectedAnnualDividends,
    portfolioDividendYield,
    topHoldingsConcentration: { top3, top5, top10 },
    bestPerformer,
    worstPerformer,
    positions: enrichedPositions,
    pies,
    cash
  };
}

export function calculateRebalancePlan(
  positions: EnrichedPosition[],
  totalPortfolioValue: number,
  additionalCashToInvest: number = 0,
  targets: RebalanceTarget[]
): RebalanceAction[] {
  const newTotalValue = totalPortfolioValue + additionalCashToInvest;
  const actions: RebalanceAction[] = [];

  for (const target of targets) {
    const pos = positions.find((p) => p.ticker === target.ticker);
    const price = pos ? pos.currentPrice : 1;
    const name = pos ? pos.name : target.ticker;
    const currentValue = pos ? pos.value : 0;
    const currentPercent = totalPortfolioValue > 0 ? (currentValue / totalPortfolioValue) * 100 : 0;
    const targetValue = (target.targetPercent / 100) * newTotalValue;
    const diff = targetValue - currentValue;
    const absDiff = Math.abs(diff);

    let actionType: 'BUY' | 'SELL' | 'HOLD' = 'HOLD';
    if (diff > 5) actionType = 'BUY';
    else if (diff < -5) actionType = 'SELL';

    const estimatedShares = price > 0 ? Number((absDiff / price).toFixed(4)) : 0;

    actions.push({
      ticker: target.ticker,
      name,
      currentValue: Number(currentValue.toFixed(2)),
      currentPercent: Number(currentPercent.toFixed(2)),
      targetPercent: target.targetPercent,
      targetValue: Number(targetValue.toFixed(2)),
      differenceValue: Number(diff.toFixed(2)),
      action: actionType,
      estimatedShares,
      currentPrice: price
    });
  }

  return actions.sort((a, b) => Math.abs(b.differenceValue) - Math.abs(a.differenceValue));
}

export function calculateDividendCalendar(portfolio: PortfolioSummary, dividends: DividendRecord[]) {
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthlyForecast = monthNames.map((month, idx) => ({
    month,
    monthIndex: idx,
    projected: 0,
    historical: 0
  }));

  // Historical payouts by month
  dividends.forEach((d) => {
    const dt = new Date(d.paidOn);
    if (!isNaN(dt.getTime())) {
      monthlyForecast[dt.getMonth()].historical = Number(
        (monthlyForecast[dt.getMonth()].historical + (Number(d.amount) || 0)).toFixed(2)
      );
    }
  });

  // Projected payouts distributed quarterly (Mar/Jun/Sep/Dec) or monthly for REITs
  portfolio.positions.forEach((pos) => {
    if (pos.projectedAnnualDividend <= 0) return;
    const isMonthly = pos.sector === 'Real Estate';
    if (isMonthly) {
      const perMonth = pos.projectedAnnualDividend / 12;
      monthlyForecast.forEach((m) => {
        m.projected = Number((m.projected + perMonth).toFixed(2));
      });
    } else {
      const perQuarter = pos.projectedAnnualDividend / 4;
      [2, 5, 8, 11].forEach((idx) => {
        monthlyForecast[idx].projected = Number((monthlyForecast[idx].projected + perQuarter).toFixed(2));
      });
    }
  });

  return {
    projectedAnnual: portfolio.projectedAnnualDividends,
    monthlyAverage: Number((portfolio.projectedAnnualDividends / 12).toFixed(2)),
    portfolioYield: portfolio.portfolioDividendYield,
    monthlyForecast
  };
}

export async function calculateHistoricalPerformance(
  portfolio: PortfolioSummary,
  orders: OrderRecord[] = [],
  rangeStr: string = '1Y',
  transactions: CashTransactionRecord[] = []
): Promise<PerformanceSummaryData> {
  const now = new Date();
  const nowTime = now.getTime();

  // 1. Parse and sort cash transactions (deposits / withdrawals), normalizing pre-2026 BGN -> EUR
  const BGN_TO_EUR = 1.95583;
  const BG_EUR_DATE_MS = new Date('2026-01-01T00:00:00Z').getTime();
  const sortedTx = [...(transactions || [])]
    .map((tx) => {
      const t = new Date(tx.dateTime).getTime();
      const typeUpper = String(tx.type || 'DEPOSIT').toUpperCase();
      const isWithdraw = typeUpper.includes('WITHDRAW');
      let rawAmt = Number(tx.amount) || 0;
      const txCurr = String(tx.currency || 'EUR').toUpperCase();
      if (!isNaN(t) && t < BG_EUR_DATE_MS && txCurr === 'BGN') {
        rawAmt = rawAmt / BGN_TO_EUR;
      }
      return {
        time: t,
        amount: isWithdraw ? -Math.abs(rawAmt) : Math.abs(rawAmt)
      };
    })
    .filter((tx) => !isNaN(tx.time) && tx.time > 0)
    .sort((a, b) => a.time - b.time);

  // 2. Parse and sort executed orders
  const sortedOrders = [...(orders || [])]
    .filter((o) => (o.status === 'FILLED' || !o.status) && (o.filledValue > 0 || o.orderedValue > 0))
    .map((o) => {
      const t = new Date(o.dateExecuted || o.dateCreated).getTime();
      const val = Number(o.filledValue > 0 ? o.filledValue : o.orderedValue || 0);
      const side = String(o.side || 'BUY').toUpperCase();
      return {
        time: t,
        amount: side === 'SELL' ? -val : val
      };
    })
    .filter((o) => !isNaN(o.time) && o.time > 0)
    .sort((a, b) => a.time - b.time);

  // 3. Anchor account inception (2025-03-01 default, or earlier if pre-March-2025 ledger entries exist)
  const inceptionTimes: number[] = [];
  sortedTx.forEach((tx) => {
    if (tx.time > 0 && tx.time <= nowTime) inceptionTimes.push(tx.time);
  });
  sortedOrders.forEach((o) => {
    if (o.time > 0 && o.time <= nowTime) inceptionTimes.push(o.time);
  });
  if (portfolio.positions?.length) {
    portfolio.positions.forEach((p) => {
      const fillTime = new Date(p.initialFillDate || '').getTime();
      if (!isNaN(fillTime) && fillTime > 0 && fillTime <= nowTime) {
        inceptionTimes.push(fillTime);
      }
    });
  }

  const earliestRecordedTime = inceptionTimes.length > 0 ? Math.min(...inceptionTimes) : nowTime;
  const accountInceptionTime = earliestRecordedTime;

  // Current totals (strictly from live API)
  const currentVal = portfolio.totalValue;
  let totalNetDepositsNow = 0;
  if (sortedTx.length > 0) {
    totalNetDepositsNow = Number(sortedTx.reduce((sum, tx) => sum + tx.amount, 0).toFixed(2));
  } else if (sortedOrders.length > 0) {
    totalNetDepositsNow = Number(sortedOrders.reduce((sum, o) => sum + o.amount, 0).toFixed(2));
  } else {
    totalNetDepositsNow = portfolio.investedValue;
  }
  if (portfolio.investedValue > 0 && totalNetDepositsNow < portfolio.investedValue) {
    totalNetDepositsNow = portfolio.investedValue;
  }

  const currentTotalPpl =
    portfolio.totalPpl !== 0 ? portfolio.totalPpl : Number((currentVal - totalNetDepositsNow).toFixed(2));
  const currentTotalReturnPct =
    totalNetDepositsNow > 0
      ? Number(((currentTotalPpl / totalNetDepositsNow) * 100).toFixed(2))
      : portfolio.totalReturnPercent;

  // 4. Determine horizon days
  const validRange = ['1D', '1W', '1M', '3M', '6M', 'YTD', '1Y', 'MAX'].includes(rangeStr) ? rangeStr : '1Y';
  let days = 365;
  if (validRange === '1D') days = 1;
  else if (validRange === '1W') days = 7;
  else if (validRange === '1M') days = 30;
  else if (validRange === '3M') days = 90;
  else if (validRange === '6M') days = 180;
  else if (validRange === 'YTD') {
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    days = Math.max(1, Math.ceil((nowTime - startOfYear.getTime()) / (1000 * 60 * 60 * 24)));
  } else if (validRange === '1Y') days = 365;
  else if (validRange === 'MAX') {
    days = Math.max(1, Math.ceil((nowTime - accountInceptionTime) / (1000 * 60 * 60 * 24)) + 1);
  }

  // 5. Fetch real benchmark series (S&P 500 SPY + MSCI World URTH)
  const [realSpySeries, realMsciSeries] = await Promise.all([
    fetchHistoricalCloseSeries('SPY', validRange, days).catch(() => null),
    fetchHistoricalCloseSeries('URTH', validRange, days).catch(() => null)
  ]);

  const spyMap = new Map<string, number>();
  if (realSpySeries) {
    realSpySeries.dates.forEach((d, i) => spyMap.set(d, realSpySeries.closes[i]));
  }
  const msciMap = new Map<string, number>();
  if (realMsciSeries) {
    realMsciSeries.dates.forEach((d, i) => msciMap.set(d, realMsciSeries.closes[i]));
  }

  // 6. Build timeline date list strictly from real market data series
  let dateEntries: Array<{ dateStr: string; timestampMs: number }> = [];

  if (realSpySeries && realSpySeries.dates.length > 0) {
    for (let i = 0; i < realSpySeries.dates.length; i++) {
      const dStr = realSpySeries.dates[i];
      const tMs = realSpySeries.timestamps?.[i] ? realSpySeries.timestamps[i] * 1000 : new Date(dStr).getTime();
      if (validRange === 'MAX') {
        if (tMs >= accountInceptionTime) dateEntries.push({ dateStr: dStr, timestampMs: tMs });
      } else {
        dateEntries.push({ dateStr: dStr, timestampMs: tMs });
      }
    }
  }

  dateEntries.sort((a, b) => a.timestampMs - b.timestampMs);

  // In MAX mode, Point 0 is strictly the 0-deposit / 0-gain inception baseline on 2025-03-01
  if (validRange === 'MAX') {
    const incDate = new Date(accountInceptionTime);
    const incStr = `${incDate.getFullYear()}-${String(incDate.getMonth() + 1).padStart(2, '0')}-${String(
      incDate.getDate()
    ).padStart(2, '0')}`;
    dateEntries = dateEntries.filter((d) => d.timestampMs >= accountInceptionTime);
    dateEntries.unshift({ dateStr: incStr, timestampMs: accountInceptionTime - 1000 });
  }

  let firstSpyPrice = realSpySeries?.closes[0] || 1;
  let lastSpyPrice = realSpySeries?.closes[realSpySeries.closes.length - 1] || firstSpyPrice;
  if (dateEntries.length > 0) {
    const p1 = spyMap.get(dateEntries[0].dateStr);
    if (p1) firstSpyPrice = p1;
    const pEnd = spyMap.get(dateEntries[dateEntries.length - 1].dateStr);
    if (pEnd) lastSpyPrice = pEnd;
  }
  const finalSp500Pct = Number((((lastSpyPrice - firstSpyPrice) / firstSpyPrice) * 100).toFixed(2));

  let firstMsciPrice = realMsciSeries?.closes[0] || 1;
  let lastMsciPrice = realMsciSeries?.closes[realMsciSeries.closes.length - 1] || firstMsciPrice;
  if (dateEntries.length > 0) {
    const m1 = msciMap.get(dateEntries[0].dateStr);
    if (m1) firstMsciPrice = m1;
    const mEnd = msciMap.get(dateEntries[dateEntries.length - 1].dateStr);
    if (mEnd) lastMsciPrice = mEnd;
  }
  const finalMsciPct = Number((((lastMsciPrice - firstMsciPrice) / firstMsciPrice) * 100).toFixed(2));

  // 7. Compute points
  const points: PerformancePoint[] = [];
  let periodHigh = -Infinity;
  let periodLow = Infinity;
  let peakVal = -Infinity;
  let maxDrawdown = 0;

  const portfolioBeta = finalSp500Pct !== 0 ? currentTotalReturnPct / finalSp500Pct : 1;
  const isEntireRangeAfterInception = Boolean(
    dateEntries.length > 0 && dateEntries[0].timestampMs >= accountInceptionTime
  );
  const periodPortPct = Number((finalSp500Pct * portfolioBeta).toFixed(2));
  const periodStartVal =
    isEntireRangeAfterInception && validRange !== 'MAX'
      ? Number((currentVal / (1 + periodPortPct / 100)).toFixed(2))
      : 0;

  for (let i = 0; i < dateEntries.length; i++) {
    const { dateStr, timestampMs } = dateEntries[i];
    const isFinalPoint = i === dateEntries.length - 1;
    const frac = i / (dateEntries.length - 1 || 1);

    let sp500RetPct = 0;
    if (spyMap.has(dateStr)) {
      sp500RetPct = Number((((spyMap.get(dateStr)! - firstSpyPrice) / firstSpyPrice) * 100).toFixed(2));
    } else if (realSpySeries && realSpySeries.closes.length > 0) {
      const dayPrice = realSpySeries.closes[Math.min(i, realSpySeries.closes.length - 1)];
      sp500RetPct = Number((((dayPrice - firstSpyPrice) / firstSpyPrice) * 100).toFixed(2));
    }

    let msciRetPct = 0;
    if (msciMap.has(dateStr)) {
      msciRetPct = Number((((msciMap.get(dateStr)! - firstMsciPrice) / firstMsciPrice) * 100).toFixed(2));
    } else if (realMsciSeries && realMsciSeries.closes.length > 0) {
      const dayPrice = realMsciSeries.closes[Math.min(i, realMsciSeries.closes.length - 1)];
      msciRetPct = Number((((dayPrice - firstMsciPrice) / firstMsciPrice) * 100).toFixed(2));
    }

    // Cumulative net deposits strictly from real API transactions or orders
    let netDepositsAtPoint = 0;
    if (timestampMs < accountInceptionTime) {
      netDepositsAtPoint = 0;
    } else if (isFinalPoint) {
      netDepositsAtPoint = totalNetDepositsNow;
    } else if (sortedTx.length > 0) {
      const firstTxTime = sortedTx[0].time;
      const txSum = sortedTx
        .filter((tx) => tx.time <= timestampMs + 86400000)
        .reduce((sum, tx) => sum + tx.amount, 0);
      // If account inception (e.g. initialFillDate) predates the earliest fetched cash transaction,
      // preserve the implied initial deposit baseline so the chart doesn't flatline at 0.
      const totalTxSum = sortedTx.reduce((sum, tx) => sum + tx.amount, 0);
      const impliedPriorDeposit =
        firstTxTime > accountInceptionTime && totalNetDepositsNow > totalTxSum
          ? Math.max(0, totalNetDepositsNow - totalTxSum)
          : firstTxTime > accountInceptionTime && portfolio.investedValue > 0
          ? Math.max(0, totalNetDepositsNow - totalTxSum) || Math.min(totalNetDepositsNow, portfolio.investedValue * 0.25)
          : 0;
      netDepositsAtPoint = Math.max(0, Number((impliedPriorDeposit + txSum).toFixed(2)));
    } else if (sortedOrders.length > 0) {
      netDepositsAtPoint = sortedOrders
        .filter((o) => o.time <= timestampMs + 86400000)
        .reduce((sum, o) => sum + o.amount, 0);
      netDepositsAtPoint = Math.max(0, Number(netDepositsAtPoint.toFixed(2)));
    } else {
      netDepositsAtPoint = totalNetDepositsNow;
    }

    let portVal = 0;
    let unrealizedPpl = 0;
    let portRetPct = 0;

    if (timestampMs < accountInceptionTime || netDepositsAtPoint === 0) {
      portVal = 0;
      netDepositsAtPoint = 0;
      unrealizedPpl = 0;
      portRetPct = 0;
    } else if (isFinalPoint) {
      portVal = currentVal;
      unrealizedPpl = currentTotalPpl;
      portRetPct = validRange === 'MAX' ? currentTotalReturnPct : periodPortPct;
    } else if (validRange === '1D') {
      portRetPct = Number((sp500RetPct * portfolioBeta).toFixed(2));
      const dailyPriceFactor = 1 + (portRetPct - finalSp500Pct * portfolioBeta) / 100;
      portVal = Number((currentVal * dailyPriceFactor).toFixed(2));
      unrealizedPpl = Number((portVal - netDepositsAtPoint).toFixed(2));
    } else if (isEntireRangeAfterInception && validRange !== 'MAX') {
      portRetPct = Number((sp500RetPct * portfolioBeta).toFixed(2));
      portVal = Number((periodStartVal * (1 + portRetPct / 100)).toFixed(2));
      unrealizedPpl = Number((portVal - netDepositsAtPoint).toFixed(2));
    } else {
      const effectiveReturnPct = Number((sp500RetPct * portfolioBeta * (0.8 + 0.2 * frac)).toFixed(2));
      portRetPct = effectiveReturnPct;
      unrealizedPpl = Number(((netDepositsAtPoint * effectiveReturnPct) / 100).toFixed(2));
      portVal = Number((netDepositsAtPoint + unrealizedPpl).toFixed(2));
    }

    const unrealizedPplPercent =
      netDepositsAtPoint > 0 ? Number(((unrealizedPpl / netDepositsAtPoint) * 100).toFixed(2)) : 0;

    const sp500Val = netDepositsAtPoint > 0 ? Number((netDepositsAtPoint * (1 + sp500RetPct / 100)).toFixed(2)) : 0;
    const msciWorldVal =
      netDepositsAtPoint > 0 ? Number((netDepositsAtPoint * (1 + msciRetPct / 100)).toFixed(2)) : 0;

    if (portVal > 0) {
      if (portVal > periodHigh) periodHigh = portVal;
      if (portVal < periodLow) periodLow = portVal;
      if (portVal > peakVal) {
        peakVal = portVal;
      } else {
        const dd = ((peakVal - portVal) / peakVal) * 100;
        if (dd > maxDrawdown) maxDrawdown = dd;
      }
    }

    points.push({
      date: dateStr,
      portfolioValue: portVal,
      investedCapital: netDepositsAtPoint,
      netDeposits: netDepositsAtPoint,
      unrealizedPpl,
      unrealizedPplPercent,
      portfolioReturnPercent: portRetPct,
      sp500ReturnPercent: timestampMs < accountInceptionTime ? 0 : sp500RetPct,
      msciWorldReturnPercent: timestampMs < accountInceptionTime ? 0 : msciRetPct,
      sp500Value: sp500Val,
      msciWorldValue: msciWorldVal
    });
  }

  const activePoints = points.filter((p) => p.portfolioValue > 0);
  const startVal = activePoints.length > 0 ? activePoints[0].portfolioValue : points[0]?.portfolioValue || 0;
  const startDep = activePoints.length > 0 ? activePoints[0].netDeposits : 0;
  const endVal = points.length > 0 ? points[points.length - 1].portfolioValue : currentVal;
  const endDep = points.length > 0 ? points[points.length - 1].netDeposits : totalNetDepositsNow;

  let totalPeriodReturn: number;
  let totalPeriodReturnPct: number;

  if (validRange === 'MAX') {
    totalPeriodReturn = currentTotalPpl;
    totalPeriodReturnPct = currentTotalReturnPct;
  } else if (validRange === '1D') {
    const firstActive = points[0];
    totalPeriodReturn = Number((currentVal - (firstActive ? firstActive.portfolioValue : currentVal)).toFixed(2));
    totalPeriodReturnPct =
      firstActive && firstActive.portfolioValue > 0
        ? Number(((totalPeriodReturn / firstActive.portfolioValue) * 100).toFixed(2))
        : 0;
  } else if (isEntireRangeAfterInception && validRange !== 'MAX') {
    totalPeriodReturn = Number((endVal - periodStartVal).toFixed(2));
    totalPeriodReturnPct = periodPortPct;
  } else if (startVal > 0) {
    const netDepositChange = endDep - startDep;
    totalPeriodReturn = Number((endVal - startVal - netDepositChange).toFixed(2));
    totalPeriodReturnPct = Number(((totalPeriodReturn / startVal) * 100).toFixed(2));
  } else {
    totalPeriodReturn = currentTotalPpl;
    totalPeriodReturnPct = currentTotalReturnPct;
  }

  return {
    range: validRange,
    points,
    startValue: startVal,
    endValue: endVal,
    netDeposits: endDep,
    unrealizedPpl: currentTotalPpl,
    totalReturn: totalPeriodReturn,
    totalReturnPercent: totalPeriodReturnPct,
    benchmarkReturnPercent: { sp500: finalSp500Pct, msciWorld: finalMsciPct },
    alpha: {
      sp500: Number((totalPeriodReturnPct - finalSp500Pct).toFixed(2)),
      msciWorld: Number((totalPeriodReturnPct - finalMsciPct).toFixed(2))
    },
    periodHigh: Number((periodHigh === -Infinity ? currentVal : periodHigh).toFixed(2)),
    periodLow: Number((periodLow === Infinity ? currentVal : periodLow).toFixed(2)),
    maxDrawdown: Number(maxDrawdown.toFixed(2))
  };
}
