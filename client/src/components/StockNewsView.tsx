import React, { useEffect, useState, useMemo } from 'react';
import { Newspaper, TrendingUp, TrendingDown, Minus, Search, ExternalLink, RefreshCw } from 'lucide-react';
import { NewsArticle, NewsSentiment } from '../types';
import { ApiService } from '../services/api';
import { SegmentedControl } from './SegmentedControl';
import { MobileSkeleton } from './AppleMotion';

interface StockNewsViewProps {
  onSelectStock?: (ticker: string) => void;
}

type SentimentFilter = 'ALL' | NewsSentiment;

export const StockNewsView: React.FC<StockNewsViewProps> = ({ onSelectStock }) => {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [sentimentFilter, setSentimentFilter] = useState<SentimentFilter>('ALL');
  const [search, setSearch] = useState('');

  useEffect(() => {
    ApiService.getStockNews()
      .then((res) => setArticles(res.articles || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles
      .filter((a) => (sentimentFilter === 'ALL' ? true : a.sentiment === sentimentFilter))
      .filter((a) => {
        if (!q) return true;
        return (
          a.title.toLowerCase().includes(q) ||
          a.publisher.toLowerCase().includes(q) ||
          (a.ticker || '').toLowerCase().includes(q)
        );
      });
  }, [articles, sentimentFilter, search]);

  if (loading) {
    return (
      <>
        <MobileSkeleton variant="list" />
        <div className="hidden md:flex p-12 items-center justify-center space-x-2 text-xs font-mono text-slate-500">
          <RefreshCw className="w-4 h-4 animate-spin text-sky-500" />
          <span>Fetching portfolio stock news...</span>
        </div>
      </>
    );
  }

  return (
    <div className="space-y-4">
      {/* Mobile-Only iOS Large Title */}
      <div className="md:hidden px-1 pt-1">
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
          Stock News
        </h1>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
          {filtered.length} portfolio {filtered.length === 1 ? 'headline' : 'headlines'}
        </p>
      </div>

      <div className="p-3.5 sm:p-5 rounded-2xl sm:rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="hidden md:flex items-center space-x-2">
          <Newspaper className="w-4 h-4 text-sky-500" />
          <h2 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
            Portfolio Stock News
          </h2>
          <span className="text-[0.625rem] font-mono rounded-md px-2 py-0.5 bg-slate-200/70 dark:bg-[#1a1e28] text-slate-700 dark:text-zinc-300">
            {filtered.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-auto">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search headline or ticker..."
              className="w-full sm:w-52 pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#242838] bg-white dark:bg-[#141720] text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500"
            />
          </div>

          <SegmentedControl
            scrollable
            value={sentimentFilter}
            onChange={setSentimentFilter}
            options={[
              { id: 'ALL', label: 'All' },
              { id: 'BULLISH', label: 'Bullish' },
              { id: 'NEUTRAL', label: 'Neutral' },
              { id: 'BEARISH', label: 'Bearish' }
            ]}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] text-center space-y-3">
          <div className="text-xs text-slate-400">No matching stock news articles found.</div>
          {(search || sentimentFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSentimentFilter('ALL');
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
              return (
                <div key={a.id} className="p-4 space-y-2 active:bg-slate-50 dark:active:bg-[#141720] transition-colors">
                  <div className="flex items-center justify-between gap-2 text-[0.6875rem]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
                      <span className="font-semibold text-slate-700 dark:text-zinc-300 truncate">{a.publisher}</span>
                      <span className="text-slate-400 dark:text-zinc-500">&bull;</span>
                      <span className="font-mono text-slate-400 dark:text-zinc-500 shrink-0">
                        {new Date(a.publishedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                    {a.ticker && (
                      <button
                        type="button"
                        onClick={() => onSelectStock?.(a.ticker!)}
                        className="px-2 py-0.5 rounded-full text-[0.625rem] font-mono font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-400 shrink-0 cursor-pointer"
                      >
                        {a.ticker}
                      </button>
                    )}
                  </div>
                  <a
                    href={a.link}
                    target="_blank"
                    rel="noreferrer"
                    className="block text-[0.9375rem] font-bold text-slate-900 dark:text-white leading-snug tracking-tight"
                  >
                    {a.title}
                  </a>
                </div>
              );
            })}
          </div>

          {/* Desktop 2-Column News Grid (Unchanged) */}
          <div className="hidden md:grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((a) => {
            const isBull = a.sentiment === 'BULLISH';
            const isBear = a.sentiment === 'BEARISH';
            return (
              <div
                key={a.id}
                className="p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] hover:border-slate-300 dark:hover:border-[#2b3242] shadow-xs flex flex-col justify-between gap-3 transition"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-1.5">
                      <span
                        className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[0.625rem] font-mono font-semibold border ${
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

                      {a.ticker && (
                        <button
                          type="button"
                          onClick={() => onSelectStock?.(a.ticker!)}
                          className="px-2 py-0.5 rounded-md text-[0.625rem] font-mono font-semibold bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400 hover:underline cursor-pointer"
                        >
                          {a.ticker}
                        </button>
                      )}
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
