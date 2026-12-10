import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';
import { TrendingUp, Settings, User, Target, SlidersHorizontal } from 'lucide-react';
import { PortfolioSummary } from '../types';
import { useTheme } from '../context/ThemeContext';
import { useIsMobile } from '../hooks/useIsMobile';
import { LiquidGlassLayer } from './LiquidGlass';
import { SegmentedControl } from './SegmentedControl';
import { GlassPopover } from './GlassOverlay';
import { hapticSelection, hapticTap } from '../utils/haptics';

interface SimulatorViewProps {
  summary: PortfolioSummary;
}

interface FireSavedSettings {
  currentAge?: number;
  initialCapital?: number;
  monthlyDeposit?: number;
  divYield?: number;
  equitiesYield?: number;
  bondsYield?: number;
  cashYield?: number;
  drip?: boolean;
  equitiesPct?: number;
  bondsPct?: number;
  cashPct?: number;
  withdrawalRate?: number;
  annualSpending?: number;
}

function loadFireSettings(): FireSavedSettings {
  try {
    const raw = localStorage.getItem('p212_fire_settings');
    return raw ? (JSON.parse(raw) as FireSavedSettings) : {};
  } catch {
    return {};
  }
}

const DraftNumberInput: React.FC<{
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  allowDecimal?: boolean;
  title?: string;
  className?: string;
}> = ({ value, onChange, min = 0, max = Infinity, allowDecimal = false, title, className }) => {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(String(value));
  }, [value, focused]);

  return (
    <input
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      value={draft}
      title={title}
      onFocus={() => setFocused(true)}
      onChange={(e) => {
        let raw = e.target.value.replace(allowDecimal ? /[^0-9.]/g : /\D/g, '');
        if (allowDecimal) {
          const parts = raw.split('.');
          if (parts.length > 2) raw = `${parts[0]}.${parts.slice(1).join('')}`;
        }
        // Strip leading zeros like "04" -> "4" while preserving "0" or "0."
        if (/^0\d/.test(raw)) raw = raw.replace(/^0+/, '') || '0';
        setDraft(raw);
        if (raw !== '' && raw !== '.') {
          const n = Number(raw);
          if (!isNaN(n)) onChange(Math.min(max, Math.max(min, n)));
        }
      }}
      onBlur={() => {
        setFocused(false);
        const n = Number(draft);
        const clamped = draft === '' || draft === '.' || isNaN(n) ? value : Math.min(max, Math.max(min, n));
        onChange(clamped);
        setDraft(String(clamped));
      }}
      className={className}
    />
  );
};

