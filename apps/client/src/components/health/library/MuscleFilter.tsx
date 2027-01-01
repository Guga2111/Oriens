import { useEffect, useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import { BodyPicker } from '@/components/health/body/BodyPicker';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SlidingIndicator } from '@/components/ui/sliding-indicator';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { MUSCLES } from '@/lib/health';
import { prefersReducedMotion } from '@/lib/motion';
import { worksMuscle } from '@/lib/workout';
import type { Exercise, MuscleGroup } from '@/types/health';

const ALL = 'ALL';
const OPTIONS = Object.entries(MUSCLES) as [MuscleGroup, string][];

interface MuscleFilterProps { muscle: MuscleGroup | null; onMuscle: (muscle: MuscleGroup | null) => void }

/** One row that scrolls to the edges of the card. */
function MuscleChips({ muscle, onMuscle }: MuscleFilterProps) {
  const row = useRef<HTMLDivElement>(null);
  // The muscle may have been chosen on the body: its chip comes to the middle.
  useEffect(() => {
    const chip = row.current?.querySelector<HTMLElement>('[data-state="on"]');
    if (row.current && chip) row.current.scrollTo?.({ left: chip.offsetLeft - (row.current.clientWidth - chip.offsetWidth) / 2, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [muscle]);
  return (
    <ToggleGroup ref={row} type="single" value={muscle ?? ALL} onValueChange={next => onMuscle(!next || next === ALL ? null : next as MuscleGroup)} aria-label="Filtrar por músculo"
      className="relative -mx-4 justify-start gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <SlidingIndicator className="rounded-lg bg-secondary" />
      {[[ALL, 'Todos'], ...OPTIONS].map(([value, label]) => (
        <ToggleGroupItem key={value} value={value}
          className="h-11 shrink-0 font-normal hover:text-foreground focus-visible:ring-inset focus-visible:ring-offset-0 data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground data-[state=on]:hover:bg-secondary data-[state=on]:hover:text-foreground">
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** Chooses a muscle on the body or in the list; both always show the same choice. */
export function MuscleFilter({ muscle, onMuscle, exercises, isMobile }: MuscleFilterProps & { exercises: Exercise[]; isMobile: boolean }) {
  if (isMobile) return (
    <Card className="flex flex-col gap-4 overflow-hidden p-4">
      <BodyPicker muscle={muscle} onMuscle={onMuscle} className="h-52" />
      <MuscleChips muscle={muscle} onMuscle={onMuscle} />
    </Card>
  );
  return (
    <Card className="sticky top-0 flex w-80 shrink-0 flex-col gap-4 p-4">
      <div className="flex h-7 items-center justify-between">
        <h2 className="text-sm font-semibold">Músculos</h2>
        {muscle && <Button type="button" variant="ghost" size="sm" className="-mr-2.5 text-muted-foreground" onClick={() => onMuscle(null)}><RotateCcw aria-hidden />Limpar</Button>}
      </div>
      <BodyPicker muscle={muscle} onMuscle={onMuscle} className="h-64" />
      <ToggleGroup type="single" size="sm" value={muscle ?? ''} onValueChange={next => onMuscle((next || null) as MuscleGroup | null)} aria-label="Filtrar por músculo" className="grid grid-cols-2 gap-1">
        {OPTIONS.map(([value, label]) => (
          <ToggleGroupItem key={value} value={value}
            className="justify-between px-2 font-normal hover:text-foreground data-[state=on]:bg-muted data-[state=on]:font-medium data-[state=on]:text-foreground data-[state=on]:hover:bg-muted data-[state=on]:hover:text-foreground">
            {label}
            <span className="text-xs font-normal tabular-nums text-muted-foreground">{exercises.filter(exercise => worksMuscle(exercise, value)).length}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </Card>
  );
}
