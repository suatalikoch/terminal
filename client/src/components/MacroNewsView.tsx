import React, { useEffect, useState, useMemo } from 'react';
import { Landmark, Globe, ExternalLink, RefreshCw, TrendingUp, TrendingDown, Minus, Gauge, Activity } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, Tooltip as RechartsTooltip, XAxis, YAxis } from 'recharts';
import { MacroCategory, NewsArticle, FearGreedResponse } from '../types';
import { ApiService } from '../services/api';
import { SegmentedControl } from './SegmentedControl';
import { TableSearchFilterBar } from './TableSearchFilterBar';
import { MobileSkeleton } from './AppleMotion';
import { GlassTooltipCard } from './LiquidGlass';

type MacroFilter = 'ALL' | MacroCategory;

const CATEGORY_LABELS: Record<MacroCategory, string> = {
  CENTRAL_BANKS: 'Central Banks & Rates',
  ECONOMICS: 'Economics & Inflation',
  POLITICS: 'Politics & Policy',
  MARKETS: 'Global Markets'
};

function getFgColor(score: number): string {
  if (score <= 24) return '#f43f5e';
  if (score <= 44) return '#f97316';
  if (score <= 55) return '#eab308';
  if (score <= 74) return '#84cc16';
  return '#10b981';
}

function scoreToRatingLabel(score: number): string {
  if (score <= 24) return 'Extreme Fear';
  if (score <= 44) return 'Fear';
  if (score <= 55) return 'Neutral';
  if (score <= 74) return 'Greed';
  return 'Extreme Greed';
}

function getFgBadgeClass(score: number): string {
  if (score <= 24) return 'text-rose-700 bg-rose-50 border-rose-200 dark:text-rose-400 dark:bg-rose-950/60 dark:border-rose-800/60';
  if (score <= 44) return 'text-orange-700 bg-orange-50 border-orange-200 dark:text-orange-400 dark:bg-orange-950/60 dark:border-orange-800/60';
  if (score <= 55) return 'text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-400 dark:bg-amber-950/60 dark:border-amber-800/60';
  if (score <= 74) return 'text-lime-700 bg-lime-50 border-lime-200 dark:text-lime-400 dark:bg-lime-950/60 dark:border-lime-800/60';
  return 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-950/60 dark:border-emerald-800/60';
}

