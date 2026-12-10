import React, { useEffect, useMemo, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import { Receipt, RefreshCw, Search, ArrowUpDown, ArrowUp, ArrowDown, SlidersHorizontal } from 'lucide-react';
import { ApiService } from '../services/api';
import { DividendRecord, OrderRecord } from '../types';
import { useTheme } from '../context/ThemeContext';
import { TablePagination } from './TablePagination';
import { useIsMobile } from '../hooks/useIsMobile';
import { AnimateInView } from './AnimateInView';
import { RoundedBarCursor } from './RoundedBarCursor';
import { LiquidGlassChartTooltip, LiquidGlassLayer } from './LiquidGlass';
import { HoldingLogo } from './HoldingLogo';
import { SegmentedControl } from './SegmentedControl';
import { GlassPopover } from './GlassOverlay';
import { MobileSkeleton } from './AppleMotion';
import { hapticTap } from '../utils/haptics';

interface TaxViewProps {
  currency: string;
  onSelectStock: (ticker: string) => void;
}

interface RealizedEvent {
  id: string | number;
  date: string;
  year: number;
  ticker: string;
  name: string;
  logoUrl?: string;
  qty: number;
  proceeds: number;
  costBasis: number;
  gain: number;
}

function loadTaxRates(): { capGainsRate: number; divTaxRate: number } {
  try {
    const raw = localStorage.getItem('p212_tax_rates');
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        capGainsRate: typeof parsed.capGainsRate === 'number' ? parsed.capGainsRate : 10,
        divTaxRate: typeof parsed.divTaxRate === 'number' ? parsed.divTaxRate : 5
      };
    }
  } catch {
    // ignore
  }
  return { capGainsRate: 10, divTaxRate: 5 };
}

type DisposalSortKey = 'date' | 'name' | 'qty' | 'proceeds' | 'costBasis' | 'gain';
type PnlFilter = 'ALL' | 'GAINS' | 'LOSSES';

