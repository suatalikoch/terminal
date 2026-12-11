import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { trading212Service } from './trading212.js';
import { dbService } from './db.js';
import { fetchSymbolRangeChangePercent, fetchInstrumentChartAndQuote, fetchInstrumentFinancials, searchTickers, fetchUnifiedCalendarEvents, fetchFearAndGreedIndex, fetchCryptoMarketPrices } from './marketData.js';
import { resolveMetadata, isAccumulatingEtf } from './metadata.js';
import { getFullInstrumentDistribution } from './etfHoldings.js';
import {
  calculateHistoricalPerformance,
  calculateRebalancePlan,
  calculateDividendCalendar
} from './analytics.js';
import { T212Environment, RebalanceTarget } from './types.js';
import { emitLog, getRecentLogs, subscribeLogs } from './logger.js';
import { fetchStockNews, fetchMacroNews } from './news.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
  if (req.path.startsWith('/api/logs')) return next();
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    const level = res.statusCode >= 500 ? 'ERROR' : res.statusCode >= 400 ? 'WARN' : 'HTTP';
    emitLog(level, 'API', `${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms}ms)`);
  });
  next();
});

function getCredentials() {
  const apiKey = (process.env.T212_API_KEY || '').trim();
  const apiSecret = (process.env.T212_API_SECRET || '').trim();
  const env = ((process.env.T212_ENV || 'demo').toLowerCase() === 'live' ? 'live' : 'demo') as T212Environment;
  return { apiKey, apiSecret, env };
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'Portfolio212 Pro API', timestamp: new Date().toISOString() });
});

app.post('/api/cache/clear', (_req, res) => {
  trading212Service.clearCache();
  dbService.clearCacheTables();
  res.json({ success: true, message: 'Server and SQLite cache cleared.' });
});

app.get('/api/portfolio', async (req, res) => {
  try {
    const { apiKey, apiSecret, env } = getCredentials();
    const force = req.query.refresh === 'true';
    const summary = await trading212Service.getFullPortfolio(apiKey, apiSecret, env, force);
    res.json(summary);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch portfolio' });
  }
});

const perfCache = new Map<string, { data: any; expiresAt: number }>();
const perfInflight = new Map<string, Promise<any>>();

async function getCachedPerformance(range: string) {
  const now = Date.now();
  const hit = perfCache.get(range);
  if (hit && hit.expiresAt > now) return hit.data;

  const { apiKey, apiSecret, env } = getCredentials();
  const dbKey = `perf:${env}:${range}`;
  const dbHit = dbService.getComputedCache<any>(dbKey);
  if (dbHit && dbHit.points?.length) {
    const ttlMs = range === '1D' ? 60_000 : 10 * 60_000;
    perfCache.set(range, { data: dbHit, expiresAt: now + ttlMs });
    return dbHit;
  }

  const inflight = perfInflight.get(range);
  if (inflight) return inflight;

  const task = (async () => {
    const [portfolio, orders, transactions] = await Promise.all([
      trading212Service.getFullPortfolio(apiKey, apiSecret, env, false),
      trading212Service.getOrders(apiKey, apiSecret, env).catch(() => []),
      trading212Service.getTransactions(apiKey, apiSecret, env).catch(() => [])
    ]);
    const performance = await calculateHistoricalPerformance(portfolio, orders, range, transactions);
    if (performance?.points?.length) {
      const ttlMs = range === '1D' ? 60_000 : 10 * 60_000;
      perfCache.set(range, { data: performance, expiresAt: Date.now() + ttlMs });
      dbService.setComputedCache(dbKey, performance, ttlMs);
    }
    return performance;
  })().finally(() => {
    perfInflight.delete(range);
  });

  perfInflight.set(range, task);
  return task;
}

app.get('/api/performance', async (req, res) => {
  try {
    const range = String(req.query.range || '1Y').toUpperCase();
    const performance = await getCachedPerformance(range);
    res.json(performance);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to calculate performance' });
  }
});

app.get('/api/heatmap', async (req, res) => {
  try {
    const { apiKey, apiSecret, env } = getCredentials();
    const range = String(req.query.range || 'ALL_TIME').toUpperCase();
    const portfolio = await trading212Service.getFullPortfolio(apiKey, apiSecret, env, false);

    if (range === 'ALL_TIME') {
      const changes: Record<string, number> = {};
      portfolio.positions.forEach((p) => {
        changes[p.ticker] = p.returnPercent;
      });
      return res.json({ range, changes });
    }

    const validRange = ['1D', '1W', '1M', '3M', 'YTD', '1Y'].includes(range) ? range : '1D';
    const heatmapDbKey = `heatmap:${env}:${validRange}`;
    const dbHeatmap = dbService.getComputedCache<{ range: string; changes: Record<string, number> }>(heatmapDbKey);
    if (dbHeatmap) {
      return res.json(dbHeatmap);
    }

    const CONCURRENCY = 6;
    const changes: Record<string, number> = {};
    for (let i = 0; i < portfolio.positions.length; i += CONCURRENCY) {
      const batch = portfolio.positions.slice(i, i + CONCURRENCY);
      const entries = await Promise.all(
        batch.map(async (p) => {
          const pct = await fetchSymbolRangeChangePercent(p.ticker, validRange);
          return [p.ticker, pct ?? 0] as const;
        })
      );
      entries.forEach(([ticker, pct]) => {
        changes[ticker] = pct;
      });
    }
    const payload = { range: validRange, changes };
    dbService.setComputedCache(heatmapDbKey, payload, validRange === '1D' ? 60_000 : 10 * 60_000);
    res.json(payload);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load heatmap' });
  }
});

