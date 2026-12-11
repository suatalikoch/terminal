import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Info, RotateCcw, Trash2, X } from 'lucide-react';
import { LiquidGlassLayer } from './LiquidGlass';
import { hapticImpact, hapticSelection, hapticTap } from '../utils/haptics';

// ============================================================================
// 1. AnimatedNumber — Interruptible smooth count-up / count-down number display
// ============================================================================

interface AnimatedNumberProps {
  value: number;
  format?: (n: number) => string;
  duration?: number;
  className?: string;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  format = (n) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  duration = 460,
  className = '',
}) => {
  const [display, setDisplay] = useState<number>(value);
  const currentRef = useRef<number>(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced || !Number.isFinite(value) || Math.abs(value - currentRef.current) < 1e-6) {
      currentRef.current = value;
      setDisplay(value);
      return;
    }

    const from = currentRef.current;
    const to = value;
    const start = performance.now();

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);

    const step = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      // Apple expo-out deceleration curve (interruptible from currentRef)
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      const next = from + (to - from) * eased;
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        currentRef.current = to;
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [value, duration]);

  return <span className={`tabular-nums ${className}`}>{format(display)}</span>;
};

// ============================================================================
// 2. MorphIcon — Interruptible spring rotate + scale icon morph between states
// ============================================================================

interface MorphIconProps {
  active: boolean;
  activeIcon: React.ReactNode;
  inactiveIcon: React.ReactNode;
  className?: string;
}

export const MorphIcon: React.FC<MorphIconProps> = ({
  active,
  activeIcon,
  inactiveIcon,
  className = 'w-4 h-4',
}) => (
  <span className={`relative inline-flex items-center justify-center ${className}`}>
    <span
      className={`absolute inset-0 flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
        active ? 'opacity-100 scale-100 rotate-0' : 'opacity-0 scale-50 -rotate-90 pointer-events-none'
      }`}
    >
      {activeIcon}
    </span>
    <span
      className={`absolute inset-0 flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
        !active ? 'opacity-100 scale-100 rotate-0' : 'opacity-0 scale-50 rotate-90 pointer-events-none'
      }`}
    >
      {inactiveIcon}
    </span>
  </span>
);

// ============================================================================
// 3. ExpandingButton — Icon button that reveals its label smoothly on hover/focus
// ============================================================================

interface ExpandingButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ReactNode;
  label: string;
  magnetic?: boolean;
}

export const ExpandingButton: React.FC<ExpandingButtonProps> = ({
  icon,
  label,
  magnetic = true,
  className = '',
  ...rest
}) => (
  <button
    type="button"
    data-magnetic={magnetic ? 'true' : undefined}
    className={`group/expand inline-flex items-center justify-center h-8 px-2 rounded-lg cursor-pointer ${className}`}
    {...rest}
  >
    <span className="shrink-0 flex items-center justify-center">{icon}</span>
    <span className="grid grid-cols-[0fr] group-hover/expand:grid-cols-[1fr] group-focus-visible/expand:grid-cols-[1fr] transition-[grid-template-columns] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]">
      <span className="overflow-hidden whitespace-nowrap">
        <span className="pl-1.5 pr-0.5 text-xs font-medium">{label}</span>
      </span>
    </span>
  </button>
);

// ============================================================================
// 4. ExpandingSection — In-place smooth grid-row expansion (never loses place)
// ============================================================================

interface ExpandingSectionProps {
  open: boolean;
  children: React.ReactNode;
  className?: string;
}