const FearGreedGauge: React.FC<{ score: number; rating: string }> = ({ score, rating }) => {
  const clamped = Math.max(0, Math.min(100, score));
  const [animatedScore, setAnimatedScore] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return clamped;
    }
    return 0;
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setAnimatedScore(clamped);
      return;
    }
    const raf = requestAnimationFrame(() => setAnimatedScore(clamped));
    return () => cancelAnimationFrame(raf);
  }, [clamped]);

  const angleDeg = -90 + (animatedScore / 100) * 180;
  const cx = 100;
  const cy = 102;
  const r = 76;
  const color = getFgColor(clamped);

  const ticks = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((v) => {
    const t = Math.PI + (v / 100) * Math.PI;
    const major = v % 25 === 0;
    const r1 = major ? 58 : 61;
    const r2 = 64;
    return {
      v,
      major,
      x1: cx + r1 * Math.cos(t),
      y1: cy + r1 * Math.sin(t),
      x2: cx + r2 * Math.cos(t),
      y2: cy + r2 * Math.sin(t)
    };
  });

  return (
    <div className="flex flex-col items-center justify-center w-full">
      <svg viewBox="0 0 200 116" className="w-56 h-32 overflow-visible">
        <defs>
          <linearGradient id="fgArcGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f43f5e" />
            <stop offset="28%" stopColor="#f97316" />
            <stop offset="50%" stopColor="#eab308" />
            <stop offset="72%" stopColor="#84cc16" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
          <filter id="fgGlow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle recessed background track */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="13"
          strokeLinecap="round"
          className="text-slate-200/80 dark:text-white/[0.06]"
        />

        {/* Soft ambient glow behind active gradient arc */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="url(#fgArcGradient)"
          strokeWidth="12"
          strokeLinecap="round"
          opacity="0.22"
          filter="url(#fgGlow)"
        />

        {/* Crisp gradient arc */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="url(#fgArcGradient)"
          strokeWidth="10"
          strokeLinecap="round"
        />

        {/* Inner radial tick marks */}
        {ticks.map((t) => (
          <line
            key={t.v}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke="currentColor"
            strokeWidth={t.major ? 1.5 : 1}
            strokeLinecap="round"
            className={t.major ? 'text-slate-400/80 dark:text-zinc-500' : 'text-slate-300/70 dark:text-zinc-700'}
          />
        ))}

        {/* Tapered needle + active arc ring (sweeps smoothly along arc on mount) */}
        <g
          style={{
            transform: `translate(${cx}px, ${cy}px) rotate(${angleDeg}deg)`,
            transition: 'transform 750ms cubic-bezier(0.22, 1, 0.36, 1)'
          }}
        >
          <polygon points="-2.2,0 0,-60 2.2,0" fill={color} opacity="0.92" />
          <circle cx="0" cy="0" r="6.5" fill={color} opacity="0.22" />
          <circle cx="0" cy="0" r="4.2" fill={color} />
          <circle cx="0" cy="0" r="1.8" className="fill-white dark:fill-[#0b0d12]" />
          <circle
            cx="0"
            cy={-r}
            r="6"
            fill={color}
            stroke="#ffffff"
            strokeWidth="2"
            filter="url(#fgGlow)"
          />
        </g>

        {/* Scale labels */}
        <text x="15" y="114" fontSize="8.5" textAnchor="middle" className="fill-slate-400 dark:fill-zinc-500 font-mono">0</text>
        <text x="100" y="14" fontSize="8.5" textAnchor="middle" className="fill-slate-400 dark:fill-zinc-500 font-mono">50</text>
        <text x="185" y="114" fontSize="8.5" textAnchor="middle" className="fill-slate-400 dark:fill-zinc-500 font-mono">100</text>
      </svg>

      <div className="text-center -mt-2 space-y-1.5">
        <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-none tracking-tight">
          {clamped}
        </div>
        <span className={`inline-block px-3 py-0.5 rounded-full text-[0.6875rem] font-mono font-semibold border ${getFgBadgeClass(clamped)}`}>
          {rating}
        </span>
      </div>
    </div>
  );
};

export const MacroNewsView: React.FC = () => {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [fearGreed, setFearGreed] = useState<FearGreedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<MacroFilter>('ALL');
  const [search, setSearch] = useState('');
  const [showMobileIndicators, setShowMobileIndicators] = useState(false);

  useEffect(() => {
    Promise.all([
      ApiService.getMacroNews().catch(() => ({ articles: [] })),
      ApiService.getFearGreed().catch(() => null)
    ])
      .then(([newsRes, fgRes]) => {
        setArticles(newsRes.articles || []);
        if (fgRes) setFearGreed(fgRes);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles
      .filter((a) => (categoryFilter === 'ALL' ? true : a.category === categoryFilter))
      .filter((a) => {
        if (!q) return true;
        return a.title.toLowerCase().includes(q) || a.publisher.toLowerCase().includes(q);
      });
  }, [articles, categoryFilter, search]);

  if (loading) {
    return (
      <>
        <MobileSkeleton variant="chart" />
        <div className="hidden md:flex p-12 items-center justify-center space-x-2 text-xs font-mono text-slate-500">
          <RefreshCw className="w-4 h-4 animate-spin text-sky-500" />
          <span>Fetching macro, politics & central bank news...</span>
        </div>
      </>
    );
  }

  return (
    <div className="space-y-4">
      {/* Mobile-Only iOS Large Title */}
      <div className="md:hidden px-1 pt-1">
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
          Macro &amp; Sentiment
        </h1>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
          Fear &amp; Greed &bull; {filtered.length} global {filtered.length === 1 ? 'story' : 'stories'}
        </p>
      </div>

      {/* Fear & Greed Index Panel */}
      {fearGreed && (
        <div className="md:p-5 md:rounded-xl md:bg-white md:dark:bg-[#101217] md:border md:border-slate-200 md:dark:border-[#1e222d] md:shadow-xs space-y-4">
          <div className="hidden md:flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center space-x-2">
              <Gauge className="w-4 h-4 text-sky-500" />
              <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
                Market Sentiment — Fear &amp; Greed Index
              </h2>
              <span className="text-[0.625rem] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-[#1a1e28] text-slate-500 dark:text-zinc-400">
                {fearGreed.source === 'CNN' ? 'CNN Markets' : 'VIX + S&amp;P 500 Composite'}
              </span>
            </div>

            {fearGreed.crypto && (
              <div className="inline-flex items-center space-x-2 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] text-[0.6875rem] font-mono">
                <Activity className="w-3.5 h-3.5 text-amber-500" />
                <span className="text-slate-500 dark:text-zinc-400">Crypto F&amp;G:</span>
                <span className="font-bold text-slate-900 dark:text-white">{fearGreed.crypto.score}</span>
                <span className={`px-1.5 py-0.5 rounded text-[0.625rem] border ${getFgBadgeClass(fearGreed.crypto.score)}`}>
                  {fearGreed.crypto.rating}
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            {/* Gauge + Historical Comparison */}
            <div className="lg:col-span-4 flex flex-col items-center justify-center md:p-3 md:rounded-xl md:bg-slate-50 md:dark:bg-[#0d0f14] md:border md:border-slate-200/80 md:dark:border-[#1a1e28] space-y-3">
              <FearGreedGauge score={fearGreed.score} rating={fearGreed.rating} />
              <div className="grid grid-cols-4 gap-2 w-full pt-2 border-t border-slate-200/70 dark:border-[#1e222d] text-center font-mono">
                {[
                  { label: 'Prev', val: fearGreed.previousClose },
                  { label: '1W', val: fearGreed.previous1Week },
                  { label: '1M', val: fearGreed.previous1Month },
                  { label: '1Y', val: fearGreed.previous1Year }
                ].map((item) => (
                  <div key={item.label}>
                    <div className="text-[0.625rem] uppercase text-slate-400 dark:text-zinc-500">{item.label}</div>
                    <div className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                      {item.val !== null ? item.val : '—'}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 45-Day Trend Sparkline */}
            <div className="lg:col-span-4 md:p-3 md:rounded-xl md:bg-slate-50 md:dark:bg-[#0d0f14] md:border md:border-slate-200/80 md:dark:border-[#1a1e28] flex flex-col justify-between h-full min-h-[190px]">
              <div className="flex items-center justify-between text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400 mb-1">
                <span>Recent Sentiment Trend</span>
                <span>0–100 Scale</span>
              </div>
              <div className="h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={fearGreed.history} margin={{ top: 6, right: 0, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="fgGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={getFgColor(fearGreed.score)} stopOpacity={0.35} />
                        <stop offset="95%" stopColor={getFgColor(fearGreed.score)} stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="date" hide />
                    <YAxis orientation="right" width={28} domain={[0, 100]} tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
                    <RechartsTooltip
                      wrapperStyle={{ pointerEvents: 'none', zIndex: 20 }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const pt = payload[0].payload as { date?: string; score?: number };
                        const score = Number(pt.score ?? 0);
                        return (
                          <GlassTooltipCard>
                            {pt.date && <div className="text-[0.625rem] text-slate-500 dark:text-zinc-400">{pt.date}</div>}
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {score} ({scoreToRatingLabel(score)})
                            </div>
                          </GlassTooltipCard>
                        );
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="score"
                      stroke={getFgColor(fearGreed.score)}
                      strokeWidth={2}
                      fill="url(#fgGrad)"
                      isAnimationActive
                      animationDuration={750}
                      animationEasing="ease-out"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 7 Market Sub-Indicators (collapsible on mobile, always expanded on md+) */}
            <div className="lg:col-span-4 space-y-2">
              <button
                type="button"
                onClick={() => setShowMobileIndicators((p) => !p)}
                className="md:hidden w-full py-2 px-3 rounded-xl bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] text-xs font-medium text-sky-600 dark:text-sky-400 flex items-center justify-between cursor-pointer"
              >
                <span>{showMobileIndicators ? 'Hide' : 'Show'} {Math.min(7, fearGreed.indicators.length)} Market Sub-Indicators</span>
                <span className="font-mono text-[0.6875rem]">{showMobileIndicators ? '−' : '+'}</span>
              </button>
              <div className={`${showMobileIndicators ? 'grid' : 'hidden md:grid'} grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2`}>
              {fearGreed.indicators.slice(0, 7).map((ind) => (
                <div
                  key={ind.name}
                  className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] flex items-center justify-between gap-2 text-[0.6875rem] font-mono"
                >
                  <span className="text-slate-600 dark:text-zinc-300 truncate">{ind.name}</span>
                  <div className="flex items-center space-x-2 shrink-0">
                    <span className="font-bold text-slate-900 dark:text-white">{ind.score}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[0.625rem] border ${getFgBadgeClass(ind.score)}`}>
                      {ind.rating}
                    </span>
                  </div>
                </div>
              ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="md:p-5 md:rounded-xl md:bg-white md:dark:bg-[#101217] md:border md:border-slate-200 md:dark:border-[#1e222d] md:shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="hidden md:flex items-center space-x-2">
          <Landmark className="w-4 h-4 text-amber-500" />
          <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
            Economics, Politics &amp; Central Banks
          </h2>
          <span className="text-[0.625rem] font-mono rounded-md px-2 py-0.5 bg-slate-200/70 dark:bg-[#1a1e28] text-slate-700 dark:text-zinc-300">
            {filtered.length}
          </span>
        </div>

        <TableSearchFilterBar
          search={search}
          onSearchChange={setSearch}
          placeholder="Search Fed, ECB, CPI, tariffs…"
          iconOnlyWhenIdle
        >
          <SegmentedControl
            size="xs"
            scrollable
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={[
              { id: 'ALL', label: 'All' },
              { id: 'CENTRAL_BANKS', label: 'Central Banks' },
              { id: 'ECONOMICS', label: 'Economics' },
              { id: 'POLITICS', label: 'Politics' },
              { id: 'MARKETS', label: 'Markets' }
            ]}
          />
        </TableSearchFilterBar>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] text-center space-y-3">
          <div className="text-xs text-slate-400">No matching macro news articles found.</div>
          {(search || categoryFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategoryFilter('ALL');
              }}
              className="px-3 py-1.5 rounded-lg text-[0.6875rem] font-medium bg-slate-100 dark:bg-[#1a1e28] text-sky-600 dark:text-sky-400 hover:bg-slate-200 dark:hover:bg-[#242838] transition cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile-Only Apple News Editorial Feed */}
          <div className="md:hidden rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] divide-y divide-slate-100 dark:divide-[#1a1d26] overflow-hidden">
            {filtered.map((a) => {
              const isBull = a.sentiment === 'BULLISH';
              const isBear = a.sentiment === 'BEARISH';
              const dotColor = isBull ? 'bg-emerald-500' : isBear ? 'bg-rose-500' : 'bg-slate-400';
              const cat = a.category || 'MARKETS';
              return (
                <a
                  key={a.id}
                  href={a.link}
                  target="_blank"
                  rel="noreferrer"
                  className="block p-4 space-y-2 active:bg-slate-50 dark:active:bg-[#141720] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 text-[0.6875rem]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
                      <span className="font-semibold text-slate-700 dark:text-zinc-300 truncate">{a.publisher}</span>
                      <span className="text-slate-400 dark:text-zinc-500">&bull;</span>
                      <span className="font-mono text-slate-400 dark:text-zinc-500 shrink-0">
                        {new Date(a.publishedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[0.625rem] font-mono font-medium bg-amber-500/10 text-amber-700 dark:text-amber-400 shrink-0">
                      {CATEGORY_LABELS[cat].split(' ')[0]}
                    </span>
                  </div>
                  <div className="text-[0.9375rem] font-bold text-slate-900 dark:text-white leading-snug tracking-tight">
                    {a.title}
                  </div>
                </a>
              );
            })}
          </div>

          {/* Desktop 2-Column Macro News Grid (Unchanged) */}
          <div className="hidden md:grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((a) => {
            const isBull = a.sentiment === 'BULLISH';
            const isBear = a.sentiment === 'BEARISH';
            const cat = a.category || 'MARKETS';
            return (
              <div
                key={a.id}
                className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] hover:border-slate-300 dark:hover:border-[#2b3242] shadow-xs flex flex-col justify-between gap-3 transition"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-1.5">
                      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[0.625rem] font-mono font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-400 dark:border-amber-800/60">
                        <Globe className="w-3 h-3" />
                        <span>{CATEGORY_LABELS[cat]}</span>
                      </span>
                      <span
                        className={`inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-md text-[0.625rem] font-mono font-semibold border ${
                          isBull
                            ? 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-950/60 dark:border-emerald-800/60'
                            : isBear
                            ? 'text-rose-700 bg-rose-50 border-rose-200 dark:text-rose-400 dark:bg-rose-950/60 dark:border-rose-800/60'
                            : 'text-slate-600 bg-slate-100 border-slate-200 dark:text-zinc-300 dark:bg-[#1a1e28] dark:border-[#2a3040]'
                        }`}
                      >
                        {isBull ? <TrendingUp className="w-3 h-3" /> : isBear ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                        <span>{a.sentiment}</span>
                      </span>
                    </div>

                    <span className="text-[0.625rem] font-mono text-slate-400 dark:text-zinc-500">
                      {new Date(a.publishedAt).toLocaleDateString()}
                    </span>
                  </div>

                  <a
                    href={a.link}
                    target="_blank"
                    rel="noreferrer"
                    className="block text-sm font-semibold text-slate-900 dark:text-white hover:text-sky-600 dark:hover:text-sky-400 leading-snug transition"
                  >
                    {a.title}
                  </a>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-[#1a1e28] flex items-center justify-between text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400">
                  <span>{a.publisher}</span>
                  <a
                    href={a.link}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center space-x-1 text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    <span>Read</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            );
          })}
          </div>
        </>
      )}
    </div>
  );
};
