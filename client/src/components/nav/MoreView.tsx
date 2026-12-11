import React from 'react';
import {
  ChevronRight,
  ExternalLink,
  Settings
} from 'lucide-react';
import { hapticSelection, hapticTap } from '../../utils/haptics';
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
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onCloseMore: () => void;
  onGoHome?: () => void;
}

export const MoreView: React.FC<MoreViewProps> = ({
  workspace,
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

      {/* iOS Inset-Grouped Sections for Current Workspace */}
      {workspaceGroups.map((group) => {
        const iconBg = groupAccentBg(group.id);
        return (
          <div key={group.id}>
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
      <div>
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
              <span className="text-sm font-medium text-slate-900 dark:text-white">Settings</span>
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
