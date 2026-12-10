import React, { useState, useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  PieChart,
  Coins,
  Scale,
  TrendingUp,
  History,
  Settings,
  Activity,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  Folder,
  FolderOpen,
  ChevronRight,
  GripVertical,
  RotateCcw,
  ExternalLink,
  FolderPlus,
  Pencil,
  Trash2,
  EyeOff,
  Eye,
  Newspaper,
  Landmark,
  Wallet,
  BarChart3,
  Receipt,
  Bell,
  CalendarDays,
  Target,
  Home,
  PiggyBank,
  CreditCard,
  Building2,
  MapPin,
  ChevronsUpDown,
  Check,
  Menu,
  Search,
  X
} from 'lucide-react';
import { PortfolioSummary } from '../types';
import { useContextMenu } from '../context/ContextMenuContext';
import {
  loadFinanceSummaryStats,
  loadCryptoSummaryStats,
  loadRealEstateSummaryStats
} from '../utils/workspaceStats';
import { hapticSelection, hapticTap, hapticImpact } from '../utils/haptics';
import { LiquidGlassLayer } from './LiquidGlass';
import { ExpandingSection } from './AppleMotion';

export type TerminalWorkspace = 'investing' | 'finances' | 'crypto' | 'realestate';

export type NavTab =
  | 'overview'
  | 'analytics'
  | 'pies'
  | 'watchlist'
  | 'dividends'
  | 'cashflow'
  | 'orders'
  | 'tax'
  | 'calendar'
  | 'goals'
  | 'rebalancer'
  | 'simulator'
  | 'news'
  | 'macro'
  | 'fin_overview'
  | 'fin_transactions'
  | 'fin_household'
  | 'fin_savings'
  | 'fin_debt'
  | 'crypto_overview'
  | 'crypto_holdings'
  | 'crypto_staking'
  | 're_overview'
  | 're_properties'
  | 're_cashflow'
  | 'notifications'
  | 'settings';

export interface UserProfile {
  name: string;
  email: string;
  avatarUrl?: string;
}

const DEFAULT_PROFILE: UserProfile = {
  name: 'Portfolio Owner',
  email: 'local@workspace',
  avatarUrl: ''
};

export function loadUserProfile(): UserProfile {
  try {
    const raw = localStorage.getItem('p212_profile');
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        name: parsed.name || DEFAULT_PROFILE.name,
        email: !parsed.email || parsed.email === 'suat@portfolio212.pro' ? DEFAULT_PROFILE.email : parsed.email,
        avatarUrl: parsed.avatarUrl || ''
      };
    }
  } catch {
    // ignore
  }
  return DEFAULT_PROFILE;
}

interface SidebarFolderGroup {
  id: string;
  name: string;
  open: boolean;
  items: NavTab[];
  hidden?: boolean;
}

const DEFAULT_GROUPS: SidebarFolderGroup[] = [
  { id: 'grp-portfolio', name: 'Portfolio', open: true, items: ['overview', 'analytics', 'pies', 'watchlist'] },
  { id: 'grp-activity', name: 'Activity & Income', open: true, items: ['dividends', 'cashflow', 'orders', 'tax'] },
  { id: 'grp-intel', name: 'News & Macro', open: true, items: ['news', 'macro', 'calendar'] },
  { id: 'grp-tools', name: 'Planning & Tools', open: true, items: ['goals', 'rebalancer', 'simulator'] }
];

const FINANCE_GROUPS: SidebarFolderGroup[] = [
  { id: 'fin-grp-main', name: 'Personal Finances', open: true, items: ['fin_overview', 'fin_transactions'] },
  { id: 'fin-grp-home', name: 'Household & Wealth', open: true, items: ['fin_household', 'fin_savings', 'fin_debt'] }
];

const CRYPTO_GROUPS: SidebarFolderGroup[] = [
  { id: 'cry-grp-main', name: 'Crypto Portfolio', open: true, items: ['crypto_overview', 'crypto_holdings', 'crypto_staking'] }
];

const REAL_ESTATE_GROUPS: SidebarFolderGroup[] = [
  { id: 're-grp-main', name: 'Real Estate & Map', open: true, items: ['re_overview', 're_properties', 're_cashflow'] }
];

export const MOBILE_WORKSPACE_TABS: Record<
  TerminalWorkspace,
  Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }>