app.get('/api/dividends', async (req, res) => {
  try {
    const { apiKey, apiSecret, env } = getCredentials();
    const dividends = await trading212Service.getDividends(apiKey, apiSecret, env);
    const monthlyMap = new Map<string, number>();
    let totalDividendsReceived = 0;

    dividends.forEach((d) => {
      const dt = new Date(d.paidOn);
      const monthKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const amount = Number(d.amount) || 0;
      monthlyMap.set(monthKey, (monthlyMap.get(monthKey) || 0) + amount);
      totalDividendsReceived += amount;
    });

    const monthlyBreakdown = Array.from(monthlyMap.entries())
      .map(([month, amount]) => ({ month, amount: Number(amount.toFixed(2)) }))
      .sort((a, b) => a.month.localeCompare(b.month));

    res.json({
      totalDividendsReceived: Number(totalDividendsReceived.toFixed(2)),
      count: dividends.length,
      monthlyBreakdown,
      records: dividends
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch dividends' });
  }
});

app.get('/api/dividends/calendar', async (req, res) => {
  try {
    const { apiKey, apiSecret, env } = getCredentials();
    const [portfolio, dividends] = await Promise.all([
      trading212Service.getFullPortfolio(apiKey, apiSecret, env),
      trading212Service.getDividends(apiKey, apiSecret, env).catch(() => [])
    ]);
    res.json(calculateDividendCalendar(portfolio, dividends));
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to calculate dividend calendar' });
  }
});

app.get('/api/calendar', async (_req, res) => {
  try {
    const { apiKey, apiSecret, env } = getCredentials();
    const portfolio = await trading212Service.getFullPortfolio(apiKey, apiSecret, env);
    const events = await fetchUnifiedCalendarEvents(portfolio.positions || []);
    res.json({ count: events.length, events });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load calendar events' });
  }
});

app.get('/api/pies', async (req, res) => {
  try {
    const { apiKey, apiSecret, env } = getCredentials();
    const portfolio = await trading212Service.getFullPortfolio(apiKey, apiSecret, env);
    res.json({ count: portfolio.pies.length, pies: portfolio.pies });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch pies' });
  }
});

app.get('/api/snapshots', (_req, res) => {
  try {
    const { env } = getCredentials();
    const snapshots = dbService.getPortfolioSnapshots(env);
    res.json({ count: snapshots.length, snapshots });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load portfolio snapshots' });
  }
});

app.get('/api/orders', async (req, res) => {
  try {
    const { apiKey, apiSecret, env } = getCredentials();
    const orders = await trading212Service.getOrders(apiKey, apiSecret, env);
    res.json({ count: orders.length, orders });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch orders' });
  }
});

app.get('/api/transactions', async (req, res) => {
  try {
    const { apiKey, apiSecret, env } = getCredentials();
    const transactions = await trading212Service.getTransactions(apiKey, apiSecret, env);
    res.json({ count: transactions.length, transactions });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch transactions' });
  }
});

app.get('/api/rebalance/targets', (_req, res) => {
  res.json({ targets: dbService.getRebalanceTargets() });
});

app.post('/api/rebalance', async (req, res) => {
  try {
    const { apiKey, apiSecret, env } = getCredentials();
    const { targets = [], additionalCash = 0 } = (req.body || {}) as {
      targets: RebalanceTarget[];
      additionalCash: number;
    };
    if (targets.length > 0) {
      dbService.saveRebalanceTargets(targets);
    }
    const portfolio = await trading212Service.getFullPortfolio(apiKey, apiSecret, env);
    const actions = calculateRebalancePlan(
      portfolio.positions,
      portfolio.totalValue,
      Number(additionalCash) || 0,
      targets
    );
    res.json({ actions });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to calculate rebalance plan' });
  }
});

app.get('/api/rate-limits', (req, res) => {
  const { apiKey, env } = getCredentials();
  res.json(trading212Service.getAllRateLimitStatuses(apiKey, env));
});

app.get('/api/news/stocks', async (req, res) => {
  try {
    const { apiKey, apiSecret, env } = getCredentials();
    const portfolio = await trading212Service.getFullPortfolio(apiKey, apiSecret, env).catch(() => null);
    const tickers = (portfolio?.positions || []).map((p) => p.ticker);
    const articles = await fetchStockNews(tickers);
    res.json({ articles });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch stock news' });
  }
});

app.get('/api/news/macro', async (_req, res) => {
  try {
    const articles = await fetchMacroNews();
    res.json({ articles });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch macro news' });
  }
});

app.get('/api/market/fear-greed', async (_req, res) => {
  try {
    const data = await fetchFearAndGreedIndex();
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch Fear & Greed Index' });
  }
});

app.get('/api/crypto/prices', async (req, res) => {
  try {
    const currency = String(req.query.currency || 'EUR');
    const data = await fetchCryptoMarketPrices(currency);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch crypto prices' });
  }
});

app.get('/api/tickers/search', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) {
      return res.json({ results: [] });
    }
    const results = await searchTickers(q);
    res.json({ results });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to search tickers' });
  }
});

