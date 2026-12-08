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
      monthlyForecast[dt.getMonth()].historical += Number(d.amount) || 0;
    }
  });

  // Projected payouts distributed quarterly (Mar/Jun/Sep/Dec) or monthly for REITs
  portfolio.positions.forEach((pos) => {
    if (pos.projectedAnnualDividend <= 0) return;
    const isMonthly = pos.sector === 'Real Estate';
    if (isMonthly) {
      const perMonth = pos.projectedAnnualDividend / 12;
      monthlyForecast.forEach((m) => {
        m.projected += perMonth;
      });
    } else {
      const perQuarter = pos.projectedAnnualDividend / 4;
      [2, 5, 8, 11].forEach((idx) => {
        monthlyForecast[idx].projected += perQuarter;
      });
    }
  });

  monthlyForecast.forEach((m) => {
    m.historical = Number(m.historical.toFixed(2));
    m.projected = Number(m.projected.toFixed(2));
  });

  return {
    projectedAnnual: portfolio.projectedAnnualDividends,
    monthlyAverage: Number((portfolio.projectedAnnualDividends / 12).toFixed(2)),
    portfolioYield: portfolio.portfolioDividendYield,
    monthlyForecast
  };
}

/**
 * Computes annualised XIRR (Money-Weighted Return %) from dated cash flows.
 * Deposits are negative, withdrawals and terminal portfolio value are positive.
 */
function computeXirr(cashFlows: Array<{ time: number; amount: number }>): number | undefined {
  if (cashFlows.length < 2) return undefined;
  const sorted = [...cashFlows].sort((a, b) => a.time - b.time);
  const t0 = sorted[0].time;
  const tLast = sorted[sorted.length - 1].time;
  const spanDays = (tLast - t0) / 86_400_000;
  if (spanDays < 1) return undefined;

  const hasPos = sorted.some((c) => c.amount > 0);
  const hasNeg = sorted.some((c) => c.amount < 0);
  if (!hasPos || !hasNeg) return undefined;

  const npv = (rate: number): number => {
    const base = 1 + rate;
    if (base <= 0) return Number.POSITIVE_INFINITY;
    let sum = 0;
    for (const cf of sorted) {
      const years = (cf.time - t0) / (365.25 * 86_400_000);
      sum += cf.amount / Math.pow(base, years);
    }
    return sum;
  };

  const dNpv = (rate: number): number => {
    const base = 1 + rate;
    if (base <= 0) return 0;
    let sum = 0;
    for (const cf of sorted) {
      const years = (cf.time - t0) / (365.25 * 86_400_000);
      if (years !== 0) {
        sum -= years * cf.amount * Math.pow(base, -years - 1);
      }
    }
    return sum;
  };

  // Newton-Raphson
  let r = 0.1;
  for (let iter = 0; iter < 60; iter++) {
    const f = npv(r);
    if (!isFinite(f)) break;
    if (Math.abs(f) < 1e-4) {
      return Number((Math.max(-99.9, Math.min(1000, r * 100))).toFixed(2));
    }
    const df = dNpv(r);
    if (Math.abs(df) < 1e-10) break;
    const next = r - f / df;
    if (!isFinite(next) || next <= -0.99 || next > 50) break;
    if (Math.abs(next - r) < 1e-7) {
      return Number((Math.max(-99.9, Math.min(1000, next * 100))).toFixed(2));
    }
    r = next;
  }

  // Bisection fallback on [-0.95, 5.0]
  let lo = -0.95;
  let hi = 5.0;
  let fLo = npv(lo);
  let fHi = npv(hi);
  if (!isFinite(fLo) || !isFinite(fHi) || fLo * fHi > 0) return undefined;
  for (let iter = 0; iter < 60; iter++) {
    const mid = (lo + hi) / 2;
    const fMid = npv(mid);
    if (Math.abs(fMid) < 1e-4 || (hi - lo) < 1e-7) {
      return Number((Math.max(-99.9, Math.min(1000, mid * 100))).toFixed(2));
    }
    if (fLo * fMid <= 0) {
      hi = mid;
      fHi = fMid;
    } else {
      lo = mid;
      fLo = fMid;
    }
  }
  return Number((((lo + hi) / 2) * 100).toFixed(2));
}