> = {
  investing: [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'analytics', label: 'Risk', icon: BarChart3 },
    { id: 'pies', label: 'Pies', icon: PieChart }
  ],
  finances: [
    { id: 'fin_overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'fin_transactions', label: 'Ledger', icon: Receipt },
    { id: 'fin_household', label: 'Bills', icon: Home }
  ],
  crypto: [
    { id: 'crypto_overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'crypto_holdings', label: 'Holdings', icon: Coins },
    { id: 'crypto_staking', label: 'Staking', icon: Activity }
  ],
  realestate: [
    { id: 're_overview', label: 'Map', icon: MapPin },
    { id: 're_properties', label: 'Assets', icon: Building2 },
    { id: 're_cashflow', label: 'Cashflow', icon: TrendingUp }
  ]
};

interface MobileBottomNavProps {
  workspace: TerminalWorkspace;
  onSwitchWorkspace: (ws: TerminalWorkspace) => void;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  drawerOpen: boolean;
  onSetDrawerOpen: (open: boolean) => void;
  onOpenSearch: () => void;
  onExit: () => void;
  onGoHome?: () => void;
  swipeProgress?: number;
  onPopToRoot?: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  workspace,
  onSwitchWorkspace,
  activeTab,
  onSelectTab,
  drawerOpen,
  onSetDrawerOpen,
  onOpenSearch,
  onExit,
  onGoHome,
  swipeProgress = 0,
  onPopToRoot
}) => {
  const primaryTabs = MOBILE_WORKSPACE_TABS[workspace];
  const moreSlotIdx = primaryTabs.length; // 3 (4th slot inside the 4-tab pill)
  const navRef = useRef<HTMLElement | null>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [pillRect, setPillRect] = useState<{ left: number; width: number } | null>(null);
  const [dragState, setDragState] = useState<{ leftPx: number; pillWidth: number; hoverIdx: number } | null>(null);
  const [tapAnimating, setTapAnimating] = useState(false);
  const prevSlotIdxRef = useRef<number>(drawerOpen ? moreSlotIdx : primaryTabs.findIndex((t) => t.id === activeTab));
  const tapTimerRef = useRef<number | null>(null);
  const dragMetaRef = useRef<{
    startX: number;
    moved: boolean;
    rectLeft: number;
    rectWidth: number;
    lastIdx: number;
    holdTimer: number | null;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const activeTextCls =
    workspace === 'finances'
      ? 'text-emerald-600 dark:text-emerald-400'
      : workspace === 'crypto'
        ? 'text-amber-600 dark:text-amber-400'
        : workspace === 'realestate'
          ? 'text-indigo-600 dark:text-indigo-400'
          : 'text-sky-600 dark:text-sky-400';

  const activeSlotIdx = drawerOpen ? moreSlotIdx : primaryTabs.findIndex((t) => t.id === activeTab);
  const highlightedIdx = dragState ? dragState.hoverIdx : activeSlotIdx;

  useEffect(() => {
    const measure = () => {
      const btn = activeSlotIdx >= 0 ? buttonRefs.current[activeSlotIdx] : null;
      if (btn) {
        setPillRect({ left: btn.offsetLeft, width: btn.offsetWidth });
      } else {
        setPillRect(null);
      }
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [activeSlotIdx, workspace]);

  useEffect(() => {
    const prev = prevSlotIdxRef.current;
    prevSlotIdxRef.current = activeSlotIdx;
    if (prev === activeSlotIdx || activeSlotIdx < 0 || dragState) return;

    if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
    setTapAnimating(true);
    tapTimerRef.current = window.setTimeout(() => {
      setTapAnimating(false);
      tapTimerRef.current = null;
    }, 190);

    return () => {
      if (tapTimerRef.current) {
        window.clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
      }
    };
  }, [activeSlotIdx]);

  const computeDragPos = (clientX: number, rectLeft: number, rectWidth: number) => {
    const slotCount = primaryTabs.length + 1; // 4 slots inside pill
    const pillWidth = buttonRefs.current[0]?.offsetWidth || Math.max(44, (rectWidth - 16) / slotCount);
    const relX = Math.min(rectWidth - 6, Math.max(6, clientX - rectLeft));
    const hoverIdx = Math.min(slotCount - 1, Math.max(0, Math.floor((relX / rectWidth) * slotCount)));
    const leftPx = Math.min(rectWidth - pillWidth - 6, Math.max(6, relX - pillWidth / 2));
    return { leftPx, pillWidth, hoverIdx };
  };

  const clearHoldTimer = () => {
    if (dragMetaRef.current?.holdTimer) {
      window.clearTimeout(dragMetaRef.current.holdTimer);
      dragMetaRef.current.holdTimer = null;
    }
  };

  const handleNavPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    const el = navRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const initial = computeDragPos(e.clientX, rect.left, rect.width);
    const clientX = e.clientX;
    const holdTimer = window.setTimeout(() => {
      if (!dragMetaRef.current) return;
      dragMetaRef.current.moved = true;
      suppressClickRef.current = true;
      hapticTap();
      setDragState(computeDragPos(clientX, rect.left, rect.width));
    }, 150);

    dragMetaRef.current = {
      startX: e.clientX,
      moved: false,
      rectLeft: rect.left,
      rectWidth: rect.width,
      lastIdx: initial.hoverIdx,
      holdTimer
    };
  };

  const handleNavPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const meta = dragMetaRef.current;
    if (!meta) return;
    const dist = Math.abs(e.clientX - meta.startX);
    if (!meta.moved && dist < 6) return;

    if (!meta.moved) {
      clearHoldTimer();
      meta.moved = true;
      suppressClickRef.current = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }

    const pos = computeDragPos(e.clientX, meta.rectLeft, meta.rectWidth);
    if (pos.hoverIdx !== meta.lastIdx) {
      meta.lastIdx = pos.hoverIdx;
      hapticSelection();
    }
    setDragState(pos);
  };

  const finishDrag = (commit: boolean) => {
    clearHoldTimer();
    const meta = dragMetaRef.current;
    const currentDrag = dragState;
    dragMetaRef.current = null;
    setDragState(null);

    if (commit && meta?.moved) {
      const targetIdx = currentDrag ? currentDrag.hoverIdx : meta.lastIdx;
      if (targetIdx === moreSlotIdx) {
        hapticTap();
        onSetDrawerOpen(!drawerOpen);
      } else if (primaryTabs[targetIdx]) {
        const targetId = primaryTabs[targetIdx].id;
        onSetDrawerOpen(false);
        if (targetId === activeTab) {
          hapticTap();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          hapticSelection();
          onSelectTab(targetId);
        }
      }
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
    } else {
      suppressClickRef.current = false;
    }
  };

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
    <>
      {/* Full-Page Mobile iOS Inset-Grouped More Page */}
      {drawerOpen && (
        <div className="md:hidden fixed inset-0 z-30 overflow-y-auto bg-[#f2f2f7] dark:bg-[#08090c] px-4 pt-[calc(4.5rem+env(safe-area-inset-top))] pb-[calc(6.5rem+env(safe-area-inset-bottom))] space-y-5 animate-apple-view">
          {/* iOS Large Title */}
          <h2 className="text-[1.75rem] font-bold tracking-tight text-slate-900 dark:text-white px-0.5 leading-none">
            More
          </h2>

          {/* Horizontal Workspace Switcher (Half-Card Peek) */}
          <div className="space-y-1.5">
            <div className="px-2 text-[0.6875rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Workspaces
            </div>
            <div className="flex flex-nowrap overflow-x-auto no-scrollbar apple-scroll-peek gap-2.5 -mx-4 px-4 pr-10 snap-x">
              {([
                { id: 'investing', label: 'Investing', sub: 'Stocks & ETFs', icon: Activity, activeRing: 'ring-2 ring-sky-500', badgeCls: 'bg-sky-500' },
                { id: 'finances', label: 'Finances', sub: 'Household & Debt', icon: Wallet, activeRing: 'ring-2 ring-emerald-500', badgeCls: 'bg-emerald-500' },
                { id: 'crypto', label: 'Crypto', sub: 'Coins & Staking', icon: Coins, activeRing: 'ring-2 ring-amber-500', badgeCls: 'bg-amber-500' },
                { id: 'realestate', label: 'Real Estate', sub: 'Map & Equity', icon: Building2, activeRing: 'ring-2 ring-indigo-500', badgeCls: 'bg-indigo-500' }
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
                      onSetDrawerOpen(false);
                    }}
                    className={`w-[44vw] min-w-[152px] shrink-0 snap-start flex items-center gap-2.5 p-3 rounded-2xl bg-white dark:bg-[#12141a] border border-slate-200/80 dark:border-white/[0.08] text-left cursor-pointer ${
                      isCur ? ws.activeRing : ''
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-xl ${ws.badgeCls} text-white flex items-center justify-center shrink-0`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{ws.label}</div>
                      <div className="text-[0.625rem] text-slate-500 dark:text-zinc-400 truncate">{ws.sub}</div>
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
                <div className="px-2 text-[0.6875rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  {group.name}
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#12141a] border border-slate-200/80 dark:border-white/[0.08] overflow-hidden divide-y divide-slate-100 dark:divide-white/[0.06]">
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
                          onSetDrawerOpen(false);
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
                          {active && <Check className="w-4 h-4 text-sky-500" />}
                          <ChevronRight className="w-4 h-4 text-slate-300 dark:text-zinc-600" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* iOS Inset-Grouped Preferences & Account */}
          <div className="space-y-1.5">
            <div className="px-2 text-[0.6875rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              System
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#12141a] border border-slate-200/80 dark:border-white/[0.08] overflow-hidden divide-y divide-slate-100 dark:divide-white/[0.06]">
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  onSelectTab('settings');
                  onSetDrawerOpen(false);
                }}
                className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-white/[0.06] cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-lg bg-slate-500 text-white flex items-center justify-center shrink-0">
                    <Settings className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-sm font-medium text-slate-900 dark:text-white">Terminal Settings</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 dark:text-zinc-600" />
              </button>
              {onGoHome && (
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    onSetDrawerOpen(false);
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
                  <ChevronRight className="w-4 h-4 text-slate-300 dark:text-zinc-600" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  onSetDrawerOpen(false);
                  onExit();
                }}
                className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-rose-50 dark:active:bg-rose-950/30 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-lg bg-rose-500 text-white flex items-center justify-center shrink-0">
                    <LogOut className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-sm font-medium text-rose-600 dark:text-rose-400">Lock Session</span>
                </div>
                <ChevronRight className="w-4 h-4 text-rose-300 dark:text-rose-800" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* iOS 26 Liquid Glass 4-Tab Pill + Detached Circular Search Button */}
      <div className="md:hidden fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 right-3 sm:max-w-md mx-auto z-50 flex items-center gap-2.5">
        <nav
          ref={navRef}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={handleNavPointerDown}
          onPointerMove={handleNavPointerMove}
          onPointerUp={() => finishDrag(true)}
          onPointerCancel={() => finishDrag(false)}
          className="relative flex-1 min-w-0 rounded-full bg-transparent shadow-[0_14px_36px_-8px_rgba(0,0,0,0.34)] px-1.5 py-1.5 flex items-center justify-around gap-0.5 overflow-visible touch-none select-none"
        >
          <LiquidGlassLayer
            variant="dock"
            workspace={workspace}
            energy={dragState ? 0.55 : 0}
            className="rounded-full"
          />
          {/* Sliding Liquid-Glass Optical Lens Indicator */}
          {(dragState || (activeSlotIdx >= 0 && pillRect)) && (() => {
            const isScreenSwiping = !dragState && Math.abs(swipeProgress) > 0.01 && pillRect !== null;
            const navW = navRef.current?.offsetWidth ?? 0;
            const swipedLeft = isScreenSwiping
              ? Math.max(
                  6,
                  Math.min(
                    Math.max(6, navW - pillRect!.width - 6),
                    pillRect!.left + swipeProgress * pillRect!.width
                  )
                )
              : pillRect?.left ?? 0;
            const swipeScaleX = isScreenSwiping ? 1 + Math.min(0.16, Math.abs(swipeProgress) * 0.16) : tapAnimating ? 1.22 : 1;
            const swipeScaleY = isScreenSwiping ? 1 + Math.min(0.24, Math.abs(swipeProgress) * 0.24) : tapAnimating ? 1.42 : 1;
            const lensEnergy = dragState ? 1 : isScreenSwiping ? Math.min(0.85, Math.abs(swipeProgress)) : tapAnimating ? 0.75 : 0;

            return (
              <div
                aria-hidden="true"
                style={{
                  left: 0,
                  width: `${dragState ? dragState.pillWidth : pillRect!.width}px`,
                  ...(dragState
                    ? {
                        transform: `translate3d(${dragState.leftPx}px, 0, 0) scale(1.26, 1.48)`,
                        transition: 'none'
                      }
                    : isScreenSwiping
                      ? {
                          transform: `translate3d(${swipedLeft}px, 0, 0) scale(${swipeScaleX}, ${swipeScaleY})`,
                          transition: 'none'
                        }
                      : {
                          transform: `translate3d(${pillRect!.left}px, 0, 0) scale(${swipeScaleX}, ${swipeScaleY})`,
                          transition: 'transform 340ms cubic-bezier(0.32, 0.72, 0, 1)'
                        })
                }}
                className="pointer-events-none absolute top-1.5 bottom-1.5 rounded-full z-[1] overflow-hidden will-change-transform shadow-[0_8px_24px_-6px_rgba(0,0,0,0.38)]"
              >
                <LiquidGlassLayer
                  variant="lens"
                  workspace={workspace}
                  energy={lensEnergy}
                  className="rounded-full"
                />
              </div>
            );
          })()}

          {primaryTabs.map(({ id, label, icon: Icon }, idx) => {
            const active = activeTab === id;
            const highlighted = highlightedIdx === idx;
            return (
              <button
                key={id}
                ref={(el) => {
                  buttonRefs.current[idx] = el;
                }}
                onClick={() => {
                  if (suppressClickRef.current) return;
                  if (active) {
                    hapticTap();
                    onSetDrawerOpen(false);
                    if (onPopToRoot) {
                      onPopToRoot();
                    }
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  } else {
                    hapticSelection();
                    onSetDrawerOpen(false);
                    onSelectTab(id);
                  }
                }}
                className={`relative z-10 flex flex-col items-center justify-center py-1.5 px-1 rounded-full min-w-0 flex-1 overflow-hidden transition-all duration-200 active:scale-95 select-none cursor-pointer ${
                  highlighted
                    ? `${activeTextCls} scale-[1.03]`
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className={`text-[0.625rem] mt-0.5 leading-none truncate max-w-full ${highlighted ? 'font-semibold' : 'font-medium'}`}>{label}</span>
              </button>
            );
          })}

          {/* 4th Tab: More (replaces Macro; opens Workspaces & All Tabs drawer) */}
          <button
            type="button"
            ref={(el) => {
              buttonRefs.current[moreSlotIdx] = el;
            }}
            onClick={() => {
              if (suppressClickRef.current) return;
              hapticTap();
              onSetDrawerOpen(!drawerOpen);
            }}
            className={`relative z-10 flex flex-col items-center justify-center py-1.5 px-1 rounded-full min-w-0 flex-1 overflow-hidden transition-all duration-200 active:scale-95 select-none cursor-pointer ${
              highlightedIdx === moreSlotIdx
                ? `${activeTextCls} scale-[1.03]`
                : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            <Menu className="w-4 h-4 shrink-0" />
            <span className={`text-[0.625rem] mt-0.5 leading-none truncate max-w-full ${highlightedIdx === moreSlotIdx ? 'font-semibold' : 'font-medium'}`}>More</span>
          </button>
        </nav>

        {/* Detached 5th Circular Liquid Glass Search Button (Ticker & Command Search) */}
        <button
          type="button"
          onClick={() => {
            hapticTap();
            onSetDrawerOpen(false);
            onOpenSearch();
          }}
          aria-label="Search tickers and views"
          title="Search tickers"
          className="relative h-[52px] w-[52px] shrink-0 rounded-full bg-transparent shadow-[0_14px_36px_-8px_rgba(0,0,0,0.34)] flex items-center justify-center text-slate-800 dark:text-white overflow-hidden select-none cursor-pointer"
        >
          <LiquidGlassLayer
            variant="dock"
            workspace={workspace}
            className="rounded-full"
          />
          <Search className="relative z-10 w-5 h-5" />
        </button>
      </div>
    </>
  );
};

const TAB_META: Record<Exclude<NavTab, 'settings'>, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  overview: { label: 'Overview', icon: LayoutDashboard },
  analytics: { label: 'Risk & Analytics', icon: BarChart3 },
  pies: { label: 'AutoInvest Pies', icon: PieChart },
  watchlist: { label: 'Watchlist & Alerts', icon: Bell },
  dividends: { label: 'Dividends', icon: Coins },
  cashflow: { label: 'Cash Flow', icon: Wallet },
  orders: { label: 'Order Ledger', icon: History },
  tax: { label: 'Tax & Realized P&L', icon: Receipt },
  calendar: { label: 'Events Calendar', icon: CalendarDays },
  news: { label: 'Stock News', icon: Newspaper },
  macro: { label: 'Macro & Banks', icon: Landmark },
  goals: { label: 'Goals & Milestones', icon: Target },
  rebalancer: { label: 'Rebalancer', icon: Scale },
  simulator: { label: 'FIRE Simulator', icon: TrendingUp },
  fin_overview: { label: 'Finances Overview', icon: LayoutDashboard },
  fin_transactions: { label: 'Income & Expenses', icon: Receipt },
  fin_household: { label: 'Household & Bills', icon: Home },
  fin_savings: { label: 'Savings & Net Worth', icon: PiggyBank },
  fin_debt: { label: 'Debt & Mortgage', icon: CreditCard },
  crypto_overview: { label: 'Crypto Overview', icon: LayoutDashboard },
  crypto_holdings: { label: 'Wallets & Holdings', icon: Coins },
  crypto_staking: { label: 'Staking & Yield', icon: Activity },
  re_overview: { label: 'Property Map', icon: MapPin },
  re_properties: { label: 'Owned Properties', icon: Building2 },
  re_cashflow: { label: 'Rental Cash Flow', icon: TrendingUp },
  notifications: { label: 'Notifications', icon: Bell }
};

const INVESTING_TABS = new Set<Exclude<NavTab, 'settings' | 'notifications'>>([
  'overview', 'analytics', 'pies', 'watchlist', 'dividends', 'cashflow', 'orders', 'tax', 'calendar', 'news', 'macro', 'goals', 'rebalancer', 'simulator'
]);

function loadSavedGroups(): SidebarFolderGroup[] {
  try {
    const raw = localStorage.getItem('p212_sidebar_groups');
    if (raw) {
      const parsed = JSON.parse(raw) as SidebarFolderGroup[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const present = new Set(parsed.flatMap((g) => g.items));
        const expected = Array.from(INVESTING_TABS);
        if (expected.every((k) => present.has(k))) {
          return parsed;
        }
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_GROUPS;
}

interface SidebarProps {
  workspace: TerminalWorkspace;
  onSwitchWorkspace: (ws: TerminalWorkspace) => void;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  summary: PortfolioSummary | null;
  onExit: () => void;
  onGoHome?: () => void;
}

type DragPayload =
  | { type: 'group'; groupId: string }
  | { type: 'tab'; tabId: NavTab; fromGroupId: string };

export const Sidebar: React.FC<SidebarProps> = ({
  workspace,
  onSwitchWorkspace,
  activeTab,
  onSelectTab,
  summary,
  onExit,
  onGoHome
}) => {
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const workspaceMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!workspaceMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (workspaceMenuRef.current && !workspaceMenuRef.current.contains(e.target as Node)) {
        setWorkspaceMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [workspaceMenuOpen]);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('p212_sidebar_collapsed') === 'true';
  });
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem('p212_sidebar_width'));
    return !isNaN(saved) && saved >= 190 && saved <= 380 ? saved : 240;
  });
  const [isResizing, setIsResizing] = useState(false);
  const [groups, setGroups] = useState<SidebarFolderGroup[]>(() => loadSavedGroups());
  const [dragging, setDragging] = useState<DragPayload | null>(null);
  const [profile, setProfile] = useState<UserProfile>(() => loadUserProfile());
  const [imgError, setImgError] = useState(false);
  const [hiddenTabs, setHiddenTabs] = useState<NavTab[]>(() => {
    try {
      const raw = localStorage.getItem('p212_sidebar_hidden_tabs');
      return raw ? (JSON.parse(raw) as NavTab[]) : [];
    } catch {
      return [];
    }
  });
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const { openContextMenu } = useContextMenu();

  useEffect(() => {
    localStorage.setItem('p212_sidebar_hidden_tabs', JSON.stringify(hiddenTabs));
  }, [hiddenTabs]);

  const expandAllFolders = () => setGroups((prev) => prev.map((g) => ({ ...g, open: true })));
  const collapseAllFolders = () => setGroups((prev) => prev.map((g) => ({ ...g, open: false })));

  const addNewFolder = () => {
    const id = `grp-${Date.now()}`;
    const newGroup: SidebarFolderGroup = { id, name: 'New Folder', open: true, items: [], hidden: false };
    setCollapsed(false);
    setGroups((prev) => [...prev, newGroup]);
    setEditingGroupId(id);
    setEditingName('New Folder');
  };

  const startRenameGroup = (group: SidebarFolderGroup) => {
    setEditingGroupId(group.id);
    setEditingName(group.name);
  };

  const commitRenameGroup = (groupId: string) => {
    const trimmed = editingName.trim();
    if (trimmed) {
      setGroups((prev) => prev.map((g) => (g.id === groupId ? { ...g, name: trimmed } : g)));
    }
    setEditingGroupId(null);
  };

  const removeFolder = (groupId: string) => {
    setGroups((prev) => {
      if (prev.length <= 1) return prev;
      const target = prev.find((g) => g.id === groupId);
      const remaining = prev.filter((g) => g.id !== groupId);
      if (target && target.items.length > 0 && remaining.length > 0) {
        remaining[0] = { ...remaining[0], items: [...remaining[0].items, ...target.items] };
      }
      return remaining;
    });
  };

  const toggleHideFolder = (groupId: string, hide: boolean) => {
    setGroups((prev) => prev.map((g) => (g.id === groupId ? { ...g, hidden: hide } : g)));
  };

  const hideTab = (tabId: NavTab) => {
    setHiddenTabs((prev) => (prev.includes(tabId) ? prev : [...prev, tabId]));
  };

  const showTab = (tabId: NavTab) => {
    setHiddenTabs((prev) => prev.filter((t) => t !== tabId));
  };

  const unhideAll = () => {
    setHiddenTabs([]);
    setGroups((prev) => prev.map((g) => ({ ...g, hidden: false })));
  };

  const resetSidebarLayout = () => {
    setGroups(DEFAULT_GROUPS);
    setHiddenTabs([]);
    setSidebarWidth(240);
    setCollapsed(false);
  };

  const hiddenGroups = groups.filter((g) => g.hidden);
  const hasHiddenItems = hiddenGroups.length > 0 || hiddenTabs.length > 0;

  useEffect(() => {
    localStorage.setItem('p212_sidebar_collapsed', String(collapsed));
  }, [collapsed]);

  useEffect(() => {
    localStorage.setItem('p212_sidebar_width', String(sidebarWidth));
  }, [sidebarWidth]);

  useEffect(() => {
    if (!isResizing) return;
    const onMouseMove = (e: MouseEvent) => {
      const nextWidth = Math.max(190, Math.min(380, e.clientX));
      setSidebarWidth(nextWidth);
    };
    const onMouseUp = () => {
      setIsResizing(false);
    };
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isResizing]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    localStorage.setItem('p212_sidebar_groups', JSON.stringify(groups));
  }, [groups]);

  useEffect(() => {
    const onProfileUpdate = () => {
      setProfile(loadUserProfile());
      setImgError(false);
    };
    window.addEventListener('p212_profile_updated', onProfileUpdate);
    return () => window.removeEventListener('p212_profile_updated', onProfileUpdate);
  }, []);

  const curr =
    summary?.currency === 'EUR' ? '€' : summary?.currency === 'USD' ? '$' : summary?.currency === 'GBP' ? '£' : `${summary?.currency || 'EUR'} `;
  const fmt = (n: number) => `${curr}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const isGain = (summary?.totalPpl ?? 0) >= 0;

  const initials =
    profile.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || 'U';

  const toggleGroup = (groupId: string) => {
    setGroups((prev) => prev.map((g) => (g.id === groupId ? { ...g, open: !g.open } : g)));
  };

  // Live animated group swap while dragging
  const handleDragEnterGroup = (targetGroupId: string) => {
    if (!dragging) return;
    if (dragging.type === 'group' && dragging.groupId !== targetGroupId) {
      setGroups((prev) => {
        const fromIdx = prev.findIndex((g) => g.id === dragging.groupId);
        const toIdx = prev.findIndex((g) => g.id === targetGroupId);
        if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return prev;
        const next = [...prev];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        return next;
      });
    } else if (dragging.type === 'tab') {
      // If dragging a tab onto a folder header (e.g. empty folder), move tab into that folder
      setGroups((prev) => {
        const targetGroup = prev.find((g) => g.id === targetGroupId);
        if (!targetGroup || targetGroup.items.includes(dragging.tabId)) return prev;
        return prev.map((g) => {
          if (g.id === targetGroupId) {
            return { ...g, open: true, items: [...g.items, dragging.tabId] };
          }
          return { ...g, items: g.items.filter((t) => t !== dragging.tabId) };
        });
      });
      setDragging({ type: 'tab', tabId: dragging.tabId, fromGroupId: targetGroupId });
    }
  };

  // Live animated tab swap while dragging (within or across folders)
  const handleDragEnterTab = (targetTab: NavTab, targetGroupId: string) => {
    if (!dragging || dragging.type !== 'tab' || dragging.tabId === targetTab) return;

    setGroups((prev) => {
      const next = prev.map((g) => ({ ...g, items: [...g.items] }));
      const sourceGroup = next.find((g) => g.items.includes(dragging.tabId));
      const destGroup = next.find((g) => g.id === targetGroupId);
      if (!sourceGroup || !destGroup) return prev;

      const srcIdx = sourceGroup.items.indexOf(dragging.tabId);
      sourceGroup.items.splice(srcIdx, 1);

      const destIdx = destGroup.items.indexOf(targetTab);
      if (destIdx === -1) {
        destGroup.items.push(dragging.tabId);
      } else {
        destGroup.items.splice(destIdx, 0, dragging.tabId);
      }
      return next;
    });

    if (dragging.fromGroupId !== targetGroupId) {
      setDragging({ type: 'tab', tabId: dragging.tabId, fromGroupId: targetGroupId });
    }
  };

  return (
    <aside
      style={{ width: collapsed ? 64 : sidebarWidth }}
      onContextMenu={(e) =>
        openContextMenu(e, 'Sidebar', [
          { id: 'new-folder', label: 'New Folder', icon: <FolderPlus className="w-3.5 h-3.5" />, onClick: addNewFolder },
          { id: 'toggle-sidebar', label: collapsed ? 'Expand Sidebar' : 'Collapse Sidebar', icon: collapsed ? <PanelLeftOpen className="w-3.5 h-3.5" /> : <PanelLeftClose className="w-3.5 h-3.5" />, shortcut: '⌘B', onClick: () => setCollapsed((p) => !p) },
          { type: 'separator' },
          { id: 'expand-all', label: 'Expand All Folders', icon: <FolderOpen className="w-3.5 h-3.5" />, onClick: expandAllFolders },
          { id: 'collapse-all', label: 'Collapse All Folders', icon: <Folder className="w-3.5 h-3.5" />, onClick: collapseAllFolders },
          ...(hasHiddenItems
            ? [
                { type: 'separator' as const },
                { id: 'unhide-all', label: 'Show All Hidden Items', icon: <Eye className="w-3.5 h-3.5" />, onClick: unhideAll },
                ...hiddenGroups.map((hg) => ({
                  id: `show-grp-${hg.id}`,
                  label: `Show Folder: ${hg.name}`,
                  icon: <FolderOpen className="w-3.5 h-3.5" />,
                  onClick: () => toggleHideFolder(hg.id, false)
                })),
                ...hiddenTabs.map((ht) => ({
                  id: `show-tab-${ht}`,
                  label: `Show Tab: ${TAB_META[ht as Exclude<NavTab, 'settings'>]?.label || ht}`,
                  icon: <Eye className="w-3.5 h-3.5" />,
                  onClick: () => showTab(ht)
                }))
              ]
            : []),
          { type: 'separator' },
          { id: 'reset-layout', label: 'Reset Sidebar Layout', icon: <RotateCcw className="w-3.5 h-3.5" />, onClick: resetSidebarLayout },
          { type: 'separator' },
          { id: 'settings', label: 'Open Settings', icon: <Settings className="w-3.5 h-3.5" />, onClick: () => onSelectTab('settings') },
          { id: 'lock', label: 'Lock Session', icon: <LogOut className="w-3.5 h-3.5" />, danger: true, onClick: onExit }
        ])
      }
      className={`relative sticky top-0 h-dvh shrink-0 hidden md:flex flex-col border-r border-slate-200 dark:border-[#1e222d] bg-white dark:bg-[#0b0c10] ${isResizing ? '' : 'transition-[width] duration-200'
        }`}
    >
      {/* Top Logo / Workspace Switcher Header */}
      <div
        ref={workspaceMenuRef}
        className={`relative h-14 flex items-center border-b border-slate-200 dark:border-[#1e222d] ${collapsed ? 'justify-center px-2' : 'justify-between px-3'
          }`}
      >
        {!collapsed && (
          <button
            type="button"
            onClick={() => setWorkspaceMenuOpen((p) => !p)}
            title="Switch between Terminal Investing and Terminal Finances"
            className="flex-1 flex items-center justify-between space-x-2 min-w-0 px-1.5 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-[#141720] active:scale-[0.99] transition cursor-pointer text-left"
          >
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-white shadow-xs shrink-0 ${
                workspace === 'finances'
                  ? 'bg-emerald-500'
                  : workspace === 'crypto'
                    ? 'bg-amber-500'
                    : workspace === 'realestate'
                      ? 'bg-indigo-500'
                      : 'bg-sky-500'
              }`}>
                {workspace === 'finances' ? <Wallet className="w-4 h-4" /> : workspace === 'crypto' ? <Coins className="w-4 h-4" /> : workspace === 'realestate' ? <Building2 className="w-4 h-4" /> : <Activity className="w-4 h-4" />}
              </div>
              <div className="truncate">
                <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                  Terminal
                </div>
                <div className={`text-[0.625rem] font-mono uppercase tracking-wider mt-0.5 ${
                  workspace === 'finances'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : workspace === 'crypto'
                      ? 'text-amber-600 dark:text-amber-400'
                      : workspace === 'realestate'
                        ? 'text-indigo-600 dark:text-indigo-400'
                        : 'text-sky-600 dark:text-sky-400'
                }`}>
                  {workspace === 'finances' ? 'Finances' : workspace === 'crypto' ? 'Crypto' : workspace === 'realestate' ? 'Real Estate' : 'Investing'}
                </div>
              </div>
            </div>
            <ChevronsUpDown className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 shrink-0" />
          </button>
        )}

        {collapsed && (
          <button
            type="button"
            onClick={() => setWorkspaceMenuOpen((p) => !p)}
            title={`Workspace: Terminal ${workspace === 'finances' ? 'Finances' : workspace === 'crypto' ? 'Crypto' : workspace === 'realestate' ? 'Real Estate' : 'Investing'} (click to switch)`}
            className={`w-8 h-8 rounded-lg flex items-center justify-center text-white shadow-xs shrink-0 cursor-pointer transition hover:opacity-90 ${
              workspace === 'finances' ? 'bg-emerald-500' : workspace === 'crypto' ? 'bg-amber-500' : workspace === 'realestate' ? 'bg-indigo-500' : 'bg-sky-500'
            }`}
          >
            {workspace === 'finances' ? <Wallet className="w-4 h-4" /> : workspace === 'crypto' ? <Coins className="w-4 h-4" /> : workspace === 'realestate' ? <Building2 className="w-4 h-4" /> : <Activity className="w-4 h-4" />}
          </button>
        )}

        {!collapsed && (
          <button
            onClick={() => setCollapsed((prev) => !prev)}
            title="Collapse sidebar (Ctrl+B)"
            className="p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-[#141720] hover:text-slate-900 dark:hover:text-white transition active:scale-[0.98] cursor-pointer ml-1"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}

        {workspaceMenuOpen && (
          <div className="absolute left-2 top-14 w-60 rounded-2xl bg-transparent shadow-[0_20px_50px_-12px_rgba(0,0,0,0.5)] p-1.5 z-50 animate-apple-pop origin-top-left overflow-hidden">
            <LiquidGlassLayer variant="popover" className="rounded-2xl" />
            <div className="relative z-10 space-y-1">
            <div className="px-2.5 py-1 text-[0.625rem] font-mono uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              Switch Workspace
            </div>

            <button
              type="button"
              onClick={() => {
                onSwitchWorkspace('investing');
                setWorkspaceMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition cursor-pointer ${
                workspace === 'investing'
                  ? 'bg-sky-50 dark:bg-[#161c2c] text-sky-700 dark:text-sky-400'
                  : 'hover:bg-slate-900/5 dark:hover:bg-white/[0.06] text-slate-700 dark:text-zinc-200'
              }`}
            >
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-7 h-7 rounded-md bg-sky-500 text-white flex items-center justify-center shrink-0">
                  <Activity className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold leading-tight">Terminal Investing</div>
                  <div className="text-[0.625rem] text-slate-400 dark:text-zinc-400 truncate">Stocks, ETFs, Pies &amp; Risk</div>
                </div>
              </div>
              {workspace === 'investing' && <Check className="w-3.5 h-3.5 shrink-0" />}
            </button>

            <button
              type="button"
              onClick={() => {
                onSwitchWorkspace('finances');
                setWorkspaceMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition cursor-pointer ${
                workspace === 'finances'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                  : 'hover:bg-slate-900/5 dark:hover:bg-white/[0.06] text-slate-700 dark:text-zinc-200'
              }`}
            >
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-7 h-7 rounded-md bg-emerald-500 text-white flex items-center justify-center shrink-0">
                  <Wallet className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold leading-tight">Terminal Finances</div>
                  <div className="text-[0.625rem] text-slate-400 dark:text-zinc-400 truncate">Household, Expenses &amp; Debt</div>
                </div>
              </div>
              {workspace === 'finances' && <Check className="w-3.5 h-3.5 shrink-0" />}
            </button>

            <button
              type="button"
              onClick={() => {
                onSwitchWorkspace('crypto');
                setWorkspaceMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition cursor-pointer ${
                workspace === 'crypto'
                  ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400'
                  : 'hover:bg-slate-900/5 dark:hover:bg-white/[0.06] text-slate-700 dark:text-zinc-200'
              }`}
            >
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-7 h-7 rounded-md bg-amber-500 text-white flex items-center justify-center shrink-0">
                  <Coins className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold leading-tight">Terminal Crypto</div>
                  <div className="text-[0.625rem] text-slate-400 dark:text-zinc-400 truncate">Spot Coins, Wallets &amp; Staking</div>
                </div>
              </div>
              {workspace === 'crypto' && <Check className="w-3.5 h-3.5 shrink-0" />}
            </button>

            <button
              type="button"
              onClick={() => {
                onSwitchWorkspace('realestate');
                setWorkspaceMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition cursor-pointer ${
                workspace === 'realestate'
                  ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400'
                  : 'hover:bg-slate-900/5 dark:hover:bg-white/[0.06] text-slate-700 dark:text-zinc-200'
              }`}
            >
              <div className="flex items-center space-x-2.5 min-w-0">
                <div className="w-7 h-7 rounded-md bg-indigo-500 text-white flex items-center justify-center shrink-0">
                  <Building2 className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold leading-tight">Terminal Real Estate</div>
                  <div className="text-[0.625rem] text-slate-400 dark:text-zinc-400 truncate">Property Map, Equity &amp; Rent</div>
                </div>
              </div>
              {workspace === 'realestate' && <Check className="w-3.5 h-3.5 shrink-0" />}
            </button>

            {onGoHome && (
              <>
                <div className="my-1 border-t border-slate-100 dark:border-[#1e222d]" />
                <button
                  type="button"
                  onClick={() => {
                    setWorkspaceMenuOpen(false);
                    onGoHome();
                  }}
                  className="w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-[#1a1f2b] hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Back to Landing Page</span>
                </button>
              </>
            )}
            </div>
          </div>
        )}
      </div>

      {collapsed && (
        <div className="flex justify-center py-1.5 border-b border-slate-200/70 dark:border-[#1e222d]">
          <button
            onClick={() => setCollapsed(false)}
            title="Expand sidebar (Ctrl+B)"
            className="p-1.5 rounded-lg text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-[#141720] hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Persistent Summary Card (Portfolio in Investing, Monthly Cash Flow in Finances) */}
      {!collapsed && workspace === 'finances' && (() => {
        const fin = loadFinanceSummaryStats();
        const isNetPos = fin.monthlyNet >= 0;
        return (
          <div className="px-3 pt-3">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] space-y-2">
              <div>
                <div className="text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Monthly Net Cash Flow
                </div>
                <div className={`text-base font-bold font-mono tabular-nums tracking-tight mt-0.5 privacy-mask ${isNetPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  {isNetPos ? '+' : ''}{fmt(fin.monthlyNet)}
                </div>
              </div>
              <div className="pt-1.5 border-t border-slate-200/70 dark:border-[#1a1e28] flex items-center justify-between text-[0.6875rem] font-mono">
                <span className="text-emerald-600 dark:text-emerald-400 privacy-mask">+{fmt(fin.monthlyIncome)}</span>
                <span className="text-rose-600 dark:text-rose-400 privacy-mask">-{fmt(fin.monthlyExpenses)}</span>
              </div>
            </div>
          </div>
        );
      })()}

      {!collapsed && workspace === 'crypto' && (() => {
        const cry = loadCryptoSummaryStats();
        return (
          <div className="px-3 pt-3">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] space-y-2">
              <div>
                <div className="text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Crypto Cost Basis
                </div>
                <div className="text-base font-bold font-mono tabular-nums tracking-tight text-amber-600 dark:text-amber-400 mt-0.5 privacy-mask">
                  {fmt(cry.totalCost)}
                </div>
              </div>
              <div className="pt-1.5 border-t border-slate-200/70 dark:border-[#1a1e28] flex items-center justify-between text-[0.6875rem] font-mono">
                <span className="text-slate-500 dark:text-zinc-400">Tracked Coins</span>
                <span className="font-semibold text-slate-900 dark:text-white">{cry.count}</span>
              </div>
            </div>
          </div>
        );
      })()}

      {!collapsed && workspace === 'realestate' && (() => {
        const re = loadRealEstateSummaryStats();
        return (
          <div className="px-3 pt-3">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] space-y-2">
              <div>
                <div className="text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Property Value
                </div>
                <div className="text-base font-bold font-mono tabular-nums tracking-tight text-indigo-600 dark:text-indigo-400 mt-0.5 privacy-mask">
                  {fmt(re.totalValue)}
                </div>
              </div>
              <div className="pt-1.5 border-t border-slate-200/70 dark:border-[#1a1e28] flex items-center justify-between text-[0.6875rem] font-mono">
                <span className="text-slate-500 dark:text-zinc-400">{re.count} properties</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400 privacy-mask">Eq {fmt(re.totalEquity)}</span>
              </div>
            </div>
          </div>
        );
      })()}

      {!collapsed && workspace === 'investing' && summary && (
        <div className="px-3 pt-3">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0d0f14] border border-slate-200/80 dark:border-[#1a1e28] space-y-2">
            <div>
              <div className="text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Total Portfolio
              </div>
              <div className="text-base font-bold font-mono tabular-nums tracking-tight text-slate-900 dark:text-white mt-0.5 privacy-mask">
                {fmt(summary.totalValue)}
              </div>
            </div>
            <div className="pt-1.5 border-t border-slate-200/70 dark:border-[#1a1e28] flex items-center justify-between text-[0.6875rem] font-mono">
              <span className="text-slate-500 dark:text-zinc-400">Return</span>
              <span className={`font-semibold privacy-mask ${isGain ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {isGain ? '+' : ''}{fmt(summary.totalPpl)} ({isGain ? '+' : ''}{summary.totalReturnPercent}%)
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Draggable & Collapsible Folder Groups */}
      <nav className={`flex-1 overflow-y-auto ${collapsed ? 'p-2 space-y-1' : 'p-3 space-y-3'}`}>
        {collapsed ? (
          (workspace === 'finances' ? FINANCE_GROUPS : workspace === 'crypto' ? CRYPTO_GROUPS : workspace === 'realestate' ? REAL_ESTATE_GROUPS : groups)
            .filter((g) => !g.hidden)
            .flatMap((g) => g.items)
            .filter((tabId) => !hiddenTabs.includes(tabId))
            .map((tabId) => {
            const meta = TAB_META[tabId as Exclude<NavTab, 'settings'>];
            if (!meta) return null;
            const Icon = meta.icon;
            const active = activeTab === tabId;
            return (
              <button
                key={tabId}
                onClick={() => onSelectTab(tabId)}
                title={meta.label}
                className={`w-full flex items-center justify-center px-2 py-2.5 rounded-lg text-xs font-medium transition cursor-pointer active:scale-[0.98] ${active
                  ? workspace === 'finances'
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 font-semibold border border-emerald-200/70 dark:border-emerald-800/40'
                    : workspace === 'crypto'
                      ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 font-semibold border border-amber-200/70 dark:border-amber-800/40'
                      : workspace === 'realestate'
                        ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400 font-semibold border border-indigo-200/70 dark:border-indigo-800/40'
                        : 'bg-sky-50 dark:bg-[#161c2c] text-sky-700 dark:text-sky-400 font-semibold border border-sky-200/70 dark:border-sky-800/40'
                  : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-[#141720] hover:text-slate-900 dark:hover:text-white border border-transparent'
                  }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
              </button>
            );
          })
        ) : (
          (workspace === 'finances' ? FINANCE_GROUPS : workspace === 'crypto' ? CRYPTO_GROUPS : workspace === 'realestate' ? REAL_ESTATE_GROUPS : groups)
            .filter((g) => !g.hidden)
            .map((group) => {
            const isDraggingGroup = dragging?.type === 'group' && dragging.groupId === group.id;
            const visibleItems = group.items.filter((tabId) => !hiddenTabs.includes(tabId));
            return (
              <div
                key={group.id}
                draggable={editingGroupId !== group.id}
                onDragStart={(e) => {
                  e.stopPropagation();
                  e.dataTransfer.effectAllowed = 'move';
                  setDragging({ type: 'group', groupId: group.id });
                }}
                onDragEnter={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleDragEnterGroup(group.id);
                }}
                onDragOver={(e) => e.preventDefault()}
                onDragEnd={() => setDragging(null)}
                className={`rounded-xl transition-all duration-200 ${isDraggingGroup ? 'opacity-50 scale-[0.98] ring-1 ring-sky-500/50 bg-sky-500/5' : ''
                  }`}
              >
                {/* Folder Header */}
                <div
                  onClick={() => {
                    if (editingGroupId !== group.id) toggleGroup(group.id);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    startRenameGroup(group);
                  }}
                  onContextMenu={(e) =>
                    openContextMenu(e, `Folder: ${group.name}`, [
                      { id: 'toggle-folder', label: group.open ? 'Collapse Folder' : 'Expand Folder', icon: group.open ? <Folder className="w-3.5 h-3.5" /> : <FolderOpen className="w-3.5 h-3.5" />, onClick: () => toggleGroup(group.id) },
                      { id: 'rename-folder', label: 'Rename Folder', icon: <Pencil className="w-3.5 h-3.5" />, onClick: () => startRenameGroup(group) },
                      { id: 'new-folder', label: 'New Folder', icon: <FolderPlus className="w-3.5 h-3.5" />, onClick: addNewFolder },
                      { type: 'separator' },
                      { id: 'hide-folder', label: 'Hide Folder', icon: <EyeOff className="w-3.5 h-3.5" />, onClick: () => toggleHideFolder(group.id, true) },
                      { id: 'remove-folder', label: 'Remove Folder', icon: <Trash2 className="w-3.5 h-3.5" />, danger: true, disabled: groups.length <= 1, onClick: () => removeFolder(group.id) },
                      { type: 'separator' },
                      { id: 'reset-layout', label: 'Reset Default Layout', icon: <RotateCcw className="w-3.5 h-3.5" />, onClick: resetSidebarLayout }
                    ])
                  }
                  className="group flex items-center justify-between px-2 py-1.5 rounded-lg text-[0.6875rem] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200 hover:bg-slate-50 dark:hover:bg-[#141720] cursor-pointer select-none transition-colors"
                >
                  <div className="flex items-center space-x-1.5 min-w-0 flex-1">
                    <GripVertical className="w-3 h-3 text-slate-300 dark:text-zinc-600 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab shrink-0" />
                    {group.open ? (
                      <FolderOpen className={`w-3.5 h-3.5 shrink-0 ${workspace === 'finances' ? 'text-emerald-500' : workspace === 'crypto' ? 'text-amber-500' : workspace === 'realestate' ? 'text-indigo-500' : 'text-sky-500'}`} />
                    ) : (
                      <Folder className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 shrink-0" />
                    )}
                    {editingGroupId === group.id ? (
                      <input
                        autoFocus
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        onBlur={() => commitRenameGroup(group.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRenameGroup(group.id);
                          if (e.key === 'Escape') setEditingGroupId(null);
                        }}
                        className="w-full bg-white dark:bg-[#141720] text-slate-900 dark:text-white border border-sky-500 rounded px-1.5 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-wider focus:outline-none"
                      />
                    ) : (
                      <span className="truncate">{group.name}</span>
                    )}
                  </div>
                  <ChevronRight
                    className={`w-3.5 h-3.5 shrink-0 opacity-70 transition-transform duration-250 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                      group.open ? 'rotate-90' : 'rotate-0'
                    }`}
                  />
                </div>

                {/* Folder Items (In-place smooth expanding card section) */}
                <ExpandingSection open={group.open}>
                  <div className="mt-1 pl-2 space-y-1 border-l border-slate-200/80 dark:border-[#1e222d] ml-3">
                    {visibleItems.map((tabId) => {
                      const meta = TAB_META[tabId as Exclude<NavTab, 'settings' | 'notifications'>];
                      if (!meta) return null;
                      const Icon = meta.icon;
                      const active = activeTab === tabId;
                      const isDraggingTab = dragging?.type === 'tab' && dragging.tabId === tabId;

                      return (
                        <button
                          key={tabId}
                          draggable
                          onDragStart={(e) => {
                            e.stopPropagation();
                            e.dataTransfer.effectAllowed = 'move';
                            setDragging({ type: 'tab', tabId, fromGroupId: group.id });
                          }}
                          onDragEnter={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleDragEnterTab(tabId, group.id);
                          }}
                          onDragOver={(e) => e.preventDefault()}
                          onDragEnd={(e) => {
                            e.stopPropagation();
                            setDragging(null);
                          }}
                          onClick={() => onSelectTab(tabId)}
                          onContextMenu={(e) =>
                            openContextMenu(e, `Tab: ${meta.label}`, [
                              { id: 'open-tab', label: `Open ${meta.label}`, icon: <ExternalLink className="w-3.5 h-3.5" />, onClick: () => onSelectTab(tabId) },
                              { id: 'hide-tab', label: `Hide ${meta.label}`, icon: <EyeOff className="w-3.5 h-3.5" />, onClick: () => hideTab(tabId) },
                              { type: 'separator' },
                              { id: 'toggle-folder', label: group.open ? `Collapse "${group.name}"` : `Expand "${group.name}"`, icon: <Folder className="w-3.5 h-3.5" />, onClick: () => toggleGroup(group.id) },
                              { id: 'toggle-sidebar', label: collapsed ? 'Expand Sidebar' : 'Collapse Sidebar', icon: <PanelLeftClose className="w-3.5 h-3.5" />, shortcut: '⌘B', onClick: () => setCollapsed((p) => !p) },
                              { id: 'reset-layout', label: 'Reset Default Layout', icon: <RotateCcw className="w-3.5 h-3.5" />, onClick: resetSidebarLayout }
                            ])
                          }
                          className={`group/item w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 cursor-pointer active:scale-[0.98] ${isDraggingTab ? 'opacity-45 scale-[0.97] ring-1 ring-sky-500/60' : ''
                            } ${active
                              ? workspace === 'finances'
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 font-semibold border border-emerald-200/70 dark:border-emerald-800/40'
                                : workspace === 'crypto'
                                  ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 font-semibold border border-amber-200/70 dark:border-amber-800/40'
                                  : workspace === 'realestate'
                                    ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400 font-semibold border border-indigo-200/70 dark:border-indigo-800/40'
                                    : 'bg-sky-50 dark:bg-[#161c2c] text-sky-700 dark:text-sky-400 font-semibold border border-sky-200/70 dark:border-sky-800/40'
                              : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-[#141720] hover:text-slate-900 dark:hover:text-white border border-transparent'
                            }`}
                        >
                          <div className="flex items-center space-x-2 min-w-0">
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{meta.label}</span>
                          </div>
                          <GripVertical className="w-3 h-3 text-slate-300 dark:text-zinc-600 opacity-0 group-hover/item:opacity-100 transition-opacity cursor-grab shrink-0" />
                        </button>
                      );
                    })}
                    {visibleItems.length === 0 && (
                      <div className="px-2.5 py-2 text-[0.625rem] font-mono text-slate-400 dark:text-zinc-600 italic">
                        Drop tab here
                      </div>
                    )}
                  </div>
                </ExpandingSection>
              </div>
            );
          })
        )}
      </nav>

      {/* Bottom Profile, Settings & Exit */}
      <div className={`border-t border-slate-200 dark:border-[#1e222d] ${collapsed ? 'p-2 flex flex-col items-center space-y-2' : 'p-3 flex items-center justify-between gap-2'}`}>
        <div className={`flex items-center min-w-0 ${collapsed ? 'justify-center' : 'space-x-2.5 flex-1'}`}>
          {profile.avatarUrl && !imgError ? (
            <img
              src={profile.avatarUrl}
              alt={profile.name}
              onError={() => setImgError(true)}
              className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-[#242838] shrink-0"
            />
          ) : (
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold font-mono shrink-0 border ${
              workspace === 'finances'
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                : 'bg-sky-500/15 border-sky-500/30 text-sky-600 dark:text-sky-400'
            }`}>
              {initials}
            </div>
          )}

          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{profile.name}</div>
              <div className="text-[0.625rem] text-slate-500 dark:text-zinc-400 truncate">{profile.email}</div>
            </div>
          )}
        </div>

        <div className={`flex shrink-0 ${collapsed ? 'flex-col items-center space-y-1' : 'items-center space-x-1'}`}>
          <button
            onClick={() => onSelectTab('settings')}
            title="Settings"
            className={`w-8 h-8 flex items-center justify-center rounded-lg transition active:scale-[0.98] cursor-pointer border ${
              activeTab === 'settings'
                ? workspace === 'finances'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border-emerald-200/70 dark:border-emerald-800/40'
                  : 'bg-sky-50 dark:bg-[#161c2c] text-sky-700 dark:text-sky-400 border-sky-200/70 dark:border-sky-800/40'
                : 'bg-slate-50 dark:bg-[#141824] hover:bg-slate-100 dark:hover:bg-[#1a1f2b] border-slate-200 dark:border-[#242838] text-slate-700 dark:text-zinc-300'
            }`}
          >
            <Settings className="w-3.5 h-3.5 shrink-0" />
          </button>

          <button
            onClick={onExit}
            title="Exit Terminal"
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:hover:bg-rose-900/40 dark:border-rose-900/60 transition active:scale-[0.98] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </div>

      {/* Right-edge Resize Handle */}
      {!collapsed && (
        <div
          onMouseDown={() => setIsResizing(true)}
          onDoubleClick={() => setSidebarWidth(240)}
          title="Drag to resize sidebar (double-click to reset)"
          className={`absolute top-0 right-0 bottom-0 w-1.5 cursor-col-resize transition-colors z-20 ${
            isResizing
              ? workspace === 'finances' ? 'bg-emerald-500/60' : 'bg-sky-500/60'
              : workspace === 'finances' ? 'hover:bg-emerald-500/35' : 'hover:bg-sky-500/35'
            }`}
        />
      )}
    </aside>
  );
};
