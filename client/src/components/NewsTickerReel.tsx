import React, { useEffect, useState } from 'react';
import { Radio, TrendingUp, TrendingDown, Minus, ExternalLink } from 'lucide-react';
import { NewsArticle } from '../types';
import { ApiService } from '../services/api';

interface NewsTickerReelProps {
  onSelectStock?: (ticker: string) => void;
}

export const NewsTickerReel: React.FC<NewsTickerReelProps> = React.memo(({ onSelectStock }) => {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      ApiService.getStockNews().catch(() => ({ articles: [] })),
      ApiService.getMacroNews().catch(() => ({ articles: [] }))
    ])
      .then(([stockRes, macroRes]) => {
        if (cancelled) return;
        const combined = [...(stockRes.articles || []).slice(0, 12), ...(macroRes.articles || []).slice(0, 10)];
        combined.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
        setArticles(combined);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (articles.length === 0) {
    if (!loading) return null;
    return (
      <div className="h-9 flex items-center rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
        <div className="z-10 shrink-0 self-stretch px-3 bg-slate-50 dark:bg-[#0d0f14] border-r border-slate-200 dark:border-[#1e222d] flex items-center space-x-1.5">
          <Radio className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <span className="text-[0.625rem] leading-none font-mono font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-200">
            NEWS
          </span>
        </div>
        <div className="flex-1 px-3 flex items-center space-x-3 overflow-hidden">
          <div className="h-2.5 w-36 rounded-full bg-slate-200/70 dark:bg-[#1a1e28] animate-pulse shrink-0" />
          <div className="h-2.5 w-52 rounded-full bg-slate-200/50 dark:bg-[#1a1e28]/70 animate-pulse shrink-0" />
          <div className="hidden sm:block h-2.5 w-40 rounded-full bg-slate-200/40 dark:bg-[#1a1e28]/50 animate-pulse shrink-0" />
        </div>
      </div>
    );
  }

  const renderItem = (a: NewsArticle, idx: number, prefix: string) => {
    const isBull = a.sentiment === 'BULLISH';
    const isBear = a.sentiment === 'BEARISH';
    return (
      <div
        key={`${prefix}-${a.id}-${idx}`}
        className="flex items-center space-x-2.5 px-4 py-2 border-r border-slate-200/70 dark:border-[#1e222d] shrink-0"
      >
        <span
          className={`inline-flex items-center space-x-1 px-1.5 py-1 rounded text-[0.625rem] leading-none font-mono font-bold border shrink-0 ${
            isBull
              ? 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-950/60 dark:border-emerald-800/60'
              : isBear
              ? 'text-rose-700 bg-rose-50 border-rose-200 dark:text-rose-400 dark:bg-rose-950/60 dark:border-rose-800/60'
              : 'text-slate-600 bg-slate-100 border-slate-200 dark:text-zinc-300 dark:bg-[#1a1e28] dark:border-[#2a3040]'
          }`}
        >
          {isBull ? <TrendingUp className="w-2.5 h-2.5 shrink-0" /> : isBear ? <TrendingDown className="w-2.5 h-2.5 shrink-0" /> : <Minus className="w-2.5 h-2.5 shrink-0" />}
          <span>{a.sentiment}</span>
        </span>

        {a.ticker ? (
          <button
            type="button"
            onClick={() => onSelectStock?.(a.ticker!)}
            className="inline-flex items-center text-[0.625rem] leading-none font-mono font-bold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer shrink-0"
          >
            {a.ticker}
          </button>
        ) : (
          a.category && (
            <span className="inline-flex items-center text-[0.625rem] leading-none font-mono font-semibold text-amber-600 dark:text-amber-400 shrink-0">
              {a.category.replace('_', ' ')}
            </span>
          )
        )}

        <a
          href={a.link}
          target="_blank"
          rel="noreferrer"
          className="text-xs leading-none font-medium text-slate-800 dark:text-zinc-200 hover:text-sky-600 dark:hover:text-sky-400 whitespace-nowrap inline-flex items-center space-x-1 transition"
        >
          <span>{a.title}</span>
          <ExternalLink className="w-2.5 h-2.5 opacity-50 shrink-0" />
        </a>

        <span className="inline-flex items-center text-[0.625rem] leading-none font-mono text-slate-400 dark:text-zinc-500 whitespace-nowrap">
          &bull; {a.publisher}
        </span>
      </div>
    );
  };

  return (
    <div className="group relative h-9 flex items-center rounded-xl overflow-hidden bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs">
      {/* NEWS Label */}
      <div className="z-10 shrink-0 self-stretch px-3 bg-slate-50 dark:bg-[#0d0f14] border-r border-slate-200 dark:border-[#1e222d] flex items-center space-x-1.5">
        <Radio className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
        <span className="text-[0.625rem] leading-none font-mono font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-200">
          NEWS
        </span>
      </div>

      {/* Scrolling Reel */}
      <div className="flex-1 overflow-hidden">
        <div className="animate-marquee">
          <div className="flex items-center">
            {articles.map((a, idx) => renderItem(a, idx, 'a'))}
          </div>
          <div className="flex items-center" aria-hidden="true">
            {articles.map((a, idx) => renderItem(a, idx, 'b'))}
          </div>
        </div>
      </div>
    </div>
  );
});
