import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  ComposedChart,
  Line,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  PieChart,
  Pie,
  Cell,
  Sankey,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';
import { FileSpreadsheet } from 'lucide-react';
import { InstrumentFinancials, InstrumentFinancialYear } from '../types';
import { useTheme } from '../context/ThemeContext';
import { AnimateInView } from './AnimateInView';
import { RoundedBarCursor } from './RoundedBarCursor';
import { SegmentedControl } from './SegmentedControl';

interface StockFinancialsSectionProps {
  financials: InstrumentFinancials | null;
  loading: boolean;
}

type StatementTab = 'income' | 'balance' | 'cashflow' | 'ratios';
type PeriodMode = 'annual' | 'quarterly';

function computeScale(series: InstrumentFinancialYear[]) {
  if (!series.length) return { div: 1e9, unit: 'B' };
  const maxMagnitude = Math.max(
    ...series.map((y) => Math.max(Math.abs(y.revenue ?? 0), Math.abs(y.totalAssets ?? 0), Math.abs(y.operatingCashFlow ?? 0)))
  );
  const useMillions = maxMagnitude < 1e9;
  return { div: useMillions ? 1e6 : 1e9, unit: useMillions ? 'M' : 'B' };
}

const PeriodToggle: React.FC<{
  value: PeriodMode;
  onChange: (mode: PeriodMode) => void;
  visible: boolean;
  size?: 'xs' | 'sm';
}> = ({ value, onChange, visible, size = 'xs' }) => {
  if (!visible) return null;
  return (
    <SegmentedControl
      size={size}
      value={value}
      onChange={onChange}
      options={[
        { id: 'annual', label: 'Annually' },
        { id: 'quarterly', label: 'Quarterly' }
      ]}
    />
  );
};

function currSymbol(code: string): string {
  const c = (code || 'USD').toUpperCase();
  if (c === 'EUR') return '€';
  if (c === 'USD') return '$';
  if (c === 'GBP') return '£';
  if (c === 'GBX') return 'p';
  return `${c} `;
}

function fmtCompact(val: number | null, sym: string): string {
  if (val === null || !isFinite(val)) return '—';
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(val);
  if (abs >= 1e12) return `${sign}${sym}${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}${sym}${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}${sym}${(abs / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${sign}${sym}${(abs / 1e3).toFixed(1)}K`;
  return `${sign}${sym}${abs.toFixed(2)}`;
}

function fmtPct(val: number | null): string {
  if (val === null || !isFinite(val)) return '—';
  return `${val.toFixed(1)}%`;
}

