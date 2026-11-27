import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Coins, Landmark, RefreshCw, TrendingUp } from 'lucide-react';
import { ApiService } from '../services/api';
import { UnifiedCalendarEvent } from '../types';
import { HoldingLogo } from './HoldingLogo';

interface CalendarViewProps {
  currency: string;
  onSelectStock: (ticker: string) => void;
}

type EventFilter = 'ALL' | 'DIVIDEND' | 'EARNINGS' | 'MACRO';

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

  const counts = useMemo(() => ({
    all: events.length,
    dividend: events.filter((e) => e.type === 'DIVIDEND').length,
    earnings: events.filter((e) => e.type === 'EARNINGS').length,
    macro: events.filter((e) => e.type === 'MACRO').length
  }), [events]);

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">90-Day Events</div>
          <div className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-1">{counts.all}</div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">Scheduled &amp; projected</div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">Ex-Dividends</div>
          <div className="text-lg font-bold font-mono text-amber-600 dark:text-amber-400 mt-1">{counts.dividend}</div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">From holding cadence</div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">Earnings Windows</div>
          <div className="text-lg font-bold font-mono text-sky-600 dark:text-sky-400 mt-1">{counts.earnings}</div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">Quarterly equity calls</div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
          <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-zinc-400">Macro &amp; Central Banks</div>
          <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">{counts.macro}</div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">CPI, NFP, FOMC &amp; ECB</div>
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
          <div className="bg-slate-100 dark:bg-[#141720] border border-slate-200 dark:border-[#242838] rounded-lg p-0.5 flex items-center space-x-0.5">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] transition cursor-pointer ${
                  filter === f.id
                    ? 'bg-white dark:bg-[#202738] text-sky-700 dark:text-sky-400 font-semibold shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <button
            onClick={loadEvents}
            title="Refresh calendar"
            className="h-8 w-8 rounded-lg bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border border-slate-200 dark:border-[#242838] text-slate-600 dark:text-zinc-300 flex items-center justify-center transition active:scale-[0.98] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-sky-500' : ''}`} />
          </button>
        </div>
      </div>

      {/* Events Timeline */}
      {loading ? (
        <div className="h-48 flex items-center justify-center space-x-2 text-xs font-mono text-slate-500 dark:text-zinc-400">
          <RefreshCw className="w-4 h-4 animate-spin text-sky-500" />
          <span>Building calendar timeline...</span>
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
                <span className="text-[10px] font-mono text-slate-500 dark:text-zinc-400">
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
                          <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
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
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold ${badge.cls}`}>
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