export async function calculateHistoricalPerformance(
  portfolio: PortfolioSummary,
  orders: OrderRecord[] = [],
  rangeStr: string = '1Y',
  transactions: CashTransactionRecord[] = []
): Promise<PerformanceSummaryData> {
  const now = new Date();
  const nowTime = now.getTime();

  // ─── 1. Normalise cash transactions (deposits / withdrawals) ───────────────
  const BGN_TO_EUR = 1.95583;
  const sortedTx = [...(transactions || [])]
    .map((tx) => {
      const t = new Date(tx.dateTime).getTime();
      const typeUpper = String(tx.type || 'DEPOSIT').toUpperCase();
      const isWithdraw = typeUpper.includes('WITHDRAW');
      let rawAmt = Number(tx.amount) || 0;
      const txCurr = String(tx.currency || 'EUR').toUpperCase();
      if (txCurr === 'BGN') rawAmt = rawAmt / BGN_TO_EUR;
      return { time: t, amount: isWithdraw ? -Math.abs(rawAmt) : Math.abs(rawAmt) };
    })
    .filter((tx) => !isNaN(tx.time) && tx.time > 0)
    .sort((a, b) => a.time - b.time);

  // ─── 2. Normalise executed orders ──────────────────────────────────────────
  const sortedOrders = [...(orders || [])]
    .filter((o) => (o.status === 'FILLED' || !o.status) && (Math.abs(o.filledValue) > 0 || Math.abs(o.orderedValue) > 0))
    .map((o) => {
      const t = new Date(o.dateExecuted || o.dateCreated).getTime();
      const val = Number(Math.abs(o.filledValue) > 0 ? Math.abs(o.filledValue) : Math.abs(o.orderedValue || 0));
      const side = String(o.side || 'BUY').toUpperCase();
      return { time: t, amount: side === 'SELL' ? -val : val };
    })
    .filter((o) => !isNaN(o.time) && o.time > 0)
    .sort((a, b) => a.time - b.time);

  // ─── 3. Account inception timestamp ───────────────────────────────────────
  const inceptionTimes: number[] = [];
  sortedTx.forEach((tx) => { if (tx.time > 0 && tx.time <= nowTime) inceptionTimes.push(tx.time); });
  sortedOrders.forEach((o) => { if (o.time > 0 && o.time <= nowTime) inceptionTimes.push(o.time); });
  if (portfolio.positions?.length) {
    portfolio.positions.forEach((p) => {
      const fillTime = new Date(p.initialFillDate || '').getTime();
      if (!isNaN(fillTime) && fillTime > 0 && fillTime <= nowTime) inceptionTimes.push(fillTime);
    });
  }
  const accountInceptionTime = inceptionTimes.length > 0 ? Math.min(...inceptionTimes) : nowTime;

  // ─── 4. Current totals (from live API) ────────────────────────────────────
  const currentVal = portfolio.totalValue;
  let totalNetDepositsNow = 0;
  if (sortedTx.length > 0) {
    totalNetDepositsNow = Number(sortedTx.reduce((s, tx) => s + tx.amount, 0).toFixed(2));
  } else if (sortedOrders.length > 0) {
    totalNetDepositsNow = Number(sortedOrders.reduce((s, o) => s + o.amount, 0).toFixed(2));
  } else {
    totalNetDepositsNow = portfolio.investedValue;
  }
  // Floor: net deposits must be at least the broker's investedValue
  if (portfolio.investedValue > 0 && totalNetDepositsNow < portfolio.investedValue) {
    totalNetDepositsNow = portfolio.investedValue;
  }

  const currentTotalPpl =
    portfolio.totalPpl !== 0
      ? portfolio.totalPpl
      : Number((currentVal - totalNetDepositsNow).toFixed(2));

  // True Money-Weighted Return: P&L / Net Deposits (not on total value)
  const currentTotalReturnPct =
    totalNetDepositsNow > 0
      ? Number(((currentTotalPpl / totalNetDepositsNow) * 100).toFixed(2))
      : portfolio.totalReturnPercent;

  // ─── 5. Range cutoff ───────────────────────────────────────────────────────
  const validRange = ['1D', '1W', '1M', '3M', '6M', 'YTD', '1Y', 'MAX'].includes(rangeStr) ? rangeStr : '1Y';
  let rangeCutoffMs = accountInceptionTime;
  if      (validRange === '1D')  rangeCutoffMs = nowTime - 86_400_000;
  else if (validRange === '1W')  rangeCutoffMs = nowTime - 7  * 86_400_000;
  else if (validRange === '1M')  rangeCutoffMs = nowTime - 30 * 86_400_000;
  else if (validRange === '3M')  rangeCutoffMs = nowTime - 90 * 86_400_000;
  else if (validRange === '6M')  rangeCutoffMs = nowTime - 180 * 86_400_000;
  else if (validRange === 'YTD') rangeCutoffMs = new Date(now.getFullYear(), 0, 1).getTime();
  else if (validRange === '1Y')  rangeCutoffMs = nowTime - 365 * 86_400_000;

  const isIntraday =
    validRange === '1D' ||
    validRange === '1W' ||
    validRange === '1M' ||
    validRange === '3M' ||
    validRange === '6M';
  const maxDays   = Math.max(1, Math.ceil((nowTime - accountInceptionTime) / 86_400_000) + 1);
  const fetchRange = isIntraday ? validRange : 'MAX';
  const fetchDays  = validRange === '1D' ? 1 : isIntraday ? undefined : maxDays;

  // ─── 6. Fetch benchmark series (EUR UCITS ETFs for EUR portfolios) ─────────
  const useEurBenchmarks = String(portfolio.currency || '').toUpperCase() === 'EUR' && validRange !== '1D';
  const spySymbol  = useEurBenchmarks ? 'SXR8.DE' : 'SPY';
  const msciSymbol = useEurBenchmarks ? 'EUNL.DE' : 'URTH';

  const [realSpySeries, realMsciSeries] = await Promise.all([
    fetchHistoricalCloseSeries(spySymbol,  fetchRange, fetchDays).catch(() => null),
    fetchHistoricalCloseSeries(msciSymbol, fetchRange, fetchDays).catch(() => null)
  ]);

  const spyMap  = new Map<string, number>();
  const msciMap = new Map<string, number>();
  realSpySeries?.dates.forEach((d, i)  => spyMap.set(d,  realSpySeries.closes[i]));
  realMsciSeries?.dates.forEach((d, i) => msciMap.set(d, realMsciSeries.closes[i]));

  // ─── 7. Build ordered date list from market data ───────────────────────────
  let dateEntries: Array<{ dateStr: string; timestampMs: number }> = [];

  if (realSpySeries && realSpySeries.dates.length > 0) {
    for (let i = 0; i < realSpySeries.dates.length; i++) {
      const dStr = realSpySeries.dates[i];
      const tMs  = realSpySeries.timestamps?.[i]
        ? realSpySeries.timestamps[i] * 1000
        : new Date(dStr).getTime();
      if (!isIntraday) {
        if (tMs >= accountInceptionTime) dateEntries.push({ dateStr: dStr, timestampMs: tMs });
      } else {
        dateEntries.push({ dateStr: dStr, timestampMs: tMs });
      }
    }
  }

  dateEntries.sort((a, b) => a.timestampMs - b.timestampMs);

  // Prepend inception zero-point for multi-day charts
  if (!isIntraday) {
    const incDate = new Date(accountInceptionTime);
    const incStr  = `${incDate.getFullYear()}-${String(incDate.getMonth() + 1).padStart(2, '0')}-${String(incDate.getDate()).padStart(2, '0')}`;
    dateEntries = dateEntries.filter((d) => d.timestampMs >= accountInceptionTime);
    dateEntries.unshift({ dateStr: incStr, timestampMs: accountInceptionTime - 1000 });
  }

  // Resolve benchmark anchor prices at the first and last visible date entries
  let firstSpyPrice  = realSpySeries?.closes[0]  || 1;
  let lastSpyPrice   = realSpySeries?.closes[realSpySeries.closes.length - 1]  || firstSpyPrice;
  let firstMsciPrice = realMsciSeries?.closes[0] || 1;
  let lastMsciPrice  = realMsciSeries?.closes[realMsciSeries.closes.length - 1] || firstMsciPrice;

  if (dateEntries.length > 0) {
    const p1 = spyMap.get(dateEntries[0].dateStr);    if (p1) firstSpyPrice  = p1;
    const p2 = spyMap.get(dateEntries[dateEntries.length - 1].dateStr);  if (p2) lastSpyPrice   = p2;
    const m1 = msciMap.get(dateEntries[0].dateStr);   if (m1) firstMsciPrice = m1;
    const m2 = msciMap.get(dateEntries[dateEntries.length - 1].dateStr); if (m2) lastMsciPrice  = m2;
  }

  const finalSp500Pct  = Number((((lastSpyPrice  - firstSpyPrice)  / firstSpyPrice)  * 100).toFixed(2));
  const finalMsciPct   = Number((((lastMsciPrice - firstMsciPrice) / firstMsciPrice) * 100).toFixed(2));

  // ─── 8. Rolling 90-day OLS regression beta vs S&P 500 ──────────────────────
  const rawFallbackBeta = Math.abs(finalSp500Pct) >= 1 ? currentTotalReturnPct / finalSp500Pct : 1.05;
  let portfolioBeta = Number(Math.max(0.5, Math.min(1.6, Math.abs(rawFallbackBeta))).toFixed(2));

  // Compute true OLS beta Cov(Rp, Rm) / Var(Rm) from top holdings' 3M daily returns
  const topHoldingsForBeta = [...(portfolio.positions || [])]
    .filter((p) => p.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 10);

  if (topHoldingsForBeta.length > 0 && realSpySeries && realSpySeries.dates.length >= 15) {
    try {
      const spy3mPromise = validRange === '1D'
        ? fetchHistoricalCloseSeries(spySymbol, '3M').catch(() => null)
        : Promise.resolve(realSpySeries);

      const [spyForBeta, ...holdingSeries] = await Promise.all([
        spy3mPromise,
        ...topHoldingsForBeta.map((p) => fetchHistoricalCloseSeries(p.ticker, '3M').catch(() => null))
      ]);

      if (spyForBeta && spyForBeta.dates.length >= 15) {
        const spyRetMap = new Map<string, number>();
        const recentSpyStart = Math.max(1, spyForBeta.dates.length - 90);
        for (let i = recentSpyStart; i < spyForBeta.dates.length; i++) {
          const prev = spyForBeta.closes[i - 1];
          const curr = spyForBeta.closes[i];
          if (prev > 0 && curr > 0) spyRetMap.set(spyForBeta.dates[i], (curr - prev) / prev);
        }

        const holdingRetMaps = topHoldingsForBeta.map((pos, idx) => {
          const series = holdingSeries[idx];
          const retMap = new Map<string, number>();
          if (series && series.dates.length >= 2) {
            for (let i = 1; i < series.dates.length; i++) {
              const prev = series.closes[i - 1];
              const curr = series.closes[i];
              if (prev > 0 && curr > 0) retMap.set(series.dates[i], (curr - prev) / prev);
            }
          }
          return { weight: pos.value, retMap };
        });

        const pairs: Array<{ rp: number; rm: number }> = [];
        for (const [dateStr, rm] of spyRetMap.entries()) {
          let wSum = 0;
          let rSum = 0;
          for (const h of holdingRetMaps) {
            const rh = h.retMap.get(dateStr);
            if (rh !== undefined) {
              rSum += h.weight * rh;
              wSum += h.weight;
            }
          }
          if (wSum > 0) {
            pairs.push({ rp: rSum / wSum, rm });
          }
        }

        if (pairs.length >= 15) {
          const meanP = pairs.reduce((s, x) => s + x.rp, 0) / pairs.length;
          const meanM = pairs.reduce((s, x) => s + x.rm, 0) / pairs.length;
          let cov = 0;
          let varM = 0;
          for (const x of pairs) {
            cov += (x.rp - meanP) * (x.rm - meanM);
            varM += (x.rm - meanM) ** 2;
          }
          if (varM > 0) {
            const olsBeta = cov / varM;
            if (isFinite(olsBeta)) {
              portfolioBeta = Number(Math.max(0.2, Math.min(2.5, olsBeta)).toFixed(2));
            }
          }
        }
      }
    } catch {
      // keep fallback beta
    }
  }

  // ─── 8b. Real 1D intraday portfolio reconstruction from holdings ───────────
  let intradayPortValues: number[] | null = null;
  if (isIntraday && dateEntries.length >= 2 && portfolio.positions?.length) {
    try {
      const top15 = [...portfolio.positions]
        .filter((p) => p.value > 0)
        .sort((a, b) => b.value - a.value)
        .slice(0, 15);
      const intradaySeriesList = await Promise.all(
        top15.map((p) => fetchHistoricalCloseSeries(p.ticker, validRange, validRange === '1D' ? 1 : undefined).catch(() => null))
      );

      const validHoldings = top15
        .map((pos, idx) => ({ pos, series: intradaySeriesList[idx] }))
        .filter((item) => item.series && item.series.timestamps.length >= 2);

      if (validHoldings.length > 0) {
        const coveredVal = validHoldings.reduce((s, h) => s + h.pos.value, 0);
        const rawVals: number[] = [];

        for (let i = 0; i < dateEntries.length; i++) {
          const targetTsSec = Math.floor(dateEntries[i].timestampMs / 1000);
          let trackedSum = 0;

          for (const { pos, series } of validHoldings) {
            const ts = series!.timestamps;
            const cls = series!.closes;
            const lastClose = cls[cls.length - 1];
            // Find closest bar <= targetTsSec (carry forward)
            let matchedClose = cls[0];
            for (let j = 0; j < ts.length; j++) {
              if (ts[j] <= targetTsSec) matchedClose = cls[j];
              else break;
            }
            const relFactor = lastClose > 0 ? matchedClose / lastClose : 1;
            trackedSum += pos.value * relFactor;
          }

          // Scale remaining uncovered holdings by the tracked portfolio factor, plus constant free cash
          const trackedFactor = coveredVal > 0 ? trackedSum / coveredVal : 1;
          const totalPosVal = portfolio.positions.reduce((s, p) => s + p.value, 0);
          const uncoveredVal = Math.max(0, totalPosVal - coveredVal);
          rawVals.push(trackedSum + uncoveredVal * trackedFactor + (portfolio.freeCash || 0));
        }

        const lastRaw = rawVals[rawVals.length - 1];
        if (lastRaw > 0) {
          const normScale = currentVal / lastRaw;
          intradayPortValues = rawVals.map((v) => Number((v * normScale).toFixed(2)));
        }
      }
    } catch {
      intradayPortValues = null;
    }
  }

  const isEntireRangeAfterInception = dateEntries.length > 0 && dateEntries[0].timestampMs >= accountInceptionTime;
  // Expected period return for the portfolio given the benchmark move
  const periodPortPct = Number((finalSp500Pct * portfolioBeta).toFixed(2));

  // ─── 9. Deposit helper: cumulative net deposits at any point in time ───────
  const firstTxTimeGlobal     = sortedTx.length > 0 ? sortedTx[0].time : 0;
  const totalTxSumGlobal      = sortedTx.reduce((s, tx) => s + tx.amount, 0);
  // Deposits that happened before the first transaction record (implicit prior capital)
  const impliedPriorDepositGlobal =
    sortedTx.length > 0 && firstTxTimeGlobal > accountInceptionTime
      ? Math.max(0, totalNetDepositsNow - totalTxSumGlobal)
      : 0;
  const preTxOrderTotalGlobal =
    sortedTx.length > 0
      ? sortedOrders.filter((o) => o.time <= firstTxTimeGlobal).reduce((s, o) => s + o.amount, 0)
      : 0;

  /**
   * Returns the cumulative net deposits at timestamp `tsMs`.
   * Uses transaction records first; falls back to order flow; then total.
   * NOTE: no ±86400 day fudge – we match dates exactly from the market series.
   */
  const getNetDepositsAt = (tsMs: number, isFinal: boolean): number => {
    if (tsMs < accountInceptionTime) return 0;
    if (isFinal) return totalNetDepositsNow;

    if (sortedTx.length > 0) {
      // Before the first explicit tx: interpolate the implied prior block
      if (tsMs < firstTxTimeGlobal && impliedPriorDepositGlobal > 0) {
        if (preTxOrderTotalGlobal > 0) {
          const cumOrders = Math.max(
            0,
            sortedOrders.filter((o) => o.time <= tsMs).reduce((s, o) => s + o.amount, 0)
          );
          return Number((Math.min(1, cumOrders / preTxOrderTotalGlobal) * impliedPriorDepositGlobal).toFixed(2));
        }
        const span     = Math.max(1, firstTxTimeGlobal - accountInceptionTime);
        const progress = Math.min(1, Math.max(0, (tsMs - accountInceptionTime) / span));
        return Number((impliedPriorDepositGlobal * progress).toFixed(2));
      }
      const txSum = sortedTx.filter((tx) => tx.time <= tsMs).reduce((s, tx) => s + tx.amount, 0);
      return Math.max(0, Number((impliedPriorDepositGlobal + txSum).toFixed(2)));
    }

    if (sortedOrders.length > 0) {
      const ordSum = sortedOrders.filter((o) => o.time <= tsMs).reduce((s, o) => s + o.amount, 0);
      return Math.max(0, Number(ordSum.toFixed(2)));
    }

    return totalNetDepositsNow;
  };

  // Start-of-range deposits & estimated portfolio value at range start
  const rangeStartDeposits   = dateEntries.length > 0
    ? getNetDepositsAt(dateEntries[0].timestampMs, dateEntries.length === 1)
    : 0;
  const depositsAddedInRange = Math.max(0, totalNetDepositsNow - rangeStartDeposits);

  // Back-calculate the portfolio value at the start of this range from the
  // current value, net new deposits, and the expected beta-adjusted return.
  const periodStartVal =
    isEntireRangeAfterInception && validRange !== 'MAX' && (1 + periodPortPct / 100) > 0
      ? Math.max(0, Number(((currentVal - depositsAddedInRange) / (1 + periodPortPct / 100)).toFixed(2)))
      : 0;

  // ─── 10. Build data points ─────────────────────────────────────────────────
  const points: PerformancePoint[] = [];
  let periodHigh = -Infinity;
  let periodLow  =  Infinity;
  let peakVal    = -Infinity;
  let maxDrawdown = 0;

  let prevNetDeposits = 0;
  let spyShares  = 0;
  let msciShares = 0;

  for (let i = 0; i < dateEntries.length; i++) {
    const { dateStr, timestampMs } = dateEntries[i];
    const isFinalPoint = i === dateEntries.length - 1;
    // Progress fraction (0 → 1) used for gradual ramp in MAX mode
    const frac = dateEntries.length > 1 ? i / (dateEntries.length - 1) : 1;

    // ── Benchmark prices at this date ────────────────────────────────────────
    const spyPriceAtPoint =
      spyMap.get(dateStr) ??
      (realSpySeries?.closes.length
        ? realSpySeries.closes[Math.min(i, realSpySeries.closes.length - 1)]
        : firstSpyPrice);
    const msciPriceAtPoint =
      msciMap.get(dateStr) ??
      (realMsciSeries?.closes.length
        ? realMsciSeries.closes[Math.min(i, realMsciSeries.closes.length - 1)]
        : firstMsciPrice);

    // Simple period return for each benchmark from the range's first price
    const sp500RetPct = firstSpyPrice  > 0
      ? Number((((spyPriceAtPoint  - firstSpyPrice)  / firstSpyPrice)  * 100).toFixed(2)) : 0;
    const msciRetPct  = firstMsciPrice > 0
      ? Number((((msciPriceAtPoint - firstMsciPrice) / firstMsciPrice) * 100).toFixed(2)) : 0;

    // ── Net deposits at this point ────────────────────────────────────────────
    let netDepositsAtPoint = getNetDepositsAt(timestampMs, isFinalPoint);

    // ── Portfolio value & return at this point ────────────────────────────────
    let portVal       = 0;
    let unrealizedPpl = 0;
    let portRetPct    = 0;

    if (timestampMs < accountInceptionTime || netDepositsAtPoint === 0) {
      // Before account inception → zero everything
      portVal = 0; netDepositsAtPoint = 0; unrealizedPpl = 0; portRetPct = 0;

    } else if (isIntraday && intradayPortValues && intradayPortValues.length === dateEntries.length) {
      // Real 1D/1W intraday valuation from holdings' 5m/15m prices
      portVal = isFinalPoint ? currentVal : intradayPortValues[i];
      const dayOpen = intradayPortValues[0] > 0 ? intradayPortValues[0] : currentVal;
      portRetPct = dayOpen > 0 ? Number((((portVal - dayOpen) / dayOpen) * 100).toFixed(2)) : 0;
      unrealizedPpl = isFinalPoint ? currentTotalPpl : Number((portVal - netDepositsAtPoint).toFixed(2));

    } else if (isFinalPoint) {
      // Final point always anchors to current live values
      portVal       = currentVal;
      unrealizedPpl = currentTotalPpl;
      portRetPct    = currentTotalReturnPct;

    } else if (isIntraday) {
      // Intraday fallback: scale today's beta-adjusted SPY move
      portRetPct = Number((sp500RetPct * portfolioBeta).toFixed(2));
      // Adjust relative to where we expect the day to end (finalSp500Pct * beta)
      const intradayFactor = 1 + (portRetPct - finalSp500Pct * portfolioBeta) / 100;
      portVal       = Number((currentVal * intradayFactor).toFixed(2));
      unrealizedPpl = Number((portVal - netDepositsAtPoint).toFixed(2));

    } else {
      // Multi-day historical reconstruction:
      // Combine market-beta shape (portfolioBeta * sp500RetPct) with linearly accrued
      // alpha (currentTotalReturnPct - portfolioBeta * finalSp500Pct) * frac so the
      // curve is guaranteed to match currentTotalReturnPct & currentVal at the end
      // without any artificial jump in sub-ranges.
      const totalAlphaGap = currentTotalReturnPct - portfolioBeta * finalSp500Pct;
      const effectivePct  = Number((portfolioBeta * sp500RetPct + totalAlphaGap * frac).toFixed(2));
      portRetPct    = effectivePct;
      unrealizedPpl = Number(((netDepositsAtPoint * effectivePct) / 100).toFixed(2));
      portVal       = Number((netDepositsAtPoint + unrealizedPpl).toFixed(2));
    }

    const unrealizedPplPercent =
      netDepositsAtPoint > 0
        ? Number(((unrealizedPpl / netDepositsAtPoint) * 100).toFixed(2))
        : 0;

    // ── DCA benchmark simulation ──────────────────────────────────────────────
    // Buy/sell benchmark ETF shares whenever the net-deposit amount changes,
    // giving a like-for-like DCA comparison vs a passive benchmark investor.
    let sp500Val        = 0;
    let msciWorldVal    = 0;
    let pointSp500RetPct = timestampMs < accountInceptionTime ? 0 : sp500RetPct;
    let pointMsciRetPct  = timestampMs < accountInceptionTime ? 0 : msciRetPct;

  if (timestampMs >= accountInceptionTime && netDepositsAtPoint > 0) {
      if (validRange === '1D') {
        // For 1D, use actual day-open value when available, else beta-adjusted opening value
        const dayOpenVal = intradayPortValues && intradayPortValues[0] > 0
          ? intradayPortValues[0]
          : currentVal * (1 - (finalSp500Pct * portfolioBeta) / 100);
        sp500Val     = Number((dayOpenVal * (1 + sp500RetPct  / 100)).toFixed(2));
        msciWorldVal = Number((dayOpenVal * (1 + msciRetPct   / 100)).toFixed(2));
      } else {
        // Seed the benchmark position with the range-start portfolio value
        if (spyShares === 0 && msciShares === 0 && isEntireRangeAfterInception && validRange !== 'MAX' && periodStartVal > 0) {
          spyShares    = spyPriceAtPoint  > 0 ? periodStartVal / spyPriceAtPoint  : 0;
          msciShares   = msciPriceAtPoint > 0 ? periodStartVal / msciPriceAtPoint : 0;
          prevNetDeposits = netDepositsAtPoint;
        } else {
          // DCA: mirror each deposit/withdrawal into benchmark shares
          const deltaDeposit = netDepositsAtPoint - prevNetDeposits;
          if (deltaDeposit !== 0) {
            if (spyPriceAtPoint  > 0) spyShares  = Math.max(0, spyShares  + deltaDeposit / spyPriceAtPoint);
            if (msciPriceAtPoint > 0) msciShares = Math.max(0, msciShares + deltaDeposit / msciPriceAtPoint);
            prevNetDeposits = netDepositsAtPoint;
          }
        }
        sp500Val     = Number((spyShares  * spyPriceAtPoint).toFixed(2));
        msciWorldVal = Number((msciShares * msciPriceAtPoint).toFixed(2));
        // Money-weighted return for benchmark: (value - deposits) / deposits
        pointSp500RetPct = netDepositsAtPoint > 0
          ? Number((((sp500Val     - netDepositsAtPoint) / netDepositsAtPoint) * 100).toFixed(2)) : 0;
        pointMsciRetPct  = netDepositsAtPoint > 0
          ? Number((((msciWorldVal - netDepositsAtPoint) / netDepositsAtPoint) * 100).toFixed(2)) : 0;
      }
    }

    points.push({
      date: dateStr,
      portfolioValue:        portVal,
      investedCapital:       netDepositsAtPoint,
      netDeposits:           netDepositsAtPoint,
      unrealizedPpl,
      unrealizedPplPercent,
      portfolioReturnPercent: portRetPct,
      sp500ReturnPercent:     pointSp500RetPct,
      msciWorldReturnPercent: pointMsciRetPct,
      sp500Value:             sp500Val,
      msciWorldValue:         msciWorldVal
    });
  }

  // ─── 11. Slice to requested horizon ───────────────────────────────────────
  const slicedPoints =
    validRange === '1D' || validRange === 'MAX'
      ? points
      : points.filter((_, idx) => dateEntries[idx].timestampMs >= rangeCutoffMs);
  const finalPoints = slicedPoints.length > 0 ? slicedPoints : points;

  // ─── 11b. Lump-Sum benchmark overlay ──────────────────────────────────────
  // Shows what investing the range's capital as a lump sum on day 1 would return
  const firstActiveIdx = finalPoints.findIndex((p) => p.portfolioValue > 0);
  if (firstActiveIdx >= 0) {
    const anchorDate = finalPoints[firstActiveIdx].date;
    const baseSpy = spyMap.get(anchorDate) ?? firstSpyPrice;
    const baseMsci = msciMap.get(anchorDate) ?? firstMsciPrice;
    const lumpPrincipal = validRange === 'MAX'
      ? totalNetDepositsNow
      : finalPoints[firstActiveIdx].portfolioValue;

    let lastSpySeen = baseSpy;
    let lastMsciSeen = baseMsci;
    for (let i = 0; i < finalPoints.length; i++) {
      const p = finalPoints[i];
      if (i < firstActiveIdx || p.portfolioValue <= 0) {
        p.sp500LumpSumValue = 0;
        p.sp500LumpSumReturnPercent = 0;
        p.msciWorldLumpSumValue = 0;
        p.msciWorldLumpSumReturnPercent = 0;
        continue;
      }
      const sp = spyMap.get(p.date) ?? lastSpySeen;
      const ms = msciMap.get(p.date) ?? lastMsciSeen;
      lastSpySeen = sp;
      lastMsciSeen = ms;

      const spRet = baseSpy > 0 ? ((sp - baseSpy) / baseSpy) * 100 : 0;
      const msRet = baseMsci > 0 ? ((ms - baseMsci) / baseMsci) * 100 : 0;
      p.sp500LumpSumReturnPercent = Number(spRet.toFixed(2));
      p.msciWorldLumpSumReturnPercent = Number(msRet.toFixed(2));
      p.sp500LumpSumValue = Number((lumpPrincipal * (1 + spRet / 100)).toFixed(2));
      p.msciWorldLumpSumValue = Number((lumpPrincipal * (1 + msRet / 100)).toFixed(2));
    }
  }

  // ─── 12. Drawdown & high/low ──────────────────────────────────────────────
  for (const p of finalPoints) {
    if (p.portfolioValue > 0) {
      if (p.portfolioValue > periodHigh) periodHigh = p.portfolioValue;
      if (p.portfolioValue < periodLow)  periodLow  = p.portfolioValue;
      if (p.portfolioValue > peakVal) {
        peakVal = p.portfolioValue;
      } else {
        const dd = ((peakVal - p.portfolioValue) / peakVal) * 100;
        if (dd > maxDrawdown) maxDrawdown = dd;
      }
    }
  }

  // ─── 13. Period-level summary stats ───────────────────────────────────────
  const activePoints = finalPoints.filter((p) => p.portfolioValue > 0);
  const startVal  = activePoints.length > 0 ? activePoints[0].portfolioValue  : finalPoints[0]?.portfolioValue  || 0;
  const startDep  = activePoints.length > 0 ? activePoints[0].netDeposits     : 0;
  const endVal    = finalPoints.length  > 0 ? finalPoints[finalPoints.length - 1].portfolioValue : currentVal;
  const endDep    = finalPoints.length  > 0 ? finalPoints[finalPoints.length - 1].netDeposits    : totalNetDepositsNow;

  let totalPeriodReturn:    number;
  let totalPeriodReturnPct: number;
  let reportedSp500Pct  = finalSp500Pct;
  let reportedMsciPct   = finalMsciPct;

  if (validRange === 'MAX') {
    // MAX → use live MWR figures
    totalPeriodReturn    = currentTotalPpl;
    totalPeriodReturnPct = currentTotalReturnPct;
    const lastPt = finalPoints[finalPoints.length - 1];
    if (lastPt) {
      reportedSp500Pct = lastPt.sp500ReturnPercent;
      reportedMsciPct  = lastPt.msciWorldReturnPercent;
    }

  } else if (validRange === '1D') {
    // 1D → simple value change from first point
    const firstActive   = finalPoints[0];
    totalPeriodReturn   = Number((currentVal - (firstActive?.portfolioValue ?? currentVal)).toFixed(2));
    totalPeriodReturnPct =
      firstActive && firstActive.portfolioValue > 0
        ? Number(((totalPeriodReturn / firstActive.portfolioValue) * 100).toFixed(2))
        : 0;

  } else if (startVal > 0) {
    // Sub-range: time-weighted return adjusted for new deposits
    // Return = (EndValue - StartValue - NewDeposits) / StartValue
    const netDepositChange   = endDep - startDep;
    totalPeriodReturn        = Number((endVal - startVal - netDepositChange).toFixed(2));
    totalPeriodReturnPct     = Number(((totalPeriodReturn / startVal) * 100).toFixed(2));

    // Benchmark: same deposit-adjusted TWR
    const firstActive = activePoints[0];
    const lastPt      = finalPoints[finalPoints.length - 1];
    if (firstActive && lastPt) {
      if (firstActive.sp500Value > 0) {
        reportedSp500Pct = Number(
          (((lastPt.sp500Value - firstActive.sp500Value - netDepositChange) / firstActive.sp500Value) * 100).toFixed(2)
        );
      }
      if (firstActive.msciWorldValue > 0) {
        reportedMsciPct = Number(
          (((lastPt.msciWorldValue - firstActive.msciWorldValue - netDepositChange) / firstActive.msciWorldValue) * 100).toFixed(2)
        );
      }
    }

  } else {
    totalPeriodReturn    = currentTotalPpl;
    totalPeriodReturnPct = currentTotalReturnPct;
  }

  // ─── 14. Sharpe ratio & annualised volatility ─────────────────────────────
  // Compute deposit-adjusted period returns from consecutive portfolio value points
  const valuePts = finalPoints.filter((p) => p.portfolioValue > 0);
  const periodReturns: number[] = [];
  for (let i = 1; i < valuePts.length; i++) {
    const prev = valuePts[i - 1].portfolioValue;
    if (prev > 0) {
      const depDelta = valuePts[i].netDeposits - valuePts[i - 1].netDeposits;
      periodReturns.push((valuePts[i].portfolioValue - prev - depDelta) / prev);
    }
  }

  let volatility = 0;
  let sharpeRatio = 0;
  if (periodReturns.length >= 2) {
    const mean = periodReturns.reduce((s, r) => s + r, 0) / periodReturns.length;
    const variance = periodReturns.reduce((s, r) => s + (r - mean) ** 2, 0) / (periodReturns.length - 1);
    const stepStdDev = Math.sqrt(variance);
    // 1D: 1m (~390/day), 1W: 15m (~26/day), 1M: 30m (~13/day), 3M/6M: 1h (~7/day), others: 1d (252/year)
    const barsPerYear =
      validRange === '1D'
        ? 252 * 390
        : validRange === '1W'
          ? 252 * 26
          : validRange === '1M'
            ? 252 * 13
            : validRange === '3M' || validRange === '6M'
              ? 252 * 7
              : 252;
    const annFactor = Math.sqrt(barsPerYear);
    volatility = Number((stepStdDev * annFactor * 100).toFixed(2));
    const annReturn = mean * barsPerYear * 100;
    // Risk-free rate: ECB deposit facility ~2.5% (EUR) / Fed funds ~4.5% (USD)
    const riskFreeRate = String(portfolio.currency || '').toUpperCase() === 'EUR' ? 2.5 : 4.5;
    sharpeRatio = volatility > 0
      ? Number(((annReturn - riskFreeRate) / volatility).toFixed(2))
      : 0;
  }

  // ─── 14b. True Money-Weighted Return (XIRR) ────────────────────────────────
  const xirrCashFlows: Array<{ time: number; amount: number }> = [];
  if (sortedTx.length > 0) {
    if (impliedPriorDepositGlobal > 0) {
      xirrCashFlows.push({ time: accountInceptionTime, amount: -impliedPriorDepositGlobal });
    }
    for (const tx of sortedTx) {
      xirrCashFlows.push({ time: tx.time, amount: -tx.amount });
    }
  } else if (sortedOrders.length > 0) {
    for (const o of sortedOrders) {
      xirrCashFlows.push({ time: o.time, amount: -o.amount });
    }
  } else if (totalNetDepositsNow > 0) {
    xirrCashFlows.push({ time: accountInceptionTime, amount: -totalNetDepositsNow });
  }
  if (currentVal > 0 && xirrCashFlows.length > 0) {
    xirrCashFlows.push({ time: nowTime, amount: currentVal });
  }
  const xirr = computeXirr(xirrCashFlows);

  return {
    range:               validRange,
    points:              finalPoints,
    startValue:          startVal,
    endValue:            endVal,
    netDeposits:         endDep,
    unrealizedPpl:       currentTotalPpl,
    totalReturn:         totalPeriodReturn,
    totalReturnPercent:  totalPeriodReturnPct,
    benchmarkReturnPercent: { sp500: reportedSp500Pct, msciWorld: reportedMsciPct },
    alpha: {
      sp500:     Number((totalPeriodReturnPct - reportedSp500Pct).toFixed(2)),
      msciWorld: Number((totalPeriodReturnPct - reportedMsciPct ).toFixed(2))
    },
    periodHigh:  Number((periodHigh === -Infinity ? currentVal : periodHigh).toFixed(2)),
    periodLow:   Number((periodLow  ===  Infinity ? currentVal : periodLow ).toFixed(2)),
    maxDrawdown: Number(maxDrawdown.toFixed(2)),
    volatility,
    sharpeRatio,
    xirr,
    beta: portfolioBeta
  };
}