export const SimulatorView: React.FC<SimulatorViewProps> = ({ summary }) => {
  const isMobile = useIsMobile();
  const [saved] = useState<FireSavedSettings>(() => loadFireSettings());
  const [currentAge, setCurrentAge] = useState<number>(() => {
    const age = saved.currentAge ?? Number(localStorage.getItem('p212_fire_age'));
    return !isNaN(age) && age >= 15 && age <= 90 ? age : 25;
  });
  const [ageInput, setAgeInput] = useState<string>(() => {
    const age = saved.currentAge ?? Number(localStorage.getItem('p212_fire_age'));
    return String(!isNaN(age) && age >= 15 && age <= 90 ? age : 25);
  });
  const [initialCapital, setInitialCapital] = useState<number>(
    typeof saved.initialCapital === 'number' ? saved.initialCapital : Math.round(summary.totalValue || 0)
  );
  const [monthlyDeposit, setMonthlyDeposit] = useState<number>(
    typeof saved.monthlyDeposit === 'number' ? saved.monthlyDeposit : 1000
  );
  const [divYield, setDivYield] = useState<number>(
    typeof saved.divYield === 'number' ? saved.divYield : summary.portfolioDividendYield || 1.5
  );
  const [equitiesYield, setEquitiesYield] = useState<number>(
    typeof saved.equitiesYield === 'number' ? saved.equitiesYield : 8.5
  );
  const [bondsYield, setBondsYield] = useState<number>(
    typeof saved.bondsYield === 'number' ? saved.bondsYield : 4.0
  );
  const [cashYield, setCashYield] = useState<number>(
    typeof saved.cashYield === 'number' ? saved.cashYield : 2.0
  );
  const [drip, setDrip] = useState<boolean>(typeof saved.drip === 'boolean' ? saved.drip : true);
  const [equitiesPct, setEquitiesPct] = useState<number>(typeof saved.equitiesPct === 'number' ? saved.equitiesPct : 80);
  const [bondsPct, setBondsPct] = useState<number>(typeof saved.bondsPct === 'number' ? saved.bondsPct : 15);
  const [cashPct, setCashPct] = useState<number>(typeof saved.cashPct === 'number' ? saved.cashPct : 5);
  const [withdrawalRate, setWithdrawalRate] = useState<number>(typeof saved.withdrawalRate === 'number' ? saved.withdrawalRate : 4);
  const [annualSpending, setAnnualSpending] = useState<number>(typeof saved.annualSpending === 'number' ? saved.annualSpending : 30000);
  const [viewMode, setViewMode] = useState<'CHART' | 'TABLE'>('CHART');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [showPrincipal, setShowPrincipal] = useState(true);
  const [showLumpSum, setShowLumpSum] = useState(true);
  const [showFireTarget, setShowFireTarget] = useState(true);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  useEffect(() => {
    if (!settingsOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [settingsOpen]);

  useEffect(() => {
    localStorage.setItem(
      'p212_fire_settings',
      JSON.stringify({
        currentAge,
        initialCapital,
        monthlyDeposit,
        divYield,
        equitiesYield,
        bondsYield,
        cashYield,
        drip,
        equitiesPct,
        bondsPct,
        cashPct,
        withdrawalRate,
        annualSpending
      })
    );
  }, [currentAge, initialCapital, monthlyDeposit, divYield, equitiesYield, bondsYield, cashYield, drip, equitiesPct, bondsPct, cashPct, withdrawalRate, annualSpending]);

  const curr = summary.currency === 'EUR' ? '€' : summary.currency === 'USD' ? '$' : summary.currency === 'GBP' ? '£' : `${summary.currency} `;
  const fmt = (n: number) => `${curr}${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

  const sliderTrackStyle = (val: number, min: number, max: number): React.CSSProperties => {
    const pct = max > min ? Math.min(100, Math.max(0, ((val - min) / (max - min)) * 100)) : 0;
    const emptyColor = isDark ? '#1a1e28' : '#e2e8f0';
    return {
      background: `linear-gradient(to right, #0ea5e9 0%, #0ea5e9 ${pct}%, ${emptyColor} ${pct}%, ${emptyColor} 100%)`
    };
  };

  const maxYears = Math.max(1, 100 - currentAge);
  const fireTarget = annualSpending > 0 ? Math.round(annualSpending / (withdrawalRate / 100)) : 0;
  const totalAllocPct = equitiesPct + bondsPct + cashPct;
  const normEq = totalAllocPct > 0 ? equitiesPct / totalAllocPct : 1;
  const normBonds = totalAllocPct > 0 ? bondsPct / totalAllocPct : 0;
  const normCash = totalAllocPct > 0 ? cashPct / totalAllocPct : 0;
  const blendedAnnualRate = Number(
    (
      normEq * (equitiesYield + (drip ? divYield : 0)) +
      normBonds * bondsYield +
      normCash * cashYield
    ).toFixed(2)
  );

  const { projection, fireReachedPoint, effectiveYears } = useMemo(() => {
    const points: Array<{
      year: string;
      ageLabel: string;
      age: number;
      totalValue: number;
      principal: number;
      lumpSum: number;
      growth: number;
      equitiesVal: number;
      bondsVal: number;
      cashVal: number;
    }> = [];
    let balance = initialCapital;
    let principal = initialCapital;
    const annualRate = blendedAnnualRate / 100;
    const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;

    points.push({
      year: 'Yr 0',
      ageLabel: `Age ${currentAge}`,
      age: currentAge,
      totalValue: Math.round(balance),
      principal: Math.round(principal),
      lumpSum: Math.round(initialCapital),
      growth: 0,
      equitiesVal: Math.round(balance * normEq),
      bondsVal: Math.round(balance * normBonds),
      cashVal: Math.round(balance * normCash)
    });
    for (let y = 1; y <= maxYears; y++) {
      for (let m = 0; m < 12; m++) {
        balance = (balance + monthlyDeposit) * (1 + monthlyRate);
        principal += monthlyDeposit;
      }
      const ageAtY = currentAge + y;
      points.push({
        year: `Yr ${y}`,
        ageLabel: `Age ${ageAtY}`,
        age: ageAtY,
        totalValue: Math.round(balance),
        principal: Math.round(principal),
        lumpSum: Math.round(initialCapital),
        growth: Math.round(balance - principal),
        equitiesVal: Math.round(balance * normEq),
        bondsVal: Math.round(balance * normBonds),
        cashVal: Math.round(balance * normCash)
      });
    }
    const reachedIdx = fireTarget > 0 ? points.findIndex((pt) => pt.totalValue >= fireTarget) : -1;
    const reachedPt = reachedIdx !== -1 ? points[reachedIdx] : undefined;
    const autoYears = reachedIdx !== -1 ? Math.max(1, reachedIdx) : maxYears;
    return {
      projection: points.slice(0, autoYears + 1),
      fireReachedPoint: reachedPt,
      effectiveYears: autoYears
    };
  }, [currentAge, initialCapital, monthlyDeposit, blendedAnnualRate, maxYears, fireTarget, normEq, normBonds, normCash]);

  const finalPoint = projection[projection.length - 1];
  const [planSheetOpen, setPlanSheetOpen] = useState(false);
  const [scrubPt, setScrubPt] = useState<{ ageLabel: string; year: number; totalValue: number; growth: number } | null>(null);
  const lastScrubYearRef = useRef<number | null>(null);

  const handleSimScrub = (state: { activePayload?: Array<{ payload?: { ageLabel: string; year: number; totalValue: number; growth: number } }> } | null) => {
    const pt = state?.activePayload?.[0]?.payload;
    if (!pt || typeof pt.year !== 'number') return;
    if (lastScrubYearRef.current !== pt.year) {
      lastScrubYearRef.current = pt.year;
      if (isMobile) hapticSelection();
    }
    setScrubPt(pt);
  };

  const clearSimScrub = () => {
    if (lastScrubYearRef.current !== null || scrubPt !== null) {
      lastScrubYearRef.current = null;
      setScrubPt(null);
    }
  };

  const safeWithdrawalYearly = Math.round(finalPoint.totalValue * (withdrawalRate / 100));

  return (
    <div className="space-y-4">
      {/* Mobile-Only iOS Large Title + Floating Liquid Glass Adjust Plan Pill */}
      <div className="md:hidden px-1 pt-1 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
            FIRE Simulator
          </h1>
          <p className="text-xs font-mono text-slate-500 dark:text-zinc-400 mt-0.5 truncate">
            {fireReachedPoint ? `FIRE @ Age ${fireReachedPoint.age}` : `Age ${currentAge + effectiveYears}`} &bull; {blendedAnnualRate}% avg
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            hapticTap();
            setPlanSheetOpen(true);
          }}
          className="relative px-3.5 py-2 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 shadow-[0_8px_22px_-6px_rgba(0,0,0,0.28)] cursor-pointer active:scale-[0.95] transition-transform overflow-hidden shrink-0"
        >
          <LiquidGlassLayer variant="dock" className="rounded-full" />
          <SlidersHorizontal className="relative z-10 w-3.5 h-3.5" />
          <span className="relative z-10">Adjust Plan</span>
        </button>
      </div>

      {/* Mobile-Only Horizontal Half-Card Peek KPI Strip */}
      <div className="md:hidden apple-scroll-peek -mx-3 px-3 flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
        <div className="w-[46vw] min-w-[160px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
          <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
            Projected (Age {currentAge + effectiveYears})
          </div>
          <div className="text-base font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums privacy-mask">
            {fmt(finalPoint.totalValue)}
          </div>
        </div>
        <div className="w-[46vw] min-w-[160px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
          <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
            Safe Income ({withdrawalRate.toFixed(1)}%)
          </div>
          <div className="text-base font-bold font-mono text-slate-900 dark:text-white mt-1 tabular-nums privacy-mask">
            {fmt(Math.round(safeWithdrawalYearly / 12))}/mo
          </div>
        </div>
        <div className="w-[46vw] min-w-[160px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
          <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Compound Growth</div>
          <div className="text-base font-bold font-mono text-sky-600 dark:text-sky-400 mt-1 tabular-nums privacy-mask">
            +{fmt(finalPoint.growth)}
          </div>
        </div>
        {annualSpending > 0 && (
          <div className="w-[46vw] min-w-[160px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
            <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">FIRE Target</div>
            <div className="text-base font-bold font-mono text-purple-600 dark:text-purple-400 mt-1 tabular-nums privacy-mask">
              {fmt(fireTarget)}
            </div>
          </div>
        )}
      </div>

      {/* Mobile-Only Portaled Liquid Glass Plan Editor Sheet */}
      <GlassPopover
        open={planSheetOpen}
        onClose={() => setPlanSheetOpen(false)}
        title="Adjust FIRE Plan"
        contentClassName="space-y-4 max-h-[65dvh] overflow-y-auto text-xs"
      >
        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label className="text-[0.6875rem] text-slate-500 dark:text-zinc-400">Current Age</label>
            <input
              type="text"
              inputMode="numeric"
              value={ageInput}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
                setAgeInput(digits);
                const n = Number(digits);
                if (digits !== '' && n >= 15 && n <= 90) {
                  setCurrentAge(n);
                  localStorage.setItem('p212_fire_age', String(n));
                }
              }}
              className="w-full rounded-xl px-3 py-2 text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[0.6875rem] text-slate-500 dark:text-zinc-400">Initial Capital</label>
            <DraftNumberInput
              value={initialCapital}
              min={0}
              onChange={setInitialCapital}
              className="w-full rounded-xl px-3 py-2 text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-600 dark:text-zinc-300">Monthly Deposit</span>
            <span className="font-mono font-semibold text-slate-900 dark:text-white privacy-mask">{fmt(monthlyDeposit)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={5000}
            step={50}
            value={monthlyDeposit}
            onChange={(e) => setMonthlyDeposit(Number(e.target.value))}
            style={sliderTrackStyle(monthlyDeposit, 0, 5000)}
            className="w-full accent-sky-500 h-2 rounded-lg cursor-pointer appearance-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label className="text-[0.6875rem] text-slate-500 dark:text-zinc-400">Annual Spending</label>
            <DraftNumberInput
              value={annualSpending}
              min={0}
              onChange={setAnnualSpending}
              className="w-full rounded-xl px-3 py-2 text-xs font-mono border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/5 text-slate-900 dark:text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[0.6875rem] text-slate-500 dark:text-zinc-400">Withdrawal Rate ({withdrawalRate}%)</label>
            <input
              type="range"
              min={1}
              max={10}
              step={0.25}
              value={withdrawalRate}
              onChange={(e) => setWithdrawalRate(Number(e.target.value))}
              style={sliderTrackStyle(withdrawalRate, 1, 10)}
              className="w-full accent-sky-500 h-2 mt-2.5 rounded-lg cursor-pointer appearance-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-white/10">
          <span className="font-medium text-slate-700 dark:text-zinc-200">Reinvest Dividends (DRIP)</span>
          <button
            type="button"
            onClick={() => {
              hapticTap();
              setDrip(!drip);
            }}
            className={`h-6 w-11 rounded-full transition-colors p-0.5 cursor-pointer ${drip ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-[#242838]'}`}
          >
            <div className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${drip ? 'translate-x-5' : 'translate-x-0'}`} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setPlanSheetOpen(false)}
          className="w-full py-2.5 rounded-xl bg-sky-500 text-white font-semibold text-sm active:scale-[0.98] transition cursor-pointer"
        >
          Done
        </button>
      </GlassPopover>

      {/* Desktop 3-Column Parameter Cards (Unchanged) */}
      <div className="hidden md:grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Card 1: Today */}
          <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-4">
            <div className="flex items-center space-x-2">
              <User className="w-4 h-4 text-sky-500" />
              <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
                Today
              </h2>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-zinc-400">Current Age (15&ndash;90)</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">{currentAge} yrs</span>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  value={ageInput}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
                    setAgeInput(digits);
                    const n = Number(digits);
                    if (digits !== '' && n >= 15 && n <= 90) {
                      setCurrentAge(n);
                      localStorage.setItem('p212_fire_age', String(n));
                    }
                  }}
                  onBlur={() => {
                    const n = Number(ageInput);
                    const clamped = ageInput === '' || isNaN(n) ? currentAge : Math.min(90, Math.max(15, n));
                    setCurrentAge(clamped);
                    setAgeInput(String(clamped));
                    localStorage.setItem('p212_fire_age', String(clamped));
                  }}
                  className="w-full rounded-lg px-3 py-2 text-xs font-mono border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-zinc-400">Initial Capital</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white privacy-mask">{fmt(initialCapital)}</span>
                </div>
                <DraftNumberInput
                  value={initialCapital}
                  min={0}
                  onChange={setInitialCapital}
                  className="w-full rounded-lg px-3 py-2 text-xs font-mono border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-zinc-400">Monthly Deposit</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white privacy-mask">{fmt(monthlyDeposit)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={5000}
                  step={50}
                  value={monthlyDeposit}
                  onChange={(e) => setMonthlyDeposit(Number(e.target.value))}
                  style={sliderTrackStyle(monthlyDeposit, 0, 5000)}
                  className="w-full accent-sky-500 h-2 rounded-lg cursor-pointer appearance-none"
                />
              </div>
            </div>
          </div>

          {/* Card 2: Your Plan */}
          <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-4">
            <div className="flex items-center space-x-2">
              <TrendingUp className="w-4 h-4 text-sky-500" />
              <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
                Your Plan
              </h2>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-zinc-400">Dividend Yield</span>
                  <div className="inline-flex items-center space-x-0.5 font-mono font-semibold text-emerald-500">
                    <DraftNumberInput
                      value={divYield}
                      min={0}
                      max={8}
                      allowDecimal
                      onChange={setDivYield}
                      title="Click to edit Dividend Yield %"
                      className="w-12 text-right bg-transparent hover:bg-slate-100 dark:hover:bg-[#1a1e28] focus:bg-white dark:focus:bg-[#141720] rounded px-1 py-0.5 text-xs font-mono font-semibold text-emerald-500 focus:outline-none focus:ring-1 focus:ring-sky-500 cursor-text transition"
                    />
                    <span>%</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={8}
                  step={0.25}
                  value={divYield}
                  onChange={(e) => setDivYield(Number(e.target.value))}
                  style={sliderTrackStyle(divYield, 0, 8)}
                  className="w-full accent-sky-500 h-2 rounded-lg cursor-pointer appearance-none"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-[#1e222d]">
                <span className="font-medium text-slate-700 dark:text-zinc-300">Reinvest Dividends (DRIP)</span>
                <button
                  type="button"
                  onClick={() => setDrip(!drip)}
                  className={`h-6 w-11 rounded-full transition-colors p-0.5 cursor-pointer ${drip ? 'bg-sky-500' : 'bg-slate-300 dark:bg-[#242838]'}`}
                >
                  <div className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${drip ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-[#1e222d] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Portfolio Mix & Return
                  </span>
                  <span className={`text-[0.625rem] font-mono font-semibold ${totalAllocPct === 100 ? 'text-emerald-500' : 'text-amber-500'}`}>
                    {totalAllocPct}% &bull; {blendedAnnualRate}% avg
                  </span>
                </div>

                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-[#1a1e28] overflow-hidden flex">
                  <div className="h-full bg-sky-500 transition-all" style={{ width: `${normEq * 100}%` }} />
                  <div className="h-full bg-indigo-500 transition-all" style={{ width: `${normBonds * 100}%` }} />
                  <div className="h-full bg-amber-500 transition-all" style={{ width: `${normCash * 100}%` }} />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {([
                    { label: 'ETFs/Stocks', dot: 'bg-sky-500', value: equitiesPct, set: setEquitiesPct, yieldVal: equitiesYield, setYield: setEquitiesYield },
                    { label: 'Bonds', dot: 'bg-indigo-500', value: bondsPct, set: setBondsPct, yieldVal: bondsYield, setYield: setBondsYield },
                    { label: 'Cash', dot: 'bg-amber-500', value: cashPct, set: setCashPct, yieldVal: cashYield, setYield: setCashYield }
                  ]).map((item) => (
                    <div key={item.label} className="space-y-1.5">
                      <label className="flex items-center space-x-1 text-[0.625rem] text-slate-500 dark:text-zinc-400">
                        <span className={`w-1.5 h-1.5 rounded-full ${item.dot}`} />
                        <span className="truncate">{item.label}</span>
                      </label>
                      <div className="relative">
                        <DraftNumberInput
                          value={item.value}
                          min={0}
                          max={100}
                          onChange={item.set}
                          title={`${item.label} Allocation %`}
                          className="w-full rounded-lg pl-2 pr-5 py-1.5 text-xs font-mono border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[0.625rem] font-mono text-slate-400">%</span>
                      </div>
                      <div className="relative">
                        <DraftNumberInput
                          value={item.yieldVal}
                          min={0}
                          max={25}
                          allowDecimal
                          onChange={item.setYield}
                          title={`${item.label} Expected Return %`}
                          className="w-full rounded-lg pl-2 pr-9 py-1 text-[0.6875rem] font-mono border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#0d0f14] text-sky-600 dark:text-sky-400 focus:outline-none focus:border-sky-500"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[0.625rem] font-mono text-slate-400">% ret</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Card 3: Retirement */}
          <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Target className="w-4 h-4 text-emerald-500" />
                <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
                  Retirement
                </h2>
              </div>
              {annualSpending > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[0.625rem] font-mono font-semibold ${fireReachedPoint
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                    }`}
                >
                  {fireReachedPoint ? `FIRE @ Age ${fireReachedPoint.age}` : 'RIP (Age 100+)'}
                </span>
              )}
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-zinc-400">Withdrawal Rate</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">{withdrawalRate.toFixed(2).replace(/\.00$/, '')}%</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={0.25}
                  value={withdrawalRate}
                  onChange={(e) => setWithdrawalRate(Number(e.target.value))}
                  style={sliderTrackStyle(withdrawalRate, 1, 10)}
                  className="w-full accent-sky-500 h-2 rounded-lg cursor-pointer appearance-none"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-zinc-400">Annual Spending</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white privacy-mask">{fmt(annualSpending)} / yr</span>
                </div>
                <DraftNumberInput
                  value={annualSpending}
                  min={0}
                  onChange={setAnnualSpending}
                  className="w-full rounded-lg px-3 py-2 text-xs font-mono border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-[#1e222d] space-y-2">
                {annualSpending > 0 ? (() => {
                  const safeWithdrawal = Math.round(finalPoint.totalValue * (withdrawalRate / 100));
                  const diff = safeWithdrawal - annualSpending;
                  return (
                    <>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500 dark:text-zinc-400">FIRE Target</span>
                        <span className="font-mono font-semibold text-purple-600 dark:text-purple-400 privacy-mask">
                          {fmt(fireTarget)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500 dark:text-zinc-400">Safe Withdrawal ({withdrawalRate.toFixed(2).replace(/\.00$/, '')}%)</span>
                        <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 privacy-mask">
                          {fmt(safeWithdrawal)} / yr
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500 dark:text-zinc-400">{diff >= 0 ? 'Annual Surplus' : 'Annual Shortfall'}</span>
                        <span className={`font-mono font-semibold privacy-mask ${diff >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500'}`}>
                          {diff >= 0 ? '+' : '-'}{fmt(Math.abs(diff))} / yr
                        </span>
                      </div>
                    </>
                  );
                })() : (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 dark:text-zinc-400">Safe Withdrawal ({withdrawalRate.toFixed(2).replace(/\.00$/, '')}%)</span>
                    <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 privacy-mask">
                      {fmt(Math.round(finalPoint.totalValue * (withdrawalRate / 100)))} / yr
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
      </div>

      {/* Chart & Outcome */}
      <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-4">
          <div className="hidden md:grid grid-cols-3 gap-3">
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">
                Projected Value (Age {currentAge + effectiveYears})
              </div>
              <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1 privacy-mask">
                {fmt(finalPoint.totalValue)}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Total Principal</div>
              <div className="text-lg font-bold font-mono text-cyan-600 dark:text-cyan-400 mt-1 privacy-mask">
                {fmt(finalPoint.principal)}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28]">
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Compound Interest</div>
              <div className="text-lg font-bold font-mono text-sky-600 dark:text-sky-400 mt-1 privacy-mask">
                +{fmt(finalPoint.growth)}
              </div>
            </div>
          </div>

          <div className="hidden md:grid grid-cols-3 gap-3 text-xs font-mono">
            <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] flex items-center justify-between">
              <span className="text-slate-500 dark:text-zinc-400">ETFs/Stocks ({Math.round(normEq * 100)}%)</span>
              <span className="font-semibold text-sky-600 dark:text-sky-400 privacy-mask">{fmt(finalPoint.equitiesVal)}</span>
            </div>
            <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] flex items-center justify-between">
              <span className="text-slate-500 dark:text-zinc-400">Bonds ({Math.round(normBonds * 100)}%)</span>
              <span className="font-semibold text-indigo-600 dark:text-indigo-400 privacy-mask">{fmt(finalPoint.bondsVal)}</span>
            </div>
            <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] flex items-center justify-between">
              <span className="text-slate-500 dark:text-zinc-400">Cash ({Math.round(normCash * 100)}%)</span>
              <span className="font-semibold text-amber-600 dark:text-amber-400 privacy-mask">{fmt(finalPoint.cashVal)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <SegmentedControl
              value={viewMode}
              onChange={setViewMode}
              options={[
                { id: 'CHART', label: 'Line Chart' },
                { id: 'TABLE', label: 'Yearly Table' }
              ]}
            />

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setSettingsOpen((p) => !p)}
                title="Chart Settings"
                className={`h-8 w-8 flex items-center justify-center rounded-lg border transition active:scale-[0.98] cursor-pointer ${settingsOpen
                  ? 'bg-sky-50 dark:bg-[#161c2c] text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800/50'
                  : 'bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border-slate-200 dark:border-[#242838] text-slate-600 dark:text-zinc-300'
                  }`}
              >
                <Settings className="w-4 h-4" />
              </button>

              <GlassPopover
                open={settingsOpen}
                onClose={() => setSettingsOpen(false)}
                title="Simulator Settings"
                widthClass="w-56"
                contentClassName="space-y-3"
              >
                  <div className="text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Chart Display
                  </div>
                  {[
                    { label: 'Contributions Series', value: showPrincipal, toggle: () => setShowPrincipal((p) => !p) },
                    { label: 'Lump Sum Line', value: showLumpSum, toggle: () => setShowLumpSum((p) => !p) },
                    { label: 'FIRE Target Line', value: showFireTarget, toggle: () => setShowFireTarget((p) => !p) },
                    { label: 'Grid Lines', value: showGrid, toggle: () => setShowGrid((p) => !p) }
                  ].map((item) => (
                    <div key={item.label} className="flex items-center justify-between text-xs">
                      <span className="text-slate-700 dark:text-zinc-300">{item.label}</span>
                      <button
                        type="button"
                        onClick={item.toggle}
                        className={`h-5 w-9 rounded-full transition-colors p-0.5 cursor-pointer ${item.value ? 'bg-sky-500' : 'bg-slate-300 dark:bg-[#242838]'
                          }`}
                      >
                        <div
                          className={`h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${item.value ? 'translate-x-4' : 'translate-x-0'
                            }`}
                        />
                      </button>
                    </div>
                  ))}
              </GlassPopover>
            </div>
          </div>

          {viewMode === 'CHART' ? (
            <div className="space-y-2">
              {/* Mobile-Only Live Scrub Readout */}
              <div className="md:hidden flex items-center justify-between gap-2 min-h-[1.5rem] px-0.5 font-mono">
                {scrubPt ? (
                  <>
                    <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums privacy-mask">
                      {fmt(scrubPt.totalValue)}
                    </span>
                    <span className="text-[0.6875rem] font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                      {scrubPt.ageLabel} &bull; {scrubPt.year}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[0.6875rem] text-slate-400 dark:text-zinc-500">Drag curve to inspect year</span>
                    <span className="text-[0.6875rem] text-slate-500 dark:text-zinc-400 tabular-nums privacy-mask">
                      {fmt(monthlyDeposit)}/mo
                    </span>
                  </>
                )}
              </div>
              <div
                className="h-52 sm:h-72 touch-pan-y"
                onTouchEnd={clearSimScrub}
                onTouchCancel={clearSimScrub}
                onMouseLeave={clearSimScrub}
              >
                <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={projection}
                  margin={{ top: 10, right: 0, left: 0, bottom: 0 }}
                  onMouseMove={handleSimScrub as any}
                  onMouseLeave={clearSimScrub}
                >
                  {showGrid && <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a1d26' : '#e2e8f0'} vertical={false} />}
                  <XAxis dataKey="ageLabel" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis orientation="right" width={46} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${curr}${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`} />
                  <Tooltip
                    position={isMobile ? { y: 4 } : undefined}
                    wrapperStyle={{ pointerEvents: 'none', zIndex: 10 }}
                    cursor={{ stroke: isDark ? '#334155' : '#cbd5e1', strokeWidth: 1, strokeDasharray: '3 3' }}
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const pt = payload[0].payload;
                      return (
                        <div className="relative p-2.5 rounded-2xl text-xs font-mono shadow-[0_14px_34px_-8px_rgba(0,0,0,0.5)] text-slate-900 dark:text-zinc-100 overflow-hidden">
                          <LiquidGlassLayer variant="tooltip" className="rounded-2xl" />
                          <div className="relative z-10 space-y-1">
                          <div className="text-[0.625rem] font-semibold text-slate-600 dark:text-zinc-300 border-b border-slate-200/80 dark:border-zinc-800 pb-1">
                            {pt.ageLabel} &bull; {pt.year}
                          </div>
                          {payload.map((entry: any) => (
                            <div key={entry.dataKey} className="flex items-center justify-between space-x-4 text-[0.6875rem]">
                              <span className="flex items-center space-x-1.5 text-slate-500 dark:text-zinc-400">
                                <span className="w-2 h-2 rounded-xs inline-block" style={{ backgroundColor: entry.color }} />
                                <span>{entry.name}:</span>
                              </span>
                              <span className="font-semibold text-slate-900 dark:text-white privacy-mask">
                                {fmt(Number(entry.value ?? 0))}
                              </span>
                            </div>
                          ))}
                          <div className="flex items-center justify-between space-x-4 text-[0.6875rem] pt-1 border-t border-slate-200/80 dark:border-zinc-800">
                            <span className="flex items-center space-x-1.5 text-slate-500 dark:text-zinc-400">
                              <span className="w-2 h-2 rounded-xs inline-block bg-sky-500" />
                              <span>Growth:</span>
                            </span>
                            <span className="font-semibold text-sky-600 dark:text-sky-400 privacy-mask">
                              +{fmt(Number(pt.growth ?? 0))}
                            </span>
                          </div>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Area type="linear" dataKey="totalValue" name="Total Portfolio" stroke="#10b981" fill="#10b981" fillOpacity={0.25} isAnimationActive animationDuration={750} animationEasing="ease-out" />
                  {showPrincipal && (
                    <Area type="linear" dataKey="principal" name="Contributions" stroke="#22d3ee" fill="#22d3ee" fillOpacity={0.15} isAnimationActive animationDuration={750} animationEasing="ease-out" />
                  )}
                  {showLumpSum && (
                    <Area type="linear" dataKey="lumpSum" name="Lump Sum" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.08} strokeDasharray="4 4" isAnimationActive animationDuration={750} animationEasing="ease-out" />
                  )}
                  {showFireTarget && annualSpending > 0 && (
                    <ReferenceLine
                      y={Math.round(annualSpending / (withdrawalRate / 100))}
                      stroke="#a855f7"
                      strokeDasharray="5 5"
                      label={{
                        value: `FIRE Target: ${fmt(Math.round(annualSpending / (withdrawalRate / 100)))}`,
                        position: 'insideTopLeft',
                        fill: '#a855f7',
                        fontSize: 10,
                        fontFamily: 'monospace'
                      }}
                    />
                  )}
                </AreaChart>
              </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 pt-1 text-[0.6875rem] font-mono text-slate-600 dark:text-zinc-400">
                {showLumpSum && (
                  <div className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs inline-block bg-amber-500" />
                    <span>Initial: <span className="font-semibold text-slate-800 dark:text-zinc-200 privacy-mask">{fmt(initialCapital)}</span></span>
                  </div>
                )}
                {showPrincipal && (
                  <div className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs inline-block bg-cyan-400" />
                    <span>Contributions: <span className="font-semibold text-slate-800 dark:text-zinc-200 privacy-mask">{fmt(monthlyDeposit)}/mo</span></span>
                  </div>
                )}
                <div className="flex items-center space-x-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs inline-block bg-sky-500" />
                  <span>Growth: <span className="font-semibold text-slate-800 dark:text-zinc-200">{blendedAnnualRate}%</span></span>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-72 overflow-auto rounded-lg border border-slate-200 dark:border-[#1e222d]">
              {/* Mobile Card List */}
              <div className="sm:hidden divide-y divide-slate-100 dark:divide-[#1a1d26] font-mono">
                {projection.map((pt) => (
                  <div key={pt.year} className="p-3 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        Age {pt.age} <span className="text-slate-400 font-normal">({pt.year})</span>
                      </div>
                      <div className="text-[0.625rem] text-slate-500 dark:text-zinc-400 truncate mt-0.5 privacy-mask">
                        Contrib: {fmt(pt.principal)} &bull; Growth: +{fmt(pt.growth)}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-bold text-emerald-600 dark:text-emerald-400 privacy-mask">
                        {fmt(pt.totalValue)}
                      </div>
                      <div className="text-[0.625rem] text-slate-400 privacy-mask">
                        Eq {fmt(pt.equitiesVal)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <table className="hidden sm:table w-full text-left border-collapse text-xs font-mono">
                <thead className="sticky top-0 bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[0.625rem] uppercase border-b border-slate-200 dark:border-[#1e222d]">
                  <tr>
                    <th className="py-2 px-3">Year</th>
                    <th className="py-2 px-3">Age</th>
                    <th className="py-2 px-3 text-right">Total Portfolio</th>
                    <th className="py-2 px-3 text-right">Contributions</th>
                    <th className="py-2 px-3 text-right">Lump Sum</th>
                    <th className="py-2 px-3 text-right">Growth</th>
                    <th className="py-2 px-3 text-right">ETFs/Stocks</th>
                    <th className="py-2 px-3 text-right">Bonds</th>
                    <th className="py-2 px-3 text-right">Cash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1a1d26]">
                  {projection.map((pt) => (
                    <tr key={pt.year} className="hover:bg-slate-50 dark:hover:bg-[#141720]">
                      <td className="py-2 px-3 text-slate-500 dark:text-zinc-400">{pt.year}</td>
                      <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">{pt.age}</td>
                      <td className="py-2 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400 privacy-mask">
                        {fmt(pt.totalValue)}
                      </td>
                      <td className="py-2 px-3 text-right text-cyan-600 dark:text-cyan-400 privacy-mask">
                        {fmt(pt.principal)}
                      </td>
                      <td className="py-2 px-3 text-right text-amber-600 dark:text-amber-400 privacy-mask">
                        {fmt(pt.lumpSum)}
                      </td>
                      <td className="py-2 px-3 text-right text-sky-600 dark:text-sky-400 privacy-mask">
                        +{fmt(pt.growth)}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-700 dark:text-zinc-300 privacy-mask">
                        {fmt(pt.equitiesVal)}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-700 dark:text-zinc-300 privacy-mask">
                        {fmt(pt.bondsVal)}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-700 dark:text-zinc-300 privacy-mask">
                        {fmt(pt.cashVal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>
    </div>
  );
};
