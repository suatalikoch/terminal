import React, { useMemo, useState, useEffect, useRef } from 'react';
import { LayoutGrid, Settings, RefreshCw } from 'lucide-react';
import { EnrichedPosition } from '../types';
import { HoldingLogo } from './HoldingLogo';
import { ApiService } from '../services/api';
import { GlassTooltipCard } from './LiquidGlass';
import { SegmentedControl } from './SegmentedControl';
import { GlassPopover } from './GlassOverlay';

interface PortfolioHeatmapProps {
  positions: EnrichedPosition[];
  currency: string;
  onSelectStock?: (ticker: string) => void;
}

type HeatmapRange = 'ALL_TIME' | '1D' | '1W' | '1M' | '3M' | 'YTD' | '1Y';
type HeatmapSizing = 'VALUE' | 'PERFORMANCE' | 'EQUAL';

const HEATMAP_RANGES: Array<{ id: HeatmapRange; label: string }> = [
  { id: 'ALL_TIME', label: 'All Time' },
  { id: '1D', label: '1 Day' },
  { id: '1W', label: '1 Week' },
  { id: '1M', label: '1 Month' },
  { id: '3M', label: '3 Months' },
  { id: 'YTD', label: 'YTD' },
  { id: '1Y', label: '1 Year' }
];

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface LayoutNode<T> {
  item: T;
  rect: Rect;
}

function squarify<T extends { areaValue: number }>(items: T[], container: Rect): LayoutNode<T>[] {
  const sorted = [...items]
    .filter((i) => i.areaValue > 0)
    .sort((a, b) => b.areaValue - a.areaValue);

  const total = sorted.reduce((s, i) => s + i.areaValue, 0);
  if (total <= 0 || sorted.length === 0) return [];

  const result: LayoutNode<T>[] = [];
  let remaining = [...sorted];
  let rect = { ...container };
  let remTotal = total;

  while (remaining.length > 0 && rect.w > 0 && rect.h > 0) {
    const isHorizontal = rect.w >= rect.h;
    const side = isHorizontal ? rect.h : rect.w;

    const row: T[] = [];
    let rowSum = 0;
    let bestAspect = Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const candidate = remaining[i];
      const nextSum = rowSum + candidate.areaValue;
      const rowArea = (nextSum / remTotal) * rect.w * rect.h;
      const rowThickness = rowArea / side;

      let maxAspect = 0;
      const testRow = [...row, candidate];
      for (const item of testRow) {
        const itemArea = (item.areaValue / nextSum) * rowArea;
        const itemLen = rowThickness > 0 ? itemArea / rowThickness : side;
        const aspect = Math.max(rowThickness / (itemLen || 1), itemLen / (rowThickness || 1));
        if (aspect > maxAspect) maxAspect = aspect;
      }

      if (maxAspect <= bestAspect || row.length === 0) {
        row.push(candidate);
        rowSum = nextSum;
        bestAspect = maxAspect;
      } else {
        break;
      }
    }

    const rowFraction = rowSum / remTotal;
    const rowThickness = isHorizontal ? rect.w * rowFraction : rect.h * rowFraction;
    let offset = 0;

    for (const item of row) {
      const itemFraction = item.areaValue / rowSum;
      const itemLen = (isHorizontal ? rect.h : rect.w) * itemFraction;
      const nodeRect: Rect = isHorizontal
        ? { x: rect.x, y: rect.y + offset, w: rowThickness, h: itemLen }
        : { x: rect.x + offset, y: rect.y, w: itemLen, h: rowThickness };

      result.push({ item, rect: nodeRect });
      offset += itemLen;
    }

    if (isHorizontal) {
      rect = { x: rect.x + rowThickness, y: rect.y, w: rect.w - rowThickness, h: rect.h };
    } else {
      rect = { x: rect.x, y: rect.y + rowThickness, w: rect.w, h: rect.h - rowThickness };
    }

    remaining = remaining.slice(row.length);
    remTotal -= rowSum;
  }

  return result;
}

