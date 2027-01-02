import { Play } from 'lucide-react';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { ExerciseImage } from '@/components/health/library/ExerciseImage';
import { MUSCLES } from '@/lib/health';
import { EQUIPMENT } from '@/lib/workout';
import type { Exercise } from '@/types/health';

/** Picture, planned sets and name; it opens the demonstration. */
export function ExerciseTile({ exercise, plan, onOpen }: { exercise: Exercise; plan: string; onOpen: () => void }) {
  return (
    <SurfaceButton onClick={onOpen} className="group flex w-full flex-col gap-1.5 [&_svg]:size-3.5">
      <span className="relative block aspect-[4/3] w-full overflow-hidden rounded-lg bg-muted">
        <ExerciseImage exercise={exercise} className="size-full transition-transform duration-200 group-hover:scale-[1.03]" />
        <span className="absolute left-2 top-2 rounded-md border border-border bg-popover/90 px-1.5 py-0.5 text-2xs font-medium tabular-nums text-popover-foreground">{plan}</span>
        <span aria-hidden className="absolute bottom-2 right-2 inline-flex size-7 items-center justify-center rounded-md border border-border bg-popover/90 text-popover-foreground">
          <Play className="size-3.5 fill-current" />
        </span>
      </span>
      <span className="block min-w-0">
        <span className="block truncate text-xs font-semibold text-foreground">{exercise.name}</span>
        <span className="block text-xs text-muted-foreground">{MUSCLES[exercise.primaryMuscle]} · {EQUIPMENT[exercise.equipment]}</span>
      </span>
    </SurfaceButton>
  );
}
