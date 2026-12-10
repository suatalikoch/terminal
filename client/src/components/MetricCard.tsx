import React from 'react';
import { AnimatedNumber } from './AppleMotion';

export interface MetricCardProps {
  label: string;
  icon?: React.ReactNode;
  /** Static ReactNode value OR numericValue + format for animated count-up. */
  value?: React.ReactNode;
  numericValue?: number;
  format?: (n: number) => string;
  enableCountUp?: boolean;
  valueClassName?: string;
  subtitle?: React.ReactNode;
  footer?: React.ReactNode;
  privacyMask?: boolean;
  spotlight?: boolean;
  onClick?: () => void;
  className?: string;
}

/**
 * Unified Apple HIG KPI / Metric Card.
 * Single source of truth for dashboard & workspace KPI strips with opt-in
 * AnimatedNumber count-up, desktop mouse spotlight, and privacy masking.
 */
export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  icon,
  value,
  numericValue,
  format,
  enableCountUp = true,
  valueClassName = 'text-slate-900 dark:text-white',
  subtitle,
  footer,
  privacyMask = false,
  spotlight = true,
  onClick,
  className = '',
}) => {
  const renderedValue =
    numericValue !== undefined
      ? enableCountUp
        ? <AnimatedNumber value={numericValue} format={format} />
        : format
          ? format(numericValue)
          : String(numericValue)
      : value;

  const baseClass = `p-3 sm:p-4 rounded-xl bg-white dark:bg-[#101217] border border-slate-200 dark:border-[#1e222d] shadow-xs transition duration-150 hover:border-slate-300 dark:hover:border-[#2b3242] min-w-0 text-left ${
    onClick ? 'cursor-pointer w-full' : ''
  } ${className}`;

  const inner = (
    <>
      <div className="flex items-center justify-between gap-1 text-[0.625rem] font-mono uppercase tracking-wider text-slate-500 dark:text-zinc-400">
        <span className="truncate">{label}</span>
        {icon && <span className="shrink-0">{icon}</span>}
      </div>
      <div
        className={`text-base sm:text-2xl font-bold font-mono tabular-nums tracking-tight mt-1.5 sm:mt-2 truncate ${
          privacyMask ? 'privacy-mask' : ''
        } ${valueClassName}`}
      >
        {renderedValue}
      </div>
      {subtitle && (
        <div className="text-[0.625rem] sm:text-[0.6875rem] font-mono text-slate-500 dark:text-zinc-400 mt-1">
          {subtitle}
        </div>
      )}
      {footer}
    </>
  );

  if (onClick) {
    return (
      <button type="button" data-spotlight={spotlight ? 'true' : undefined} onClick={onClick} className={baseClass}>
        {inner}
      </button>
    );
  }

  return (
    <div data-spotlight={spotlight ? 'true' : undefined} className={baseClass}>
      {inner}
    </div>
  );
};
