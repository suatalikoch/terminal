import React, { useEffect, useRef, useState } from 'react';
import { LiquidGlassLayer } from './LiquidGlass';
import { hapticSelection, hapticTap } from '../utils/haptics';
import { useIsMobile } from '../hooks/useIsMobile';

interface GlassSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel?: string;
  size?: 'sm' | 'md';
  tone?: 'emerald' | 'sky';
  disabled?: boolean;
  className?: string;
}

export const GlassSwitch: React.FC<GlassSwitchProps> = ({
  checked,
  onChange,
  ariaLabel,
  size = 'md',
  tone = 'emerald',
  disabled = false,
  className = ''
}) => {
  const isMobile = useIsMobile();
  const trackW = size === 'sm' ? 50 : 58;
  const trackH = size === 'sm' ? 21 : 24;
  const thumbW = size === 'sm' ? 28 : 34;
  const thumbH = size === 'sm' ? 17 : 20;
  const pad = 2;
  const maxTravel = trackW - thumbW - pad * 2;

  const [dragProgress, setDragProgress] = useState<number | null>(null);
  const [tapAnimating, setTapAnimating] = useState(false);
  const prevCheckedRef = useRef(checked);
  const tapTimerRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const dragMetaRef = useRef<{
    startX: number;
    startProgress: number;
    moved: boolean;
    lastHalf: boolean;
    holdTimer: number | null;
  } | null>(null);

  useEffect(() => {
    const prev = prevCheckedRef.current;
    prevCheckedRef.current = checked;
    if (!isMobile || prev === checked || dragProgress !== null) return;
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
  }, [checked, isMobile, dragProgress]);

  const clearHold = () => {
    if (dragMetaRef.current?.holdTimer) {
      window.clearTimeout(dragMetaRef.current.holdTimer);
      dragMetaRef.current.holdTimer = null;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isMobile || disabled) return;
    const startProg = checked ? 1 : 0;
    const holdTimer = window.setTimeout(() => {
      if (!dragMetaRef.current) return;
      dragMetaRef.current.moved = true;
      suppressClickRef.current = true;
      hapticTap();
      setDragProgress(startProg);
    }, 120);

    dragMetaRef.current = {
      startX: e.clientX,
      startProgress: startProg,
      moved: false,
      lastHalf: checked,
      holdTimer
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const meta = dragMetaRef.current;
    if (!meta) return;
    const dx = e.clientX - meta.startX;
    if (!meta.moved && Math.abs(dx) < 4) return;

    if (!meta.moved) {
      clearHold();
      meta.moved = true;
      suppressClickRef.current = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }

    const nextProg = Math.max(0, Math.min(1, meta.startProgress + dx / Math.max(1, maxTravel)));
    const half = nextProg >= 0.5;
    if (half !== meta.lastHalf) {
      meta.lastHalf = half;
      hapticSelection();
    }
    setDragProgress(nextProg);
  };

  const finishDrag = (commit: boolean) => {
    clearHold();
    const meta = dragMetaRef.current;
    const prog = dragProgress;
    dragMetaRef.current = null;
    setDragProgress(null);

    if (meta?.moved && commit) {
      const next = prog !== null ? prog >= 0.5 : meta.lastHalf;
      if (next !== checked) {
        hapticTap();
        onChange(next);
      }
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
    } else {
      suppressClickRef.current = false;
    }
  };

  const isDragging = dragProgress !== null;
  const effectiveProgress = isDragging ? dragProgress : checked ? 1 : 0;
  const translatePx = effectiveProgress * maxTravel;
  const isVisuallyOn = effectiveProgress >= 0.5;

  const activeBg = tone === 'sky' ? 'bg-sky-500' : 'bg-emerald-500';
  const thumbScaleX = isDragging ? 1.44 : tapAnimating ? 1.28 : 1;
  const thumbScaleY = isDragging ? 1.56 : tapAnimating ? 1.36 : 1;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      data-no-tab-swipe="true"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={() => finishDrag(true)}
      onPointerCancel={() => finishDrag(false)}
      onClick={() => {
        if (disabled || suppressClickRef.current) return;
        hapticTap();
        onChange(!checked);
      }}
      style={{ width: trackW, height: trackH }}
      className={`relative rounded-full shrink-0 select-none touch-none overflow-visible transition-colors duration-200 before:content-[''] before:absolute before:-inset-y-2.5 before:-inset-x-1 md:before:hidden ${
        disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
      } ${
        isVisuallyOn ? activeBg : 'bg-slate-300/90 dark:bg-[#262b3b]'
      } ${className}`}
    >
      {/* Draggable handle: crisp white pill when idle, real TopBar transparent Liquid Glass when dragging */}
      <span
        aria-hidden="true"
        style={{
          width: thumbW,
          height: thumbH,
          top: pad,
          left: pad,
          transform: `translate3d(${translatePx}px, 0, 0) scale(${thumbScaleX}, ${thumbScaleY})`,
          transition: isDragging
            ? 'none'
            : 'transform 280ms cubic-bezier(0.22, 1.22, 0.36, 1)'
        }}
        className={`pointer-events-none absolute z-10 rounded-full overflow-hidden will-change-transform ${
          isDragging ? 'shadow-[0_12px_32px_-8px_rgba(0,0,0,0.42)]' : 'shadow-[0_2px_8px_rgba(0,0,0,0.26)] md:shadow-xs'
        }`}
      >
        {/* Real transparent Liquid Glass (pre-mounted, visible on drag/tap; outward rim refraction pinches inner track like iOS 26) */}
        <LiquidGlassLayer
          variant="dock"
          energy={isDragging ? 1 : 0.75}
          optics={{
            bezelWidth: 7,
            thickness: 10,
            blurPx: 0,
            saturate: 1.5,
            specular: 1.0,
            tintDark: 'rgba(12, 13, 17, 0.14)',
            tintLight: 'rgba(255, 255, 255, 0.16)',
            refractDirection: 'outward'
          }}
          className={`md:hidden rounded-full transition-opacity duration-150 ${
            isDragging || tapAnimating ? 'opacity-100' : 'opacity-0'
          }`}
        />
        {/* Crisp white pill when idle (crossfades out when dragging on mobile; always white on desktop) */}
        <span
          className={`absolute inset-0 bg-white rounded-full transition-opacity duration-150 ${
            isDragging || tapAnimating ? 'md:opacity-100 opacity-0' : 'opacity-100'
          }`}
        />
      </span>
    </button>
  );
};