app.get('/api/instrument/:ticker/financials', async (req, res) => {
  try {
    const ticker = decodeURIComponent(req.params.ticker || '').trim();
    if (!ticker) {
      return res.status(400).json({ error: 'Ticker is required' });
    }
    const financials = await fetchInstrumentFinancials(ticker).catch(() => null);
    res.json(financials || { yahooSymbol: ticker, currency: 'USD', years: [] });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load instrument financials' });
  }
});

app.get('/api/instrument/:ticker', async (req, res) => {
  try {
    const ticker = decodeURIComponent(req.params.ticker || '').trim();
    if (!ticker) {
      return res.status(400).json({ error: 'Ticker is required' });
    }
    const range = String(req.query.range || '1Y').toUpperCase();
    const { apiKey, apiSecret, env } = getCredentials();

    const [portfolio, orders, dividends, market, distribution] = await Promise.all([
      trading212Service.getFullPortfolio(apiKey, apiSecret, env).catch(() => null),
      trading212Service.getOrders(apiKey, apiSecret, env).catch(() => []),
      trading212Service.getDividends(apiKey, apiSecret, env).catch(() => []),
      fetchInstrumentChartAndQuote(ticker, range).catch(() => null),
      getFullInstrumentDistribution(ticker).catch(() => ({ countries: [], holdings: [] }))
    ]);

    const position = portfolio?.positions.find((p) => p.ticker.toUpperCase() === ticker.toUpperCase()) || null;
    const tickerOrders = orders
      .filter((o) => o.ticker.toUpperCase() === ticker.toUpperCase())
      .sort((a, b) => new Date(b.dateExecuted || b.dateCreated).getTime() - new Date(a.dateExecuted || a.dateCreated).getTime());
    const tickerDividends = dividends
      .filter((d) => d.ticker.toUpperCase() === ticker.toUpperCase())
      .sort((a, b) => new Date(b.paidOn).getTime() - new Date(a.paidOn).getTime());
    const totalDividendsReceived = Number(
      tickerDividends.reduce((sum, d) => sum + (Number(d.amount) || 0), 0).toFixed(2)
    );
    const piesContaining = (portfolio?.pies || [])
      .map((pie) => {
        const slice = pie.instruments.find((i) => i.ticker.toUpperCase() === ticker.toUpperCase());
        return slice ? { id: pie.id, name: pie.name, status: pie.status, slice } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const meta = resolveMetadata(ticker);
    res.json({
      ticker,
      metadata: {
        ...meta,
        isAccumulatingEtf: isAccumulatingEtf(ticker)
      },
      position,
      market,
      orders: tickerOrders,
      dividends: tickerDividends,
      totalDividendsReceived,
      pies: piesContaining,
      distribution
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to load instrument details' });
  }
});

app.get('/api/logs', (_req, res) => {
  res.json({ logs: getRecentLogs() });
});

app.get('/api/logs/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  // Send recent log history immediately on connect
  getRecentLogs().forEach((entry) => {
    res.write(`data: ${JSON.stringify(entry)}\n\n`);
  });

  const unsubscribe = subscribeLogs((entry) => {
    res.write(`data: ${JSON.stringify(entry)}\n\n`);
  });

  req.on('close', () => {
    unsubscribe();
  });
});

app.listen(PORT, () => {
  emitLog('INFO', 'SERVER', `Portfolio212 Pro API listening on http://localhost:${PORT}`);
});

// Emit periodic server telemetry & rate-limit heartbeat every 15 seconds
setInterval(() => {
  const { apiKey, env } = getCredentials();
  const memMb = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1);
  const uptimeSec = Math.floor(process.uptime());
  const statuses = trading212Service.getAllRateLimitStatuses(apiKey, env);
  const totalNetCalls = statuses.reduce((s, x) => s + x.totalNetworkCallsMade, 0);
  const totalCacheHits = statuses.reduce((s, x) => s + x.totalServedFromCacheUnderRateLimit, 0);
  emitLog(
    'HEARTBEAT',
    'MONITOR',
    `uptime=${uptimeSec}s heap=${memMb}MB env=${env} t212Calls=${totalNetCalls} cacheHits=${totalCacheHits}`
  );
}, 15000);
