import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import {
  Coins,
  TrendingUp,
  TrendingDown,
  Plus,
  Trash2,
  RefreshCw,
  Activity,
  Download,
  Shield,
  Sparkles
} from 'lucide-react';
import { CryptoAssetQuote, FearGreedResponse } from '../types';
import { ApiService } from '../services/api';
import { LiquidGlassChartTooltip, LiquidGlassLayer } from './LiquidGlass';
import { GlassPopover } from './GlassOverlay';
import { SwipeToDeleteRow, useUndoToast } from './AppleMotion';
import { currencySymbol, formatCurrency } from '../utils/format';
import { convertCurrency, useFxRates } from '../utils/fx';
import { downloadCsv } from '../utils/exportUtils';
import { readStorage } from '../utils/storage';
import { hapticTap } from '../utils/haptics';

import {
  CryptoTab,
  CryptoHolding,
  CRYPTO_STORAGE_KEY,
  DEFAULT_CRYPTO_HOLDINGS
} from '../utils/workspaceStats';
export type { CryptoTab, CryptoHolding };
const DEFAULT_HOLDINGS = DEFAULT_CRYPTO_HOLDINGS;

const COIN_COLORS: Record<string, string> = {
  BTC: '#f59e0b',
  ETH: '#6366f1',
  SOL: '#14b8a6',
  BNB: '#eab308',
  XRP: '#38bdf8',
  ADA: '#3b82f6',
  AVAX: '#f43f5e',
  LINK: '#2563eb',
  DOT: '#ec4899',
  SUI: '#06b6d4'
};



interface CryptoViewProps {
  activeTab: CryptoTab;
  currency?: string;
  onCryptoChanged?: () => void;
}

