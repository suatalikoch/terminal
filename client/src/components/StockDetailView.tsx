import React, { useEffect, useMemo, useState, useRef } from 'react';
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
  Globe,
  Building2,
  Search,
  Star
} from 'lucide-react';
import { InstrumentDetailResponse, InstrumentFinancials } from '../types';
import { ApiService } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { useContextMenu } from '../context/ContextMenuContext';
import { useConsent } from '../context/ConsentContext';
import { LiquidGlassLayer } from './LiquidGlass';
import { GlassPopover } from './GlassOverlay';
import { MobileSkeleton } from './AppleMotion';
import { HoldingLogo } from './HoldingLogo';
import { StockFinancialsSection } from './StockFinancialsSection';
import { RoundedBarCursor } from './RoundedBarCursor';
import { SegmentedControl } from './SegmentedControl';
import { TablePagination } from './TablePagination';
import { isInWatchlist, toggleWatchlistTicker } from '../utils/watchlist';
import { useIsMobile } from '../hooks/useIsMobile';
import { hapticSelection, hapticTap } from '../utils/haptics';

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

const DIST_COLORS = [
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#6366f1',
  '#84cc16',
  '#06b6d4'
];

const COUNTRY_ISO_CODES: Record<string, string> = {
  'United States': 'us',
  Japan: 'jp',
  'United Kingdom': 'gb',
  China: 'cn',
  Canada: 'ca',
  Taiwan: 'tw',
  Switzerland: 'ch',
  'Switzerland (Physical Vault)': 'ch',
  Germany: 'de',
  Netherlands: 'nl',
  France: 'fr',
  India: 'in',
  'South Korea': 'kr',
  Brazil: 'br',
  Sweden: 'se',
  Italy: 'it'
};