function getTileStyle(returnPct: number) {
  if (returnPct >= 15) {
    return 'bg-emerald-500/25 dark:bg-emerald-500/28 border-emerald-500/40 text-emerald-950 dark:text-emerald-50';
  }
  if (returnPct >= 3) {
    return 'bg-emerald-500/18 dark:bg-emerald-500/20 border-emerald-500/30 text-emerald-950 dark:text-emerald-50';
  }
  if (returnPct > 0.05) {
    return 'bg-emerald-500/10 dark:bg-emerald-500/12 border-emerald-500/20 text-slate-900 dark:text-zinc-100';
  }
  if (returnPct <= -10) {
    return 'bg-rose-500/25 dark:bg-rose-500/28 border-rose-500/40 text-rose-950 dark:text-rose-50';
  }
  if (returnPct <= -2) {
    return 'bg-rose-500/16 dark:bg-rose-500/20 border-rose-500/30 text-rose-950 dark:text-rose-50';
  }
  if (returnPct < -0.05) {
    return 'bg-rose-500/10 dark:bg-rose-500/12 border-rose-500/20 text-slate-900 dark:text-zinc-100';
  }
  return 'bg-slate-200/60 dark:bg-[#1a1f2c] border-slate-300/70 dark:border-[#2a3142] text-slate-900 dark:text-zinc-100';
}

