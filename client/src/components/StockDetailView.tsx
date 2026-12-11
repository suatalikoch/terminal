import React, { useEffect, useMemo, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  ComposedChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  ReferenceDot
} from 'recharts';
import {
  ArrowLeft,
  ChevronRight,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Coins,
  PieChart,
  Settings,
  ArrowDownLeft,
  ArrowUpRight,
  Copy,
  Star,
  Bell,
  MoreHorizontal
} from 'lucide-react';
import { InstrumentDetailResponse, InstrumentFinancials } from '../types';
import { ApiService } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { useContextMenu } from '../context/ContextMenuContext';
import { LiquidGlassLayer, GlassTooltipCard } from './LiquidGlass';
import { GlassPopover } from './GlassOverlay';
import { GlassSwitch } from './GlassSwitch';
import { MobileSkeleton, showStatusToast } from './AppleMotion';
import { HoldingLogo } from './HoldingLogo';
import { StockFinancialsSection } from './StockFinancialsSection';
import { StockEtfDistributionSection } from './StockEtfDistributionSection';
import { RoundedBarCursor } from './RoundedBarCursor';
import { SegmentedControl } from './SegmentedControl';
import { isInWatchlist, toggleWatchlistTicker } from '../utils/watchlist';
import { addPriceAlert, AlertCondition } from '../utils/alerts';
import { useIsMobile } from '../hooks/useIsMobile';
import { hapticSelection, hapticTap } from '../utils/haptics';
import { currencySymbol } from '../utils/format';

interface StockDetailViewProps {
  ticker: string;
  currency: string;
  breadcrumbItems: Array<{ label: string; onClick?: () => void }>;
  onBack: () => void;
  onSelectStock?: (ticker: string) => void;
  onSelectPie?: (pieId: number) => void;
}

const RANGES = ['1D', '1W', '1M', '3M', '6M', 'YTD', '1Y', 'MAX'] as const;
type RangeType = (typeof RANGES)[number];

