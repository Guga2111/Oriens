import { MusclePair } from '@/components/health/body/MusclePair';
import { MUSCLES } from '@/lib/health';
import type { MuscleGroup } from '@/types/health';

/** The main muscle counts a whole set in the recovery, and each of the others half of one. */
export function ActivatedMuscles({ primary, secondary }: { primary: MuscleGroup; secondary: MuscleGroup[] }) {
  return (
    <div className="flex flex-col items-center gap-2.5 rounded-xl bg-muted/40 p-3">
      <div className="flex items-center justify-center gap-4">
        <MusclePair className="h-32" fillOf={muscle => (muscle === primary ? 'fill-primary' : secondary.includes(muscle) ? 'fill-now/80' : undefined)} />
      </div>
      <ul className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
        <li className="inline-flex items-center gap-1.5 font-medium text-foreground">
          <span className="size-2 rounded-full bg-primary" aria-hidden />{MUSCLES[primary]}<span className="tabular-nums text-muted-foreground">(1,0×)</span>
        </li>
        {secondary.map(muscle => (
          <li key={muscle} className="inline-flex items-center gap-1.5 text-muted-foreground">
            <span className="size-2 rounded-full bg-now" aria-hidden />{MUSCLES[muscle]}<span className="tabular-nums">(0,5×)</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
