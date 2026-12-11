import React, { useEffect, useState } from 'react';
import { Building2, ChevronRight, Globe, Search } from 'lucide-react';
import { useConsent } from '../context/ConsentContext';
import { HoldingLogo } from './HoldingLogo';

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

interface EtfDistribution {
  countries: Array<{ country: string; percentage: number }>;
  holdings: Array<{ ticker: string; name: string; country: string; percentage: number; logoUrl?: string }>;
}

interface StockEtfDistributionSectionProps {
  ticker: string;
  distribution: EtfDistribution;
  onSelectStock?: (ticker: string) => void;
}

export const StockEtfDistributionSection: React.FC<StockEtfDistributionSectionProps> = ({
  ticker,
  distribution,
  onSelectStock
}) => {
  const [holdingSearch, setHoldingSearch] = useState('');
  const [visibleHoldingsCount, setVisibleHoldingsCount] = useState(25);

  useEffect(() => {
    setHoldingSearch('');
    setVisibleHoldingsCount(25);
  }, [ticker]);

  useEffect(() => {
    setVisibleHoldingsCount(25);
  }, [holdingSearch]);

  if (distribution.countries.length === 0 && distribution.holdings.length === 0) {
    return null;
  }

  const q = holdingSearch.trim().toLowerCase();
  const filteredHoldings = q
    ? distribution.holdings.filter(
        (h) =>
          h.ticker.toLowerCase().includes(q) ||
          h.name.toLowerCase().includes(q) ||
          h.country.toLowerCase().includes(q)
      )
    : distribution.holdings;
  const totalHoldings = filteredHoldings.length;
  const pageHoldings = filteredHoldings.slice(0, visibleHoldingsCount);
  const remainingHoldings = Math.max(0, totalHoldings - pageHoldings.length);

  return (
    <div className="space-y-4">
      {/* By Country */}
      {distribution.countries.length > 0 && (
        <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs space-y-3">
          <div className="flex items-center space-x-2">
            <Globe className="w-4 h-4 text-sky-500" />
            <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-tight text-slate-900 dark:text-white">
              Geographic Distribution (By Country)
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {distribution.countries.map((c, idx) => {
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
      {distribution.holdings.length > 0 && (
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
              const barColor = DIST_COLORS[idx % DIST_COLORS.length];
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

          {remainingHoldings > 0 && (
            <div className="pt-1 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleHoldingsCount((c) => c + 25)}
                className="w-full md:w-auto px-5 py-2.5 md:py-2 rounded-2xl md:rounded-xl bg-slate-100 dark:bg-[#161922] hover:bg-slate-200/70 dark:hover:bg-[#1a1f2b] border border-slate-200/80 dark:border-[#1e222d] text-xs font-mono font-semibold text-slate-700 dark:text-zinc-200 transition active:scale-[0.98] cursor-pointer"
              >
                Load More ({remainingHoldings} remaining)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
