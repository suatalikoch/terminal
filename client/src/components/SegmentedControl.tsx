import React, { useLayoutEffect, useRef, useState } from 'react';
import { LiquidGlassLayer } from './LiquidGlass';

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
  const padClass = size === 'xs' ? 'px-2 py-0.5 text-[0.625rem]' : 'px-1.5 sm:px-2.5 py-1 text-[0.6875rem] sm:text-[0.6875rem]';
  const layoutClass = fullWidth
    ? 'grid auto-cols-fr grid-flow-col w-full'
    : scrollable
      ? 'flex flex-nowrap sm:flex-wrap overflow-x-auto min-w-0 max-w-full no-scrollbar apple-scroll-peek pr-5 sm:pr-0.5'
      : 'inline-flex shrink-0';

  const trackRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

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

  return (
    <div
      ref={trackRef}
      className={`relative ${layoutClass} gap-0.5 rounded-lg bg-slate-100/90 dark:bg-[#141720]/90 border border-slate-200/80 dark:border-white/[0.08] p-0.5 font-medium ${className}`}
    >
      {pill && (
        <span
          aria-hidden="true"
          style={{
            width: pill.width,
            height: pill.height,
            transform: `translate3d(${pill.left}px, ${pill.top}px, 0)`,
            transition: 'transform 300ms cubic-bezier(0.34, 1.32, 0.64, 1), width 300ms cubic-bezier(0.34, 1.32, 0.64, 1)'
          }}
          className="pointer-events-none absolute left-0 top-0 rounded-md overflow-hidden shadow-xs"
        >
          <LiquidGlassLayer variant="pill" className="rounded-md" />
        </span>
      )}
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            ref={(el) => {
              btnRefs.current[opt.id] = el;
            }}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`relative z-10 ${padClass} rounded-md shrink-0 whitespace-nowrap transition-colors duration-150 cursor-pointer ${
              active
                ? `text-sky-700 dark:text-sky-400 font-semibold ${!pill ? 'bg-white dark:bg-[#202738] shadow-xs' : ''}`
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
