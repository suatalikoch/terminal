import React from 'react';
import {
  Activity,
  Building2,
  ChevronRight,
  Coins,
  ExternalLink,
  Settings,
  Wallet
} from 'lucide-react';
import { hapticImpact, hapticSelection, hapticTap } from '../../utils/haptics';
import {
  CRYPTO_GROUPS,
  DEFAULT_GROUPS,
  FINANCE_GROUPS,
  NavTab,
  REAL_ESTATE_GROUPS,
  SidebarFolderGroup,
  TAB_META,
  TerminalWorkspace
} from './navConfig';

export interface MoreViewProps {
  workspace: TerminalWorkspace;
  onSwitchWorkspace: (ws: TerminalWorkspace) => void;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onCloseMore: () => void;
  onGoHome?: () => void;
}

export const MoreView: React.FC<MoreViewProps> = ({
  workspace,
  onSwitchWorkspace,
  activeTab,
  onSelectTab,
  onCloseMore,
  onGoHome
}) => {
  const workspaceGroups: SidebarFolderGroup[] =
    workspace === 'finances'
      ? FINANCE_GROUPS
      : workspace === 'crypto'
        ? CRYPTO_GROUPS
        : workspace === 'realestate'
          ? REAL_ESTATE_GROUPS
          : DEFAULT_GROUPS;

  const groupAccentBg = (groupId: string) => {
    if (groupId.includes('fin')) return 'bg-emerald-500';
    if (groupId.includes('cry')) return 'bg-amber-500';
    if (groupId.includes('re-')) return 'bg-indigo-500';
    if (groupId.includes('activity')) return 'bg-emerald-500';
    if (groupId.includes('intel')) return 'bg-amber-500';
    if (groupId.includes('tools')) return 'bg-indigo-500';
    return 'bg-sky-500';
  };

  return (
    <div className="space-y-5 w-full">
      <div className="px-1 pt-1">
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
          More
        </h1>
      </div>

      {/* Horizontal Workspace Switcher (Half-Card Peek) */}
      <div className="space-y-1.5">
        <div className="px-2 text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
          Workspaces
        </div>
        <div className="flex flex-nowrap overflow-x-auto no-scrollbar apple-scroll-peek gap-2.5 -mx-3 px-3 pr-10 py-1 -my-1 snap-x">
          {([
            {
              id: 'investing',
              label: 'Investing',
              sub: 'Stocks & ETFs',
              icon: Activity,
              activeCls: 'border-sky-500 bg-sky-50/70 dark:bg-sky-500/10 ring-1 ring-sky-500/40',
              badgeCls: 'bg-sky-500'
            },
            {
              id: 'finances',
              label: 'Finances',
              sub: 'Household & Debt',
              icon: Wallet,
              activeCls: 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/10 ring-1 ring-emerald-500/40',
              badgeCls: 'bg-emerald-500'
            },
            {
              id: 'crypto',
              label: 'Crypto',
              sub: 'Coins & Staking',
              icon: Coins,
              activeCls: 'border-amber-500 bg-amber-50/70 dark:bg-amber-500/10 ring-1 ring-amber-500/40',
              badgeCls: 'bg-amber-500'
            },
            {
              id: 'realestate',
              label: 'Real Estate',
              sub: 'Map & Equity',
              icon: Building2,
              activeCls: 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/10 ring-1 ring-indigo-500/40',
              badgeCls: 'bg-indigo-500'
            }
          ] as const).map((ws) => {
            const Icon = ws.icon;
            const isCur = workspace === ws.id;
            return (
              <button
                key={ws.id}
                type="button"
                onClick={() => {
                  hapticImpact();
                  onSwitchWorkspace(ws.id);
                  onCloseMore();
                }}
                className={`w-[44vw] min-w-[152px] shrink-0 snap-start flex items-center gap-2.5 p-3 rounded-2xl border text-left cursor-pointer active:scale-[0.98] transition ${
                  isCur
                    ? ws.activeCls
                    : 'bg-white dark:bg-[#101217] border-slate-200/80 dark:border-[#1e222d]'
                }`}
              >
                <div className={`w-8 h-8 rounded-xl ${ws.badgeCls} text-white flex items-center justify-center shrink-0`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{ws.label}</div>
                  <div className="text-[0.6875rem] text-slate-500 dark:text-zinc-400 truncate">{ws.sub}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* iOS Inset-Grouped Sections for Current Workspace */}
      {workspaceGroups.map((group) => {
        const iconBg = groupAccentBg(group.id);
        return (
          <div key={group.id} className="space-y-1.5">
            <div className="px-2 text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
              {group.name}
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] overflow-hidden divide-y divide-slate-100 dark:divide-[#1a1d26]">
              {group.items.map((tabId) => {
                const meta = TAB_META[tabId as Exclude<NavTab, 'settings' | 'notifications'>];
                if (!meta) return null;
                const Icon = meta.icon;
                const active = activeTab === tabId;
                return (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => {
                      hapticSelection();
                      onSelectTab(tabId);
                      onCloseMore();
                    }}
                    className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-white/[0.06] cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`w-7 h-7 rounded-lg ${iconBg} text-white flex items-center justify-center shrink-0`}>
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <span className={`text-sm truncate ${active ? 'font-semibold text-sky-600 dark:text-sky-400' : 'font-medium text-slate-900 dark:text-white'}`}>
                        {meta.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-400" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* iOS Inset-Grouped System */}
      <div className="space-y-1.5">
        <div className="px-2 text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-zinc-400">
          System
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/80 dark:border-[#1e222d] overflow-hidden divide-y divide-slate-100 dark:divide-[#1a1d26]">
          <button
            type="button"
            onClick={() => {
              hapticTap();
              onSelectTab('settings');
              onCloseMore();
            }}
            className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-white/[0.06] cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-lg bg-slate-500 text-white flex items-center justify-center shrink-0">
                <Settings className="w-3.5 h-3.5" />
              </span>
              <span className="text-sm font-medium text-slate-900 dark:text-white">Terminal Settings</span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-400" />
          </button>
          {onGoHome && (
            <button
              type="button"
              onClick={() => {
                hapticTap();
                onCloseMore();
                onGoHome();
              }}
              className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-white/[0.06] cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-lg bg-sky-500 text-white flex items-center justify-center shrink-0">
                  <ExternalLink className="w-3.5 h-3.5" />
                </span>
                <span className="text-sm font-medium text-slate-900 dark:text-white">Back to Website</span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-400" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
