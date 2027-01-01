import type { CSSProperties } from 'react';
import { after } from '@/lib/motion';
import { cn } from '@/lib/utils';

const COLORS = ['bg-primary', 'bg-now', 'bg-positive', 'bg-chart-4'];
const SHAPES = ['size-2 rounded-full', 'h-3 w-1.5 rounded-sm', 'h-1.5 w-3 rounded-sm'];
const WAVES = [0, 140, 280];
const RAYS = Array.from({ length: 12 }, (_, index) => index * 30);
/** Fixed paths: the golden angle spreads the pieces without drawing lots at each render. */
const CONFETTI = Array.from({ length: 44 }, (_, index) => {
  const angle = (index * 137.5 * Math.PI) / 180;
  const reach = 110 + ((index * 47) % 130);
  return {
    x: Math.cos(angle) * reach, y: Math.sin(angle) * reach - 50, fall: 150 + ((index * 31) % 120),
    spin: (index % 2 ? 1 : -1) * (200 + ((index * 53) % 360)), delay: 60 + (index % 6) * 18,
    look: cn(COLORS[index % COLORS.length], SHAPES[index % SHAPES.length]),
  };
});

/** Waves, rays and confetti from the middle of the parent, `delay` ms after it shows. Invisible at rest. */
export function Burst({ delay }: { delay: number }) {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {WAVES.map(wave => <span key={wave} className="t-wave absolute left-1/2 top-1/2 -ml-12 -mt-12 size-24 rounded-full border-2 border-primary" style={after(delay + wave)} />)}
      {RAYS.map(angle => (
        <span key={angle} className="absolute left-1/2 top-1/2 size-0" style={{ transform: `rotate(${angle}deg)` }}>
          <span className="t-ray absolute -left-0.5 h-6 w-1 origin-bottom rounded-full bg-now" style={after(delay + 40)} />
        </span>
      ))}
      {CONFETTI.map((piece, index) => (
        <span key={index} className={cn('t-confetti absolute left-1/2 top-1/2', piece.look)}
          style={{ ...after(delay + piece.delay), '--x': `${piece.x}px`, '--y': `${piece.y}px`, '--fall': `${piece.fall}px`, '--spin': `${piece.spin}deg` } as CSSProperties} />
      ))}
    </div>
  );
}