export const StockFinancialsSection: React.FC<StockFinancialsSectionProps> = ({ financials, loading }) => {
  const [incomePeriod, setIncomePeriod] = useState<PeriodMode>('annual');
  const [radarPeriod, setRadarPeriod] = useState<PeriodMode>('annual');
  const [cashFlowPeriod, setCashFlowPeriod] = useState<PeriodMode>('annual');
  const [balancePeriod, setBalancePeriod] = useState<PeriodMode>('annual');
  const [sankeyPeriod, setSankeyPeriod] = useState<PeriodMode>('annual');
  const [stmtPeriod, setStmtPeriod] = useState<PeriodMode>('annual');
  const [stmtTab, setStmtTab] = useState<StatementTab>('income');
  const [sankeyYear, setSankeyYear] = useState<string>('');
  const [hoveredSankeyNode, setHoveredSankeyNode] = useState<number | null>(null);
  const [hoveredSankeyLink, setHoveredSankeyLink] = useState<number | null>(null);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const annualYears = financials?.years ?? [];
  const quarterlyPeriods = financials?.quarters ?? [];
  const hasQuarterly = quarterlyPeriods.length > 0;
  const pickSeries = (mode: PeriodMode) =>
    mode === 'quarterly' && hasQuarterly ? quarterlyPeriods : annualYears;

  const baseYears = annualYears.length > 0 ? annualYears : quarterlyPeriods;
  const incomeSeries = pickSeries(incomePeriod);
  const radarSeries = pickSeries(radarPeriod);
  const cashFlowSeries = pickSeries(cashFlowPeriod);
  const balanceSeries = pickSeries(balancePeriod);
  const sankeySeries = pickSeries(sankeyPeriod);
  const stmtSeries = pickSeries(stmtPeriod);
  const sym = currSymbol(financials?.currency || 'USD');

  const { latest, prev, revYoy, netIncomeYoy, fcfYoy } = useMemo(() => {
    if (!baseYears.length) {
      return { latest: null, prev: null, revYoy: null, netIncomeYoy: null, fcfYoy: null };
    }
    const lat = baseYears[baseYears.length - 1];
    const prv = baseYears.length >= 2 ? baseYears[baseYears.length - 2] : null;
    const calcYoy = (cur: number | null, old: number | null | undefined) =>
      cur !== null && old !== null && old !== undefined && old > 0
        ? Number((((cur - old) / old) * 100).toFixed(1))
        : null;
    return {
      latest: lat,
      prev: prv,
      revYoy: calcYoy(lat.revenue, prv?.revenue),
      netIncomeYoy: calcYoy(lat.netIncome, prv?.netIncome),
      fcfYoy: calcYoy(lat.freeCashFlow, prv?.freeCashFlow)
    };
  }, [baseYears]);

  const { incomeBarData, incomeUnit } = useMemo(() => {
    const { div, unit } = computeScale(incomeSeries);
    const scale = (v: number | null) => (v !== null ? Number((v / div).toFixed(2)) : 0);
    return {
      incomeUnit: unit,
      incomeBarData: incomeSeries.map((y) => ({
        year: y.fiscalYear,
        Revenue: scale(y.revenue),
        'Operating Inc': scale(y.operatingIncome),
        'Net Income': scale(y.netIncome)
      }))
    };
  }, [incomeSeries]);

  const { cashFlowData, cashFlowUnit } = useMemo(() => {
    const { div, unit } = computeScale(cashFlowSeries);
    const scale = (v: number | null) => (v !== null ? Number((v / div).toFixed(2)) : 0);
    return {
      cashFlowUnit: unit,
      cashFlowData: cashFlowSeries.map((y) => ({
        year: y.fiscalYear,
        'Operating CF': scale(y.operatingCashFlow),
        CapEx: scale(y.capEx),
        'Free Cash Flow': scale(y.freeCashFlow)
      }))
    };
  }, [cashFlowSeries]);

  const { balanceBarData, balanceUnit, capitalPieData, latestBalanceYear } = useMemo(() => {
    if (!balanceSeries.length) {
      return { balanceBarData: [], balanceUnit: 'B', capitalPieData: [], latestBalanceYear: '' };
    }
    const lat = balanceSeries[balanceSeries.length - 1];
    const { div, unit } = computeScale(balanceSeries);
    const scale = (v: number | null) => (v !== null ? Number((v / div).toFixed(2)) : 0);
    return {
      balanceUnit: unit,
      latestBalanceYear: lat.fiscalYear,
      balanceBarData: balanceSeries.map((y) => ({
        year: y.fiscalYear,
        Cash: scale(y.cashAndEquivalents),
        Debt: scale(y.totalDebt),
        Equity: scale(y.stockholdersEquity)
      })),
      capitalPieData: [
        { name: 'Cash & Equiv', value: Math.max(0, lat.cashAndEquivalents ?? 0), color: '#10b981' },
        { name: 'Total Debt', value: Math.max(0, lat.totalDebt ?? 0), color: '#f43f5e' },
        { name: 'Equity', value: Math.max(0, lat.stockholdersEquity ?? 0), color: '#0ea5e9' }
      ].filter((d) => d.value > 0)
    };
  }, [balanceSeries]);

  const { radarData, latestRadarYear } = useMemo(() => {
    if (!radarSeries.length) {
      return { radarData: [], latestRadarYear: '' };
    }
    const lat = radarSeries[radarSeries.length - 1];
    const avgOf = (getter: (y: InstrumentFinancialYear) => number | null) => {
      const vals = radarSeries.map(getter).filter((v): v is number => v !== null && isFinite(v));
      if (!vals.length) return 0;
      return Number((vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(1));
    };
    const clampRadar = (v: number | null) => Math.max(0, Math.min(100, v ?? 0));
    return {
      latestRadarYear: lat.fiscalYear,
      radarData: [
        { metric: 'Gross Margin', Latest: clampRadar(lat.grossMarginPct), Avg: clampRadar(avgOf((y) => y.grossMarginPct)) },
        { metric: 'Op Margin', Latest: clampRadar(lat.operatingMarginPct), Avg: clampRadar(avgOf((y) => y.operatingMarginPct)) },
        { metric: 'Net Margin', Latest: clampRadar(lat.netMarginPct), Avg: clampRadar(avgOf((y) => y.netMarginPct)) },
        { metric: 'FCF Margin', Latest: clampRadar(lat.fcfMarginPct), Avg: clampRadar(avgOf((y) => y.fcfMarginPct)) },
        { metric: 'ROA', Latest: clampRadar(lat.roaPct), Avg: clampRadar(avgOf((y) => y.roaPct)) }
      ]
    };
  }, [radarSeries]);

  const activeSankeyYear = useMemo(() => {
    if (!sankeySeries.length) return null;
    return sankeySeries.find((y) => y.fiscalYear === sankeyYear) || sankeySeries[sankeySeries.length - 1];
  }, [sankeySeries, sankeyYear]);

  const sankeyData = useMemo(() => {
    if (!activeSankeyYear) return null;
    const y = activeSankeyYear;
    const rev = y.revenue ?? 0;
    const gp = y.grossProfit ?? 0;
    if (rev <= 0 || gp <= 0) return null;

    const nodes: Array<{ name: string; color: string; amount: number }> = [];
    const links: Array<{ source: number; target: number; value: number; color: string }> = [];
    const addNode = (name: string, color: string, amount: number) => {
      nodes.push({ name, color, amount });
      return nodes.length - 1;
    };

    const revIdx = addNode('Revenue', '#0ea5e9', rev);
    const gpIdx = addNode('Gross Profit', '#10b981', gp);
    links.push({ source: revIdx, target: gpIdx, value: gp, color: '#10b981' });

    const cogs = y.costOfRevenue !== null && y.costOfRevenue > 0 ? y.costOfRevenue : Math.max(0, rev - gp);
    if (cogs > 0) {
      const cogsIdx = addNode('Cost of Revenue', '#f43f5e', cogs);
      links.push({ source: revIdx, target: cogsIdx, value: cogs, color: '#f43f5e' });
    }

    const opInc = y.operatingIncome ?? 0;
    const rnd = y.researchAndDev !== null && y.researchAndDev > 0 ? y.researchAndDev : 0;
    const sgaOther = Math.max(0, gp - Math.max(0, opInc) - rnd);

    if (opInc > 0) {
      const opIdx = addNode('Operating Inc', '#0ea5e9', opInc);
      links.push({ source: gpIdx, target: opIdx, value: Math.min(gp, opInc), color: '#0ea5e9' });

      const net = y.netIncome ?? 0;
      if (net > 0) {
        const netFlow = Math.min(opInc, net);
        const netIdx = addNode('Net Income', '#22c55e', net);
        links.push({ source: opIdx, target: netIdx, value: netFlow, color: '#22c55e' });
        const taxOther = Math.max(0, opInc - netFlow);
        if (taxOther > 0) {
          const taxIdx = addNode('Tax & Other', '#64748b', taxOther);
          links.push({ source: opIdx, target: taxIdx, value: taxOther, color: '#64748b' });
        }
      } else {
        const taxIdx = addNode('Tax & Other', '#64748b', opInc);
        links.push({ source: opIdx, target: taxIdx, value: opInc, color: '#64748b' });
      }
    }

    if (rnd > 0) {
      const rndIdx = addNode('R&D', '#f59e0b', rnd);
      links.push({ source: gpIdx, target: rndIdx, value: Math.min(gp, rnd), color: '#f59e0b' });
    }
    if (sgaOther > 0) {
      const sgaIdx = addNode('SG&A / OpEx', '#fb7185', sgaOther);
      links.push({ source: gpIdx, target: sgaIdx, value: sgaOther, color: '#fb7185' });
    }

    if (links.length === 0) return null;
    return { nodes, links };
  }, [activeSankeyYear]);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="flex items-center justify-between">
          <div className="h-4 w-48 rounded bg-slate-200 dark:bg-[#1e222d]" />
          <div className="h-5 w-12 rounded-md bg-slate-200 dark:bg-[#1e222d]" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="p-3.5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] space-y-2">
              <div className="h-3 w-24 rounded bg-slate-200 dark:bg-[#1e222d]" />
              <div className="h-6 w-28 rounded bg-slate-200 dark:bg-[#1e222d]" />
              <div className="h-2.5 w-20 rounded bg-slate-100 dark:bg-[#161a24]" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] space-y-3">
              <div className="h-3.5 w-40 rounded bg-slate-200 dark:bg-[#1e222d]" />
              <div className="h-52 rounded-lg bg-slate-100/80 dark:bg-[#141720]" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!latest || baseYears.length === 0) {
    return null;
  }

  const barCursor = <RoundedBarCursor isDark={isDark} />;
  const tooltipWrapper = { pointerEvents: 'none' as const, zIndex: 20 };
  const tooltipStyle = {
    backgroundColor: isDark ? 'rgba(14, 18, 27, 0.75)' : 'rgba(255, 255, 255, 0.75)',
    backdropFilter: 'blur(12px) saturate(150%)',
    WebkitBackdropFilter: 'blur(12px) saturate(150%)',
    border: isDark ? '1px solid rgba(255, 255, 255, 0.1)' : '1px solid rgba(226, 232, 240, 0.7)',
    color: isDark ? '#f4f4f5' : '#0f172a',
    borderRadius: '0.75rem',
    fontSize: '11px',
    fontFamily: 'monospace',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)'
  };
  const tooltipLabelStyle = {
    color: isDark ? '#94a3b8' : '#64748b',
    fontWeight: 600,
    marginBottom: '2px'
  };
  const tooltipItemStyle = {
    color: isDark ? '#f4f4f5' : '#0f172a'
  };

  const statementRows: Record<
    StatementTab,
    Array<{ label: string; get: (y: InstrumentFinancialYear) => string; bold?: boolean }>
  > = {
    income: [
      { label: 'Total Revenue', get: (y) => fmtCompact(y.revenue, sym), bold: true },
      { label: 'Cost of Revenue', get: (y) => fmtCompact(y.costOfRevenue, sym) },
      { label: 'Gross Profit', get: (y) => fmtCompact(y.grossProfit, sym), bold: true },
      { label: 'R&D Expense', get: (y) => fmtCompact(y.researchAndDev, sym) },
      { label: 'Operating Income', get: (y) => fmtCompact(y.operatingIncome, sym) },
      { label: 'Net Income', get: (y) => fmtCompact(y.netIncome, sym), bold: true }
    ],
    balance: [
      { label: 'Total Assets', get: (y) => fmtCompact(y.totalAssets, sym), bold: true },
      { label: 'Cash & Equivalents', get: (y) => fmtCompact(y.cashAndEquivalents, sym) },
      { label: 'Total Debt', get: (y) => fmtCompact(y.totalDebt, sym) },
      { label: "Stockholders' Equity", get: (y) => fmtCompact(y.stockholdersEquity, sym), bold: true },
      {
        label: 'Net Cash / (Debt)',
        get: (y) =>
          y.cashAndEquivalents !== null && y.totalDebt !== null
            ? fmtCompact(y.cashAndEquivalents - y.totalDebt, sym)
            : '—',
        bold: true
      }
    ],
    cashflow: [
      { label: 'Operating Cash Flow', get: (y) => fmtCompact(y.operatingCashFlow, sym), bold: true },
      { label: 'Capital Expenditure (CapEx)', get: (y) => fmtCompact(y.capEx, sym) },
      { label: 'Free Cash Flow (FCF)', get: (y) => fmtCompact(y.freeCashFlow, sym), bold: true }
    ],
    ratios: [
      { label: 'Gross Margin', get: (y) => fmtPct(y.grossMarginPct), bold: true },
      { label: 'Operating Margin', get: (y) => fmtPct(y.operatingMarginPct) },
      { label: 'Net Profit Margin', get: (y) => fmtPct(y.netMarginPct), bold: true },
      { label: 'FCF Margin', get: (y) => fmtPct(y.fcfMarginPct) },
      { label: 'Return on Equity (ROE)', get: (y) => fmtPct(y.roePct), bold: true },
      { label: 'Return on Assets (ROA)', get: (y) => fmtPct(y.roaPct) },
      { label: 'Debt / Equity', get: (y) => (y.debtToEquity !== null ? `${y.debtToEquity.toFixed(2)}x` : '—') }
    ]
  };

  return (
    <div className="space-y-4">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center space-x-2">
          <FileSpreadsheet className="w-4 h-4 text-sky-500" />
          <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
            Financial Reports ({baseYears[0].fiscalYear} – {latest.fiscalYear})
          </h3>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#141720] border border-slate-200 dark:border-[#242838] text-slate-600 dark:text-zinc-300">
          {financials?.currency || 'USD'}
        </span>
      </div>

      {/* Latest Fiscal Year KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
              {latest.fiscalYear} Revenue
            </span>
            {revYoy !== null && (
              <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono font-semibold border whitespace-nowrap shrink-0 ${
                revYoy >= 0
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
              }`}>
                {revYoy >= 0 ? '+' : ''}{revYoy}% YoY
              </span>
            )}
          </div>
          <div className="text-base sm:text-lg font-bold font-mono text-slate-900 dark:text-white mt-1">
            {fmtCompact(latest.revenue, sym)}
          </div>
          <div className="text-[10px] text-slate-500 dark:text-zinc-400 mt-0.5">
            {prev ? `vs ${prev.fiscalYear}` : 'Latest annual'}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
              {latest.fiscalYear} Net Income
            </span>
            {netIncomeYoy !== null && (
              <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono font-semibold border whitespace-nowrap shrink-0 ${
                netIncomeYoy >= 0
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
              }`}>
                {netIncomeYoy >= 0 ? '+' : ''}{netIncomeYoy}% YoY
              </span>
            )}
          </div>
          <div className="text-base sm:text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
            {fmtCompact(latest.netIncome, sym)}
          </div>
          <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">
            Net Margin: {fmtPct(latest.netMarginPct)}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
              {latest.fiscalYear} Free Cash Flow
            </span>
            {fcfYoy !== null && (
              <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono font-semibold border whitespace-nowrap shrink-0 ${
                fcfYoy >= 0
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
              }`}>
                {fcfYoy >= 0 ? '+' : ''}{fcfYoy}% YoY
              </span>
            )}
          </div>
          <div className="text-base sm:text-lg font-bold font-mono text-sky-600 dark:text-sky-400 mt-1">
            {fmtCompact(latest.freeCashFlow, sym)}
          </div>
          <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">
            FCF Margin: {fmtPct(latest.fcfMarginPct)}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
          <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
            Profitability &amp; Leverage
          </div>
          <div className="text-base sm:text-lg font-bold font-mono text-amber-500 dark:text-amber-400 mt-1">
            ROE {fmtPct(latest.roePct)}
          </div>
          <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">
            D/E: {latest.debtToEquity !== null ? `${latest.debtToEquity.toFixed(2)}x` : '—'} • Gross {fmtPct(latest.grossMarginPct)}
          </div>
        </div>
      </div>

      {/* 2x2 Charts Grid: Bar, Radar (Spidergram), Composed Cash Flow, Capital Structure Pie + Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 1. Revenue & Earnings Bar Chart */}
        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Revenue &amp; Earnings ({sym}{incomeUnit})
            </div>
            <PeriodToggle value={incomePeriod} onChange={setIncomePeriod} visible={hasQuarterly} />
          </div>
          <AnimateInView minHeightClass="h-52" className="h-52 touch-pan-y">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={incomeBarData} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a1d26' : '#e2e8f0'} vertical={false} />
                <XAxis dataKey="year" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis orientation="right" width={48} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${sym}${v}${incomeUnit}`} />
                <Tooltip cursor={barCursor} wrapperStyle={tooltipWrapper} contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} itemStyle={tooltipItemStyle} formatter={(v: any) => `${sym}${Number(v).toFixed(2)}${incomeUnit}`} />
                <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: '10px', fontFamily: 'monospace' }} />
                <Bar dataKey="Revenue" fill="#0ea5e9" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={650} />
                <Bar dataKey="Operating Inc" fill="#8b5cf6" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={650} />
                <Bar dataKey="Net Income" fill="#10b981" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={650} />
              </BarChart>
            </ResponsiveContainer>
          </AnimateInView>
        </div>

        {/* 2. Margin & Efficiency Spidergram (RadarChart) */}
        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Margin &amp; Efficiency Spidergram (%)
            </div>
            <PeriodToggle value={radarPeriod} onChange={setRadarPeriod} visible={hasQuarterly} />
          </div>
          <AnimateInView minHeightClass="h-52" className="h-52 touch-pan-y">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="70%">
                <PolarGrid stroke={isDark ? '#1e222d' : '#e2e8f0'} />
                <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <PolarRadiusAxis tick={{ fontSize: 8, fill: '#64748b' }} axisLine={false} />
                <Tooltip cursor={false} wrapperStyle={tooltipWrapper} contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} itemStyle={tooltipItemStyle} formatter={(v: any) => `${Number(v).toFixed(1)}%`} />
                <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: '10px', fontFamily: 'monospace' }} />
                <Radar name={latestRadarYear} dataKey="Latest" stroke="#0ea5e9" fill="#0ea5e9" fillOpacity={0.35} isAnimationActive />
                <Radar name={radarPeriod === 'quarterly' ? 'Period Avg' : '4Y Avg'} dataKey="Avg" stroke="#10b981" fill="#10b981" fillOpacity={0.18} isAnimationActive />
              </RadarChart>
            </ResponsiveContainer>
          </AnimateInView>
        </div>

        {/* 3. Cash Flow Composed Chart */}
        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Cash Flow &amp; CapEx ({sym}{cashFlowUnit})
            </div>
            <PeriodToggle value={cashFlowPeriod} onChange={setCashFlowPeriod} visible={hasQuarterly} />
          </div>
          <AnimateInView minHeightClass="h-52" className="h-52 touch-pan-y">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={cashFlowData} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a1d26' : '#e2e8f0'} vertical={false} />
                <XAxis dataKey="year" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis orientation="right" width={48} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${sym}${v}${cashFlowUnit}`} />
                <Tooltip cursor={barCursor} wrapperStyle={tooltipWrapper} contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} itemStyle={tooltipItemStyle} formatter={(v: any) => `${sym}${Number(v).toFixed(2)}${cashFlowUnit}`} />
                <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: '10px', fontFamily: 'monospace' }} />
                <Bar dataKey="Operating CF" fill="#0ea5e9" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={650} />
                <Bar dataKey="CapEx" fill="#f59e0b" radius={[4, 4, 0, 0]} isAnimationActive animationDuration={650} />
                <Line type="linear" dataKey="Free Cash Flow" stroke="#10b981" strokeWidth={2.2} dot={{ r: 3.5 }} isAnimationActive />
              </ComposedChart>
            </ResponsiveContainer>
          </AnimateInView>
        </div>

        {/* 4. Capital Structure Donut + Balance Sheet Trajectory */}
        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Balance Sheet &amp; Capital Mix ({latestBalanceYear})
            </div>
            <PeriodToggle value={balancePeriod} onChange={setBalancePeriod} visible={hasQuarterly} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
            <AnimateInView minHeightClass="h-52" className="h-52 touch-pan-y">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={capitalPieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={40}
                    outerRadius={66}
                    paddingAngle={3}
                    isAnimationActive
                    animationDuration={650}
                  >
                    {capitalPieData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>
                  <Tooltip cursor={false} wrapperStyle={tooltipWrapper} contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} itemStyle={tooltipItemStyle} formatter={(v: any) => fmtCompact(Number(v), sym)} />
                  <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: '10px', fontFamily: 'monospace' }} />
                </PieChart>
              </ResponsiveContainer>
            </AnimateInView>
            <AnimateInView minHeightClass="h-52" className="h-52 touch-pan-y">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={balanceBarData} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a1d26' : '#e2e8f0'} vertical={false} />
                  <XAxis dataKey="year" tick={{ fontSize: 9, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis orientation="right" width={42} tick={{ fontSize: 9, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${sym}${v}${balanceUnit}`} />
                  <Tooltip cursor={barCursor} wrapperStyle={tooltipWrapper} contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} itemStyle={tooltipItemStyle} formatter={(v: any) => `${sym}${Number(v).toFixed(2)}${balanceUnit}`} />
                  <Bar dataKey="Cash" fill="#10b981" radius={[3, 3, 0, 0]} isAnimationActive />
                  <Bar dataKey="Debt" fill="#f43f5e" radius={[3, 3, 0, 0]} isAnimationActive />
                </BarChart>
              </ResponsiveContainer>
            </AnimateInView>
          </div>
        </div>
      </div>

      {/* Income Statement Flow (Sankey Diagram) */}
      {sankeyData && activeSankeyYear && (
        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
                Income Statement Sankey ({activeSankeyYear.fiscalYear})
              </div>
              <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">
                {(() => {
                  const revTotal = sankeyData.nodes[0]?.amount || 0;
                  if (hoveredSankeyNode !== null && sankeyData.nodes[hoveredSankeyNode]) {
                    const n = sankeyData.nodes[hoveredSankeyNode];
                    const share = revTotal > 0 ? ((n.amount / revTotal) * 100).toFixed(1) : '0.0';
                    return (
                      <span className="text-sky-600 dark:text-sky-400 font-semibold">
                        {n.name}: {fmtCompact(n.amount, sym)} ({share}% of Revenue)
                      </span>
                    );
                  }
                  if (hoveredSankeyLink !== null && sankeyData.links[hoveredSankeyLink]) {
                    const l = sankeyData.links[hoveredSankeyLink];
                    const src = sankeyData.nodes[l.source]?.name;
                    const tgt = sankeyData.nodes[l.target]?.name;
                    const share = revTotal > 0 ? ((l.value / revTotal) * 100).toFixed(1) : '0.0';
                    return (
                      <span className="text-sky-600 dark:text-sky-400 font-semibold">
                        {src} → {tgt}: {fmtCompact(l.value, sym)} ({share}% of Revenue)
                      </span>
                    );
                  }
                  return 'Hover or tap any node or flow to inspect breakdown';
                })()}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <PeriodToggle
                value={sankeyPeriod}
                onChange={(m) => {
                  setSankeyPeriod(m);
                  setSankeyYear('');
                }}
                visible={hasQuarterly}
              />
              <SegmentedControl
                size="xs"
                scrollable
                value={activeSankeyYear.fiscalYear}
                onChange={setSankeyYear}
                options={sankeySeries.map((y) => ({ id: y.fiscalYear, label: y.fiscalYear }))}
              />
            </div>
          </div>

          <div className="overflow-x-auto no-scrollbar">
            <div className="min-w-[540px] sm:min-w-0">
              <AnimateInView minHeightClass="h-64 sm:h-72" className="h-64 sm:h-72 touch-pan-y">
            <ResponsiveContainer width="100%" height="100%">
              <Sankey
                data={sankeyData}
                nodeWidth={12}
                nodePadding={28}
                margin={{ top: 14, right: 110, bottom: 14, left: 10 }}
                link={(linkProps: any) => {
                  const { sourceX, targetX, sourceY, targetY, sourceControlX, targetControlX, linkWidth, payload, index } = linkProps;
                  const linkColor = payload?.color || '#0ea5e9';
                  const rawLink = sankeyData.links[index];
                  const isConnectedToNode =
                    hoveredSankeyNode !== null &&
                    rawLink &&
                    (rawLink.source === hoveredSankeyNode || rawLink.target === hoveredSankeyNode);
                  const isLinkHovered = hoveredSankeyLink === index;
                  const hasHover = hoveredSankeyNode !== null || hoveredSankeyLink !== null;
                  const opacity = hasHover ? (isLinkHovered || isConnectedToNode ? 0.68 : 0.08) : 0.32;
                  return (
                    <path
                      key={`link-${index}`}
                      d={`M${sourceX},${sourceY} C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`}
                      fill="none"
                      stroke={linkColor}
                      strokeOpacity={opacity}
                      strokeWidth={Math.max(1, linkWidth)}
                      className="transition-all duration-150 cursor-pointer"
                      onMouseEnter={() => setHoveredSankeyLink(index)}
                      onMouseLeave={() => setHoveredSankeyLink(null)}
                    />
                  );
                }}
                node={(nodeProps: any) => {
                  const { x, y, width, height, index, payload } = nodeProps;
                  const nodeColor = payload?.color || '#0ea5e9';
                  const amount = typeof payload?.amount === 'number' ? payload.amount : payload?.value ?? 0;
                  const labelX = x + width + 8;
                  const isConnectedToLink =
                    hoveredSankeyLink !== null &&
                    sankeyData.links[hoveredSankeyLink] &&
                    (sankeyData.links[hoveredSankeyLink].source === index ||
                      sankeyData.links[hoveredSankeyLink].target === index);
                  const isSelfHovered = hoveredSankeyNode === index;
                  const isNeighbor =
                    hoveredSankeyNode !== null &&
                    sankeyData.links.some(
                      (l) =>
                        (l.source === hoveredSankeyNode && l.target === index) ||
                        (l.target === hoveredSankeyNode && l.source === index)
                    );
                  const hasHover = hoveredSankeyNode !== null || hoveredSankeyLink !== null;
                  const nodeOpacity = hasHover ? (isSelfHovered || isNeighbor || isConnectedToLink ? 1 : 0.28) : 1;
                  return (
                    <g
                      key={`node-${index}`}
                      style={{ opacity: nodeOpacity }}
                      className="transition-opacity duration-150 cursor-pointer"
                      onMouseEnter={() => setHoveredSankeyNode(index)}
                      onMouseLeave={() => setHoveredSankeyNode(null)}
                      onClick={() => setHoveredSankeyNode((prev) => (prev === index ? null : index))}
                    >
                      <rect x={x} y={y} width={width} height={Math.max(4, height)} rx={3} fill={nodeColor} />
                      <text
                        x={labelX}
                        y={y + Math.max(4, height) / 2 - 2}
                        textAnchor="start"
                        fill={isDark ? '#e4e4e7' : '#0f172a'}
                        fontSize={10}
                        fontWeight={600}
                        fontFamily="monospace"
                      >
                        {payload?.name}
                      </text>
                      <text
                        x={labelX}
                        y={y + Math.max(4, height) / 2 + 10}
                        textAnchor="start"
                        fill="#94a3b8"
                        fontSize={9}
                        fontFamily="monospace"
                      >
                        {fmtCompact(amount, sym)}
                      </text>
                    </g>
                  );
                }}
              >
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelStyle={tooltipLabelStyle}
                  itemStyle={tooltipItemStyle}
                  formatter={(v: any) => fmtCompact(Number(v), sym)}
                />
              </Sankey>
            </ResponsiveContainer>
              </AnimateInView>
            </div>
          </div>
        </div>
      )}

      {/* 4-Year Financial Statements Table */}
      <div className="rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
        <div className="p-3.5 border-b border-slate-200 dark:border-[#1e222d] bg-slate-50 dark:bg-[#0d0f14] flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">
            Financial Statements
          </div>
          <div className="flex flex-wrap items-center gap-2 max-w-full">
            <PeriodToggle value={stmtPeriod} onChange={setStmtPeriod} visible={hasQuarterly} size="sm" />
            <SegmentedControl
              scrollable
              value={stmtTab}
              onChange={setStmtTab}
              options={[
                { id: 'income', label: 'Income' },
                { id: 'balance', label: 'Balance Sheet' },
                { id: 'cashflow', label: 'Cash Flow' },
                { id: 'ratios', label: 'Margins & Ratios' }
              ]}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs font-mono">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[10px] uppercase border-b border-slate-200 dark:border-[#1e222d]">
                <th className="py-2.5 px-4">Metric</th>
                {stmtSeries.map((y) => (
                  <th key={y.fiscalYear} className="py-2.5 px-4 text-right whitespace-nowrap">
                    {y.fiscalYear}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a1d26]">
              {statementRows[stmtTab].map((row) => (
                <tr key={row.label} className="hover:bg-slate-50 dark:hover:bg-[#141720] transition">
                  <td className={`py-2.5 px-4 ${row.bold ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-zinc-400'}`}>
                    {row.label}
                  </td>
                  {stmtSeries.map((y) => (
                    <td key={y.fiscalYear} className={`py-2.5 px-4 text-right whitespace-nowrap ${row.bold ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-zinc-300'}`}>
                      {row.get(y)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