const CountryFlag: React.FC<{ country: string }> = ({ country }) => {
  const { consent } = useConsent();
  const code = COUNTRY_ISO_CODES[country];
  if (!code || !consent.thirdPartyEmbeds) {
    return <Globe aria-hidden="true" className="w-3.5 h-3.5 text-slate-400 inline-block shrink-0" />;
  }
  return (
    <img
      src={`https://flagcdn.com/w40/${code}.png`}
      alt={`${country} flag`}
      className="w-4 h-3 rounded-[2px] object-cover inline-block shrink-0 border border-slate-200/70 dark:border-zinc-700/70"
      loading="lazy"
    />
  );
};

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
  const [holdingSearch, setHoldingSearch] = useState('');
  const [holdingPage, setHoldingPage] = useState(1);
  const [holdingPageSize, setHoldingPageSize] = useState(25);
  const [watched, setWatched] = useState<boolean>(() => isInWatchlist(ticker));
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  const [scrubPoint, setScrubPoint] = useState<{ date: string; price: number } | null>(null);
  const lastScrubDateRef = useRef<string | null>(null);
  const heroRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const livePillYRef = useRef<number | null>(null);
  const prevPillYRef = useRef<number | null>(null);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const { openContextMenu } = useContextMenu();

  const curr = currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency === 'GBP' ? '£' : `${currency} `;
  const fmt = (n: number, c = curr) =>
    `${c}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  useEffect(() => {
    setHoldingSearch('');
    setHoldingPage(1);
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
    setHoldingPage(1);
  }, [holdingSearch, holdingPageSize]);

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

  const pos = data?.position;
  const meta = data?.metadata;
  const market = data?.market;
  const mktCurrCode = market?.marketCurrency || meta?.currency || currency;
  const mktCurr =
    mktCurrCode === 'EUR' ? '€' : mktCurrCode === 'USD' ? '$' : mktCurrCode === 'GBP' ? '£' : `${mktCurrCode} `;

  const periodPct = market?.periodChangePercent ?? 0;
  const isPeriodPos = periodPct >= 0;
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
      <div className="md:hidden sticky top-[calc(3.75rem+env(safe-area-inset-top))] z-20 flex items-center justify-between gap-2 pointer-events-none">
        <button
          type="button"
          onClick={() => {
            hapticTap();
            onBack();
          }}
          aria-label="Go Back"
          className="pointer-events-auto relative h-11 w-11 rounded-full flex items-center justify-center text-slate-800 dark:text-zinc-100 shadow-[0_8px_24px_-6px_rgba(0,0,0,0.28)] cursor-pointer active:scale-[0.94] transition-transform"
        >
          <LiquidGlassLayer variant="dock" className="rounded-full" />
          <ArrowLeft className="relative z-10 w-5 h-5" />
        </button>

        {scrolledPastHero && displayHeroPrice > 0 && (
          <div className="pointer-events-auto relative px-3.5 py-2 rounded-full shadow-[0_8px_24px_-6px_rgba(0,0,0,0.28)] flex items-center space-x-2 min-w-0 animate-apple-pop">
            <LiquidGlassLayer variant="dock" className="rounded-full" />
            <span className="relative z-10 text-xs font-bold text-slate-900 dark:text-white tracking-tight truncate">{ticker}</span>
            <span className="relative z-10 text-xs font-mono font-semibold text-slate-900 dark:text-zinc-100 tabular-nums shrink-0">
              {fmt(displayHeroPrice, mktCurr)}
            </span>
            <span
              className={`relative z-10 text-[0.625rem] font-mono font-semibold shrink-0 ${
                periodPct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {periodPct >= 0 ? '+' : ''}{periodPct.toFixed(2)}%
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            hapticTap();
            setWatched(toggleWatchlistTicker(ticker));
          }}
          title={watched ? 'In Watchlist' : 'Add to Watchlist'}
          aria-label={watched ? 'Remove from Watchlist' : 'Add to Watchlist'}
          className={`pointer-events-auto relative h-11 w-11 rounded-full flex items-center justify-center shadow-[0_8px_24px_-6px_rgba(0,0,0,0.28)] cursor-pointer active:scale-[0.94] transition-transform ${
            watched ? 'text-amber-500 dark:text-amber-400' : 'text-slate-700 dark:text-zinc-200'
          }`}
        >
          <LiquidGlassLayer variant="dock" className="rounded-full" />
          <Star className={`relative z-10 w-5 h-5 ${watched ? 'fill-current' : ''}`} />
        </button>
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

        <button
          type="button"
          onClick={() => {
            hapticTap();
            setWatched(toggleWatchlistTicker(ticker));
          }}
          title={watched ? 'In Watchlist' : 'Add to Watchlist'}
          aria-label={watched ? 'Remove from Watchlist' : 'Add to Watchlist'}
          className={`relative z-10 h-8 px-2.5 sm:px-3 rounded-lg border text-xs font-medium inline-flex items-center justify-center space-x-1.5 transition active:scale-[0.95] cursor-pointer shrink-0 ${
            watched
              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-600 dark:text-amber-400'
              : 'bg-white dark:bg-[#101217] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border-slate-200 dark:border-[#1e222d] text-slate-700 dark:text-zinc-200'
          }`}
        >
          <Star className={`w-3.5 h-3.5 ${watched ? 'fill-current' : ''}`} />
          <span>{watched ? 'In Watchlist' : 'Add to Watchlist'}</span>
        </button>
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
                <div className="text-xs font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                  {scrubPoint.date}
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
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Position Value</div>
              <div className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-1 privacy-mask">
                {pos ? fmt(pos.value) : 'Not Held'}
              </div>
              <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 mt-0.5 privacy-mask">
                {pos
                  ? `${pos.quantity.toLocaleString(undefined, { maximumFractionDigits: 4 })} shares (${pos.weight}% weight)`
                  : '0 shares'}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Cost Basis & Avg Price</div>
              <div className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-1 privacy-mask">
                {pos ? fmt(pos.averagePrice) : '—'}
              </div>
              <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 mt-0.5 privacy-mask">
                {pos ? `Invested: ${fmt(pos.invested)}` : 'No active cost basis'}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Unrealized P&L</div>
              <div className={`text-lg font-bold font-mono mt-1 privacy-mask ${isPplPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {pos ? `${isPplPos ? '+' : ''}${fmt(pos.ppl)}` : '—'}
              </div>
              <div className={`text-[0.6875rem] font-mono mt-0.5 ${isPplPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {pos ? `${isPplPos ? '+' : ''}${pos.returnPercent}% return` : '—'}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] space-y-1.5">
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">52-Week Range</div>
              <div className="flex justify-between text-xs font-mono font-semibold text-slate-900 dark:text-white">
                <span>{w52Low > 0 ? fmt(w52Low, mktCurr) : '—'}</span>
                <span>{w52High > 0 ? fmt(w52High, mktCurr) : '—'}</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-[#1a1e28] relative overflow-hidden">
                <div className="h-full bg-sky-500 rounded-full animate-progress" style={{ width: `${w52PosPct}%` }} />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Day Range & Volume</div>
              <div className="text-sm font-bold font-mono text-slate-900 dark:text-white mt-1">
                {market && market.dayLow > 0 ? `${fmt(market.dayLow, mktCurr)} – ${fmt(market.dayHigh, mktCurr)}` : '—'}
              </div>
              <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">
                Vol: {market && market.regularMarketVolume > 0 ? market.regularMarketVolume.toLocaleString() : '—'}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
              <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Dividends & Yield</div>
              <div className="text-lg font-bold font-mono text-amber-500 dark:text-amber-400 mt-1">
                {pos?.estimatedDividendYield ?? meta?.dividendYield ?? 0}%
              </div>
              <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 mt-0.5 privacy-mask">
                Received: {fmt(data?.totalDividendsReceived ?? 0)}
                {meta?.expenseRatio !== undefined ? ` • TER ${meta.expenseRatio}%` : ''}
              </div>
            </div>
          </div>

          {/* Price History Chart */}
          <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3">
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

                <div className="relative shrink-0" ref={menuRef}>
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
                    title="Chart Display"
                    widthClass="w-56"
                    contentClassName="space-y-3"
                  >
                      <div className="text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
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
            </div>

            <div
              className="h-48 sm:h-64 touch-pan-y"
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
                            <div className="relative p-2.5 rounded-2xl text-xs font-mono shadow-[0_14px_34px_-8px_rgba(0,0,0,0.5)] text-slate-900 dark:text-zinc-100 overflow-hidden">
                              <LiquidGlassLayer variant="tooltip" className="rounded-2xl" />
                              <div className="relative z-10 space-y-1">
                              <div className="text-[0.625rem] text-slate-500 dark:text-zinc-400">{pt.date}</div>
                              <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[0.6875rem]">
                                <span className="text-slate-400">O: <span className="text-slate-900 dark:text-white">{fmt(pt.open, mktCurr)}</span></span>
                                <span className="text-slate-400">H: <span className="text-slate-900 dark:text-white">{fmt(pt.high, mktCurr)}</span></span>
                                <span className="text-slate-400">L: <span className="text-slate-900 dark:text-white">{fmt(pt.low, mktCurr)}</span></span>
                                <span className="text-slate-400">C: <span className={`font-bold ${isUp ? 'text-emerald-500' : 'text-rose-500'}`}>{fmt(pt.close, mktCurr)}</span></span>
                              </div>
                              </div>
                            </div>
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
                            <div className="relative p-2.5 rounded-2xl text-xs font-mono shadow-[0_14px_34px_-8px_rgba(0,0,0,0.5)] text-slate-900 dark:text-zinc-100 overflow-hidden">
                              <LiquidGlassLayer variant="tooltip" className="rounded-2xl" />
                              <div className="relative z-10 space-y-1">
                              <div className="text-[0.625rem] text-slate-500 dark:text-zinc-400">{pt.date}</div>
                              <div className="font-bold text-slate-900 dark:text-white">{fmt(pt.price, mktCurr)}</div>
                              </div>
                            </div>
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
            <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3">
              <div className="flex items-center space-x-2">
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
                        <span className="text-[0.625rem] text-emerald-500">{p.status}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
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
                  <div className="p-6 text-center text-xs font-mono text-slate-400">No orders recorded for {ticker}</div>
                )}
              </div>
            </div>

            {/* Dividends */}
            <div className="rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]">
              <div className="p-3.5 border-b border-slate-200 dark:border-[#1e222d] bg-slate-50 dark:bg-[#0d0f14] flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Coins className="w-3.5 h-3.5 text-amber-500" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider font-mono text-slate-900 dark:text-white">
                    Dividend Payouts
                  </h3>
                  <span className="text-[0.625rem] font-mono rounded-md px-2 py-0.5 bg-slate-200/70 dark:bg-[#1a1e28] text-slate-700 dark:text-zinc-300">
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
                  <div className="p-6 text-center text-xs font-mono text-slate-400">No dividend payouts recorded for {ticker}</div>
                )}
              </div>
            </div>
          </div>

          {/* Distribution: Country Exposure & Constituent Companies (ETFs only) */}
          {meta?.assetClass === 'ETF' && data?.distribution && (data.distribution.countries.length > 0 || data.distribution.holdings.length > 0) && (
            <div className="space-y-4">
              {/* By Country */}
              {data.distribution.countries.length > 0 && (
                <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3">
                  <div className="flex items-center space-x-2">
                    <Globe className="w-4 h-4 text-sky-500" />
                    <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
                      Geographic Distribution (By Country)
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {data.distribution.countries.map((c, idx) => {
                      const barColor = DIST_COLORS[idx % DIST_COLORS.length];
                      return (
                        <div key={c.country} className="space-y-1">
                          <div className="flex items-center justify-between text-xs font-mono">
                            <span className="font-sans font-medium text-slate-700 dark:text-zinc-200 flex items-center space-x-1.5">
                              <CountryFlag country={c.country} />
                              <span>{c.country}</span>
                            </span>
                            <span className="font-semibold text-slate-900 dark:text-white">{c.percentage}%</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-[#1a1e28] overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${Math.min(100, c.percentage)}%`, backgroundColor: barColor }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* By Company / Constituent Holdings */}
              {data.distribution.holdings.length > 0 && (() => {
                const q = holdingSearch.trim().toLowerCase();
                const filteredHoldings = q
                  ? data.distribution.holdings.filter(
                      (h) =>
                        h.ticker.toLowerCase().includes(q) ||
                        h.name.toLowerCase().includes(q) ||
                        h.country.toLowerCase().includes(q)
                    )
                  : data.distribution.holdings;
                const totalHoldings = filteredHoldings.length;
                const effSize = holdingPageSize === 0 ? Math.max(1, totalHoldings) : holdingPageSize;
                const totalPages = Math.max(1, Math.ceil(totalHoldings / effSize));
                const safePage = Math.min(holdingPage, totalPages);
                const pageHoldings =
                  holdingPageSize === 0
                    ? filteredHoldings
                    : filteredHoldings.slice((safePage - 1) * effSize, safePage * effSize);

                return (
                  <div className="rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
                    <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e222d] bg-slate-50 dark:bg-[#0d0f14] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center space-x-2">
                        <Building2 className="w-4 h-4 text-emerald-500" />
                        <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
                          Holdings Distribution (By Company)
                        </h3>
                        <span className="text-[0.625rem] font-mono rounded-md px-2 py-0.5 bg-slate-200/70 dark:bg-[#1a1e28] text-slate-700 dark:text-zinc-300">
                          {totalHoldings}
                        </span>
                      </div>

                      <div className="relative w-full sm:w-auto">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={holdingSearch}
                          onChange={(e) => setHoldingSearch(e.target.value)}
                          placeholder="Search company or ticker..."
                          className="w-full sm:w-56 pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition"
                        />
                      </div>
                    </div>

                    <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {pageHoldings.map((h, idx) => {
                        const barColor = DIST_COLORS[((safePage - 1) * effSize + idx) % DIST_COLORS.length];
                        return (
                          <button
                            key={h.ticker}
                            type="button"
                            onClick={() => onSelectStock?.(h.ticker)}
                            className="text-left p-3 rounded-lg bg-slate-50 dark:bg-[#0d0f14] hover:bg-slate-100 dark:hover:bg-[#141720] border border-slate-200/80 dark:border-[#1a1e28] hover:border-sky-300 dark:hover:border-sky-800/60 transition cursor-pointer space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center space-x-2.5 min-w-0">
                                <HoldingLogo ticker={h.ticker} logoUrl={h.logoUrl} name={h.name} />
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{h.name}</div>
                                  <div className="text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400 flex items-center space-x-1">
                                    <span>{h.ticker} &bull;</span>
                                    <CountryFlag country={h.country} />
                                    <span>{h.country}</span>
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center space-x-1.5 shrink-0 font-mono text-xs font-bold text-slate-900 dark:text-white">
                                <span>{h.percentage}%</span>
                                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                              </div>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-[#1a1e28] overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{ width: `${Math.min(100, h.percentage * 4)}%`, backgroundColor: barColor }}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <TablePagination
                      totalItems={totalHoldings}
                      page={safePage}
                      pageSize={holdingPageSize}
                      onPageChange={setHoldingPage}
                      onPageSizeChange={setHoldingPageSize}
                    />
                  </div>
                );
              })()}
            </div>
          )}
        </>
      )}
    </div>
  );
};
