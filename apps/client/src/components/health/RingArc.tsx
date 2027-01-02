import { cn } from '@/lib/utils';

interface RingArcProps {
  center: number;
  radius: number;
  width: number;
  /** From 0 to 100; more than that is a full ring. */
  percent: number;
  /** Where the arc starts, in percent of the ring. */
  offset?: number;
  /** The colour, as a `stroke-*` token. */
  className: string;
}

/** One arc of a ring, clockwise from the top when the SVG has `-rotate-90`. */
export function RingArc({ center, radius, width, percent, offset = 0, className }: RingArcProps) {
  const filled = Math.min(100, Math.max(0, percent));
  return (
    <circle
      cx={center} cy={center} r={radius} fill="none" strokeWidth={width} strokeLinecap="round" pathLength={100}
      strokeDasharray={`${filled} 100`} strokeDashoffset={-offset}
      className={cn('t-meter', className, filled === 0 && 'opacity-0')}
    />
  );
}
