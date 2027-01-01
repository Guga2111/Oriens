import { FIGURES } from '@/components/health/body/figures';
import { cn } from '@/lib/utils';
import type { MuscleGroup } from '@/types/health';

/** The front and the back of the body, coloured by muscle. Decorative: the text beside it says the same. */
export function MusclePair({ className, fillOf }: { className: string; fillOf: (muscle: MuscleGroup) => string | undefined }) {
  return FIGURES.map(figure => (
    <svg key={figure.id} viewBox={figure.viewBox} aria-hidden className={cn('w-auto select-none overflow-visible fill-muted-foreground/25 stroke-card', className)} strokeWidth={3.5} strokeLinejoin="round">
      {figure.neutral.map(path => <path key={path} d={path} />)}
      {figure.muscles.map(({ muscle, paths }) => <g key={muscle} className={fillOf(muscle)}>{paths.map(path => <path key={path} d={path} />)}</g>)}
    </svg>
  ));
}
