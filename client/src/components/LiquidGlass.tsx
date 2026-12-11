import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  GlassMaps,
  LIQUID_GLASS_PRESETS,
  LiquidGlassOpticalParams,
  LiquidGlassVariant,
  generateGlassMaps,
  supportsBackdropRefraction,
} from '../utils/liquidGlass';
import { useIsMobile } from '../hooks/useIsMobile';

export interface LiquidGlassLayerProps {
  variant?: LiquidGlassVariant;
  optics?: Partial<LiquidGlassOpticalParams>;
  /** Kept for API compatibility. */
  workspace?: string;
  /** Kept for API compatibility. */
  energy?: number;
  /** Rounding classes (e.g. rounded-2xl / rounded-full). The real radius is read from computed style. */
  className?: string;
}

const REFRACTION = typeof window !== 'undefined' && supportsBackdropRefraction();

function useIsDark() {
  const [dark, setDark] = useState(
    () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  useEffect(() => {
    const el = document.documentElement;
    const obs = new MutationObserver(() => setDark(el.classList.contains('dark')));
    obs.observe(el, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  return dark;
}

function useIsDesktop() {
  return !useIsMobile();
}

const DESKTOP_SOLID_CLASSES: Record<LiquidGlassVariant, string> = {
  pill: 'bg-white dark:bg-[#202738] shadow-xs',
  bar: 'bg-white dark:bg-[#0b0c10]',
  dock: 'bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d]',
  lens: 'bg-white dark:bg-[#202738]',
  modal: 'bg-white dark:bg-[#12141a] border border-slate-200 dark:border-[#242838]',
  popover: 'bg-white dark:bg-[#12141a] border border-slate-200 dark:border-[#242838]',
  tooltip: 'bg-white dark:bg-[#12141a] border border-slate-200 dark:border-[#242838]',
};

/**
 * Liquid Glass surface. Put it as the first child of a positioned element; content goes on top
 * with `relative z-10`. The parent and its ancestors must NOT have `filter`, `opacity < 1`,
 * `backdrop-filter`, `mask` or `mix-blend-mode`. Those make the browser hide the page behind
 * the glass, and it turns into flat fake transparency.
 *
 * Mobile (< 768px): Full Apple Liquid Glass (frost + Snell refraction + specular rim).
 * Desktop (>= 768px): Clean solid non-glass surface.
 */
export const LiquidGlassLayer: React.FC<LiquidGlassLayerProps> = ({ variant = 'modal', optics, className = '' }) => {
  const filterId = `lg${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const ref = useRef<HTMLDivElement | null>(null);
  const isDark = useIsDark();
  const isDesktop = useIsDesktop();
  const [box, setBox] = useState<{ w: number; h: number; r: number }>({ w: 0, h: 0, r: 0 });

  const params = useMemo<LiquidGlassOpticalParams>(
    () => ({ ...LIQUID_GLASS_PRESETS[variant], ...optics }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [variant, JSON.stringify(optics ?? {})]
  );

  useLayoutEffect(() => {
    if (isDesktop) return;
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      // offsetWidth/Height ignore transforms (e.g. the nav lens' tap scale), so maps stay stable.
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
      setBox((prev) => (prev.w === w && prev.h === h && prev.r === r ? prev : { w, h, r }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isDesktop]);

  const maps: GlassMaps | null = useMemo(
    () => (!isDesktop && box.w >= 8 && box.h >= 8 ? generateGlassMaps(box.w, box.h, box.r, params, isDark) : null),
    [isDesktop, box.w, box.h, box.r, params, isDark]
  );

  if (isDesktop) {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-0 ${DESKTOP_SOLID_CLASSES[variant]} ${className}`}
      />
    );
  }

  const frostBlur = REFRACTION ? params.blurPx : Math.max(params.blurPx, 8);
  const frost = `${frostBlur > 0 ? `blur(${frostBlur}px) ` : ''}saturate(${params.saturate})`;

  return (
    <div ref={ref} aria-hidden="true" className={`liquid-glass-surface pointer-events-none absolute inset-0 z-0 overflow-hidden ${className}`}>
      {/* 1. Frost + tint */}
      <div
        className="absolute inset-0"
        style={{
          borderRadius: 'inherit',
          backdropFilter: frost,
          WebkitBackdropFilter: frost,
          background: isDark ? params.tintDark : params.tintLight,
        }}
      />

      {/* 2. Snell refraction of the live backdrop at the bezel */}
      {REFRACTION && maps && (
        <>
          <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
            <filter
              id={filterId}
              x="0"
              y="0"
              width={maps.width}
              height={maps.height}
              filterUnits="userSpaceOnUse"
              primitiveUnits="userSpaceOnUse"
              colorInterpolationFilters="sRGB"
            >
              <feImage
                href={maps.displacementUrl}
                x="0"
                y="0"
                width={maps.width}
                height={maps.height}
                preserveAspectRatio="none"
                result="map"
              />
              <feDisplacementMap in="SourceGraphic" in2="map" scale={maps.scale} xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </svg>
          <div className="absolute inset-0" style={{ borderRadius: 'inherit', backdropFilter: `url(#${filterId})` }} />
        </>
      )}

      {/* 3. Specular rim */}
      {maps && (
        <img
          src={maps.specularUrl}
          alt=""
          draggable={false}
          className="absolute inset-0 w-full h-full select-none"
          style={{ borderRadius: 'inherit' }}
        />
      )}
    </div>
  );
};

export interface LiquidGlassChartTooltipProps {
  active?: boolean;
  label?: string | number;
  payload?: ReadonlyArray<{
    name?: string | number;
    value?: string | number | ReadonlyArray<string | number>;
    color?: string;
    dataKey?: string | number;
  }>;
  valueFormatter?: (value: number, name: string) => string;
}

/** Shared Liquid Glass tooltip shell for custom Recharts tooltips. */
export const GlassTooltipCard: React.FC<{
  className?: string;
  contentClassName?: string;
  children: React.ReactNode;
}> = ({ className = 'p-2.5', contentClassName = 'space-y-1', children }) => (
  <div
    className={`relative rounded-2xl text-xs font-mono shadow-[0_14px_34px_-8px_rgba(0,0,0,0.5)] text-slate-900 dark:text-zinc-100 overflow-hidden ${className}`}
  >
    <LiquidGlassLayer variant="tooltip" className="rounded-2xl" />
    <div className={`relative z-10 ${contentClassName}`}>{children}</div>
  </div>
);

/** Recharts tooltip rendered on Liquid Glass. */
export const LiquidGlassChartTooltip: React.FC<LiquidGlassChartTooltipProps> = ({ active, label, payload, valueFormatter }) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <GlassTooltipCard className="px-3.5 py-2.5 text-[11px] min-w-[155px]">
        {label !== undefined && label !== '' && (
          <div className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300 pb-0.5">{label}</div>
        )}
        {payload.map((entry, idx) => {
          const name = String(entry.name ?? entry.dataKey ?? '');
          const raw = Array.isArray(entry.value) ? Number(entry.value[0]) : Number(entry.value ?? 0);
          const formatted = valueFormatter
            ? valueFormatter(raw, name)
            : Number.isFinite(raw)
              ? raw.toLocaleString()
              : String(entry.value ?? '');
          return (
            <div key={`${name}-${idx}`} className="flex items-center justify-between gap-4 text-slate-900 dark:text-white">
              <span className="flex items-center gap-1.5 min-w-0">
                {entry.color && <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />}
                <span className="truncate opacity-90">{name}</span>
              </span>
              <span className="font-semibold tabular-nums shrink-0">{formatted}</span>
            </div>
          );
        })}
    </GlassTooltipCard>
  );
};
