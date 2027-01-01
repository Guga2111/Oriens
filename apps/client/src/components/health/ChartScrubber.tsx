import type { ComponentProps, KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';

/** One stop of Tab over a drawing: the arrows, Home and End choose the day, and its values are read out. */
export function ChartScrubber({ label, valueText, count, active, onActive, className, ...props }: {
  label: string; valueText: string; count: number; active: number; onActive: (index: number | null) => void;
} & ComponentProps<'div'>) {
  const last = count - 1;
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') return onActive(null);
    const next = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onActive(Math.min(last, Math.max(0, next)));
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={last}
      aria-valuenow={active}
      aria-valuetext={valueText}
      onKeyDown={handleKeyDown}
      className={cn('rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card', className)}
      {...props}
    />
  );
}