export const ExpandingSection: React.FC<ExpandingSectionProps> = ({
  open,
  children,
  className = '',
}) => (
  <div
    className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
      open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
    } ${className}`}
  >
    <div className="overflow-hidden">{children}</div>
  </div>
);

// ============================================================================
// 5. UndoToastProvider — Floating Liquid Glass Undo Toast with countdown
// ============================================================================

interface UndoToastItem {
  id: number;
  message: string;
  onUndo: () => void;
  durationMs: number;
}

interface UndoToastContextValue {
  showUndo: (message: string, onUndo: () => void, durationMs?: number) => void;
}

const UndoToastContext = createContext<UndoToastContextValue | null>(null);

export const UndoToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toast, setToast] = useState<UndoToastItem | null>(null);
  const timerRef = useRef<number | null>(null);
  const seqRef = useRef(0);

  const dismiss = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  const showUndo = useCallback(
    (message: string, onUndo: () => void, durationMs = 5500) => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      const id = ++seqRef.current;
      setToast({ id, message, onUndo, durationMs });
      timerRef.current = window.setTimeout(() => {
        setToast((cur) => (cur?.id === id ? null : cur));
        timerRef.current = null;
      }, durationMs);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <UndoToastContext.Provider value={{ showUndo }}>
      {children}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-6 left-1/2 -translate-x-1/2 z-[90] animate-apple-toast"
        >
          <div className="relative rounded-2xl bg-transparent shadow-[0_20px_50px_-12px_rgba(0,0,0,0.55)] overflow-hidden min-w-[260px] max-w-[92vw]">
            <LiquidGlassLayer variant="popover" className="rounded-2xl" />
            <div className="relative z-10 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-slate-900 dark:text-white truncate">{toast.message}</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-magnetic="true"
                  onClick={() => {
                    const fn = toast.onUndo;
                    dismiss();
                    fn();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500 text-white font-semibold text-[0.6875rem] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  onClick={dismiss}
                  aria-label="Dismiss"
                  className="p-1 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {/* Depleting countdown progress bar */}
            <div className="relative z-10 h-0.5 w-full bg-slate-200/40 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full bg-sky-500 origin-left animate-undo-countdown"
                style={{ animationDuration: `${toast.durationMs}ms` }}
              />
            </div>
          </div>
        </div>
      )}
    </UndoToastContext.Provider>
  );
};

export function useUndoToast(): UndoToastContextValue {
  const ctx = useContext(UndoToastContext);
  if (!ctx) {
    return { showUndo: () => {} };
  }
  return ctx;
}

// ============================================================================
// 6. SwipeToDeleteRow — Native iOS horizontal swipe-to-delete list row
// ============================================================================

interface SwipeToDeleteRowProps {
  onDelete: () => void;
  label?: string;
  className?: string;
  flipId?: string;
  children: React.ReactNode;
}

const REVEAL_WIDTH = 84;
const FULL_SWIPE_THRESHOLD = 128;

export const SwipeToDeleteRow: React.FC<SwipeToDeleteRowProps> = ({
  onDelete,
  label = 'Delete',
  className = '',
  flipId,
  children,
}) => {
  const [offsetX, setOffsetX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startRef = useRef<{ x: number; y: number; baseOffset: number } | null>(null);
  const lockedAxisRef = useRef<'x' | 'y' | null>(null);
  const fullSwipeHitRef = useRef(false);
  const suppressClickRef = useRef(false);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    startRef.current = { x: t.clientX, y: t.clientY, baseOffset: offsetX };
    lockedAxisRef.current = null;
    fullSwipeHitRef.current = false;
    suppressClickRef.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!startRef.current || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - startRef.current.x;
    const dy = t.clientY - startRef.current.y;

    if (!lockedAxisRef.current) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      lockedAxisRef.current = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (lockedAxisRef.current === 'x') {
        setDragging(true);
      }
    }

    if (lockedAxisRef.current !== 'x') return;

    suppressClickRef.current = true;
    const raw = startRef.current.baseOffset + dx;
    const clamped = Math.min(0, Math.max(-164, raw));
    setOffsetX(clamped);

    if (clamped <= -FULL_SWIPE_THRESHOLD && !fullSwipeHitRef.current) {
      fullSwipeHitRef.current = true;
      hapticSelection();
    } else if (clamped > -FULL_SWIPE_THRESHOLD && fullSwipeHitRef.current) {
      fullSwipeHitRef.current = false;
    }
  };

  const finishSwipe = () => {
    if (!startRef.current) return;
    startRef.current = null;
    const wasHorizontal = lockedAxisRef.current === 'x';
    lockedAxisRef.current = null;
    setDragging(false);

    if (!wasHorizontal) return;

    if (offsetX <= -FULL_SWIPE_THRESHOLD) {
      hapticImpact();
      setOffsetX(0);
      onDelete();
    } else if (offsetX <= -44) {
      setOffsetX(-REVEAL_WIDTH);
    } else {
      setOffsetX(0);
    }
  };

  const handleContentClickCapture = (e: React.MouseEvent) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickRef.current = false;
      return;
    }
    if (offsetX < 0) {
      e.preventDefault();
      e.stopPropagation();
      setOffsetX(0);
    }
  };

  const isFullSwipe = offsetX <= -FULL_SWIPE_THRESHOLD;

  return (
    <div
      data-flip-id={flipId}
      data-swipe-row="true"
      className={`relative overflow-hidden select-none ${className}`}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={finishSwipe}
      onTouchCancel={finishSwipe}
    >
      {/* Revealed iOS Destructive Action */}
      <div
        className={`absolute inset-y-0 right-0 flex items-center justify-end bg-rose-500 text-white transition-colors ${
          isFullSwipe ? 'bg-rose-600' : 'bg-rose-500'
        }`}
        style={{ width: `${Math.max(REVEAL_WIDTH, Math.abs(offsetX))}px` }}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            hapticImpact();
            setOffsetX(0);
            onDelete();
          }}
          aria-label={label}
          className="h-full w-[84px] flex flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-semibold tracking-tight active:bg-rose-600 cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
          <span>{label}</span>
        </button>
      </div>

      {/* Sliding Foreground Row */}
      <div
        onClickCapture={handleContentClickCapture}
        className="relative z-10 bg-white dark:bg-[#101217]"
        style={{
          transform: `translate3d(${offsetX}px, 0, 0)`,
          transition: dragging ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {children}
      </div>
    </div>
  );
};

// ============================================================================
// 7. Dynamic Island–Style Liquid Glass Status Toast (Mobile-Only)
// ============================================================================

type ToastTone = 'success' | 'info';

export function showStatusToast(message: string, tone: ToastTone = 'success'): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('apple_status_toast', { detail: { message, tone } }));
}

export const StatusToastHost: React.FC = () => {
  const [toast, setToast] = useState<{ id: number; message: string; tone: ToastTone } | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const onToast = (e: Event) => {
      const detail = (e as CustomEvent<{ message?: string; tone?: ToastTone }>).detail;
      if (!detail?.message) return;
      if (timerRef.current) window.clearTimeout(timerRef.current);
      hapticTap();
      setToast({ id: Date.now(), message: detail.message, tone: detail.tone || 'success' });
      timerRef.current = window.setTimeout(() => {
        setToast(null);
        timerRef.current = null;
      }, 2200);
    };
    window.addEventListener('apple_status_toast', onToast);
    return () => {
      window.removeEventListener('apple_status_toast', onToast);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!toast || typeof document === 'undefined') return null;

  return createPortal(
    <div
      key={toast.id}
      role="status"
      aria-live="polite"
      className="md:hidden fixed top-[calc(0.5rem+env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[70] pointer-events-none animate-apple-liquid-toast"
    >
      <div className="relative inline-flex items-center gap-2 h-12 px-4 rounded-full shadow-[0_12px_32px_-8px_rgba(0,0,0,0.34)] overflow-hidden max-w-[86vw]">
        <LiquidGlassLayer variant="dock" className="rounded-full" />
        {toast.tone === 'success' ? (
          <CheckCircle2 className="relative z-10 w-4 h-4 text-emerald-500 shrink-0" />
        ) : (
          <Info className="relative z-10 w-4 h-4 text-sky-500 shrink-0" />
        )}
        <span className="relative z-10 text-xs font-semibold text-slate-900 dark:text-white tracking-tight truncate">
          {toast.message}
        </span>
      </div>
    </div>,
    document.body
  );
};

// ============================================================================
// 8. MobileSkeleton — iOS Shimmer Skeleton Loader (Mobile-Only)
// ============================================================================

export const MobileSkeleton: React.FC<{ variant?: 'list' | 'chart' | 'detail' }> = ({
  variant = 'chart',
}) => {
  return (
    <div className="md:hidden space-y-4 animate-pulse px-0.5 pt-1">
      {/* Large Title + Hero Skeleton */}
      <div className="space-y-2">
        <div className="h-7 w-40 rounded-lg bg-slate-200/80 dark:bg-[#1a1e28]" />
        <div className="h-3.5 w-28 rounded bg-slate-200/60 dark:bg-[#141720]" />
      </div>

      {variant === 'detail' && (
        <div className="space-y-2 pt-1">
          <div className="h-9 w-36 rounded-lg bg-slate-200/80 dark:bg-[#1a1e28]" />
          <div className="h-3.5 w-24 rounded bg-slate-200/60 dark:bg-[#141720]" />
        </div>
      )}

      {/* Horizontal Peek Cards */}
      <div className="flex gap-2.5 overflow-hidden">
        <div className="w-[44vw] shrink-0 h-20 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/70 dark:border-[#1e222d] p-3.5 space-y-2">
          <div className="h-2.5 w-16 rounded bg-slate-200 dark:bg-[#1e222d]" />
          <div className="h-5 w-24 rounded bg-slate-200/80 dark:bg-[#1a1e28]" />
        </div>
        <div className="w-[44vw] shrink-0 h-20 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/70 dark:border-[#1e222d] p-3.5 space-y-2">
          <div className="h-2.5 w-16 rounded bg-slate-200 dark:bg-[#1e222d]" />
          <div className="h-5 w-24 rounded bg-slate-200/80 dark:bg-[#1a1e28]" />
        </div>
        <div className="w-[20vw] shrink-0 h-20 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/70 dark:border-[#1e222d]" />
      </div>

      {/* Chart Block */}
      {(variant === 'chart' || variant === 'detail') && (
        <div className="h-52 rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/70 dark:border-[#1e222d] p-4 flex flex-col justify-between">
          <div className="h-3 w-32 rounded bg-slate-200/70 dark:bg-[#1a1e28]" />
          <div className="h-32 w-full rounded-xl bg-slate-100 dark:bg-[#141720]" />
        </div>
      )}

      {/* Inset Grouped List Rows */}
      <div className="rounded-2xl bg-white dark:bg-[#101217] border border-slate-200/70 dark:border-[#1e222d] divide-y divide-slate-100 dark:divide-[#1a1d26] overflow-hidden">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="px-3.5 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-slate-200/80 dark:bg-[#1a1e28]" />
              <div className="space-y-1.5">
                <div className="h-3 w-28 rounded bg-slate-200/80 dark:bg-[#1a1e28]" />
                <div className="h-2.5 w-20 rounded bg-slate-100 dark:bg-[#141720]" />
              </div>
            </div>
            <div className="space-y-1.5 text-right">
              <div className="h-3 w-16 rounded bg-slate-200/80 dark:bg-[#1a1e28] ml-auto" />
              <div className="h-2.5 w-12 rounded bg-slate-100 dark:bg-[#141720] ml-auto" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
