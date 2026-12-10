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
  const [dragY, setDragY] = useState(0);
  const startYRef = useRef<number | null>(null);
  const draggingRef = useRef(false);
  const desktopRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      setDragY(0);
      startYRef.current = null;
      draggingRef.current = false;
    }
  }, [open]);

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
    if (!open || !isMobile) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, isMobile, onClose]);

  if (!open) return null;

  if (isMobile) {
    const startDrag = (clientY: number) => {
      startYRef.current = clientY;
      draggingRef.current = true;
    };
    const moveDrag = (clientY: number) => {
      if (!draggingRef.current || startYRef.current === null) return;
      const dy = Math.max(0, clientY - startYRef.current);
      setDragY(dy);
    };
    const endDrag = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      startYRef.current = null;
      if (dragY > 64) {
        setDragY(0);
        onClose?.();
      } else {
        setDragY(0);
      }
    };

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
        {/* Figure & Ground Dimmed Backdrop (keeps background visible enough for real Liquid Glass refraction) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-black/30 dark:bg-black/45 animate-apple-fade"
          style={dragY > 0 ? { opacity: Math.max(0.2, 1 - dragY / 280) } : undefined}
        />

        {/* iOS 26 Floating Liquid Glass Sheet */}
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            transform: dragY > 0 ? `translate3d(0, ${dragY}px, 0)` : undefined,
            transition: dragY > 0 ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className="relative w-full rounded-[32px] bg-transparent shadow-[0_18px_50px_-10px_rgba(0,0,0,0.55)] overflow-hidden animate-sheet-up max-h-[82dvh] flex flex-col"
        >
          <LiquidGlassLayer variant="dock" className="rounded-[32px]" />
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
              <div className="py-1.5 flex justify-center">
                <div className="w-10 h-1.5 rounded-full bg-slate-500/45 dark:bg-white/35" />
              </div>

              {/* Sheet Header */}
              <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-200/50 dark:border-white/10">
                <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">{title}</h3>
                {onClose && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={onClose}
                    aria-label="Close"
                    className="h-8 w-8 rounded-full bg-slate-900/10 dark:bg-white/10 text-slate-700 dark:text-zinc-200 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Sheet Body */}
            <div className={`overflow-y-auto ${contentClassName}`}>{children}</div>
          </div>
        </div>
      </div>
    );

    return typeof document !== 'undefined' ? createPortal(sheet, document.body) : sheet;
  }

  const posClass = align === 'left' ? 'left-0 origin-top-left' : 'right-0 origin-top-right';
  return (
    <div
      ref={desktopRef}
      className={`absolute ${posClass} mt-2 ${widthClass} rounded-2xl bg-transparent shadow-[0_20px_50px_-12px_rgba(0,0,0,0.5)] p-3.5 z-30 animate-apple-pop overflow-hidden ${className}`}
    >
      <LiquidGlassLayer variant="popover" className="rounded-2xl" />
      <div className={`relative z-10 ${contentClassName}`}>{children}</div>
    </div>
  );
};
