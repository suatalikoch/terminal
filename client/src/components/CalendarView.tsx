import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Coins, Landmark, RefreshCw, TrendingUp, Settings, ChevronLeft, ChevronRight } from 'lucide-react';
import { ApiService } from '../services/api';
import { UnifiedCalendarEvent } from '../types';
import { HoldingLogo } from './HoldingLogo';
import { SegmentedControl } from './SegmentedControl';
import { GlassPopover } from './GlassOverlay';
import { LiquidGlassLayer } from './LiquidGlass';
import { MobileSkeleton } from './AppleMotion';
import { hapticTap } from '../utils/haptics';

interface CalendarViewProps {
  currency: string;
  onSelectStock: (ticker: string) => void;
}

type EventFilter = 'ALL' | 'DIVIDEND' | 'EARNINGS' | 'MACRO';
type CalendarViewMode = 'TIMELINE' | 'MONTH';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const FILTERS: Array<{ id: EventFilter; label: string }> = [
  { id: 'ALL', label: 'All Events' },
  { id: 'DIVIDEND', label: 'Dividends' },
  { id: 'EARNINGS', label: 'Earnings' },
  { id: 'MACRO', label: 'Macro & Banks' }
];

function formatDateHeading(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

export const CalendarView: React.FC<CalendarViewProps> = ({ currency, onSelectStock }) => {
  const [events, setEvents] = useState<UnifiedCalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<EventFilter>('ALL');
  const [viewMode, setViewMode] = useState<CalendarViewMode>(() => {
    return localStorage.getItem('p212_calendar_view_mode') === 'MONTH' ? 'MONTH' : 'TIMELINE';
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);
  const [monthCursor, setMonthCursor] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem('p212_calendar_view_mode', viewMode);
  }, [viewMode]);

  useEffect(() => {
    if (!settingsOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [settingsOpen]);

  const curr = currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency === 'GBP' ? '£' : `${currency} `;

  const loadEvents = async () => {
    setLoading(true);
    try {
      const res = await ApiService.getUnifiedCalendar();
      setEvents(res.events || []);
    } catch {
      setEvents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  const filtered = useMemo(() => {
    if (filter === 'ALL') return events;
    return events.filter((e) => e.type === filter);
  }, [events, filter]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, UnifiedCalendarEvent[]>();
    for (const ev of filtered) {
      const list = map.get(ev.date) || [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const eventsByDateMap = useMemo(() => {
    const map = new Map<string, UnifiedCalendarEvent[]>();
    for (const ev of filtered) {
      const list = map.get(ev.date) || [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [filtered]);

  const monthCells = useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // Monday-first offset (0=Mon .. 6=Sun)
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ iso: null, day: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ iso, day: d });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ iso: null, day: null });
    }
    return cells;
  }, [monthCursor]);

  const counts = useMemo(() => ({
    all: events.length,
    dividend: events.filter((e) => e.type === 'DIVIDEND').length,
    earnings: events.filter((e) => e.type === 'EARNINGS').length,
    macro: events.filter((e) => e.type === 'MACRO').length
  }), [events]);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Mobile-Only iOS Large Title + Floating Liquid Glass Controls */}
      <div className="md:hidden px-1 pt-1 flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
            Events Calendar
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            {counts.all} upcoming 90-day events
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              hapticTap();
              void loadEvents();
            }}
            aria-label="Refresh Calendar"
            className="relative h-10 w-10 rounded-full flex items-center justify-center text-slate-700 dark:text-zinc-200 shadow-[0_8px_22px_-6px_rgba(0,0,0,0.28)] cursor-pointer active:scale-[0.94] transition-transform overflow-hidden"
          >
            <LiquidGlassLayer variant="dock" className="rounded-full" />
            <RefreshCw className={`relative z-10 w-4 h-4 ${loading ? 'animate-spin text-sky-500' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => {
              hapticTap();
              setViewMode((m) => (m === 'TIMELINE' ? 'MONTH' : 'TIMELINE'));
            }}
            aria-label="Switch Calendar View"
            className="relative h-10 w-10 rounded-full flex items-center justify-center text-sky-600 dark:text-sky-400 shadow-[0_8px_22px_-6px_rgba(0,0,0,0.28)] cursor-pointer active:scale-[0.94] transition-transform overflow-hidden"
          >
            <LiquidGlassLayer variant="dock" className="rounded-full" />
            <CalendarDays className="relative z-10 w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mobile-Only Horizontal Half-Card Peek KPI Strip */}
      <div className="md:hidden apple-scroll-peek -mx-3 px-3 flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
        <div className="w-[42vw] min-w-[144px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
          <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Ex-Dividends</div>
          <div className="text-lg font-bold font-mono text-amber-600 dark:text-amber-400 mt-0.5 tabular-nums">{counts.dividend}</div>
        </div>
        <div className="w-[42vw] min-w-[144px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
          <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Earnings</div>
          <div className="text-lg font-bold font-mono text-sky-600 dark:text-sky-400 mt-0.5 tabular-nums">{counts.earnings}</div>
        </div>
        <div className="w-[42vw] min-w-[144px] shrink-0 p-3.5 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d]">
          <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Macro &amp; Banks</div>
          <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">{counts.macro}</div>
        </div>
      </div>

      {/* Desktop KPI Strip (Unchanged) */}
      <div className="hidden md:grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">90-Day Events</div>
          <div className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-1">{counts.all}</div>
          <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">Scheduled &amp; projected</div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Ex-Dividends</div>
          <div className="text-lg font-bold font-mono text-amber-600 dark:text-amber-400 mt-1">{counts.dividend}</div>
          <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">From holding cadence</div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Earnings Windows</div>
          <div className="text-lg font-bold font-mono text-sky-600 dark:text-sky-400 mt-1">{counts.earnings}</div>
          <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">Quarterly equity calls</div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="text-[0.625rem] font-mono uppercase text-slate-500 dark:text-zinc-400">Macro &amp; Central Banks</div>
          <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">{counts.macro}</div>
          <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">CPI, NFP, FOMC &amp; ECB</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-2">
          <CalendarDays className="w-4 h-4 text-sky-500" />
          <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
            Upcoming Timeline
          </h2>
        </div>

        <div className="flex items-center space-x-2">
          <SegmentedControl
            scrollable
            value={filter}
            onChange={setFilter}
            options={FILTERS}
          />

          <button
            onClick={loadEvents}
            title="Refresh calendar"
            className="h-8 w-8 rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-600 dark:text-zinc-300 flex items-center justify-center transition active:scale-[0.98] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-sky-500' : ''}`} />
          </button>

          <div className="relative" ref={settingsRef}>
            <button
              type="button"
              onClick={() => setSettingsOpen((prev) => !prev)}
              title="Calendar View Settings"
              className={`h-8 w-8 rounded-lg border flex items-center justify-center transition active:scale-[0.98] cursor-pointer ${
                settingsOpen
                  ? 'bg-sky-50 dark:bg-[#161c2c] text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800/50'
                  : 'bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border-slate-200 dark:border-[#242838] text-slate-600 dark:text-zinc-300'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
            </button>

            <GlassPopover open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Calendar View" widthClass="w-52" className="p-3" contentClassName="space-y-2">
              <div className="text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Calendar View Mode
              </div>
              <SegmentedControl
                fullWidth
                value={viewMode}
                onChange={(m) => {
                  setViewMode(m);
                  setSettingsOpen(false);
                }}
                options={[
                  { id: 'TIMELINE', label: 'Timeline' },
                  { id: 'MONTH', label: 'Month Grid' }
                ]}
              />
            </GlassPopover>
          </div>
        </div>
      </div>

      {/* Events View */}
      {loading ? (
        <>
          <MobileSkeleton variant="list" />
          <div className="hidden md:flex h-48 items-center justify-center space-x-2 text-xs font-mono text-slate-500 dark:text-zinc-400">
            <RefreshCw className="w-4 h-4 animate-spin text-sky-500" />
            <span>Building calendar timeline...</span>
          </div>
        </>
      ) : viewMode === 'MONTH' ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs overflow-hidden">
            {/* Month Header */}
            <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1e222d] flex items-center justify-between">
              <div className="text-sm font-bold text-slate-900 dark:text-white font-mono">
                {monthCursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
              </div>
              <div className="flex items-center space-x-1.5">
                <button
                  type="button"
                  onClick={() => setMonthCursor((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
                  className="h-7 w-7 rounded-lg border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] flex items-center justify-center text-slate-600 dark:text-zinc-300 cursor-pointer"
                  title="Previous month"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setMonthCursor(new Date(now.getFullYear(), now.getMonth(), 1));
                  }}
                  className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] text-[0.6875rem] font-mono text-slate-700 dark:text-zinc-200 cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setMonthCursor((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
                  className="h-7 w-7 rounded-lg border border-slate-200 dark:border-[#242838] bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] flex items-center justify-center text-slate-600 dark:text-zinc-300 cursor-pointer"
                  title="Next month"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 border-b border-slate-200 dark:border-[#1e222d] bg-slate-50 dark:bg-[#0d0f14]">
              {WEEKDAYS.map((w) => (
                <div key={w} className="py-2 text-center text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  {w}
                </div>
              ))}
            </div>

            {/* Day Grid */}
            <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-[#1a1d26]">
              {monthCells.map((cell, idx) => {
                if (!cell.iso || cell.day === null) {
                  return <div key={`empty-${idx}`} className="min-h-[96px] bg-slate-50/40 dark:bg-[#0b0c10]/50" />;
                }
                const dayEvents = eventsByDateMap.get(cell.iso) || [];
                const todayIso = new Date().toISOString().slice(0, 10);
                const isToday = cell.iso === todayIso;
                const isSelected = cell.iso === selectedDay;

                return (
                  <div
                    key={cell.iso}
                    onClick={() => setSelectedDay(isSelected ? null : cell.iso)}
                    className={`min-h-[60px] sm:min-h-[96px] p-1 sm:p-1.5 transition-colors cursor-pointer flex flex-col gap-1 ${
                      isSelected
                        ? 'bg-sky-50/70 dark:bg-[#161c2c]'
                        : 'hover:bg-slate-50/80 dark:hover:bg-[#141720]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[0.625rem] sm:text-[0.6875rem] font-mono w-5 h-5 flex items-center justify-center rounded-full ${
                          isToday
                            ? 'bg-sky-500 text-white font-bold'
                            : 'text-slate-600 dark:text-zinc-300'
                        }`}
                      >
                        {cell.day}
                      </span>
                      {dayEvents.length > 0 && (
                        <span className="hidden sm:inline text-[0.625rem] font-mono text-slate-400 dark:text-zinc-500">
                          {dayEvents.length}
                        </span>
                      )}
                    </div>

                    {/* Compact dots on mobile */}
                    {dayEvents.length > 0 && (
                      <div className="sm:hidden flex flex-wrap gap-0.5 px-0.5">
                        {dayEvents.slice(0, 4).map((ev) => (
                          <span
                            key={ev.id}
                            className={`w-1.5 h-1.5 rounded-full ${
                              ev.type === 'DIVIDEND'
                                ? 'bg-amber-500'
                                : ev.type === 'EARNINGS'
                                  ? 'bg-sky-500'
                                  : 'bg-emerald-500'
                            }`}
                          />
                        ))}
                      </div>
                    )}

                    {/* Full event pills on sm+ */}
                    <div className="hidden sm:block space-y-1 overflow-hidden">
                      {dayEvents.slice(0, 3).map((ev) => {
                        const pillCls =
                          ev.type === 'DIVIDEND'
                            ? 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/60 dark:text-amber-400 dark:border-amber-800/50'
                            : ev.type === 'EARNINGS'
                              ? 'bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/60 dark:text-sky-400 dark:border-sky-800/50'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-400 dark:border-emerald-800/50';
                        return (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (ev.ticker) onSelectStock(ev.ticker);
                              else setSelectedDay(cell.iso);
                            }}
                            title={`${ev.title} — ${ev.subtitle}`}
                            className={`w-full text-left px-1.5 py-0.5 rounded border text-[0.625rem] font-mono truncate cursor-pointer ${pillCls}`}
                          >
                            {ev.ticker ? ev.ticker.replace(/_US_EQ$|_EQ$/, '') : ev.title}
                          </button>
                        );
                      })}
                      {dayEvents.length > 3 && (
                        <div className="text-[0.625rem] font-mono text-slate-400 px-1">
                          +{dayEvents.length - 3} more
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selected Day Event Details */}
          {selectedDay && (eventsByDateMap.get(selectedDay)?.length ?? 0) > 0 && (
            <div className="rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 dark:bg-[#0d0f14] border-b border-slate-200 dark:border-[#1e222d] flex items-center justify-between">
                <span className="text-xs font-mono font-semibold text-slate-900 dark:text-white">
                  {formatDateHeading(selectedDay)}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedDay(null)}
                  className="text-[0.625rem] font-mono text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-[#1a1d26]">
                {(eventsByDateMap.get(selectedDay) || []).map((ev) => (
                  <div
                    key={ev.id}
                    onClick={ev.ticker ? () => onSelectStock(ev.ticker!) : undefined}
                    className={`px-4 py-3 flex items-center justify-between gap-3 ${
                      ev.ticker ? 'hover:bg-slate-50 dark:hover:bg-[#141720] cursor-pointer' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{ev.title}</div>
                      <div className="text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 truncate">{ev.subtitle}</div>
                    </div>
                    {ev.estimatedAmount !== undefined && ev.estimatedAmount > 0 && (
                      <span className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400 shrink-0 privacy-mask">
                        ~{curr}{ev.estimatedAmount.toFixed(2)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : groupedByDate.length === 0 ? (
        <div className="p-8 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] text-center text-xs text-slate-500 dark:text-zinc-400">
          No upcoming events match this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDate.map(([date, dayEvents]) => (
            <div
              key={date}
              className="rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs overflow-hidden"
            >
              <div className="px-4 py-2.5 bg-slate-50 dark:bg-[#0d0f14] border-b border-slate-200 dark:border-[#1e222d] flex items-center justify-between">
                <span className="text-xs font-mono font-semibold text-slate-900 dark:text-white">
                  {formatDateHeading(date)}
                </span>
                <span className="text-[0.625rem] font-mono text-slate-500 dark:text-zinc-400">
                  {dayEvents.length} {dayEvents.length === 1 ? 'event' : 'events'}
                </span>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-[#1a1d26]">
                {dayEvents.map((ev) => {
                  const badge =
                    ev.type === 'DIVIDEND'
                      ? { label: 'DIVIDEND', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400', Icon: Coins }
                      : ev.type === 'EARNINGS'
                        ? { label: 'EARNINGS', cls: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400', Icon: TrendingUp }
                        : { label: 'MACRO', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400', Icon: Landmark };

                  return (
                    <div
                      key={ev.id}
                      onClick={ev.ticker ? () => onSelectStock(ev.ticker!) : undefined}
                      className={`px-4 py-3 flex items-center justify-between gap-3 ${
                        ev.ticker ? 'hover:bg-slate-50 dark:hover:bg-[#141720] transition-colors cursor-pointer' : ''
                      }`}
                    >
                      <div className="flex items-center space-x-3 min-w-0">
                        {ev.ticker ? (
                          <HoldingLogo ticker={ev.ticker} name={ev.title} />
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-slate-50 dark:bg-[#141720] border border-slate-200 dark:border-[#242838] flex items-center justify-center shrink-0">
                            <badge.Icon className="w-4 h-4 text-emerald-500" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {ev.title}
                          </div>
                          <div className="text-[0.6875rem] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                            {ev.subtitle}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        {typeof ev.estimatedAmount === 'number' && ev.estimatedAmount > 0 && (
                          <span className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400 privacy-mask">
                            +{curr}{ev.estimatedAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        )}
                        <span className={`px-2 py-0.5 rounded-md text-[0.625rem] font-mono font-semibold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