export const StockDetailView: React.FC<StockDetailViewProps> = ({
  ticker,
  currency,
  breadcrumbItems,
  onBack,
  onSelectStock,
  onSelectPie
}) => {
  const isMobile = useIsMobile();
  const [range, setRange] = useState<RangeType>('1Y');
  const [data, setData] = useState<InstrumentDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [financials, setFinancials] = useState<InstrumentFinancials | null>(null);
  const [finLoading, setFinLoading] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showAvgLine, setShowAvgLine] = useState(true);
  const [chartStyle, setChartStyle] = useState<'line' | 'candles'>(() => {
    return localStorage.getItem('p212_stock_chart_style') === 'candles' ? 'candles' : 'line';
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [moreMenuView, setMoreMenuView] = useState<'menu' | 'alert'>('menu');
  const [moreMenuAnchor, setMoreMenuAnchor] = useState<{ top: number; right: number } | null>(null);
  const moreMenuBtnRef = useRef<HTMLButtonElement | null>(null);
  const moreMenuSubNavRef = useRef(false);
  const [alertModalOpen, setAlertModalOpen] = useState(false);
  const [alertCondition, setAlertCondition] = useState<AlertCondition>('BELOW');
  const [alertTargetInput, setAlertTargetInput] = useState('');
  const [watched, setWatched] = useState<boolean>(() => isInWatchlist(ticker));
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  const [scrubPoint, setScrubPoint] = useState<{ date: string; price: number } | null>(null);
  const lastScrubDateRef = useRef<string | null>(null);
  const chartWrapRef = useRef<HTMLDivElement | null>(null);
  const heroRef = useRef<HTMLDivElement | null>(null);
  const livePillYRef = useRef<number | null>(null);
  const prevPillYRef = useRef<number | null>(null);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const { openContextMenu } = useContextMenu();

  const curr = currencySymbol(currency);
  const fmt = (n: number, c = curr) =>
    `${c}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  useEffect(() => {
    setWatched(isInWatchlist(ticker));
    setScrolledPastHero(false);
    setScrubPoint(null);
    lastScrubDateRef.current = null;
  }, [ticker]);

  useEffect(() => {
    setScrubPoint(null);
    lastScrubDateRef.current = null;
  }, [range]);

  const handleChartScrub = (state: { activePayload?: Array<{ payload?: { date?: string; price?: number; close?: number } }> } | null) => {
    const pt = state?.activePayload?.[0]?.payload;
    if (!pt || !pt.date) return;
    const price = typeof pt.close === 'number' ? pt.close : typeof pt.price === 'number' ? pt.price : null;
    if (price === null) return;
    if (lastScrubDateRef.current !== pt.date) {
      lastScrubDateRef.current = pt.date;
      if (isMobile) hapticSelection();
    }
    setScrubPoint({ date: pt.date, price });
  };

  const clearChartScrub = () => {
    if (lastScrubDateRef.current !== null || scrubPoint !== null) {
      lastScrubDateRef.current = null;
      setScrubPoint(null);
    }
  };

  const handleTouchScrub = (e: React.TouchEvent<HTMLDivElement>) => {
    const pts = chartStyle === 'candles' ? candlePoints : market?.points;
    const el = chartWrapRef.current;
    if (!pts?.length || !el || !e.touches[0]) return;
    el.querySelector('.recharts-wrapper')?.removeAttribute('data-touch-dismissed');
    const rect = el.getBoundingClientRect();
    const yAxisWidth = range === '1D' && prevClose > 0 ? 78 : 66;
    const plotWidth = Math.max(1, rect.width - yAxisWidth - 8);
    const ratio = Math.max(0, Math.min(1, (e.touches[0].clientX - rect.left) / plotWidth));
    const idx = Math.min(pts.length - 1, Math.max(0, Math.round(ratio * (pts.length - 1))));
    const pt = pts[idx] as { date?: string; price?: number; close?: number } | undefined;
    if (!pt || !pt.date) return;
    const price = typeof pt.close === 'number' ? pt.close : typeof pt.price === 'number' ? pt.price : null;
    if (price === null) return;
    if (lastScrubDateRef.current !== pt.date) {
      lastScrubDateRef.current = pt.date;
      if (isMobile) hapticSelection();
    }
    setScrubPoint({ date: pt.date, price });
  };

  useEffect(() => {
    const el = heroRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setScrolledPastHero(!entry.isIntersecting);
      },
      { threshold: 0.1, rootMargin: '-64px 0px 0px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [data]);

  useEffect(() => {
    localStorage.setItem('p212_stock_chart_style', chartStyle);
  }, [chartStyle]);

  useEffect(() => {
    let cancelled = false;
    setFinLoading(true);
    ApiService.getInstrumentFinancials(ticker)
      .then((res) => {
        if (!cancelled) setFinancials(res);
      })
      .catch(() => {
        if (!cancelled) setFinancials(null);
      })
      .finally(() => {
        if (!cancelled) setFinLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ticker]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    ApiService.getInstrumentDetail(ticker, range)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ticker, range]);

  const pos = data?.position;
  const meta = data?.metadata;
  const market = data?.market;
  const mktCurrCode = market?.marketCurrency || meta?.currency || currency;
  const mktCurr = currencySymbol(mktCurrCode);

  const periodPct = market?.periodChangePercent ?? 0;
  const isPeriodPos = periodPct >= 0;
  const firstChartPrice = useMemo(() => {
    const pts = market?.points;
    if (!pts?.length) return 0;
    const first = pts.find((p) => (p.close ?? p.price ?? 0) > 0);
    return first ? (first.close ?? first.price ?? 0) : 0;
  }, [market?.points]);
  const scrubPct =
    scrubPoint && firstChartPrice > 0
      ? ((scrubPoint.price - firstChartPrice) / firstChartPrice) * 100
      : periodPct;
  const displayHeroPct = scrubPoint ? scrubPct : periodPct;
  const isDisplayHeroPos = displayHeroPct >= 0;
  const strokeColor = isPeriodPos ? '#10b981' : '#f43f5e';
  const isPplPos = (pos?.ppl ?? 0) >= 0;

  const w52Low = market?.fiftyTwoWeekLow ?? 0;
  const w52High = market?.fiftyTwoWeekHigh ?? 0;
  const curMktPrice = market?.regularMarketPrice ?? pos?.currentPrice ?? 0;
  const w52PosPct =
    w52High > w52Low && curMktPrice > 0
      ? Math.min(100, Math.max(0, ((curMktPrice - w52Low) / (w52High - w52Low)) * 100))
      : 50;

  const candlePoints = useMemo(() => {
    const pts = market?.points;
    if (!pts?.length) return [];
    const maxCandles = 140;
    const step = pts.length > maxCandles ? Math.ceil(pts.length / maxCandles) : 1;
    const result: Array<{
      date: string;
      price: number;
      open: number;
      high: number;
      low: number;
      close: number;
      range: [number, number];
    }> = [];
    for (let i = 0; i < pts.length; i += step) {
      const slice = pts.slice(i, Math.min(i + step, pts.length));
      const first = slice[0];
      const last = slice[slice.length - 1];
      const open = first.open ?? first.price;
      const close = last.close ?? last.price;
      let high = Math.max(open, close);
      let low = Math.min(open, close);
      for (const p of slice) {
        const pH = p.high ?? p.close ?? p.price;
        const pL = p.low ?? p.close ?? p.price;
        if (pH > high) high = pH;
        if (pL < low) low = pL;
      }
      result.push({
        date: last.date,
        price: close,
        open,
        high,
        low,
        close,
        range: [low, high]
      });
    }
    return result;
  }, [market?.points]);

  const renderCandlestick = (props: any) => {
    const { x, y, width, height, payload } = props;
    if (!payload || typeof x !== 'number' || typeof y !== 'number' || typeof width !== 'number' || typeof height !== 'number') {
      return <g />;
    }
    const { open, high, low, close } = payload;
    const isUp = close >= open;
    const color = isUp ? '#10b981' : '#f43f5e';
    const cx = x + width / 2;
    const bodyW = Math.max(2, Math.min(10, width * 0.68));
    const bodyX = cx - bodyW / 2;
    const span = high - low;
    const pxPerUnit = span > 0 ? height / span : 0;
    const yOpen = span > 0 ? y + (high - open) * pxPerUnit : y;
    const yClose = span > 0 ? y + (high - close) * pxPerUnit : y;
    const bodyTop = Math.min(yOpen, yClose);
    const bodyH = Math.max(1.5, Math.abs(yClose - yOpen));

    return (
      <g>
        <line x1={cx} x2={cx} y1={y} y2={y + Math.max(1, height)} stroke={color} strokeWidth={1.2} />
        <rect x={bodyX} y={bodyTop} width={bodyW} height={bodyH} fill={color} rx={1} />
      </g>
    );
  };

  const parseChartDateParts = (d: string): { year?: string; month: number; day: number } | null => {
    if (!d) return null;
    if (d.includes('-')) {
      const p = d.split('-');
      if (p.length >= 3) return { year: p[0], month: Number(p[1]), day: Number(p[2]) };
    }
    const datePart = d.split(' ')[0];
    if (datePart.includes('/')) {
      const p = datePart.split('/');
      if (p.length >= 2) return { month: Number(p[0]), day: Number(p[1]) };
    }
    return null;
  };

  const { axisTicks, monthStartDates, dayStartDates } = useMemo(() => {
    const pts = market?.points;
    if (!pts?.length || (range !== 'MAX' && range !== '1Y' && range !== 'YTD' && range !== '6M' && range !== '3M' && range !== '1M' && range !== '1W')) {
      return { axisTicks: undefined, monthStartDates: new Set<string>(), dayStartDates: new Set<string>() };
    }
    const minIdxGap = Math.max(1, Math.floor(pts.length * 0.045));
    const seen = new Set<string>();
    const monthStarts = new Set<string>();
    const dayStarts = new Set<string>();
    const entries: Array<{ idx: number; date: string }> = [];
    if (range === '1W') {
      const seenMid = new Set<string>();
      pts.forEach((pt, idx) => {
        const datePart = pt.date?.split(' ')[0];
        if (!datePart) return;
        if (!seen.has(datePart)) {
          seen.add(datePart);
          dayStarts.add(pt.date);
          entries.push({ idx, date: pt.date });
        } else if (!seenMid.has(datePart) && idx - entries[entries.length - 1].idx >= Math.max(3, Math.floor(pts.length / 12))) {
          seenMid.add(datePart);
          entries.push({ idx, date: pt.date });
        }
      });
    } else if (range === '6M' || range === '3M' || range === '1M') {
      const seenSub = new Set<string>();
      pts.forEach((pt, idx) => {
        const parsed = parseChartDateParts(pt.date);
        if (!parsed) return;
        const mKey = String(parsed.month);
        if (!seen.has(mKey)) {
          seen.add(mKey);
          monthStarts.add(pt.date);
          entries.push({ idx, date: pt.date });
        } else if (range === '1M') {
          const bucket = Math.floor(parsed.day / 5);
          const bKey = `${mKey}-${bucket}`;
          if (parsed.day >= 5 && !seenSub.has(bKey)) {
            seenSub.add(bKey);
            entries.push({ idx, date: pt.date });
          }
        } else if (range === '3M') {
          const bucket = parsed.day >= 20 ? 2 : parsed.day >= 10 ? 1 : 0;
          const bKey = `${mKey}-${bucket}`;
          if (bucket > 0 && !seenSub.has(bKey)) {
            seenSub.add(bKey);
            entries.push({ idx, date: pt.date });
          }
        } else if (parsed.day >= 15 && !seenSub.has(mKey)) {
          seenSub.add(mKey);
          entries.push({ idx, date: pt.date });
        }
      });
    } else {
      pts.forEach((pt, idx) => {
        const parts = pt.date?.split('-');
        if (!parts || parts.length < 2) return;
        const key = range === 'MAX' ? parts[0] : `${parts[0]}-${parts[1]}`;
        if (key && !seen.has(key)) {
          seen.add(key);
          entries.push({ idx, date: pt.date });
        }
      });
    }
    if (entries.length >= 2 && entries[1].idx - entries[0].idx < minIdxGap) {
      entries.shift();
    }
    if (range === 'MAX') {
      const lastIdx = pts.length - 1;
      const lastDate = pts[lastIdx]?.date;
      if (lastDate && (entries.length === 0 || lastIdx - entries[entries.length - 1].idx >= minIdxGap)) {
        entries.push({ idx: lastIdx, date: lastDate });
      }
    }
    return { axisTicks: entries.map((e) => e.date), monthStartDates: monthStarts, dayStartDates: dayStarts };
  }, [range, market?.points]);

  const formatXAxisTick = (d: string) => {
    if (!d) return d;
    if (range === '1W') {
      const [datePart, timePart] = d.split(' ');
      if (timePart) {
        if (dayStartDates.has(d)) {
          const day = datePart.includes('/') ? datePart.split('/')[1] : datePart.split('-')[2];
          return `${Number(day)} ${timePart}`;
        }
        return timePart;
      }
      return d;
    }
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    if (range === 'MAX') {
      const parts = d.split('-');
      const lastDate = market?.points?.[market.points.length - 1]?.date;
      if (d === lastDate && parts.length >= 2) {
        return MONTHS[Number(parts[1]) - 1] || parts[0];
      }
      return parts[0];
    }
    if (range === '1Y' || range === 'YTD') {
      const parts = d.split('-');
      if (parts.length >= 2) {
        const mIdx = Number(parts[1]) - 1;
        const mName = MONTHS[mIdx] || parts[1];
        return mIdx === 0 ? `${mName} ${parts[0]}` : mName;
      }
    }
    if (range === '6M' || range === '3M' || range === '1M') {
      const parsed = parseChartDateParts(d);
      if (parsed) {
        if (monthStartDates.has(d)) {
          const mName = MONTHS[parsed.month - 1] || String(parsed.month);
          return `${mName} ${parsed.day}`;
        }
        return String(parsed.day);
      }
    }
    return d;
  };

  const prevClose = market?.previousClose ?? 0;

  const renderYAxisPill = (
    price: number,
    fill: string,
    prefix = '',
    kind: 'live' | 'prev' = 'live'
  ) => (props: any) => {
    const { viewBox } = props;
    if (!viewBox || typeof viewBox.x !== 'number' || typeof viewBox.y !== 'number' || typeof viewBox.width !== 'number') {
      return <g />;
    }
    const labelText = `${prefix}${mktCurr}${price.toFixed(2)}`;
    const pillW = Math.max(52, labelText.length * 6.5 + 10);
    const pillH = 18;
    const pillX = viewBox.x + viewBox.width + 4;
    let pillY = viewBox.y - pillH / 2;

    if (kind === 'live') {
      livePillYRef.current = pillY;
    } else if (kind === 'prev') {
      if (livePillYRef.current !== null) {
        const liveY = livePillYRef.current;
        const minGap = pillH + 2;
        if (Math.abs(pillY - liveY) < minGap) {
          pillY = price <= curMktPrice ? liveY + minGap : liveY - minGap;
        }
      }
      prevPillYRef.current = pillY;
    }

    return (
      <g>
        <rect x={pillX} y={pillY} width={pillW} height={pillH} rx={4} fill={fill} />
        <text
          x={pillX + pillW / 2}
          y={pillY + pillH / 2 + 3.5}
          textAnchor="middle"
          fill="#ffffff"
          fontSize={10}
          fontWeight={700}
          fontFamily="monospace"
        >
          {labelText}
        </text>
      </g>
    );
  };

  const renderLivePriceLabel = renderYAxisPill(curMktPrice, strokeColor, '', 'live');
  const renderPrevCloseLabel = renderYAxisPill(prevClose, '#475569', 'Prev ', 'prev');

  const renderRightYAxisTick = (props: any) => {
    const { x, y, payload } = props;
    if (typeof x !== 'number' || typeof y !== 'number' || !payload) return <g />;
    const liveCenter = curMktPrice > 0 && livePillYRef.current !== null ? livePillYRef.current + 9 : null;
    const prevCenter = range === '1D' && prevClose > 0 && prevPillYRef.current !== null ? prevPillYRef.current + 9 : null;
    if ((liveCenter !== null && Math.abs(y - liveCenter) < 18) || (prevCenter !== null && Math.abs(y - prevCenter) < 18)) {
      return <g />;
    }
    return (
      <text x={x} y={y} dy={3} textAnchor="start" fill="#94a3b8" fontSize={10} fontFamily="monospace">
        {`${mktCurr}${Number(payload.value).toFixed(2)}`}
      </text>
    );
  };

  const lastPoint = market?.points?.length ? market.points[market.points.length - 1] : null;
  const renderLiveEndDot = (props: any) => {
    const { cx, cy } = props;
    if (typeof cx !== 'number' || typeof cy !== 'number') {
      return <g />;
    }
    return (
      <g>
        <circle cx={cx} cy={cy} r={4} fill={strokeColor} opacity={0.55}>
          <animate attributeName="r" values="3.5;10;3.5" dur="1.8s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.6;0;0.6" dur="1.8s" repeatCount="indefinite" />
        </circle>
        <circle
          cx={cx}
          cy={cy}
          r={3.5}
          fill={strokeColor}
          stroke={isDark ? '#101217' : '#ffffff'}
          strokeWidth={1.5}
        />
      </g>
    );
  };

  const displayHeroPrice = scrubPoint ? scrubPoint.price : curMktPrice;

  return (
    <div className="space-y-4">
      {/* Mobile-Only Apple Stocks Floating Circular Controls */}
      {/* Mobile-Only iOS 26 Single Navigation Bar (replaces TopBar on StockDetailView) */}
      <div className="md:hidden -mt-3 sm:-mt-6 sticky top-0 z-30 ios-safe-topbar ios-safe-topbar-flush flex items-center justify-between gap-2 pointer-events-none">
        <button
          type="button"
          onClick={() => {
            hapticTap();
            onBack();
          }}
          aria-label="Go Back"
          className="pointer-events-auto relative h-12 w-12 rounded-full flex items-center justify-center text-slate-800 dark:text-zinc-100 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.34)] cursor-pointer active:scale-[0.94] transition-transform"
        >
          <LiquidGlassLayer variant="dock" className="rounded-full" />
          <ArrowLeft className="relative z-10 w-5 h-5" />
        </button>

        {scrolledPastHero && displayHeroPrice > 0 && (
          <div className="pointer-events-auto relative h-12 px-4 rounded-full shadow-[0_12px_32px_-8px_rgba(0,0,0,0.34)] flex items-center space-x-2 min-w-0 animate-apple-pop">
            <LiquidGlassLayer variant="dock" className="rounded-full" />
            <span className="relative z-10 text-xs font-bold text-slate-900 dark:text-white tracking-tight truncate">{ticker}</span>
            <span className="relative z-10 text-xs font-mono font-semibold text-slate-900 dark:text-zinc-100 tabular-nums shrink-0">
              {fmt(displayHeroPrice, mktCurr)}
            </span>
            <span
              className={`relative z-10 text-[0.625rem] font-mono font-semibold shrink-0 ${
                isDisplayHeroPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {isDisplayHeroPos ? '+' : ''}{displayHeroPct.toFixed(2)}%
            </span>
          </div>
        )}

        <div className="relative h-12 w-12 pointer-events-auto shrink-0">
          {/* Collapsed ••• Trigger */}
          <button
            ref={moreMenuBtnRef}
            type="button"
            onClick={() => {
              hapticTap();
              moreMenuSubNavRef.current = false;
              setMoreMenuView('menu');
              setAlertTargetInput(curMktPrice > 0 ? curMktPrice.toFixed(2) : '');
              const rect = moreMenuBtnRef.current?.getBoundingClientRect();
              if (rect) {
                setMoreMenuAnchor({
                  top: rect.top,
                  right: Math.max(12, window.innerWidth - rect.right),
                });
              }
              setMoreMenuOpen(true);
            }}
            title="Stock Actions"
            aria-label="Stock Actions"
            aria-expanded={moreMenuOpen}
            className={`relative h-12 w-12 rounded-full flex items-center justify-center text-slate-800 dark:text-zinc-100 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.34)] cursor-pointer active:scale-[0.94] transition-all duration-200 ${
              moreMenuOpen ? 'opacity-0 scale-75 pointer-events-none' : 'opacity-100 scale-100'
            }`}
          >
            <LiquidGlassLayer variant="dock" className="rounded-full" />
            <MoreHorizontal className="relative z-10 w-5 h-5" />
          </button>

          {typeof document !== 'undefined' && createPortal(
            <>
              {moreMenuOpen && (
                <div
                  aria-hidden="true"
                  onClick={() => {
                    moreMenuSubNavRef.current = false;
                    setMoreMenuOpen(false);
                    setMoreMenuView('menu');
                  }}
                  className="fixed inset-0 z-50 animate-apple-fade"
                />
              )}
              <div
                role="menu"
                aria-hidden={!moreMenuOpen}
                style={{
                  top: moreMenuAnchor ? `${moreMenuAnchor.top}px` : 'max(0.75rem, env(safe-area-inset-top))',
                  right: moreMenuAnchor ? `${moreMenuAnchor.right}px` : '0.75rem',
                  transformOrigin: 'calc(100% - 24px) 24px',
                }}
                className={`fixed z-50 w-56 rounded-[24px] bg-transparent shadow-[0_14px_36px_-8px_rgba(0,0,0,0.38)] overflow-hidden ${
                  moreMenuOpen
                    ? 'opacity-100 visible pointer-events-auto animate-apple-liquid-menu'
                    : 'opacity-0 scale-[0.3] invisible pointer-events-none transition-[transform,opacity,visibility] duration-180 ease-out'
                }`}
              >
                <LiquidGlassLayer variant="dock" className="rounded-[24px]" />
                <div className="relative z-10 p-1.5">
                  {moreMenuView === 'menu' ? (
                    <div
                      key="menu"
                      className={`divide-y divide-slate-200/40 dark:divide-white/[0.08] ${
                        moreMenuSubNavRef.current ? 'animate-apple-slide-back' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          hapticTap();
                          const next = toggleWatchlistTicker(ticker);
                          setWatched(next);
                          setMoreMenuOpen(false);
                          showStatusToast(next ? `${ticker} added to Watchlist` : `${ticker} removed from Watchlist`);
                        }}
                        className="w-full px-3.5 py-3 flex items-center justify-between text-left text-[0.8125rem] font-medium text-slate-900 dark:text-white active:bg-black/5 dark:active:bg-white/10 active:scale-[0.98] transition cursor-pointer"
                      >
                        <span>{watched ? 'Remove from Watchlist' : 'Add to Watchlist'}</span>
                        <Star className={`w-4 h-4 transition-transform ${watched ? 'text-amber-500 fill-current scale-110' : 'text-slate-500 dark:text-zinc-400'}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          hapticTap();
                          moreMenuSubNavRef.current = true;
                          setAlertTargetInput(curMktPrice > 0 ? curMktPrice.toFixed(2) : '');
                          setMoreMenuView('alert');
                        }}
                        className="w-full px-3.5 py-3 flex items-center justify-between text-left text-[0.8125rem] font-medium text-slate-900 dark:text-white active:bg-black/5 dark:active:bg-white/10 active:scale-[0.98] transition cursor-pointer"
                      >
                        <span>Set Price Alert</span>
                        <Bell className="w-4 h-4 text-sky-500" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          hapticTap();
                          navigator.clipboard?.writeText(ticker);
                          setMoreMenuOpen(false);
                          showStatusToast(`Copied ${ticker}`);
                        }}
                        className="w-full px-3.5 py-3 flex items-center justify-between text-left text-[0.8125rem] font-medium text-slate-900 dark:text-white active:bg-black/5 dark:active:bg-white/10 active:scale-[0.98] transition cursor-pointer"
                      >
                        <span>Copy Ticker ({ticker})</span>
                        <Copy className="w-4 h-4 text-slate-500 dark:text-zinc-400" />
                      </button>
                    </div>
                  ) : (
                    <form
                      key="alert"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const target = Number(alertTargetInput);
                        if (!target || target <= 0) return;
                        hapticTap();
                        addPriceAlert({
                          ticker,
                          name: meta?.name || ticker,
                          assetType: 'STOCK',
                          condition: alertCondition,
                          targetPrice: target,
                          currency: mktCurr || currency
                        });
                        moreMenuSubNavRef.current = false;
                        setMoreMenuOpen(false);
                        setMoreMenuView('menu');
                        showStatusToast(`Alert set for ${ticker}`);
                      }}
                      className="p-2.5 space-y-2.5 animate-apple-slide-forward"
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        Price Alert &bull; {ticker}
                      </div>
                      <SegmentedControl
                        value={alertCondition}
                        onChange={setAlertCondition}
                        options={[
                          { id: 'BELOW', label: 'Below' },
                          { id: 'ABOVE', label: 'Above' }
                        ]}
                      />
                      <input
                        type="number"
                        step="any"
                        min="0"
                        placeholder={`Target (${mktCurr || currency})`}
                        value={alertTargetInput}
                        onChange={(e) => setAlertTargetInput(e.target.value)}
                        className="w-full rounded-xl px-3 py-2 text-xs font-mono border border-slate-200/70 dark:border-white/15 bg-white/70 dark:bg-black/30 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                        required
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setMoreMenuView('menu')}
                          className="flex-1 py-2 rounded-xl bg-slate-900/10 dark:bg-white/10 text-slate-800 dark:text-zinc-200 text-xs font-semibold cursor-pointer"
                        >
                          Back
                        </button>
                        <button
                          type="submit"
                          className="flex-1 py-2 rounded-xl bg-sky-500 text-white text-xs font-semibold hover:opacity-95 active:scale-[0.98] transition cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </>,
            document.body
          )}
        </div>
      </div>

      {/* Desktop Back, Breadcrumb & Sticky Price Bar */}
      <div className="hidden md:flex sticky top-14 ios-sticky-subbar z-20 px-3.5 py-2 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] flex-nowrap items-center justify-between gap-2 transition-shadow overflow-hidden">
        <div className="relative z-10 flex flex-1 items-center space-x-2 text-xs min-w-0">
          <button
            type="button"
            onClick={() => {
              hapticTap();
              onBack();
            }}
            className="hidden sm:inline-flex h-8 px-2.5 rounded-lg bg-white/80 dark:bg-[#101217]/80 hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200/80 dark:border-white/[0.08] text-slate-700 dark:text-zinc-200 items-center space-x-1.5 transition active:scale-[0.95] active:opacity-80 cursor-pointer shrink-0 font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          {scrolledPastHero && curMktPrice > 0 ? (
            <div className="flex items-center space-x-2 min-w-0 animate-apple-pop">
              <span className="font-bold text-slate-900 dark:text-white tracking-tight truncate">{ticker}</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100 tabular-nums shrink-0">
                {fmt(curMktPrice, mktCurr)}
              </span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[0.625rem] font-mono font-semibold border shrink-0 ${
                  periodPct >= 0
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                    : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                }`}
              >
                {periodPct >= 0 ? '+' : ''}{periodPct.toFixed(2)}%
              </span>
            </div>
          ) : (
            <nav className="flex items-center space-x-1.5 text-slate-500 dark:text-zinc-400 min-w-0 overflow-x-auto">
              {breadcrumbItems.map((bc, idx) => (
                <React.Fragment key={bc.label}>
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 opacity-60 shrink-0" />}
                  {bc.onClick ? (
                    <button
                      type="button"
                      onClick={bc.onClick}
                      className="hover:text-slate-900 dark:hover:text-white transition cursor-pointer whitespace-nowrap"
                    >
                      {bc.label}
                    </button>
                  ) : (
                    <span className="font-semibold text-slate-900 dark:text-white truncate">{bc.label}</span>
                  )}
                </React.Fragment>
              ))}
            </nav>
          )}
        </div>

        <div className="relative z-10 flex items-center space-x-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              hapticTap();
              setAlertTargetInput(curMktPrice > 0 ? curMktPrice.toFixed(2) : '');
              setAlertModalOpen(true);
            }}
            title="Set Price Alert"
            className="h-8 px-2.5 sm:px-3 rounded-lg border text-xs font-medium inline-flex items-center justify-center space-x-1.5 bg-white dark:bg-[#101217] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border-slate-200 dark:border-[#1e222d] text-slate-700 dark:text-zinc-200 transition active:scale-[0.95] cursor-pointer shrink-0"
          >
            <Bell className="w-3.5 h-3.5 text-sky-500" />
            <span>Set Alert</span>
          </button>

          <button
            type="button"
            onClick={() => {
              hapticTap();
              setWatched(toggleWatchlistTicker(ticker));
            }}
            title={watched ? 'In Watchlist' : 'Add to Watchlist'}
            aria-label={watched ? 'Remove from Watchlist' : 'Add to Watchlist'}
            className={`h-8 px-2.5 sm:px-3 rounded-lg border text-xs font-medium inline-flex items-center justify-center space-x-1.5 transition active:scale-[0.95] cursor-pointer shrink-0 ${
              watched
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-600 dark:text-amber-400'
                : 'bg-white dark:bg-[#101217] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border-slate-200 dark:border-[#1e222d] text-slate-700 dark:text-zinc-200'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${watched ? 'fill-current' : ''}`} />
            <span>{watched ? 'In Watchlist' : 'Add to Watchlist'}</span>
          </button>
        </div>
      </div>

      {loading && !data ? (
        <>
          <MobileSkeleton variant="detail" />
          <div className="hidden md:flex p-16 items-center justify-center space-x-2 text-xs font-mono text-slate-500">
            <RefreshCw className="w-4 h-4 animate-spin text-sky-500" />
            <span>Loading {ticker} intelligence...</span>
          </div>
        </>
      ) : (
        <>
          {/* Hero Header */}
          <div
            ref={heroRef}
            onContextMenu={(e) =>
              openContextMenu(e, `${ticker} — Instrument`, [
                { id: 'back', label: 'Go Back', icon: <ArrowLeft className="w-3.5 h-3.5" />, onClick: onBack },
                { type: 'separator' },
                { id: 'copy-ticker', label: `Copy Ticker (${ticker})`, icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(ticker) },
                { id: 'copy-name', label: 'Copy Instrument Name', icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(meta?.name || ticker) }
              ])
            }
            className="px-1 pt-1 pb-2 md:p-5 md:rounded-xl md:bg-white md:dark:bg-[#101217] md:border md:border-slate-200 md:dark:border-[#1e222d] md:shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 md:gap-4"
          >
            <div className="flex items-center space-x-3.5 min-w-0">
              <HoldingLogo ticker={ticker} logoUrl={pos?.logoUrl || meta?.logoUrl} name={meta?.name} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight truncate">
                    {pos?.name || meta?.name || ticker}
                  </h2>
                  <span className="px-2 py-0.5 rounded-md text-[0.625rem] font-mono font-semibold bg-slate-100 dark:bg-[#1a1e28] text-slate-700 dark:text-zinc-300">
                    {ticker}
                  </span>
                  {meta?.assetClass && (
                    <span className="px-2 py-0.5 rounded-md text-[0.625rem] font-mono bg-sky-50 text-sky-700 dark:bg-sky-950/70 dark:text-sky-400">
                      {meta.assetClass}
                    </span>
                  )}
                  {meta?.isAccumulatingEtf && (
                    <span className="px-2 py-0.5 rounded-md text-[0.625rem] font-mono bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
                      ACC
                    </span>
                  )}
                </div>
                <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 mt-1 flex flex-wrap items-center gap-x-2">
                  <span>{pos?.sector || meta?.sector}</span>
                  {market?.exchangeName && (
                    <>
                      <span>&bull;</span>
                      <span>{market.exchangeName}</span>
                    </>
                  )}
                  {market?.yahooSymbol && (
                    <>
                      <span>&bull;</span>
                      <span className="hidden md:inline">Yahoo: {market.yahooSymbol}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-baseline sm:flex-col sm:items-end justify-between gap-1 font-mono shrink-0">
              <div className="text-[2rem] leading-none md:text-2xl font-bold text-slate-900 dark:text-white tabular-nums tracking-tight">
                {displayHeroPrice > 0 ? fmt(displayHeroPrice, mktCurr) : '—'}
              </div>
              {scrubPoint ? (
                <div className={`text-xs font-semibold flex items-center space-x-1.5 tabular-nums ${isDisplayHeroPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {isDisplayHeroPos ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                  <span>{isDisplayHeroPos ? '+' : ''}{displayHeroPct.toFixed(2)}%</span>
                  <span className="text-sky-600 dark:text-sky-400">&bull; {scrubPoint.date}</span>
                </div>
              ) : (
                <div className={`text-xs font-semibold flex items-center space-x-1 ${isPeriodPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {isPeriodPos ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                  <span>{isPeriodPos ? '+' : ''}{periodPct}% ({range})</span>
                </div>
              )}
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-rows-2 grid-flow-col auto-cols-[48vw] overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2.5 md:grid-flow-row md:grid-rows-none md:grid-cols-2 lg:grid-cols-3 md:overflow-visible md:gap-4">
            <div className="snap-start p-3 md:p-4 rounded-2xl md:rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
              <div className="text-[0.6875rem] font-sans font-medium text-slate-500 dark:text-zinc-400">Position Value</div>
              <div className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-1 privacy-mask">
                {pos ? fmt(pos.value) : 'Not Held'}
              </div>
              <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 mt-0.5 privacy-mask line-clamp-2 leading-tight">
                {pos
                  ? `${pos.quantity.toLocaleString(undefined, { maximumFractionDigits: 4 })} shares (${pos.weight}% weight)`
                  : '0 shares'}
              </div>
            </div>

            <div className="snap-start p-3 md:p-4 rounded-2xl md:rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
              <div className="text-[0.6875rem] font-sans font-medium text-slate-500 dark:text-zinc-400">Cost Basis & Avg Price</div>
              <div className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-1 privacy-mask">
                {pos ? fmt(pos.averagePrice) : '—'}
              </div>
              <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 mt-0.5 privacy-mask line-clamp-2 leading-tight">
                {pos ? `Invested: ${fmt(pos.invested)}` : 'No active cost basis'}
              </div>
            </div>

            <div className="snap-start p-3 md:p-4 rounded-2xl md:rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
              <div className="text-[0.6875rem] font-sans font-medium text-slate-500 dark:text-zinc-400">Unrealized P&L</div>
              <div className={`text-lg font-bold font-mono mt-1 privacy-mask ${isPplPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {pos ? `${isPplPos ? '+' : ''}${fmt(pos.ppl)}` : '—'}
              </div>
              <div className={`text-[0.6875rem] font-mono mt-0.5 line-clamp-2 leading-tight ${isPplPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {pos ? `${isPplPos ? '+' : ''}${pos.returnPercent}% return` : '—'}
              </div>
            </div>

            <div className="snap-start p-3 md:p-4 rounded-2xl md:rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] space-y-1.5">
              <div className="text-[0.6875rem] font-sans font-medium text-slate-500 dark:text-zinc-400">52-Week Range</div>
              <div className="flex justify-between text-xs font-mono font-semibold text-slate-900 dark:text-white">
                <span>{w52Low > 0 ? fmt(w52Low, mktCurr) : '—'}</span>
                <span>{w52High > 0 ? fmt(w52High, mktCurr) : '—'}</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-[#1a1e28] relative overflow-hidden">
                <div className="h-full bg-sky-500 rounded-full animate-progress" style={{ width: `${w52PosPct}%` }} />
              </div>
            </div>

            <div className="snap-start p-3 md:p-4 rounded-2xl md:rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
              <div className="text-[0.6875rem] font-sans font-medium text-slate-500 dark:text-zinc-400">Day Range & Volume</div>
              <div className="text-sm font-bold font-mono text-slate-900 dark:text-white mt-1 line-clamp-2 leading-tight">
                {market && market.dayLow > 0 ? `${fmt(market.dayLow, mktCurr)} – ${fmt(market.dayHigh, mktCurr)}` : '—'}
              </div>
              <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 mt-0.5 line-clamp-2 leading-tight">
                Vol: {market && market.regularMarketVolume > 0 ? market.regularMarketVolume.toLocaleString() : '—'}
              </div>
            </div>

            <div className="snap-start p-3 md:p-4 rounded-2xl md:rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
              <div className="text-[0.6875rem] font-sans font-medium text-slate-500 dark:text-zinc-400">Dividends & Yield</div>
              <div className="text-lg font-bold font-mono text-amber-500 dark:text-amber-400 mt-1">
                {pos?.estimatedDividendYield ?? meta?.dividendYield ?? 0}%
              </div>
              <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 mt-0.5 privacy-mask line-clamp-2 leading-tight">
                Received: {fmt(data?.totalDividendsReceived ?? 0)}
                {meta?.expenseRatio !== undefined ? ` • TER ${meta.expenseRatio}%` : ''}
              </div>
            </div>
          </div>

          {/* Price History Chart */}
          <div className="md:p-5 md:rounded-xl md:bg-white md:dark:bg-[#101217] md:border md:border-slate-200 md:dark:border-[#1e222d] md:shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <TrendingUp className="w-4 h-4 text-sky-500" />
                <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
                  Market Price History ({range})
                </h3>
                {loading && <RefreshCw className="w-3.5 h-3.5 animate-spin text-sky-500" />}
              </div>

              <div className="flex items-center justify-end space-x-2 min-w-0">
                <div className="hidden md:block">
                  <SegmentedControl
                    scrollable
                    value={range}
                    onChange={setRange}
                    options={RANGES.map((r) => ({ id: r, label: r }))}
                  />
                </div>

                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setSettingsOpen((p) => !p)}
                    title="Chart Settings"
                    aria-label="Chart Settings"
                    className={`h-10 w-10 md:h-8 md:w-8 flex items-center justify-center rounded-lg border transition active:scale-[0.98] cursor-pointer ${settingsOpen
                      ? 'bg-sky-50 dark:bg-[#161c2c] text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800/50'
                      : 'bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border-slate-200 dark:border-[#242838] text-slate-600 dark:text-zinc-300'
                      }`}
                  >
                    <Settings className="w-4 h-4" />
                  </button>

                  <GlassPopover
                    open={settingsOpen}
                    onClose={() => setSettingsOpen(false)}
                    title="Chart Display"
                    widthClass="w-56"
                    contentClassName="space-y-3"
                  >
                      <div className="text-[0.6875rem] font-sans font-semibold text-slate-500 dark:text-zinc-400">
                        Chart Display
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-700 dark:text-zinc-300">Visualization</span>
                        <SegmentedControl
                          size="xs"
                          value={chartStyle}
                          onChange={setChartStyle}
                          options={[
                            { id: 'line', label: 'Line' },
                            { id: 'candles', label: 'Candles' }
                          ]}
                        />
                      </div>
                      {[
                        { label: 'Grid Lines', value: showGrid, toggle: () => setShowGrid((p) => !p) },
                        { label: 'Avg Buy Price Line', value: showAvgLine, toggle: () => setShowAvgLine((p) => !p) }
                      ].map((item) => (
                        <div key={item.label} className="flex items-center justify-between text-xs">
                          <span className="text-slate-700 dark:text-zinc-300">{item.label}</span>
                          <GlassSwitch
                            checked={item.value}
                            onChange={() => item.toggle()}
                            ariaLabel={item.label}
                            size="sm"
                            tone="sky"
                          />
                        </div>
                      ))}
                  </GlassPopover>
                </div>
              </div>
            </div>

            <div
              ref={chartWrapRef}
              className="h-48 sm:h-64 touch-pan-y"
              onTouchStart={handleTouchScrub}
              onTouchMove={handleTouchScrub}
              onTouchEnd={clearChartScrub}
              onTouchCancel={clearChartScrub}
              onMouseLeave={clearChartScrub}
            >
              {market && market.points.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  {chartStyle === 'candles' ? (
                    <ComposedChart
                      data={candlePoints}
                      margin={{ top: 8, right: range === '1D' && prevClose > 0 ? 18 : 8, left: 0, bottom: 0 }}
                      onMouseMove={handleChartScrub as any}
                      onMouseLeave={clearChartScrub}
                    >
                      {showGrid && <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a1d26' : '#e2e8f0'} vertical={false} />}
                      <XAxis
                        dataKey="date"
                        ticks={axisTicks}
                        interval={range === 'MAX' || range === '1Y' || range === 'YTD' || range === '6M' || range === '3M' || range === '1M' || range === '1W' ? 'preserveEnd' : undefined}
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={range === '6M' || range === '3M' || range === '1M' || range === '1W' ? 22 : range === 'MAX' || range === '1Y' || range === 'YTD' ? 28 : 24}
                        tickFormatter={formatXAxisTick}
                      />
                      <YAxis
                        orientation="right"
                        width={range === '1D' && prevClose > 0 ? 78 : 66}
                        domain={[
                          (min: number) => (range === '1D' && prevClose > 0 ? Math.min(min, prevClose) : min) * 0.995,
                          (max: number) => (range === '1D' && prevClose > 0 ? Math.max(max, prevClose) : max) * 1.005
                        ]}
                        tick={renderRightYAxisTick}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        position={isMobile ? { y: 4 } : undefined}
                        wrapperStyle={{ pointerEvents: 'none', zIndex: 10 }}
                        cursor={<RoundedBarCursor isDark={isDark} />}
                        content={({ active, payload }) => {
                          if (!active || !payload || !payload.length) return null;
                          const pt = payload[0].payload;
                          const isUp = pt.close >= pt.open;
                          return (
                            <GlassTooltipCard>
                              <div className="text-[0.625rem] text-slate-500 dark:text-zinc-400">{pt.date}</div>
                              <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[0.6875rem]">
                                <span className="text-slate-400">O: <span className="text-slate-900 dark:text-white">{fmt(pt.open, mktCurr)}</span></span>
                                <span className="text-slate-400">H: <span className="text-slate-900 dark:text-white">{fmt(pt.high, mktCurr)}</span></span>
                                <span className="text-slate-400">L: <span className="text-slate-900 dark:text-white">{fmt(pt.low, mktCurr)}</span></span>
                                <span className="text-slate-400">C: <span className={`font-bold ${isUp ? 'text-emerald-500' : 'text-rose-500'}`}>{fmt(pt.close, mktCurr)}</span></span>
                              </div>
                            </GlassTooltipCard>
                          );
                        }}
                      />
                      {showAvgLine && pos && pos.averagePrice > 0 && (
                        <ReferenceLine
                          y={pos.averagePrice}
                          stroke="#f59e0b"
                          strokeDasharray="4 4"
                          label={{ value: `Avg ${fmt(pos.averagePrice)}`, position: 'insideTopRight', fill: '#f59e0b', fontSize: 10 }}
                        />
                      )}
                      {curMktPrice > 0 && (
                        <ReferenceLine
                          y={curMktPrice}
                          zIndex={600}
                          stroke={strokeColor}
                          strokeDasharray="3 3"
                          strokeOpacity={0.75}
                          label={renderLivePriceLabel}
                        />
                      )}
                      {range === '1D' && prevClose > 0 && (
                        <ReferenceLine
                          y={prevClose}
                          zIndex={600}
                          stroke="#64748b"
                          strokeDasharray="3 3"
                          strokeOpacity={0.75}
                          label={renderPrevCloseLabel}
                        />
                      )}
                      <Bar
                        dataKey="range"
                        shape={renderCandlestick}
                        isAnimationActive
                        animationDuration={550}
                        animationEasing="ease-out"
                      />
                    </ComposedChart>
                  ) : (
                    <AreaChart
                      data={market.points}
                      margin={{ top: 8, right: range === '1D' && prevClose > 0 ? 18 : 8, left: 0, bottom: 0 }}
                      onMouseMove={handleChartScrub as any}
                      onMouseLeave={clearChartScrub}
                    >
                      <defs>
                        <linearGradient id="stockDetailGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={strokeColor} stopOpacity={0.28} />
                          <stop offset="95%" stopColor={strokeColor} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      {showGrid && <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a1d26' : '#e2e8f0'} vertical={false} />}
                      <XAxis
                        dataKey="date"
                        ticks={axisTicks}
                        interval={range === 'MAX' || range === '1Y' || range === 'YTD' || range === '6M' || range === '3M' || range === '1M' || range === '1W' ? 'preserveEnd' : undefined}
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={range === '6M' || range === '3M' || range === '1M' || range === '1W' ? 22 : range === 'MAX' || range === '1Y' || range === 'YTD' ? 28 : 24}
                        tickFormatter={formatXAxisTick}
                      />
                      <YAxis
                        orientation="right"
                        width={range === '1D' && prevClose > 0 ? 78 : 66}
                        domain={
                          range === '1D' && prevClose > 0
                            ? [
                                (min: number) => Math.min(min, prevClose) * 0.998,
                                (max: number) => Math.max(max, prevClose) * 1.002
                              ]
                            : ['auto', 'auto']
                        }
                        tick={renderRightYAxisTick}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        position={isMobile ? { y: 4 } : undefined}
                        wrapperStyle={{ pointerEvents: 'none', zIndex: 10 }}
                        content={({ active, payload }) => {
                          if (!active || !payload || !payload.length) return null;
                          const pt = payload[0].payload;
                          return (
                            <GlassTooltipCard>
                              <div className="text-[0.625rem] text-slate-500 dark:text-zinc-400">{pt.date}</div>
                              <div className="font-bold text-slate-900 dark:text-white">{fmt(pt.price, mktCurr)}</div>
                            </GlassTooltipCard>
                          );
                        }}
                      />
                      {showAvgLine && pos && pos.averagePrice > 0 && (
                        <ReferenceLine
                          y={pos.averagePrice}
                          stroke="#f59e0b"
                          strokeDasharray="4 4"
                          label={{ value: `Avg ${fmt(pos.averagePrice)}`, position: 'insideTopRight', fill: '#f59e0b', fontSize: 10 }}
                        />
                      )}
                      {curMktPrice > 0 && (
                        <ReferenceLine
                          y={curMktPrice}
                          zIndex={600}
                          stroke={strokeColor}
                          strokeDasharray="3 3"
                          strokeOpacity={0.75}
                          label={renderLivePriceLabel}
                        />
                      )}
                      {range === '1D' && prevClose > 0 && (
                        <ReferenceLine
                          y={prevClose}
                          zIndex={600}
                          stroke="#64748b"
                          strokeDasharray="3 3"
                          strokeOpacity={0.75}
                          label={renderPrevCloseLabel}
                        />
                      )}
                      <Area
                        type="linear"
                        dataKey="price"
                        stroke={strokeColor}
                        strokeWidth={2}
                        fill="url(#stockDetailGrad)"
                        dot={false}
                        isAnimationActive
                        animationDuration={550}
                        animationEasing="ease-out"
                      />
                      {lastPoint && (
                        <ReferenceDot
                          x={lastPoint.date}
                          y={lastPoint.price}
                          shape={renderLiveEndDot}
                        />
                      )}
                    </AreaChart>
                  )}
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs font-mono text-slate-400">
                  No market chart series available for {ticker}
                </div>
              )}
            </div>

            {/* Mobile-Only Range Selector Below Chart (Apple Stocks Style) */}
            <div className="md:hidden pt-1 flex justify-center">
              <SegmentedControl
                scrollable
                value={range}
                onChange={setRange}
                options={RANGES.map((r) => ({ id: r, label: r }))}
              />
            </div>
          </div>

          {/* Pies Containing This Holding */}
          <StockFinancialsSection financials={financials} loading={finLoading} />

          {data && data.pies.length > 0 && (
            <div className="md:p-5 md:rounded-xl md:bg-white md:dark:bg-[#101217] md:border md:border-slate-200 md:dark:border-[#1e222d] md:shadow-xs space-y-3">
              <div className="hidden md:flex items-center space-x-2">
                <PieChart className="w-4 h-4 text-sky-500" />
                <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
                  AutoInvest Pies Holding {ticker}
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {data.pies.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectPie?.(p.id)}
                    className="text-left p-3 rounded-lg bg-slate-50 dark:bg-[#0d0f14] hover:bg-slate-100 dark:hover:bg-[#141720] border border-slate-200/80 dark:border-[#1a1e28] hover:border-sky-300 dark:hover:border-sky-800/60 text-xs font-mono space-y-1 transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-sans font-semibold text-slate-900 dark:text-white truncate">{p.name}</span>
                      <div className="flex items-center space-x-1 shrink-0">
                        <span className="text-[0.6875rem] text-emerald-500">{p.status}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
                      </div>
                    </div>
                    <div className="flex justify-between text-[0.6875rem] text-slate-500 dark:text-zinc-400">
                      <span>Target: {(p.slice.targetShare * 100).toFixed(1)}%</span>
                      <span>Actual: {(p.slice.currentShare * 100).toFixed(1)}%</span>
                    </div>
                    <div className="flex justify-between text-[0.6875rem]">
                      <span className="text-slate-500 dark:text-zinc-400 privacy-mask">{fmt(p.slice.value)}</span>
                      <span className={p.slice.result >= 0 ? 'text-emerald-500' : 'text-rose-500'}>
                        {p.slice.result >= 0 ? '+' : ''}{fmt(p.slice.result)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Orders & Dividends for This Stock */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Orders */}
            <div className="rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
              <div className="p-3.5 border-b border-slate-200 dark:border-[#1e222d] bg-slate-50 dark:bg-[#0d0f14] flex items-center space-x-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider font-mono text-slate-900 dark:text-white">
                  Order History
                </h3>
                <span className="text-[0.625rem] font-mono rounded-md px-2 py-0.5 bg-slate-200/70 dark:bg-[#1a1e28] text-slate-700 dark:text-zinc-300">
                  {data?.orders.length ?? 0}
                </span>
              </div>
              <div className="overflow-x-auto max-h-72 overflow-y-auto">
                {data && data.orders.length > 0 ? (
                  <>
                    <div className="sm:hidden divide-y divide-slate-100 dark:divide-[#1a1d26]">
                      {data.orders.map((o) => {
                        const isSell = o.side === 'SELL';
                        return (
                          <div key={o.id} className="p-3 flex items-center justify-between gap-2 text-xs font-mono">
                            <div className="min-w-0">
                              <span className={`inline-flex items-center space-x-1 font-semibold ${isSell ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                                {isSell ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownLeft className="w-3 h-3" />}
                                <span>{o.side || 'BUY'}</span>
                              </span>
                              <div className="text-[0.625rem] text-slate-500 dark:text-zinc-400 mt-0.5">
                                {new Date(o.dateExecuted || o.dateCreated).toLocaleDateString()}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-semibold text-slate-900 dark:text-white privacy-mask">{fmt(o.filledValue)}</div>
                              <div className="text-[0.625rem] text-slate-500 dark:text-zinc-400 privacy-mask">
                                {o.filledQuantity.toLocaleString(undefined, { maximumFractionDigits: 4 })} sh
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <table className="hidden sm:table w-full text-left border-collapse text-xs font-mono">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[0.625rem] uppercase border-b border-slate-200 dark:border-[#1e222d]">
                          <th className="py-2 px-3">Date</th>
                          <th className="py-2 px-3">Side</th>
                          <th className="py-2 px-3 text-right">Qty</th>
                          <th className="py-2 px-3 text-right">Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[#1a1d26]">
                        {data.orders.map((o) => {
                          const isSell = o.side === 'SELL';
                          return (
                            <tr key={o.id} className="hover:bg-slate-50 dark:hover:bg-[#141720]">
                              <td className="py-2 px-3 text-slate-500 dark:text-zinc-400">
                                {new Date(o.dateExecuted || o.dateCreated).toLocaleDateString()}
                              </td>
                              <td className="py-2 px-3">
                                <span className={`inline-flex items-center space-x-1 px-1.5 py-0.5 rounded text-[0.625rem] font-semibold ${isSell ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                                  {isSell ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownLeft className="w-3 h-3" />}
                                  <span>{o.side || 'BUY'}</span>
                                </span>
                              </td>
                              <td className="py-2 px-3 text-right text-slate-700 dark:text-zinc-300 privacy-mask">
                                {o.filledQuantity.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                              </td>
                              <td className="py-2 px-3 text-right font-semibold text-slate-900 dark:text-white privacy-mask">
                                {fmt(o.filledValue)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </>
                ) : (
                  <div className="p-6 text-center text-xs text-slate-500 dark:text-zinc-400">No Orders Recorded for {ticker}</div>
                )}
              </div>
            </div>

            {/* Dividends */}
            <div className="rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
              <div className="p-3.5 border-b border-slate-200 dark:border-[#1e222d] bg-slate-50 dark:bg-[#0d0f14] flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Coins className="w-3.5 h-3.5 text-amber-500" />
                  <h3 className="text-xs font-semibold tracking-tight text-slate-900 dark:text-white">
                    Dividend Payouts
                  </h3>
                  <span className="text-[0.6875rem] font-mono rounded-md px-2 py-0.5 bg-slate-200/70 dark:bg-[#1a1e28] text-slate-700 dark:text-zinc-300">
                    {data?.dividends.length ?? 0}
                  </span>
                </div>
                <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 privacy-mask">
                  Total: {fmt(data?.totalDividendsReceived ?? 0)}
                </span>
              </div>
              <div className="overflow-x-auto max-h-72 overflow-y-auto">
                {data && data.dividends.length > 0 ? (
                  <>
                    <div className="sm:hidden divide-y divide-slate-100 dark:divide-[#1a1d26]">
                      {data.dividends.map((d) => (
                        <div key={d.id} className="p-3 flex items-center justify-between gap-2 text-xs font-mono">
                          <div className="min-w-0">
                            <div className="text-slate-900 dark:text-white font-semibold">
                              {new Date(d.paidOn).toLocaleDateString()}
                            </div>
                            <div className="text-[0.625rem] text-slate-500 dark:text-zinc-400 mt-0.5 privacy-mask">
                              {d.quantity} sh &bull; {fmt(d.grossAmountPerShare)}/sh
                            </div>
                          </div>
                          <div className="font-bold text-emerald-600 dark:text-emerald-400 shrink-0 privacy-mask">
                            +{fmt(d.amount)}
                          </div>
                        </div>
                      ))}
                    </div>
                    <table className="hidden sm:table w-full text-left border-collapse text-xs font-mono">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-[#0b0c10] text-slate-500 dark:text-zinc-400 text-[0.625rem] uppercase border-b border-slate-200 dark:border-[#1e222d]">
                          <th className="py-2 px-3">Date</th>
                          <th className="py-2 px-3 text-right">Shares</th>
                          <th className="py-2 px-3 text-right">Per Share</th>
                          <th className="py-2 px-3 text-right">Payout</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[#1a1d26]">
                        {data.dividends.map((d) => (
                          <tr key={d.id} className="hover:bg-slate-50 dark:hover:bg-[#141720]">
                            <td className="py-2 px-3 text-slate-500 dark:text-zinc-400">
                              {new Date(d.paidOn).toLocaleDateString()}
                            </td>
                            <td className="py-2 px-3 text-right text-slate-700 dark:text-zinc-300 privacy-mask">{d.quantity}</td>
                            <td className="py-2 px-3 text-right text-slate-600 dark:text-zinc-300">{fmt(d.grossAmountPerShare)}</td>
                            <td className="py-2 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400 privacy-mask">
                              +{fmt(d.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                ) : (
                  <div className="p-6 text-center text-xs text-slate-500 dark:text-zinc-400">No Dividend Payouts for {ticker}</div>
                )}
              </div>
            </div>
          </div>

          {/* Distribution: Country Exposure & Constituent Companies (ETFs only) */}
          {meta?.assetClass === 'ETF' && data?.distribution && (
            <StockEtfDistributionSection
              ticker={ticker}
              distribution={data.distribution}
              onSelectStock={onSelectStock}
            />
          )}
        </>
      )}

      <GlassPopover
        open={alertModalOpen}
        onClose={() => setAlertModalOpen(false)}
        title={`Price Alert • ${ticker}`}
        widthClass="w-80"
        className="p-4 space-y-3"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Bell className="w-4 h-4 text-sky-500" />
            <span className="text-sm font-bold text-slate-900 dark:text-white">Price Alert • {ticker}</span>
          </div>
          <button
            type="button"
            onClick={() => setAlertModalOpen(false)}
            className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
          >
            Cancel
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const target = Number(alertTargetInput);
            if (!target || target <= 0) return;
            hapticTap();
            addPriceAlert({
              ticker,
              name: meta?.name || ticker,
              assetType: 'STOCK',
              condition: alertCondition,
              targetPrice: target,
              currency: mktCurr || currency
            });
            setAlertModalOpen(false);
            showStatusToast(`Alert set for ${ticker}`);
          }}
          className="space-y-3"
        >
          <SegmentedControl
            value={alertCondition}
            onChange={setAlertCondition}
            options={[
              { id: 'BELOW', label: 'Drops Below' },
              { id: 'ABOVE', label: 'Rises Above' }
            ]}
          />
          <div>
            <label className="block text-[0.6875rem] font-medium text-slate-500 dark:text-zinc-400 mb-1">
              Target Price ({mktCurr || currency})
            </label>
            <input
              type="number"
              step="any"
              min="0"
              value={alertTargetInput}
              onChange={(e) => setAlertTargetInput(e.target.value)}
              className="w-full rounded-xl px-3 py-2 text-sm font-mono border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              required
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-sky-500 text-white text-xs font-semibold hover:opacity-95 active:scale-[0.98] transition cursor-pointer"
          >
            Save Price Alert
          </button>
        </form>
      </GlassPopover>
    </div>
  );
};
