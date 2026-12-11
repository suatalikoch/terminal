import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  CashTransactionRecord,
  DividendRecord,
  OrderRecord,
  PortfolioSummary,
  RebalanceTarget,
  T212Environment
} from './types.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'portfolio212.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    env TEXT NOT NULL,
    ticker TEXT NOT NULL,
    name TEXT NOT NULL,
    side TEXT,
    type TEXT NOT NULL,
    status TEXT NOT NULL,
    ordered_quantity REAL NOT NULL,
    filled_quantity REAL NOT NULL,
    filled_value REAL NOT NULL,
    ordered_value REAL NOT NULL,
    price REAL NOT NULL,
    realized_pnl REAL,
    date_created TEXT NOT NULL,
    date_executed TEXT,
    executor TEXT
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    env TEXT NOT NULL,
    type TEXT NOT NULL,
    amount REAL NOT NULL,
    currency TEXT NOT NULL,
    date_time TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS dividends (
    id TEXT PRIMARY KEY,
    env TEXT NOT NULL,
    ticker TEXT NOT NULL,
    amount REAL NOT NULL,
    gross_amount_per_share REAL NOT NULL,
    paid_on TEXT NOT NULL,
    quantity REAL NOT NULL
  );

  CREATE TABLE IF NOT EXISTS portfolio_snapshots (
    date TEXT NOT NULL,
    env TEXT NOT NULL,
    total_value REAL NOT NULL,
    invested_value REAL NOT NULL,
    free_cash REAL NOT NULL,
    total_ppl REAL NOT NULL,
    currency TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (date, env)
  );

  CREATE TABLE IF NOT EXISTS market_cache (
    cache_key TEXT PRIMARY KEY,
    symbol TEXT NOT NULL,
    range_str TEXT NOT NULL,
    timestamps_json TEXT NOT NULL,
    closes_json TEXT NOT NULL,
    fetched_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS rebalance_targets (
    ticker TEXT PRIMARY KEY,
    target_percent REAL NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS computed_cache (
    cache_key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  );
`);

try {
  db.exec(`ALTER TABLE orders ADD COLUMN realized_pnl REAL`);
} catch {
  // Column already exists
}

export const dbService = {
  upsertOrders(env: T212Environment, orders: OrderRecord[]) {
    if (!orders.length) return;
    const stmt = db.prepare(`
      INSERT INTO orders (
        id, env, ticker, name, side, type, status,
        ordered_quantity, filled_quantity, filled_value, ordered_value,
        price, realized_pnl, date_created, date_executed, executor
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        status = excluded.status,
        filled_quantity = excluded.filled_quantity,
        filled_value = excluded.filled_value,
        price = excluded.price,
        realized_pnl = COALESCE(excluded.realized_pnl, orders.realized_pnl),
        date_executed = excluded.date_executed
    `);
    db.exec('BEGIN');
    try {
      for (const o of orders) {
        stmt.run(
          String(o.id),
          env,
          o.ticker,
          o.name,
          o.side || null,
          o.type,
          o.status,
          o.orderedQuantity,
          o.filledQuantity,
          o.filledValue,
          o.orderedValue,
          o.price,
          typeof o.realizedPnl === 'number' ? o.realizedPnl : null,
          o.dateCreated,
          o.dateExecuted || null,
          o.executor || null
        );
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  },

  getOrders(env: T212Environment): OrderRecord[] {
    const rows = db.prepare(`SELECT * FROM orders WHERE env = ? ORDER BY date_created DESC`).all(env);
    return rows.map((r) => ({
      id: String(r.id),
      ticker: String(r.ticker),
      name: String(r.name),
      side: (r.side as 'BUY' | 'SELL') || undefined,
      type: String(r.type),
      status: String(r.status),
      orderedQuantity: Number(r.ordered_quantity),
      filledQuantity: Number(r.filled_quantity),
      filledValue: Number(r.filled_value),
      orderedValue: Number(r.ordered_value),
      price: Number(r.price),
      realizedPnl: r.realized_pnl !== null && r.realized_pnl !== undefined ? Number(r.realized_pnl) : undefined,
      dateCreated: String(r.date_created),
      dateExecuted: r.date_executed ? String(r.date_executed) : undefined,
      executor: r.executor ? String(r.executor) : undefined
    }));
  },

  upsertTransactions(env: T212Environment, txs: CashTransactionRecord[]) {
    if (!txs.length) return;
    const stmt = db.prepare(`
      INSERT INTO transactions (id, env, type, amount, currency, date_time)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        amount = excluded.amount,
        currency = excluded.currency,
        type = excluded.type,
        date_time = excluded.date_time
    `);
    db.exec('BEGIN');
    try {
      for (const tx of txs) {
        stmt.run(String(tx.id), env, tx.type, tx.amount, tx.currency, tx.dateTime);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  },

  getTransactions(env: T212Environment): CashTransactionRecord[] {
    const rows = db.prepare(`SELECT * FROM transactions WHERE env = ? ORDER BY date_time ASC`).all(env);
    return rows.map((r) => ({
      id: String(r.id),
      type: String(r.type),
      amount: Number(r.amount),
      currency: String(r.currency),
      dateTime: String(r.date_time)
    }));
  },

  upsertDividends(env: T212Environment, divs: DividendRecord[]) {
    if (!divs.length) return;
    const stmt = db.prepare(`
      INSERT INTO dividends (id, env, ticker, amount, gross_amount_per_share, paid_on, quantity)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        amount = excluded.amount,
        gross_amount_per_share = excluded.gross_amount_per_share
    `);
    db.exec('BEGIN');
    try {
      for (const d of divs) {
        stmt.run(String(d.id), env, d.ticker, d.amount, d.grossAmountPerShare, d.paidOn, d.quantity);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  },

  getDividends(env: T212Environment): DividendRecord[] {
    const rows = db.prepare(`SELECT * FROM dividends WHERE env = ? ORDER BY paid_on DESC`).all(env);
    return rows.map((r) => ({
      id: String(r.id),
      ticker: String(r.ticker),
      amount: Number(r.amount),
      grossAmountPerShare: Number(r.gross_amount_per_share),
      paidOn: String(r.paid_on),
      quantity: Number(r.quantity)
    }));
  },

  savePortfolioSnapshot(summary: PortfolioSummary) {
    const today = new Date().toISOString().slice(0, 10);
    db.prepare(`
      INSERT INTO portfolio_snapshots (date, env, total_value, invested_value, free_cash, total_ppl, currency, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(date, env) DO UPDATE SET
        total_value = excluded.total_value,
        invested_value = excluded.invested_value,
        free_cash = excluded.free_cash,
        total_ppl = excluded.total_ppl,
        updated_at = excluded.updated_at
    `).run(
      today,
      summary.environment,
      summary.totalValue,
      summary.investedValue,
      summary.freeCash,
      summary.totalPpl,
      summary.currency,
      Date.now()
    );
  },

  getPortfolioSnapshots(env: T212Environment) {
    const rows = db
      .prepare(`SELECT date, total_value, invested_value, free_cash, total_ppl, currency, updated_at FROM portfolio_snapshots WHERE env = ? ORDER BY date ASC`)
      .all(env);
    return rows.map((r) => ({
      date: String(r.date),
      totalValue: Number(r.total_value),
      investedValue: Number(r.invested_value),
      freeCash: Number(r.free_cash),
      totalPpl: Number(r.total_ppl),
      currency: String(r.currency),
      updatedAt: Number(r.updated_at)
    }));
  },

  getMarketCache(cacheKey: string, ttlMs: number): { timestamps: number[]; closes: number[] } | null {
    const row = db.prepare(`SELECT timestamps_json, closes_json, fetched_at FROM market_cache WHERE cache_key = ?`).get(cacheKey);
    if (!row) return null;
    if (Date.now() - Number(row.fetched_at) > ttlMs) return null;
    try {
      return {
        timestamps: JSON.parse(String(row.timestamps_json)) as number[],
        closes: JSON.parse(String(row.closes_json)) as number[]
      };
    } catch {
      return null;
    }
  },

  setMarketCache(cacheKey: string, symbol: string, rangeStr: string, timestamps: number[], closes: number[]) {
    db.prepare(`
      INSERT INTO market_cache (cache_key, symbol, range_str, timestamps_json, closes_json, fetched_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(cache_key) DO UPDATE SET
        timestamps_json = excluded.timestamps_json,
        closes_json = excluded.closes_json,
        fetched_at = excluded.fetched_at
    `).run(cacheKey, symbol, rangeStr, JSON.stringify(timestamps), JSON.stringify(closes), Date.now());
  },

  saveRebalanceTargets(targets: RebalanceTarget[]) {
    const stmt = db.prepare(`
      INSERT INTO rebalance_targets (ticker, target_percent, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(ticker) DO UPDATE SET
        target_percent = excluded.target_percent,
        updated_at = excluded.updated_at
    `);
    const now = Date.now();
    db.exec('BEGIN');
    try {
      for (const t of targets) {
        stmt.run(t.ticker, t.targetPercent, now);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  },

  getRebalanceTargets(): RebalanceTarget[] {
    const rows = db.prepare(`SELECT ticker, target_percent FROM rebalance_targets`).all();
    return rows.map((r) => ({
      ticker: String(r.ticker),
      targetPercent: Number(r.target_percent)
    }));
  },

  getComputedCache<T>(cacheKey: string): T | null {
    const row = db
      .prepare(`SELECT value_json, expires_at FROM computed_cache WHERE cache_key = ?`)
      .get(cacheKey) as { value_json: string; expires_at: number } | undefined;
    if (!row || row.expires_at <= Date.now()) return null;
    try {
      return JSON.parse(row.value_json) as T;
    } catch {
      return null;
    }
  },

  setComputedCache(cacheKey: string, value: unknown, ttlMs: number) {
    db.prepare(`
      INSERT INTO computed_cache (cache_key, value_json, expires_at)
      VALUES (?, ?, ?)
      ON CONFLICT(cache_key) DO UPDATE SET
        value_json = excluded.value_json,
        expires_at = excluded.expires_at
    `).run(cacheKey, JSON.stringify(value), Date.now() + ttlMs);
  },

  clearCacheTables() {
    db.exec(`DELETE FROM market_cache; DELETE FROM computed_cache;`);
  }
};