export const CryptoView: React.FC<CryptoViewProps> = ({
  activeTab,
  currency = 'EUR',
  onCryptoChanged
}) => {
  const curr = currencySymbol(currency);
  const fmt = (n: number) => formatCurrency(n, currency);
  const fxRates = useFxRates();
  const { showUndo } = useUndoToast();

  const [holdings, setHoldings] = useState<CryptoHolding[]>(() =>
    readStorage<CryptoHolding[]>(CRYPTO_STORAGE_KEY, DEFAULT_HOLDINGS)
  );

  const [quotes, setQuotes] = useState<CryptoAssetQuote[]>([]);
  const [fearGreed, setFearGreed] = useState<FearGreedResponse['crypto'] | null>(null);
  const [loading, setLoading] = useState(true);

  // Add holding form
  const [symbol, setSymbol] = useState('BTC');
  const [quantity, setQuantity] = useState('');
  const [avgPrice, setAvgPrice] = useState('');
  const [wallet, setWallet] = useState('Ledger');
  const [stakingApy, setStakingApy] = useState('0');
  const [addCoinOpen, setAddCoinOpen] = useState(false);

  const isFirstEffect = useRef(true);
  const onChangedRef = useRef(onCryptoChanged);
  onChangedRef.current = onCryptoChanged;

  useEffect(() => {
    localStorage.setItem(CRYPTO_STORAGE_KEY, JSON.stringify(holdings));
    if (isFirstEffect.current) {
      isFirstEffect.current = false;
      return;
    }
    onChangedRef.current?.();
  }, [holdings]);

  useEffect(() => {
    let cancelled = false;
    const fetchLive = (showSpinner: boolean) => {
      if (showSpinner) setLoading(true);
      Promise.all([
        ApiService.getCryptoPrices(currency).catch(() => ({ currency, quotes: [] })),
        ApiService.getFearGreed().catch(() => null)
      ])
        .then(([priceRes, fgRes]) => {
          if (cancelled) return;
          setQuotes(priceRes.quotes || []);
          if (fgRes?.crypto) setFearGreed(fgRes.crypto);
        })
        .finally(() => {
          if (!cancelled && showSpinner) setLoading(false);
        });
    };
    fetchLive(true);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchLive(false);
      }
    }, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [currency]);

  const quoteMap = useMemo(() => {
    const map = new Map<string, CryptoAssetQuote>();
    quotes.forEach((q) => map.set(q.symbol.toUpperCase(), q));
    return map;
  }, [quotes]);

  const enriched = useMemo(() => {
    let totalValue = 0;
    let totalInvested = 0;
    let weighted24hNumerator = 0;
    let totalAnnualYield = 0;

    const rows = holdings.map((h) => {
      const q = quoteMap.get(h.symbol.toUpperCase());
      const convertedAvg = convertCurrency(h.avgPrice, h.currency || 'EUR', currency, fxRates);
      const livePrice = q?.price ?? convertedAvg;
      const change24h = q?.change24h ?? 0;
      const value = h.quantity * livePrice;
      const invested = h.quantity * convertedAvg;
      const ppl = value - invested;
      const returnPct = invested > 0 ? (ppl / invested) * 100 : 0;
      const annualReward = (value * (h.stakingApy || 0)) / 100;

      totalValue += value;
      totalInvested += invested;
      weighted24hNumerator += value * change24h;
      totalAnnualYield += annualReward;

      return {
        ...h,
        avgPrice: convertedAvg,
        name: q?.name || h.symbol,
        livePrice,
        change24h,
        value,
        invested,
        ppl,
        returnPct,
        annualReward,
        color: COIN_COLORS[h.symbol.toUpperCase()] || '#f59e0b'
      };
    });

    rows.sort((a, b) => b.value - a.value);
    const totalPpl = totalValue - totalInvested;
    const totalReturnPct = totalInvested > 0 ? (totalPpl / totalInvested) * 100 : 0;
    const change24hPct = totalValue > 0 ? weighted24hNumerator / totalValue : 0;
    const weightedApy = totalValue > 0 ? (totalAnnualYield / totalValue) * 100 : 0;

    return {
      rows,
      totalValue,
      totalInvested,
      totalPpl,
      totalReturnPct,
      change24hPct,
      totalAnnualYield,
      weightedApy
    };
  }, [holdings, quoteMap, currency, fxRates]);

  const handleAddHolding = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(quantity);
    const avg = Number(avgPrice);
    const apy = Math.max(0, Number(stakingApy) || 0);
    if (!qty || qty <= 0 || isNaN(avg) || avg < 0) return;

    setHoldings((prev) => [
      ...prev,
      {
        id: `c-${Date.now()}`,
        symbol: symbol.toUpperCase(),
        quantity: qty,
        avgPrice: avg,
        currency,
        wallet: wallet.trim() || 'Wallet',
        stakingApy: apy
      }
    ]);
    setQuantity('');
    setAvgPrice('');
    setStakingApy('0');
  };

  const handleExportCsv = () => {
    const headers = ['Symbol', 'Name', 'Wallet', 'Quantity', 'Avg Price', 'Live Price', 'Value', 'P&L', 'Return %', 'Staking APY %'];
    const lines = enriched.rows.map((r) => [
      r.symbol,
      `"${r.name}"`,
      `"${r.wallet}"`,
      r.quantity,
      r.avgPrice,
      r.livePrice,
      r.value.toFixed(2),
      r.ppl.toFixed(2),
      r.returnPct.toFixed(2),
      r.stakingApy
    ]);
    downloadCsv('crypto-holdings.csv', headers, lines);
  };

  if (loading && quotes.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center space-x-2 text-xs font-mono text-slate-500">
        <RefreshCw className="w-4 h-4 animate-spin text-amber-500" />
        <span>Loading live crypto quotes...</span>
      </div>
    );
  }

  // ─── OVERVIEW TAB ──────────────────────────────────────────────────────────
  if (activeTab === 'crypto_overview') {
    const isGain = enriched.totalPpl >= 0;
    const is24hPos = enriched.change24hPct >= 0;
    return (
      <div className="space-y-4">
        {/* Mobile-Only Apple Stocks Crypto Hero + Half-Card Peek Strip */}
        <div className="md:hidden px-1 pt-1 space-y-3">
          <div>
            <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
              Crypto
            </h1>
            <div className="text-[2rem] leading-none font-bold font-mono tracking-tight text-slate-900 dark:text-white tabular-nums privacy-mask mt-2">
              {fmt(enriched.totalValue)}
            </div>
            <div className={`text-xs font-mono font-semibold mt-1 tabular-nums privacy-mask ${isGain ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {isGain ? '+' : ''}{fmt(enriched.totalPpl)} ({isGain ? '+' : ''}{enriched.totalReturnPct.toFixed(2)}%) &bull; {enriched.rows.length} coins
            </div>
          </div>

          <div className="apple-scroll-peek -mx-3 px-3 flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
            <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">24h Move</div>
              <div className={`text-base font-bold font-mono mt-1 tabular-nums ${is24hPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {is24hPos ? '+' : ''}{enriched.change24hPct.toFixed(2)}%
              </div>
            </div>
            <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Fear &amp; Greed</div>
              <div className="text-base font-bold font-mono text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
                {fearGreed ? fearGreed.score : '—'}
              </div>
              <div className="text-[0.625rem] text-slate-400 truncate">{fearGreed ? fearGreed.rating : 'Sentiment'}</div>
            </div>
            <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Unrealized P&amp;L</div>
              <div className={`text-base font-bold font-mono mt-1 tabular-nums privacy-mask ${isGain ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {isGain ? '+' : ''}{fmt(enriched.totalPpl)}
              </div>
            </div>
          </div>
        </div>

        {/* Desktop KPI Row (Unchanged) */}
        <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
            <div className="flex items-center justify-between gap-1 text-[0.625rem] sm:text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span className="truncate">Crypto Portfolio</span>
              <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            </div>
            <div className="text-base sm:text-xl font-bold font-mono text-slate-900 dark:text-white mt-1 sm:mt-1.5 truncate privacy-mask">
              {fmt(enriched.totalValue)}
            </div>
            <div className="text-[0.625rem] sm:text-[0.6875rem] font-mono text-slate-400 mt-0.5 truncate">{enriched.rows.length} positions</div>
          </div>

          <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
            <div className="flex items-center justify-between gap-1 text-[0.625rem] sm:text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span className="truncate">Unrealized P&amp;L</span>
              {isGain ? <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" /> : <TrendingDown className="w-3.5 h-3.5 text-rose-500 shrink-0" />}
            </div>
            <div className={`text-base sm:text-xl font-bold font-mono mt-1 sm:mt-1.5 truncate privacy-mask ${isGain ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {isGain ? '+' : ''}{fmt(enriched.totalPpl)}
            </div>
            <div className="text-[0.625rem] sm:text-[0.6875rem] font-mono text-slate-400 mt-0.5 truncate">
              {isGain ? '+' : ''}{enriched.totalReturnPct.toFixed(2)}% on cost
            </div>
          </div>

          <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
            <div className="flex items-center justify-between gap-1 text-[0.625rem] sm:text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span className="truncate">24h Market Move</span>
              <Activity className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            </div>
            <div className={`text-base sm:text-xl font-bold font-mono mt-1 sm:mt-1.5 truncate ${is24hPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {is24hPos ? '+' : ''}{enriched.change24hPct.toFixed(2)}%
            </div>
            <div className="text-[0.625rem] sm:text-[0.6875rem] font-mono text-slate-400 mt-0.5 truncate">Weighted 24h change</div>
          </div>

          <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
            <div className="flex items-center justify-between gap-1 text-[0.625rem] sm:text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
              <span className="truncate">Crypto Fear &amp; Greed</span>
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            </div>
            <div className="text-base sm:text-xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-1 sm:mt-1.5 truncate">
              {fearGreed ? fearGreed.score : '—'}
            </div>
            <div className="text-[0.625rem] sm:text-[0.6875rem] font-mono text-slate-400 mt-0.5 truncate">
              {fearGreed ? fearGreed.rating : 'Sentiment'}
            </div>
          </div>
        </div>

        {/* Allocation + Live Market Strip */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3">
            <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Coin Allocation
            </h2>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={enriched.rows} dataKey="value" nameKey="symbol" innerRadius={42} outerRadius={68} paddingAngle={2} isAnimationActive animationDuration={700} animationEasing="ease-out">
                    {enriched.rows.map((r) => (
                      <Cell key={r.id} fill={r.color} stroke="transparent" />
                    ))}
                  </Pie>
                  <Tooltip
                    wrapperStyle={{ pointerEvents: 'none', zIndex: 20 }}
                    content={(p: any) => <LiquidGlassChartTooltip {...p} valueFormatter={(v) => fmt(v)} />}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-1.5">
              {enriched.rows.map((r) => {
                const pct = enriched.totalValue > 0 ? ((r.value / enriched.totalValue) * 100).toFixed(1) : '0.0';
                return (
                  <div key={r.id} className="flex items-center justify-between text-xs font-mono">
                    <span className="flex items-center space-x-2">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: r.color }} />
                      <span className="font-semibold text-slate-800 dark:text-zinc-200">{r.symbol}</span>
                      <span className="text-slate-400 text-[0.625rem]">({r.wallet})</span>
                    </span>
                    <span className="text-slate-600 dark:text-zinc-300">{pct}%</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-2 p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3">
            <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Live Spot Market ({currency})
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {quotes.map((q) => {
                const pos = q.change24h >= 0;
                return (
                  <div key={q.id} className="p-3 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="font-bold text-slate-900 dark:text-white">{q.symbol}</span>
                      <span className={`text-[0.625rem] font-semibold ${pos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                        {pos ? '+' : ''}{q.change24h}%
                      </span>
                    </div>
                    <div className="text-xs font-mono font-semibold text-slate-700 dark:text-zinc-200">
                      {fmt(q.price)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─── HOLDINGS & DCA TAB ────────────────────────────────────────────────────
  if (activeTab === 'crypto_holdings') {
    return (
      <div className="space-y-4">
        {/* Mobile-Only iOS Large Title + Floating Liquid Glass + Button */}
        <div className="md:hidden px-1 pt-1 flex items-end justify-between gap-3">
          <div>
            <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
              Crypto Holdings
            </h1>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              {enriched.rows.length} positions &bull; Swipe left to delete
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              hapticTap();
              setAddCoinOpen(true);
            }}
            aria-label="Add Crypto Position"
            className="relative h-10 w-10 rounded-full flex items-center justify-center text-amber-600 dark:text-amber-400 shadow-[0_8px_22px_-6px_rgba(0,0,0,0.28)] cursor-pointer active:scale-[0.94] transition-transform overflow-hidden shrink-0"
          >
            <LiquidGlassLayer variant="dock" className="rounded-full" />
            <Plus className="relative z-10 w-5 h-5" />
          </button>
        </div>

        <GlassPopover
          open={addCoinOpen}
          onClose={() => setAddCoinOpen(false)}
          title="Add Crypto Position"
          contentClassName="space-y-3"
        >
          <form
            onSubmit={(e) => {
              handleAddHolding(e);
              setAddCoinOpen(false);
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-2 gap-2">
              <select
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="px-3 py-2.5 rounded-xl text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
              >
                {['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'ADA', 'AVAX', 'LINK', 'DOT', 'SUI'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <input
                type="number"
                step="any"
                min="0.000001"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="Quantity"
                className="px-3 py-2.5 rounded-xl text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="any"
                min="0"
                value={avgPrice}
                onChange={(e) => setAvgPrice(e.target.value)}
                placeholder={`Avg Buy (${curr.trim()})`}
                className="px-3 py-2.5 rounded-xl text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
                required
              />
              <input
                type="number"
                step="0.1"
                min="0"
                value={stakingApy}
                onChange={(e) => setStakingApy(e.target.value)}
                placeholder="Staking APY %"
                className="px-3 py-2.5 rounded-xl text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
              />
            </div>
            <input
              type="text"
              value={wallet}
              onChange={(e) => setWallet(e.target.value)}
              placeholder="Wallet (e.g. Ledger, Kraken)"
              className="w-full px-3 py-2.5 rounded-xl text-xs border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-amber-500 text-white text-sm font-semibold active:scale-[0.98] transition cursor-pointer"
            >
              Add Coin
            </button>
          </form>
        </GlassPopover>

        <form
          onSubmit={handleAddHolding}
          className="hidden md:block p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3"
        >
          <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white flex items-center space-x-2">
            <Plus className="w-4 h-4 text-amber-500" />
            <span>Add Crypto Position</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <select
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className="px-2.5 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
            >
              {['BTC', 'ETH', 'SOL', 'BNB', 'XRP', 'ADA', 'AVAX', 'LINK', 'DOT', 'SUI'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <input
              type="number"
              step="any"
              min="0.000001"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Quantity"
              className="px-3 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
              required
            />
            <input
              type="number"
              step="any"
              min="0"
              value={avgPrice}
              onChange={(e) => setAvgPrice(e.target.value)}
              placeholder={`Avg Buy (${curr.trim()})`}
              className="px-3 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
              required
            />
            <input
              type="text"
              value={wallet}
              onChange={(e) => setWallet(e.target.value)}
              placeholder="Wallet (e.g. Ledger, Kraken)"
              className="px-3 py-2 rounded-lg text-xs border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
            />
            <input
              type="number"
              step="0.1"
              min="0"
              value={stakingApy}
              onChange={(e) => setStakingApy(e.target.value)}
              placeholder="Staking APY %"
              className="px-3 py-2 rounded-lg text-xs font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold transition cursor-pointer"
            >
              Add Coin
            </button>
          </div>
        </form>

        <div className="rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="p-4 border-b border-slate-200 dark:border-[#1e222d] flex items-center justify-between">
            <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Wallets &amp; Holdings ({enriched.rows.length})
            </h2>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] text-xs font-mono inline-flex items-center space-x-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          </div>

          {/* Mobile Card List (iOS Swipe-to-Delete) */}
          <div className="md:hidden divide-y divide-slate-100 dark:divide-[#1a1d26]">
            {enriched.rows.map((r) => (
              <SwipeToDeleteRow
                key={r.id}
                onDelete={() => {
                  const idx = holdings.findIndex((item) => item.id === r.id);
                  const removed = idx >= 0 ? holdings[idx] : null;
                  setHoldings((prev) => prev.filter((item) => item.id !== r.id));
                  if (removed) {
                    showUndo(`Removed ${removed.symbol}`, () => {
                      setHoldings((prev) => {
                        if (prev.some((x) => x.id === removed.id)) return prev;
                        const copy = [...prev];
                        copy.splice(Math.min(idx, copy.length), 0, removed);
                        return copy;
                      });
                    });
                  }
                }}
              >
                <div className="px-3.5 py-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: r.color }} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[0.8125rem] font-semibold text-slate-900 dark:text-white">{r.symbol}</span>
                        <span className="text-[0.6875rem] text-slate-400 truncate">{r.name}</span>
                      </div>
                      <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                        {r.wallet} &bull; {r.quantity} @ {fmt(r.livePrice)}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono shrink-0">
                    <div className="text-[0.8125rem] font-bold text-slate-900 dark:text-white tabular-nums privacy-mask">{fmt(r.value)}</div>
                    <div className={`text-[0.6875rem] font-semibold tabular-nums privacy-mask ${r.ppl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                      {r.ppl >= 0 ? '+' : ''}{fmt(r.ppl)} ({r.returnPct >= 0 ? '+' : ''}{r.returnPct.toFixed(1)}%)
                    </div>
                  </div>
                </div>
              </SwipeToDeleteRow>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[0.625rem] font-mono uppercase border-b border-slate-200 dark:border-[#1e222d]">
                  <th className="py-2.5 px-4">Asset</th>
                  <th className="py-2.5 px-4">Wallet</th>
                  <th className="py-2.5 px-4 text-right">Quantity</th>
                  <th className="py-2.5 px-4 text-right">Avg Price</th>
                  <th className="py-2.5 px-4 text-right">Live Price</th>
                  <th className="py-2.5 px-4 text-right">Value</th>
                  <th className="py-2.5 px-4 text-right">P&amp;L</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1a1d26]">
                {enriched.rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-[#141720]">
                    <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                      <span className="inline-flex items-center space-x-2">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: r.color }} />
                        <span>{r.symbol}</span>
                        <span className="text-slate-400 font-normal text-[0.6875rem]">{r.name}</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-zinc-400">{r.wallet}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{r.quantity}</td>
                    <td className="py-2.5 px-4 text-right font-mono privacy-mask">{fmt(r.avgPrice)}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{fmt(r.livePrice)}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900 dark:text-white privacy-mask">{fmt(r.value)}</td>
                    <td className={`py-2.5 px-4 text-right font-mono font-bold privacy-mask ${r.ppl >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                      {r.ppl >= 0 ? '+' : ''}{fmt(r.ppl)} ({r.returnPct >= 0 ? '+' : ''}{r.returnPct.toFixed(1)}%)
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setHoldings((prev) => prev.filter((item) => item.id !== r.id))}
                        className="p-1 text-slate-400 hover:text-rose-500 transition cursor-pointer"
                        title="Delete holding"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ─── STAKING & YIELD TAB ───────────────────────────────────────────────────
  return (
    <div className="space-y-4">
      {/* Mobile-Only Apple Stocks Staking Hero + Half-Card Peek Strip */}
      <div className="md:hidden px-1 pt-1 space-y-3">
        <div>
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
            Staking &amp; Yield
          </h1>
          <div className="text-[2rem] leading-none font-bold font-mono tracking-tight text-amber-600 dark:text-amber-400 tabular-nums privacy-mask mt-2">
            +{fmt(enriched.totalAnnualYield)}
            <span className="text-sm font-normal text-slate-400 dark:text-zinc-500"> / yr</span>
          </div>
          <div className="text-xs font-mono text-slate-500 dark:text-zinc-400 mt-1">
            Weighted APY: <span className="font-semibold text-slate-700 dark:text-zinc-200">{enriched.weightedApy.toFixed(2)}%</span>
          </div>
        </div>

        <div className="apple-scroll-peek -mx-3 px-3 flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
          <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
            <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Monthly Rewards</div>
            <div className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums privacy-mask">
              +{fmt(enriched.totalAnnualYield / 12)}
            </div>
          </div>
          <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
            <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Weighted APY</div>
            <div className="text-base font-bold font-mono text-slate-900 dark:text-white mt-1 tabular-nums">
              {enriched.weightedApy.toFixed(2)}%
            </div>
          </div>
          <div className="w-[44vw] min-w-[152px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
            <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Staked Assets</div>
            <div className="text-base font-bold font-mono text-slate-900 dark:text-white mt-1 tabular-nums">
              {enriched.rows.filter((r) => r.stakingApy > 0).length} / {enriched.rows.length}
            </div>
          </div>
        </div>
      </div>

      {/* Desktop KPI Strip (Unchanged) */}
      <div className="hidden md:grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="text-[0.625rem] sm:text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">Projected Annual Yield</div>
          <div className="text-base sm:text-xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-1 sm:mt-1.5 truncate privacy-mask">{fmt(enriched.totalAnnualYield)}</div>
        </div>
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="text-[0.625rem] sm:text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">Monthly Passive Rewards</div>
          <div className="text-base sm:text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 sm:mt-1.5 truncate privacy-mask">{fmt(enriched.totalAnnualYield / 12)}</div>
        </div>
        <div className="col-span-2 sm:col-span-1 p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="text-[0.625rem] sm:text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 truncate">Weighted Portfolio APY</div>
          <div className="text-base sm:text-xl font-bold font-mono text-slate-900 dark:text-white mt-1 sm:mt-1.5 truncate">{enriched.weightedApy.toFixed(2)}%</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {enriched.rows.map((r) => (
          <div key={r.id} className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Shield className="w-4 h-4 text-amber-500" />
                <span className="text-sm font-bold text-slate-900 dark:text-white">{r.symbol}</span>
                <span className="text-[0.625rem] font-mono text-slate-400">{r.wallet}</span>
              </div>
              <span className="px-2 py-0.5 rounded text-[0.6875rem] font-mono font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
                {r.stakingApy}% APY
              </span>
            </div>
            <div className="flex justify-between text-xs font-mono text-slate-500 dark:text-zinc-400 pt-1 border-t border-slate-100 dark:border-[#1e222d]">
              <span>Staked Value: <strong className="text-slate-900 dark:text-white privacy-mask">{fmt(r.value)}</strong></span>
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold privacy-mask">+{fmt(r.annualReward)}/yr</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
