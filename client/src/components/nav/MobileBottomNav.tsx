import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Building2,
  Check,
  ChevronRight,
  Coins,
  ExternalLink,
  LogOut,
  Menu,
  Search,
  Settings,
  Wallet
} from 'lucide-react';
import { LiquidGlassLayer } from '../LiquidGlass';
import { hapticImpact, hapticSelection, hapticTap } from '../../utils/haptics';
import {
  CRYPTO_GROUPS,
  DEFAULT_GROUPS,
  FINANCE_GROUPS,
  MOBILE_WORKSPACE_TABS,
  NavTab,
  REAL_ESTATE_GROUPS,
  SidebarFolderGroup,
  TAB_META,
  TerminalWorkspace
} from './navConfig';

export interface MobileBottomNavProps {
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
  const moreSlotIdx = primaryTabs.length;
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
    const slotCount = primaryTabs.length + 1;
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

    if (meta?.moved && commit) {
      const targetIdx = currentDrag ? currentDrag.hoverIdx : meta.lastIdx;
      if (targetIdx >= moreSlotIdx) {
        hapticTap();
        onSetDrawerOpen(true);
      } else {
        const targetId = primaryTabs[targetIdx]?.id;
        if (targetId) {
          onSetDrawerOpen(false);
          if (targetId === activeTab) {
            hapticTap();
            onPopToRoot?.();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else {
            hapticSelection();
            onSelectTab(targetId);
          }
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
                    onPopToRoot?.();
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

        {/* Detached 5th Circular Liquid Glass Search Button */}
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
