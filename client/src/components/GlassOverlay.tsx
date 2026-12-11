import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { LiquidGlassLayer } from './LiquidGlass';
import { useIsMobile } from '../hooks/useIsMobile';

export interface GlassPopoverProps {
  open: boolean;
  align?: 'left' | 'right';
  widthClass?: string;
  className?: string;
  contentClassName?: string;
  /** Optional title displayed in the mobile iOS Bottom Sheet header. */
  title?: string;
  /** Called when the user taps the dimmed backdrop, Done button, or swipes down on mobile. */
  onClose?: () => void;
  children: React.ReactNode;
}

/**
 * Unified Apple Popover (Desktop) / iOS 26 Liquid Glass Bottom Sheet (Mobile).
 * - Desktop (`>= 768px`): crisp anchored solid dropdown popover.
 * - Mobile (`< 768px`): full-width Liquid Glass bottom sheet with grabber handle,
 *   dimmed Figure-Ground backdrop, and swipe-down-to-dismiss.
 */
export const GlassPopover: React.FC<GlassPopoverProps> = ({
  open,
  align = 'right',
  widthClass = 'w-60',
  className = '',
  contentClassName = 'space-y-3',
  title = 'Options',
  onClose,
  children,
}) => {
  const isMobile = useIsMobile();
  const [mounted, setMounted] = useState(open);
  const [entered, setEntered] = useState(false);
  const [dragY, setDragY] = useState(0);
  const dragYRef = useRef(0);
  const startYRef = useRef<number | null>(null);
  const draggingRef = useRef(false);
  const desktopRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isMobile) {
      setMounted(open);
      setEntered(open);
      return;
    }

    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    if (open) {
      setMounted(true);
      setDragY(0);
      dragYRef.current = 0;
      startYRef.current = null;
      draggingRef.current = false;
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setEntered(true));
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
      };
    } else if (mounted) {
      setEntered(false);
      closeTimerRef.current = window.setTimeout(() => {
        setMounted(false);
        setDragY(0);
        dragYRef.current = 0;
        closeTimerRef.current = null;
      }, 260);
      return () => {
        if (closeTimerRef.current) {
          window.clearTimeout(closeTimerRef.current);
          closeTimerRef.current = null;
        }
      };
    }
  }, [open, isMobile, mounted]);

  useEffect(() => {
    if (!open || isMobile || !onClose) return;
    const onDocDown = (e: MouseEvent) => {
      const el = desktopRef.current;
      if (!el) return;
      const target = e.target as Node;
      if (el.contains(target) || el.parentElement?.contains(target)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onDocDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, isMobile, onClose]);

  useEffect(() => {
    if (!mounted || !isMobile) return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehavior;

    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.overscrollBehavior = prevOverscroll;
    };
  }, [mounted, isMobile]);

  useEffect(() => {
    if (!open || !isMobile) return;
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    const focusTimer = window.setTimeout(() => {
      const container = sheetRef.current;
      if (!container) return;
      const focusable = container.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      focusable[0]?.focus();
    }, 30);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose?.();
        return;
      }
      if (e.key === 'Tab') {
        const container = sheetRef.current;
        if (!container) return;
        const focusable = Array.from(
          container.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKey);
      prevFocusRef.current?.focus?.();
    };
  }, [open, isMobile, onClose]);

  if (isMobile) {
    if (!mounted) return null;

    const startDrag = (clientY: number) => {
      startYRef.current = clientY;
      draggingRef.current = true;
    };
    const moveDrag = (clientY: number) => {
      if (!draggingRef.current || startYRef.current === null) return;
      const dy = Math.max(0, clientY - startYRef.current);
      dragYRef.current = dy;
      setDragY(dy);
    };
    const endDrag = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      startYRef.current = null;
      const currentDrag = dragYRef.current;
      dragYRef.current = 0;
      setDragY(0);
      if (currentDrag > 64) {
        onClose?.();
      }
    };

    const isDragging = dragY > 0;
    const backdropOpacity = !entered ? 0 : isDragging ? Math.max(0.15, 1 - dragY / 280) : 1;
    const sheetTransform = !entered
      ? 'translate3d(0, calc(100% + 24px), 0)'
      : isDragging
        ? `translate3d(0, ${dragY}px, 0)`
        : 'translate3d(0, 0, 0)';

    const sheet = (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="fixed inset-0 z-[80] flex flex-col justify-end px-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]"
        onClick={(e) => {
          e.stopPropagation();
          onClose?.();
        }}
      >
        {/* Figure & Ground Dimmed Backdrop */}
        <div
          aria-hidden="true"
          className="absolute inset-0 touch-none bg-black/24 dark:bg-black/34 transition-opacity duration-250 ease-out"
          style={{ opacity: backdropOpacity }}
        />

        {/* iOS 26 Floating Liquid Glass Sheet */}
        <div
          ref={sheetRef}
          onClick={(e) => e.stopPropagation()}
          style={{
            transform: sheetTransform,
            transition: isDragging ? 'none' : 'transform 280ms cubic-bezier(0.22, 1.08, 0.36, 1)',
          }}
          className="relative w-full rounded-[32px] bg-transparent shadow-[0_18px_50px_-10px_rgba(0,0,0,0.55)] overflow-hidden max-h-[82dvh] flex flex-col"
        >
          <LiquidGlassLayer
            variant="dock"
            optics={{
              bezelWidth: 24,
              thickness: 30,
              blurPx: 2.5,
              saturate: 1.8,
              specular: 1.15
            }}
            className="rounded-[32px]"
          />
          <div className="relative z-10 px-4 pt-2 pb-4 flex flex-col min-h-0">
            {/* Interactive iOS Grabber Handle + Draggable Header */}
            <div
              onPointerDown={(e) => {
                e.stopPropagation();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
                startDrag(e.clientY);
              }}
              onPointerMove={(e) => moveDrag(e.clientY)}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              className="touch-none select-none cursor-grab active:cursor-grabbing shrink-0"
            >
              <div className="py-2 flex justify-center">
                <div className="w-10 h-1.5 rounded-full bg-slate-500/50 dark:bg-white/40" />
              </div>

              {/* Sheet Header */}
              <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-200/45 dark:border-white/10">
                <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">{title}</h3>
                {onClose && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={onClose}
                    aria-label="Close"
                    className="h-11 w-11 -mr-1.5 flex items-center justify-center cursor-pointer active:scale-90 transition"
                  >
                    <span className="h-8 w-8 rounded-full bg-slate-900/10 dark:bg-white/10 text-slate-700 dark:text-zinc-200 flex items-center justify-center">
                      <X className="w-4 h-4" />
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Sheet Body */}
            <div className={`overflow-y-auto overscroll-contain ${contentClassName}`}>{children}</div>
          </div>
        </div>
      </div>
    );

    return typeof document !== 'undefined' ? createPortal(sheet, document.body) : sheet;
  }

  if (!open) return null;

  const posClass = align === 'left' ? 'left-0 origin-top-left' : 'right-0 origin-top-right';
  return (
    <div
      ref={desktopRef}
      role="dialog"
      aria-label={title}
      className={`absolute ${posClass} mt-2 ${widthClass} rounded-2xl bg-transparent shadow-[0_20px_50px_-12px_rgba(0,0,0,0.5)] p-3.5 z-30 animate-apple-pop overflow-hidden ${className}`}
    >
      <LiquidGlassLayer variant="popover" className="rounded-2xl" />
      <div className={`relative z-10 ${contentClassName}`}>{children}</div>
    </div>
  );
};
