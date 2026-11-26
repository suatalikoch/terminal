import React from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { Eye, Copy } from 'lucide-react';
import { PortfolioSummary } from '../types';
import { useTheme } from '../context/ThemeContext';
import { usePrivacy } from '../context/PrivacyContext';
import { useContextMenu } from '../context/ContextMenuContext';

interface AllocationChartsProps {
  summary: PortfolioSummary;
}

export const AllocationCharts: React.FC<AllocationChartsProps> = ({ summary }) => {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const { isPrivacyMode, togglePrivacyMode } = usePrivacy();
  const { openContextMenu } = useContextMenu();
  const curr =
    summary.currency === 'EUR' ? '€' : summary.currency === 'USD' ? '$' : summary.currency === 'GBP' ? '£' : `${summary.currency} `;
  const fmt = (v: number) => `${curr}${v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const topSector = summary.sectors[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Sector Breakdown */}
      <div
        onContextMenu={(e) =>
          openContextMenu(e, 'Sector Allocation Pie', [
            { id: 'privacy', label: isPrivacyMode ? 'Disable Privacy Mask' : 'Enable Privacy Mask', icon: <Eye className="w-3.5 h-3.5" />, checked: isPrivacyMode, onClick: togglePrivacyMode },
            ...(topSector ? [{ id: 'copy-top', label: `Copy Top Sector (${topSector.name})`, icon: <Copy className="w-3.5 h-3.5" />, onClick: () => navigator.clipboard?.writeText(`${topSector.name}: ${topSector.percentage}%`) }] : [])
          ])
        }
        className="lg:col-span-2 p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs"
      >
        <h2 className="text-xs sm:text-sm font-semibold tracking-tight uppercase text-slate-900 dark:text-white mb-4">
          Sector Allocation
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={summary.sectors}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={2}
                  isAnimationActive={false}
                >
                  {summary.sectors.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} stroke="transparent" />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: number) => fmt(value)}
                  contentStyle={{
                    backgroundColor: isDark ? '#12141a' : '#ffffff',
                    borderColor: isDark ? '#242838' : '#e2e8f0',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: isDark ? '#f4f4f5' : '#0f172a',
                    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15)'
                  }}
                  itemStyle={{
                    color: isDark ? '#f4f4f5' : '#0f172a',
                    fontFamily: 'monospace'
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {summary.sectors.map((s) => (
              <div key={s.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center space-x-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                  <span className="text-slate-700 dark:text-zinc-300 truncate">{s.name}</span>
                </div>
                <div className="flex items-center space-x-2 font-mono shrink-0">
                  <span className="text-slate-500 dark:text-zinc-400 privacy-mask">{fmt(s.value)}</span>
                  <span className="font-semibold text-slate-900 dark:text-white w-12 text-right">{s.percentage}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Asset Class & Concentration */}
      <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs flex flex-col justify-between space-y-4">
        <div>
          <h2 className="text-xs sm:text-sm font-semibold tracking-tight uppercase text-slate-900 dark:text-white mb-3">
            Asset Class & Concentration
          </h2>
          <div className="space-y-2.5">
            {summary.assetClasses.map((ac) => (
              <div key={ac.name} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-700 dark:text-zinc-300 font-medium">{ac.name}</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">{ac.percentage}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-[#1a1e28] overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${ac.percentage}%`, backgroundColor: ac.color }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] space-y-2">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            Top Holdings Weight
          </div>
          <div className="grid grid-cols-3 gap-2 font-mono text-center">
            <div>
              <div className="text-[10px] text-slate-500 dark:text-zinc-500">Top 3</div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">{summary.topHoldingsConcentration.top3}%</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 dark:text-zinc-500">Top 5</div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">{summary.topHoldingsConcentration.top5}%</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 dark:text-zinc-500">Top 10</div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">{summary.topHoldingsConcentration.top10}%</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