export const TaxView: React.FC<TaxViewProps> = ({ currency, onSelectStock }) => {
  const isMobile = useIsMobile();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [dividends, setDividends] = useState<DividendRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedYear, setSelectedYear] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [pnlFilter, setPnlFilter] = useState<PnlFilter>('ALL');
  const [sortKey, setSortKey] = useState<DisposalSortKey | null>(null);
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [{ capGainsRate, divTaxRate }, setRates] = useState(loadTaxRates);
  const [ratesSheetOpen, setRatesSheetOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  useEffect(() => {
    setLoading(true);
    Promise.all([
      ApiService.getOrders().catch(() => ({ orders: [] })),
      ApiService.getDividends().catch(() => ({ records: [] }))
    ])
      .then(([ordRes, divRes]) => {
        setOrders(ordRes.orders || []);
        setDividends(divRes.records || []);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    localStorage.setItem('p212_tax_rates', JSON.stringify({ capGainsRate, divTaxRate }));
  }, [capGainsRate, divTaxRate]);

  const curr = currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency === 'GBP' ? '£' : `${currency} `;
  const fmt = (n: number) => `${curr}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const { realizedEvents, availableYears } = useMemo(() => {
    const filled = [...orders]
      .filter((o) => Math.abs(o.filledQuantity) > 0 && Math.abs(o.filledValue) > 0 && String(o.status || '').toUpperCase() === 'FILLED')
      .sort(
        (a, b) =>
          new Date(a.dateExecuted || a.dateCreated).getTime() -
          new Date(b.dateExecuted || b.dateCreated).getTime()
      );

    // FIFO lot matching per ticker
    const lots = new Map<string, Array<{ qty: number; unitCost: number }>>();
    const events: RealizedEvent[] = [];
    const yearsSet = new Set<number>();

    filled.forEach((o) => {
      const side = (o.side || (o.orderedQuantity < 0 ? 'SELL' : 'BUY')).toUpperCase();
      const qty = Math.abs(o.filledQuantity);
      const val = Math.abs(o.filledValue);
      const unitPrice = qty > 0 ? val / qty : 0;
      const dtStr = o.dateExecuted || o.dateCreated;
      const yr = new Date(dtStr).getFullYear();

      if (side === 'BUY') {
        const queue = lots.get(o.ticker) || [];
        queue.push({ qty, unitCost: unitPrice });
        lots.set(o.ticker, queue);
      } else if (side === 'SELL') {
        const queue = lots.get(o.ticker) || [];
        let remaining = qty;
        let matchedCost = 0;
        while (remaining > 1e-8 && queue.length > 0) {
          const head = queue[0];
          const take = Math.min(remaining, head.qty);
          matchedCost += take * head.unitCost;
          head.qty -= take;
          remaining -= take;
          if (head.qty <= 1e-8) queue.shift();
        }
        // Fallback if historical sells predate available buy lots
        if (remaining > 1e-8) {
          matchedCost += remaining * unitPrice;
        }
        const hasBrokerPnl = typeof o.realizedPnl === 'number' && !Number.isNaN(o.realizedPnl);
        const gain = hasBrokerPnl ? o.realizedPnl! : Number((val - matchedCost).toFixed(2));
        const costBasis = hasBrokerPnl ? Number((val - gain).toFixed(2)) : Number(matchedCost.toFixed(2));
        if (!isNaN(yr)) yearsSet.add(yr);
        events.push({
          id: o.id,
          date: dtStr,
          year: yr,
          ticker: o.ticker,
          name: o.name,
          logoUrl: o.logoUrl,
          qty,
          proceeds: Number(val.toFixed(2)),
          costBasis,
          gain
        });
      }
    });

    dividends.forEach((d) => {
      const yr = new Date(d.paidOn).getFullYear();
      if (!isNaN(yr)) yearsSet.add(yr);
    });

    events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const years = Array.from(yearsSet).sort((a, b) => b - a);
    return { realizedEvents: events, availableYears: years };
  }, [orders, dividends]);

  const { filteredEvents, totalRealizedGain, totalDividends, estTax, netAfterTax, annualChart } = useMemo(() => {
    const yrFilter = selectedYear === 'ALL' ? null : Number(selectedYear);
    const evts = yrFilter ? realizedEvents.filter((e) => e.year === yrFilter) : realizedEvents;
    const divs = yrFilter ? dividends.filter((d) => new Date(d.paidOn).getFullYear() === yrFilter) : dividends;

    const gains = Number(evts.reduce((s, e) => s + e.gain, 0).toFixed(2));
    const divSum = Number(divs.reduce((s, d) => s + (Number(d.amount) || 0), 0).toFixed(2));
    const taxableGains = Math.max(0, gains);
    const tax = Number(((taxableGains * capGainsRate) / 100 + (divSum * divTaxRate) / 100).toFixed(2));
    const net = Number((gains + divSum - tax).toFixed(2));

    const chartMap = new Map<number, { label: string; realizedGain: number; dividends: number }>();
    if (yrFilter) {
      const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      evts.forEach((e) => {
        const m = new Date(e.date).getMonth();
        if (isNaN(m)) return;
        const cur = chartMap.get(m) || { label: MONTHS[m], realizedGain: 0, dividends: 0 };
        cur.realizedGain += e.gain;
        chartMap.set(m, cur);
      });
      divs.forEach((d) => {
        const m = new Date(d.paidOn).getMonth();
        if (isNaN(m)) return;
        const cur = chartMap.get(m) || { label: MONTHS[m], realizedGain: 0, dividends: 0 };
        cur.dividends += Number(d.amount) || 0;
        chartMap.set(m, cur);
      });
    } else {
      evts.forEach((e) => {
        const cur = chartMap.get(e.year) || { label: String(e.year), realizedGain: 0, dividends: 0 };
        cur.realizedGain += e.gain;
        chartMap.set(e.year, cur);
      });
      divs.forEach((d) => {
        const y = new Date(d.paidOn).getFullYear();
        if (isNaN(y)) return;
        const cur = chartMap.get(y) || { label: String(y), realizedGain: 0, dividends: 0 };
        cur.dividends += Number(d.amount) || 0;
        chartMap.set(y, cur);
      });
    }

    const chart = Array.from(chartMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([, v]) => ({
        year: v.label,
        realizedGain: Number(v.realizedGain.toFixed(2)),
        dividends: Number(v.dividends.toFixed(2))
      }));

    return {
      filteredEvents: evts,
      totalRealizedGain: gains,
      totalDividends: divSum,
      estTax: tax,
      netAfterTax: net,
      annualChart: chart
    };
  }, [realizedEvents, dividends, selectedYear, capGainsRate, divTaxRate]);

  useEffect(() => {
    setPage(1);
  }, [selectedYear, search, pnlFilter, sortKey, sortDir, pageSize]);

  const handleSort = (key: DisposalSortKey) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir('desc');
    } else if (sortDir === 'desc') {
      setSortDir('asc');
    } else {
      setSortKey(null);
    }
  };

  const renderSortIcon = (key: DisposalSortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="w-3 h-3 text-slate-400 dark:text-zinc-600" />;
    return sortDir === 'desc' ? (
      <ArrowDown className="w-3 h-3 text-sky-500" />
    ) : (
      <ArrowUp className="w-3 h-3 text-sky-500" />
    );
  };

  const tableEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = filteredEvents.filter((e) => {
      if (pnlFilter === 'GAINS' && e.gain < 0) return false;
      if (pnlFilter === 'LOSSES' && e.gain >= 0) return false;
      if (q && !e.ticker.toLowerCase().includes(q) && !e.name.toLowerCase().includes(q)) return false;
      return true;
    });

    if (!sortKey) return base;

    return [...base].sort((a, b) => {
      const asc = sortDir === 'asc';
      if (sortKey === 'date') {
        const tA = new Date(a.date).getTime();
        const tB = new Date(b.date).getTime();
        return asc ? tA - tB : tB - tA;
      }
      if (sortKey === 'name') {
        return asc ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
      }
      const vA = a[sortKey];
      const vB = b[sortKey];
      return asc ? vA - vB : vB - vA;
    });
  }, [filteredEvents, search, pnlFilter, sortKey, sortDir]);

  const paginated = useMemo(() => {
    if (pageSize === 0) return tableEvents;
    const start = (page - 1) * pageSize;
    return tableEvents.slice(start, start + pageSize);
  }, [tableEvents, page, pageSize]);

  if (loading) {
    return (
      <>
        <MobileSkeleton variant="chart" />
        <div className="hidden md:flex h-64 items-center justify-center space-x-2 text-xs font-mono text-slate-500 dark:text-zinc-400">
          <RefreshCw className="w-4 h-4 animate-spin text-sky-500" />
          <span>Computing FIFO realized gains &amp; tax report...</span>
        </div>
      </>
    );
  }

  return (
    <div className="space-y-4">
      {/* Mobile-Only iOS Large Title + Liquid Glass Tax Rates Pill */}
      <div className="md:hidden px-1 pt-1 flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
            Tax &amp; Revenue
          </h1>
          <p className="text-xs font-mono text-slate-500 dark:text-zinc-400 mt-0.5">
            FIFO &bull; {capGainsRate}% cap / {divTaxRate}% div
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            hapticTap();
            setRatesSheetOpen(true);
          }}
          className="relative px-3.5 py-2 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 shadow-[0_8px_22px_-6px_rgba(0,0,0,0.28)] cursor-pointer active:scale-[0.95] transition-transform overflow-hidden shrink-0"
        >
          <LiquidGlassLayer variant="dock" className="rounded-full" />
          <SlidersHorizontal className="relative z-10 w-3.5 h-3.5" />
          <span className="relative z-10">Tax Rates</span>
        </button>
      </div>

      {/* Mobile-Only Portaled Liquid Glass Tax Rates Sheet */}
      <GlassPopover
        open={ratesSheetOpen}
        onClose={() => setRatesSheetOpen(false)}
        title="Tax Rate Assumptions"
        contentClassName="space-y-3"
      >
        <div className="grid grid-cols-2 gap-3 text-xs font-mono">
          <label className="space-y-1 text-slate-600 dark:text-zinc-300">
            <span>Cap Gains Tax %</span>
            <input
              type="number"
              min={0}
              max={60}
              step={0.5}
              value={capGainsRate}
              onChange={(e) => setRates((r) => ({ ...r, capGainsRate: Math.max(0, Math.min(60, Number(e.target.value) || 0)) }))}
              className="w-full rounded-xl px-3 py-2.5 border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
            />
          </label>
          <label className="space-y-1 text-slate-600 dark:text-zinc-300">
            <span>Dividend Tax %</span>
            <input
              type="number"
              min={0}
              max={60}
              step={0.5}
              value={divTaxRate}
              onChange={(e) => setRates((r) => ({ ...r, divTaxRate: Math.max(0, Math.min(60, Number(e.target.value) || 0)) }))}
              className="w-full rounded-xl px-3 py-2.5 border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
            />
          </label>
        </div>
        <button
          type="button"
          onClick={() => setRatesSheetOpen(false)}
          className="w-full py-2.5 rounded-xl bg-sky-500 text-white font-semibold text-sm active:scale-[0.98] transition cursor-pointer"
        >
          Done
        </button>
      </GlassPopover>

      {/* Mobile-Only Horizontal Half-Card Peek KPI Strip */}
      <div className="md:hidden apple-scroll-peek -mx-3 px-3 flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
        <div className="w-[45vw] min-w-[154px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
          <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Realized Gains</div>
          <div className={`text-base font-bold font-mono mt-1 tabular-nums privacy-mask ${totalRealizedGain >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
            {totalRealizedGain >= 0 ? '+' : ''}{fmt(totalRealizedGain)}
          </div>
        </div>
        <div className="w-[45vw] min-w-[154px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
          <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Est. Tax</div>
          <div className="text-base font-bold font-mono text-amber-600 dark:text-amber-400 mt-1 tabular-nums privacy-mask">
            {fmt(estTax)}
          </div>
        </div>
        <div className="w-[45vw] min-w-[154px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
          <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Net After-Tax</div>
          <div className="text-base font-bold font-mono text-slate-900 dark:text-white mt-1 tabular-nums privacy-mask">
            {fmt(netAfterTax)}
          </div>
        </div>
        <div className="w-[45vw] min-w-[154px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
          <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Dividends</div>
          <div className="text-base font-bold font-mono text-sky-600 dark:text-sky-400 mt-1 tabular-nums privacy-mask">
            +{fmt(totalDividends)}
          </div>
        </div>
      </div>

      {/* Controls & Tax Rate Config */}
      <div className="p-3 sm:p-4 rounded-2xl sm:rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto sm:overflow-visible max-w-full no-scrollbar items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedYear('ALL')}
            className={`px-2.5 py-1 rounded-md text-[0.6875rem] font-mono shrink-0 whitespace-nowrap transition cursor-pointer ${
              selectedYear === 'ALL'
                ? 'bg-sky-500 text-white font-semibold'
                : 'bg-slate-100 dark:bg-[#141720] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
            }`}
          >
            All Years
          </button>
          {availableYears.map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => setSelectedYear(String(yr))}
              className={`px-2.5 py-1 rounded-md text-[0.6875rem] font-mono shrink-0 whitespace-nowrap transition cursor-pointer ${
                selectedYear === String(yr)
                  ? 'bg-sky-500 text-white font-semibold'
                  : 'bg-slate-100 dark:bg-[#141720] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
              }`}
            >
              {yr}
            </button>
          ))}
        </div>

        <div className="hidden md:flex flex-wrap items-center gap-3 text-xs font-mono">
          <label className="flex items-center space-x-1.5 text-slate-500 dark:text-zinc-400">
            <span>Cap Gains Tax %</span>
            <input
              type="number"
              min={0}
              max={60}
              step={0.5}
              value={capGainsRate}
              onChange={(e) => setRates((r) => ({ ...r, capGainsRate: Math.max(0, Math.min(60, Number(e.target.value) || 0)) }))}
              className="w-16 rounded-lg px-2 py-1 border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            />
          </label>
          <label className="flex items-center space-x-1.5 text-slate-500 dark:text-zinc-400">
            <span>Dividend Tax %</span>
            <input
              type="number"
              min={0}
              max={60}
              step={0.5}
              value={divTaxRate}
              onChange={(e) => setRates((r) => ({ ...r, divTaxRate: Math.max(0, Math.min(60, Number(e.target.value) || 0)) }))}
              className="w-16 rounded-lg px-2 py-1 border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141720] text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            />
          </label>
        </div>
      </div>

      {/* Desktop KPI Cards (Unchanged) */}
      <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="text-[0.625rem] sm:text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400 truncate">Realized Gains (FIFO)</div>
          <div className={`text-base sm:text-xl font-bold font-mono mt-1 truncate privacy-mask ${totalRealizedGain >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
            {totalRealizedGain >= 0 ? '+' : ''}{fmt(totalRealizedGain)}
          </div>
        </div>
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="text-[0.625rem] sm:text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400 truncate">Taxable Dividends</div>
          <div className="text-base sm:text-xl font-bold font-mono text-sky-600 dark:text-sky-400 mt-1 truncate privacy-mask">
            +{fmt(totalDividends)}
          </div>
        </div>
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="text-[0.625rem] sm:text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400 truncate">Est. Tax Liability</div>
          <div className="text-base sm:text-xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-1 truncate privacy-mask">
            {fmt(estTax)}
          </div>
        </div>
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs min-w-0">
          <div className="text-[0.625rem] sm:text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400 truncate">Net After-Tax Income</div>
          <div className="text-base sm:text-xl font-bold font-mono text-slate-900 dark:text-white mt-1 truncate privacy-mask">
            {fmt(netAfterTax)}
          </div>
        </div>
      </div>

      {/* Annual Chart */}
      {annualChart.length > 0 && (
        <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3">
          <div className="flex items-center space-x-2">
            <Receipt className="w-4 h-4 text-sky-500" />
            <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              {selectedYear === 'ALL' ? 'Annual' : `${selectedYear} Monthly`} Realized Gains &amp; Dividends
            </h2>
          </div>
          <AnimateInView minHeightClass="h-44 sm:h-56" className="h-44 sm:h-56 touch-pan-y">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={annualChart} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a1d26' : '#e2e8f0'} vertical={false} />
                <XAxis dataKey="year" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis orientation="right" width={44} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${curr}${v}`} />
                <Tooltip
                  position={isMobile ? { y: 4 } : undefined}
                  wrapperStyle={{ pointerEvents: 'none', zIndex: 20 }}
                  cursor={<RoundedBarCursor isDark={isDark} />}
                  content={(p: any) => <LiquidGlassChartTooltip {...p} valueFormatter={(v) => fmt(v)} />}
                />
                <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: '0.6875rem', fontFamily: 'monospace' }} />
                <Bar dataKey="realizedGain" name="Realized Gains" fill="#10b981" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={650} animationEasing="ease-out" />
                <Bar dataKey="dividends" name="Dividends" fill="#0ea5e9" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={650} animationEasing="ease-out" />
              </BarChart>
            </ResponsiveContainer>
          </AnimateInView>
        </div>
      )}

      {/* Realized Sales Table */}
      <div className="rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
        <div className="p-3.5 border-b border-slate-200 dark:border-[#1e222d] bg-slate-50 dark:bg-[#0d0f14] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider font-mono text-slate-900 dark:text-white">
              Realized Disposals (FIFO)
            </h2>
            <span className="text-[0.625rem] font-mono rounded-md px-2 py-0.5 bg-slate-200/70 dark:bg-[#1a1e28] text-slate-700 dark:text-zinc-300">
              {tableEvents.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-auto">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter ticker..."
                className="w-full sm:w-48 pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition"
              />
            </div>

            <SegmentedControl
              scrollable
              value={pnlFilter}
              onChange={setPnlFilter}
              options={[
                { id: 'ALL', label: 'All' },
                { id: 'GAINS', label: 'Gains' },
                { id: 'LOSSES', label: 'Losses' }
              ]}
            />
          </div>
        </div>
        {/* Mobile Card List */}
        <div className="sm:hidden divide-y divide-slate-100 dark:divide-[#1a1d26]">
          {paginated.length > 0 ? (
            paginated.map((e) => (
              <div
                key={e.id}
                onClick={() => onSelectStock(e.ticker)}
                className="p-3 flex items-center justify-between gap-3 active:bg-slate-50 dark:active:bg-[#141720] cursor-pointer transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <HoldingLogo ticker={e.ticker} logoUrl={e.logoUrl} name={e.name} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{e.name}</div>
                    <div className="text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                      {e.ticker} &bull; {new Date(e.date).toLocaleDateString()} &bull; <span className="privacy-mask">{e.qty.toLocaleString(undefined, { maximumFractionDigits: 4 })}</span> sh
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono shrink-0">
                  <div className={`text-xs font-semibold privacy-mask ${e.gain >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                    {e.gain >= 0 ? '+' : ''}{fmt(e.gain)}
                  </div>
                  <div className="text-[0.625rem] text-slate-400 privacy-mask">
                    {fmt(e.proceeds)} / {fmt(e.costBasis)}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="py-8 px-4 text-center text-xs font-mono text-slate-400">
              No realized sell disposals found for the selected period.
            </div>
          )}
        </div>

        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs font-mono">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[0.625rem] uppercase border-b border-slate-200 dark:border-[#1e222d]">
                <th onClick={() => handleSort('date')} className="py-2.5 px-4 cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center space-x-1">
                    <span>Date</span>
                    {renderSortIcon('date')}
                  </div>
                </th>
                <th onClick={() => handleSort('name')} className="py-2.5 px-4 cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center space-x-1">
                    <span>Asset</span>
                    {renderSortIcon('name')}
                  </div>
                </th>
                <th onClick={() => handleSort('qty')} className="py-2.5 px-4 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center justify-end space-x-1">
                    <span>Qty Sold</span>
                    {renderSortIcon('qty')}
                  </div>
                </th>
                <th onClick={() => handleSort('proceeds')} className="py-2.5 px-4 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center justify-end space-x-1">
                    <span>Proceeds</span>
                    {renderSortIcon('proceeds')}
                  </div>
                </th>
                <th onClick={() => handleSort('costBasis')} className="py-2.5 px-4 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center justify-end space-x-1">
                    <span>Cost Basis</span>
                    {renderSortIcon('costBasis')}
                  </div>
                </th>
                <th onClick={() => handleSort('gain')} className="py-2.5 px-4 text-right cursor-pointer hover:text-slate-900 dark:hover:text-white">
                  <div className="flex items-center justify-end space-x-1">
                    <span>Realized P&amp;L</span>
                    {renderSortIcon('gain')}
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a1d26]">
              {paginated.length > 0 ? (
                paginated.map((e) => (
                  <tr
                    key={e.id}
                    onClick={() => onSelectStock(e.ticker)}
                    className="hover:bg-slate-50 dark:hover:bg-[#141720] cursor-pointer transition"
                  >
                    <td className="py-2.5 px-4 text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                      {new Date(e.date).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center space-x-2.5">
                        <HoldingLogo ticker={e.ticker} logoUrl={e.logoUrl} name={e.name} />
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">{e.name}</div>
                          <div className="text-[0.625rem] text-slate-400">{e.ticker}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right text-slate-700 dark:text-zinc-300 privacy-mask">
                      {e.qty.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                    </td>
                    <td className="py-2.5 px-4 text-right text-slate-900 dark:text-white privacy-mask">{fmt(e.proceeds)}</td>
                    <td className="py-2.5 px-4 text-right text-slate-500 dark:text-zinc-400 privacy-mask">{fmt(e.costBasis)}</td>
                    <td className={`py-2.5 px-4 text-right font-semibold privacy-mask ${e.gain >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                      {e.gain >= 0 ? '+' : ''}{fmt(e.gain)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No realized sell disposals found for the selected period.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          totalItems={tableEvents.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setPage(1);
          }}
        />
      </div>
    </div>
  );
};
