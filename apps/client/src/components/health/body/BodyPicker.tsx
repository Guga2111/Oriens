import { useState, type KeyboardEvent } from 'react';
import { FIGURES, FIRST_FIGURE } from '@/components/health/body/figures';
import { MUSCLES } from '@/lib/health';
import { cn } from '@/lib/utils';
import type { MuscleGroup } from '@/types/health';

/** Chooses one muscle on the body, or none by choosing it again. A muscle on both figures is one stop of the keyboard. */
export function BodyPicker({ muscle: chosen, onMuscle, className }: { muscle: MuscleGroup | null; onMuscle: (muscle: MuscleGroup | null) => void; className: string }) {
  const [hovered, setHovered] = useState<MuscleGroup | null>(null);
  const toggle = (muscle: MuscleGroup) => onMuscle(muscle === chosen ? null : muscle);
  const press = (event: KeyboardEvent, muscle: MuscleGroup) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    toggle(muscle);
  };
  return (
    <div className="flex justify-center gap-6">
      {FIGURES.map(figure => (
        <svg key={figure.id} viewBox={figure.viewBox} role="group" aria-label={figure.name} className={cn('w-auto select-none overflow-visible stroke-card', className)} strokeWidth={4}>
          <g className="pointer-events-none fill-muted-foreground/20">{figure.neutral.map(path => <path key={path} d={path} />)}</g>
          {figure.muscles.map(({ muscle, paths }) => (
            <g key={muscle} data-muscle={muscle}
              {...(FIRST_FIGURE.get(muscle) === figure.id
                ? { role: 'button', tabIndex: 0, 'aria-label': MUSCLES[muscle], 'aria-pressed': muscle === chosen } : { 'aria-hidden': true })}
              onClick={() => toggle(muscle)}
              onKeyDown={event => press(event, muscle)}
              onPointerEnter={event => event.pointerType === 'mouse' && setHovered(muscle)}
              onPointerLeave={() => setHovered(null)}
              className={cn(
                'cursor-pointer outline-none transition-colors focus-visible:stroke-ring focus-visible:[stroke-width:18]',
                muscle === chosen ? 'fill-primary' : muscle === hovered ? 'fill-primary/50' : 'fill-muted-foreground/40',
              )}>
              {paths.map(path => <path key={path} d={path} />)}
            </g>
          ))}
        </svg>
      ))}
    </div>
  );
}
