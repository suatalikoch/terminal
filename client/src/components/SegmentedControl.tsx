import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LiquidGlassLayer } from './LiquidGlass';
import { hapticSelection, hapticTap } from '../utils/haptics';
import { useIsMobile } from '../hooks/useIsMobile';

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  size?: 'xs' | 'sm';
  fullWidth?: boolean;
  scrollable?: boolean;
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = 'sm',
  fullWidth = false,
  scrollable = false,
  className = ''
}: SegmentedControlProps<T>) {
  const isMobile = useIsMobile();
  const padClass =
    size === 'xs'
      ? 'min-h-[36px] md:min-h-0 px-2.5 py-1 md:px-2 md:py-0.5 text-[0.6875rem] md:text-[0.6875rem]'
      : 'min-h-[40px] md:min-h-0 px-3.5 py-1.5 md:px-2.5 md:py-1 text-xs md:text-[0.6875rem]';

  const layoutClass = fullWidth
    ? 'grid auto-cols-fr grid-flow-col w-full'
    : scrollable
      ? 'flex flex-nowrap sm:flex-wrap overflow-x-auto min-w-0 max-w-full no-scrollbar'
      : 'inline-flex shrink-0';

  const trackRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [tapAnimating, setTapAnimating] = useState(false);
  const [dragState, setDragState] = useState<{ leftPx: number; pillWidth: number; hoverIdx: number } | null>(null);
  const prevValueRef = useRef<T>(value);
  const tapTimerRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const dragMetaRef = useRef<{
    startX: number;
    moved: boolean;
    rectLeft: number;
    rectWidth: number;
    lastIdx: number;
    holdTimer: number | null;
  } | null>(null);

  useLayoutEffect(() => {
    const updatePill = () => {
      const btn = btnRefs.current[value];
      if (!btn || btn.offsetWidth === 0) return;
      setPill({
        left: btn.offsetLeft,
        top: btn.offsetTop,
        width: btn.offsetWidth,
        height: btn.offsetHeight
      });
    };
    updatePill();

    const track = trackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updatePill);
    ro.observe(track);
    return () => ro.disconnect();
  }, [value, options, size, fullWidth, scrollable]);

  useEffect(() => {
    const prev = prevValueRef.current;
    prevValueRef.current = value;
    if (!isMobile || prev === value || dragState) return;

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
  }, [value, isMobile]);

  const computeDragPos = (clientX: number, rectLeft: number, rectWidth: number) => {
    const localX = clientX - rectLeft;
    let hoverIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < options.length; i += 1) {
      const b = btnRefs.current[options[i].id];
      if (!b) continue;
      const center = b.offsetLeft + b.offsetWidth / 2;
      const dist = Math.abs(localX - center);
      if (dist < bestDist) {
        bestDist = dist;
        hoverIdx = i;
      }
    }
    const targetBtn = btnRefs.current[options[hoverIdx]?.id];
    const pillWidth = targetBtn?.offsetWidth || Math.max(36, (rectWidth - 8) / Math.max(1, options.length));
    const leftPx = Math.min(Math.max(4, rectWidth - pillWidth - 4), Math.max(4, localX - pillWidth / 2));
    return { leftPx, pillWidth, hoverIdx };
  };

  const clearHoldTimer = () => {
    if (dragMetaRef.current?.holdTimer) {
      window.clearTimeout(dragMetaRef.current.holdTimer);
      dragMetaRef.current.holdTimer = null;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isMobile) return;
    const el = trackRef.current;
    if (!el) return;
    // Allow horizontal scroll when scrollable track overflows
    if (scrollable && el.scrollWidth > el.clientWidth + 4) return;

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

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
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
      const targetOpt = options[targetIdx];
      if (targetOpt && targetOpt.id !== value) {
        hapticSelection();
        onChange(targetOpt.id);
      }
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
    } else {
      suppressClickRef.current = false;
    }
  };

  const activeIdx = options.findIndex((o) => o.id === value);
  const highlightedIdx = dragState ? dragState.hoverIdx : activeIdx;
  const lensEnergy = dragState ? 1 : tapAnimating ? 0.75 : 0;
  const lensScaleX = dragState ? 1.18 : tapAnimating ? 1.16 : 1;
  const lensScaleY = dragState ? 1.38 : tapAnimating ? 1.32 : 1;

  return (
    <div
      data-no-tab-swipe="true"
      className={`relative rounded-full md:rounded-lg bg-transparent md:bg-slate-100/90 md:dark:bg-[#141720]/90 md:border md:border-slate-200/80 md:dark:border-white/[0.08] shadow-[0_8px_24px_-8px_rgba(0,0,0,0.22)] md:shadow-none overflow-visible ${
        fullWidth ? 'w-full' : scrollable ? 'max-w-full min-w-0 inline-flex' : 'inline-flex shrink-0'
      } ${className}`}
    >
      {/* Mobile-only real Liquid Glass track */}
      <LiquidGlassLayer
        variant="dock"
        energy={dragState ? 0.55 : 0}
        className="md:hidden rounded-full"
      />

      <div
        ref={trackRef}
        role="radiogroup"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={() => finishDrag(true)}
        onPointerCancel={() => finishDrag(false)}
        className={`relative z-10 ${layoutClass} gap-0.5 p-1 md:p-0.5 font-medium select-none ${
          isMobile && !(scrollable && (trackRef.current?.scrollWidth ?? 0) > (trackRef.current?.clientWidth ?? 0) + 4)
            ? 'touch-none'
            : ''
        }`}
      >
        {(dragState || pill) && (
          <span
            aria-hidden="true"
            style={{
              width: dragState ? dragState.pillWidth : pill!.width,
              height: pill?.height,
              top: pill?.top ?? 4,
              ...(dragState
                ? {
                    transform: `translate3d(${dragState.leftPx}px, 0, 0) scale(${lensScaleX}, ${lensScaleY})`,
                    transition: 'none'
                  }
                : {
                    transform: `translate3d(${pill!.left}px, 0, 0) scale(${lensScaleX}, ${lensScaleY})`,
                    transition: 'transform 340ms cubic-bezier(0.32, 0.72, 0, 1), width 300ms cubic-bezier(0.32, 0.72, 0, 1)'
                  })
            }}
            className="pointer-events-none absolute left-0 rounded-full md:rounded-md overflow-hidden will-change-transform shadow-[0_6px_18px_-4px_rgba(0,0,0,0.34)] md:shadow-xs"
          >
            <LiquidGlassLayer
              variant="lens"
              energy={lensEnergy}
              className="md:hidden rounded-full"
            />
            <span className="hidden md:block absolute inset-0 bg-white dark:bg-[#202738] rounded-md" />
          </span>
        )}
        {options.map((opt, idx) => {
          const active = idx === highlightedIdx;
          return (
            <button
              key={opt.id}
              ref={(el) => {
                btnRefs.current[opt.id] = el;
              }}
              type="button"
              role="radio"
              aria-checked={active}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                  e.preventDefault();
                  const delta = e.key === 'ArrowRight' ? 1 : -1;
                  const nextIdx = (idx + delta + options.length) % options.length;
                  const nextOpt = options[nextIdx];
                  if (nextOpt) {
                    hapticSelection();
                    onChange(nextOpt.id);
                    btnRefs.current[nextOpt.id]?.focus();
                  }
                }
              }}
              onClick={() => {
                if (suppressClickRef.current) return;
                if (opt.id !== value) hapticSelection();
                onChange(opt.id);
              }}
              className={`relative z-10 ${padClass} rounded-full md:rounded-md shrink-0 whitespace-nowrap transition-colors duration-150 active:scale-[0.95] cursor-pointer ${
                active
                  ? `text-slate-950 dark:text-white md:text-sky-700 md:dark:text-sky-400 font-semibold ${
                      !pill && !dragState ? 'bg-white/80 dark:bg-white/15 md:bg-white md:dark:bg-[#202738] shadow-xs' : ''
                    }`
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