export const PortfolioHeatmap: React.FC<PortfolioHeatmapProps> = React.memo(({ positions, currency, onSelectStock }) => {
  const [range, setRange] = useState<HeatmapRange>(() => {
    const saved = localStorage.getItem('p212_heatmap_range') as HeatmapRange | null;
    return saved && HEATMAP_RANGES.some((r) => r.id === saved) ? saved : '1D';
  });
  const [sizing, setSizing] = useState<HeatmapSizing>(() => {
    const saved = localStorage.getItem('p212_heatmap_sizing') as HeatmapSizing | null;
    return saved === 'EQUAL' || saved === 'PERFORMANCE' || saved === 'VALUE' ? saved : 'VALUE';
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rangeChanges, setRangeChanges] = useState<Record<string, number>>({});
  const [loadingRange, setLoadingRange] = useState(false);
  const [hovered, setHovered] = useState<EnrichedPosition | null>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number; w: number; h: number }>({
    x: 0,
    y: 0,
    w: 1000,
    h: 420
  });
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem('p212_heatmap_range', range);
    if (range === 'ALL_TIME') {
      setRangeChanges({});
      setLoadingRange(false);
      return;
    }
    let cancelled = false;
    setLoadingRange(true);
    ApiService.getHeatmap(range)
      .then((res) => {
        if (!cancelled) setRangeChanges(res.changes || {});
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingRange(false);
      });
    return () => {
      cancelled = true;
    };
  }, [range]);

  useEffect(() => {
    localStorage.setItem('p212_heatmap_sizing', sizing);
  }, [sizing]);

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

  const curr =
    currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency === 'GBP' ? '£' : `${currency} `;
  const fmt = (n: number) =>
    `${curr}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const getDisplayReturn = (pos: EnrichedPosition) => {
    if (range === 'ALL_TIME') return pos.returnPercent;
    return rangeChanges[pos.ticker] ?? 0;
  };

  const rangeLabel = HEATMAP_RANGES.find((r) => r.id === range)?.label || 'All Time';

  const sectorLayouts = useMemo(() => {
    const sectorMap = new Map<string, EnrichedPosition[]>();
    positions.forEach((p) => {
      if (p.value <= 0) return;
      const list = sectorMap.get(p.sector) || [];
      list.push(p);
      sectorMap.set(p.sector, list);
    });

    const getAreaVal = (p: EnrichedPosition) => {
      if (sizing === 'EQUAL') return 1;
      if (sizing === 'PERFORMANCE') return Math.max(0.25, Math.abs(getDisplayReturn(p)));
      return p.value;
    };

    const sectorNodes = Array.from(sectorMap.entries()).map(([sector, items]) => ({
      sector,
      items,
      areaValue: items.reduce((s, p) => s + getAreaVal(p), 0)
    }));

    const outer = squarify(sectorNodes, { x: 0, y: 0, w: 100, h: 100 });

    return outer.map(({ item, rect }) => {
      const innerItems = item.items.map((p) => ({
        ...p,
        areaValue: getAreaVal(p)
      }));
      const tiles = squarify(innerItems, { x: 0, y: 0, w: 100, h: 100 });
      return {
        sector: item.sector,
        rect,
        tiles
      };
    });
  }, [positions, sizing, range, rangeChanges]);

  if (!positions || positions.length === 0) return null;

  return (
    <div className="md:p-5 md:rounded-xl md:bg-white md:dark:bg-[#101217] md:border md:border-slate-200 md:dark:border-[#1e222d] md:shadow-xs space-y-3 md:space-y-4 relative">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center space-x-2">
          <LayoutGrid className="w-4 h-4 text-sky-500" />
          <h2 className="text-xs sm:text-sm font-semibold tracking-tight uppercase text-slate-900 dark:text-white">
            Portfolio Heatmap &mdash; {rangeLabel}
          </h2>
          {loadingRange && <RefreshCw className="w-3.5 h-3.5 animate-spin text-sky-500" />}
        </div>

        <div className="flex items-center space-x-3">
          {/* Subtle Apple semantic scale */}
          <div className="hidden sm:flex items-center space-x-2 text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400">
            <span>Loss</span>
            <div className="flex items-center space-x-1">
              <span className="w-3.5 h-2.5 rounded-xs bg-rose-500/30 border border-rose-500/40" />
              <span className="w-3.5 h-2.5 rounded-xs bg-rose-500/15 border border-rose-500/25" />
              <span className="w-3.5 h-2.5 rounded-xs bg-slate-300/60 dark:bg-[#1a1f2c] border border-slate-300 dark:border-[#2a3142]" />
              <span className="w-3.5 h-2.5 rounded-xs bg-emerald-500/15 border border-emerald-500/25" />
              <span className="w-3.5 h-2.5 rounded-xs bg-emerald-500/30 border border-emerald-500/40" />
            </div>
            <span>Gain</span>
          </div>

          {/* Gear Settings Popover */}
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setSettingsOpen((prev) => !prev)}
              title="Heatmap Settings"
              aria-label="Heatmap Settings"
              className={`h-10 w-10 md:h-8 md:w-8 flex items-center justify-center rounded-lg border transition active:scale-[0.98] cursor-pointer ${
                settingsOpen
                  ? 'bg-sky-50 dark:bg-[#161c2c] text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800/50'
                  : 'bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border-slate-200 dark:border-[#242838] text-slate-600 dark:text-zinc-300'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>

            <GlassPopover
              open={settingsOpen}
              onClose={() => setSettingsOpen(false)}
              title="Heatmap Settings"
              widthClass="w-60"
              className="p-3"
              contentClassName="space-y-3"
            >
                <div className="space-y-1.5">
                  <div className="text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Performance Horizon
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {HEATMAP_RANGES.map((r) => (
                      <button
                        key={r.id}
                        onClick={() => {
                          setRange(r.id);
                          setSettingsOpen(false);
                        }}
                        className={`px-2.5 py-1.5 rounded-md text-xs text-left transition cursor-pointer ${
                          range === r.id
                            ? 'bg-sky-50 dark:bg-[#202738] text-sky-700 dark:text-sky-400 font-semibold'
                            : 'text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-[#1a1f2c]'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-[#1e222d] space-y-1.5">
                  <div className="text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Tile Sizing
                  </div>
                  <SegmentedControl
                    fullWidth
                    size="xs"
                    value={sizing}
                    onChange={setSizing}
                    options={[
                      { id: 'VALUE', label: 'Value' },
                      { id: 'PERFORMANCE', label: 'Move %' },
                      { id: 'EQUAL', label: 'Equal' }
                    ]}
                  />
                </div>
            </GlassPopover>
          </div>
        </div>
      </div>

      {/* Treemap Canvas */}
      <div
        className="relative w-full h-[380px] sm:h-[460px] rounded-xl bg-slate-50 dark:bg-[#08090c] border border-slate-200/80 dark:border-[#1a1e28] overflow-hidden p-1 sm:p-1.5"
        onMouseLeave={() => setHovered(null)}
        onMouseMove={(e) => {
          const bounds = e.currentTarget.getBoundingClientRect();
          setPointer({
            x: e.clientX - bounds.left,
            y: e.clientY - bounds.top,
            w: bounds.width,
            h: bounds.height
          });
        }}
      >
        <div className="relative w-full h-full">
          {sectorLayouts.map(({ sector, rect, tiles }) => (
            <div
              key={sector}
              style={{
                left: `${rect.x}%`,
                top: `${rect.y}%`,
                width: `${rect.w}%`,
                height: `${rect.h}%`
              }}
              className="absolute p-0.5 sm:p-1"
            >
              <div className="w-full h-full rounded-lg bg-white/70 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1e222d] flex flex-col overflow-hidden p-0.5 sm:p-1">
                <div className="px-1 sm:px-1.5 pb-0.5 sm:pb-1 text-[0.625rem] sm:text-[0.625rem] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 truncate shrink-0">
                  {sector}
                </div>

                <div className="relative flex-1 w-full">
                  {tiles.map(({ item: pos, rect: tRect }) => {
                    const approxW = (rect.w * tRect.w) / 100;
                    const approxH = (rect.h * tRect.h) / 100;
                    const approxArea = approxW * approxH;
                    const isLarge = approxArea > 4.2 && approxH >= 18 && approxW >= 16;
                    const isMedium = approxArea > 1.6 && approxH >= 8 && approxW >= 7;
                    const isTiny = approxArea < 0.7 || approxH < 5.5 || approxW < 5.5;
                    const showLogo = approxH >= 15 && approxW >= 11 && (isLarge || isMedium);
                    const isShortRow = !showLogo && approxH < 12 && approxW >= 16;
                    const cleanSym = pos.ticker
                      .replace(/_US_EQ$/i, '')
                      .replace(/[a-z]?_EQ$/i, '')
                      .toUpperCase();
                    const pct = getDisplayReturn(pos);
                    const gain = pct >= 0;

                    return (
                      <div
                        key={pos.ticker}
                        style={{
                          left: `${tRect.x}%`,
                          top: `${tRect.y}%`,
                          width: `${tRect.w}%`,
                          height: `${tRect.h}%`
                        }}
                        onMouseEnter={() => setHovered(pos)}
                        onClick={() => onSelectStock?.(pos.ticker)}
                        className="absolute p-0.5"
                      >
                        <div
                          className={`w-full h-full rounded-md border backdrop-blur-xs flex ${
                            isShortRow ? 'flex-row gap-1.5' : 'flex-col'
                          } items-center justify-center text-center px-1 overflow-hidden transition-all duration-150 hover:brightness-110 hover:z-10 cursor-pointer ${getTileStyle(
                            pct
                          )}`}
                        >
                          {showLogo && isLarge && (
                            <div className="mb-1.5 scale-90 sm:scale-100">
                              <HoldingLogo ticker={pos.ticker} logoUrl={pos.logoUrl} name={pos.name} />
                            </div>
                          )}

                          {showLogo && !isLarge && isMedium && (
                            <div className="mb-1 scale-75">
                              <HoldingLogo ticker={pos.ticker} logoUrl={pos.logoUrl} name={pos.name} />
                            </div>
                          )}

                          {!isTiny && (
                            <div
                              className={`font-bold tracking-tight leading-tight truncate max-w-full ${
                                isLarge ? 'text-xs sm:text-sm' : isMedium ? 'text-[0.6875rem]' : 'text-[0.625rem]'
                              }`}
                            >
                              {cleanSym === 'FB' ? 'META' : cleanSym}
                            </div>
                          )}

                          {isMedium && (
                            <div
                              className={`font-mono font-semibold leading-tight ${isShortRow ? '' : 'mt-0.5'} ${
                                isLarge ? 'text-[0.6875rem]' : 'text-[0.625rem]'
                              } ${
                                gain ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
                              }`}
                            >
                              {gain ? '+' : ''}
                              {pct}%
                            </div>
                          )}

                          {isLarge && (
                            <div className="text-[0.625rem] font-mono text-slate-600 dark:text-zinc-400 mt-0.5 privacy-mask">
                              {pos.weight}% &bull; {fmt(pos.value)}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Floating Apple Surface 4 Tooltip */}
        {hovered && (
          <div
            style={{
              left: pointer.x + 240 > pointer.w ? Math.max(8, pointer.x - 230) : pointer.x + 14,
              top: pointer.y + 135 > pointer.h ? Math.max(8, pointer.y - 125) : Math.max(8, pointer.y + 14)
            }}
            className="pointer-events-none absolute z-20"
          >
            <GlassTooltipCard className="p-3 min-w-[210px]" contentClassName="space-y-1.5">
            <div className="flex items-center space-x-2 border-b border-slate-200/80 dark:border-zinc-800 pb-1.5">
              <HoldingLogo ticker={hovered.ticker} logoUrl={hovered.logoUrl} name={hovered.name} />
              <div className="min-w-0 font-sans">
                <div className="font-semibold text-slate-900 dark:text-white truncate max-w-40">{hovered.name}</div>
                <div className="text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400">
                  {hovered.ticker} &bull; {hovered.sector}
                </div>
              </div>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-zinc-400">Value:</span>
              <span className="font-bold text-slate-900 dark:text-white privacy-mask">{fmt(hovered.value)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-zinc-400">Weight:</span>
              <span className="text-slate-700 dark:text-zinc-200">{hovered.weight}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-zinc-400">{rangeLabel}:</span>
              <span
                className={`font-bold ${
                  getDisplayReturn(hovered) >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {getDisplayReturn(hovered) >= 0 ? '+' : ''}
                {getDisplayReturn(hovered)}%
              </span>
            </div>
            </GlassTooltipCard>
          </div>
        )}
      </div>
    </div>
  );
});
