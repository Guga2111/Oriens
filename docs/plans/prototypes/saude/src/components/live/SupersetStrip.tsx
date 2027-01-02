import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { shortExerciseName } from "../../data/healthFixtures";
import { afterSet, groupAt, letterOf } from "../../data/setFlow";
import type { LiveExercise } from "../../views/LiveWorkoutView";

/** Os exercícios do superset e o que vem depois da série da vez */
export function SupersetStrip({ exercises, current, isMobile, onGo }: { exercises: LiveExercise[]; current: number; isMobile: boolean; onGo: (index: number) => void }) {
  const group = groupAt(exercises, current);
  if (!group.length) return null;
  const pending = group.some((i) => exercises[i].sets.some((s) => !s.done));
  const next = afterSet(exercises, current);
  return (
    <section aria-label="Superset" className="flex flex-col gap-1.5">
      <p className="text-xs text-muted-foreground">
        <strong className="font-semibold text-foreground">Superset</strong>
        {pending && (next.rest ? " · depois desta série, descanso" : ` · depois desta série, ${shortExerciseName(exercises[next.index].name)}, sem descanso`)}
      </p>
      <div className="flex gap-1.5">
        {group.map((index, position) => {
          const { name, sets } = exercises[index];
          const active = index === current;
          return (
            <Button
              key={index}
              type="button"
              variant={active ? "secondary" : "outline"}
              size="sm"
              aria-current={active || undefined}
              onClick={() => onGo(index)}
              className={cn("min-w-0 flex-1 justify-start px-2.5", active ? "font-semibold" : "font-normal", isMobile ? "h-11" : "h-9")}
            >
              <span className="font-semibold">{letterOf(position)}</span>
              <span className="min-w-0 truncate">{shortExerciseName(name)}</span>
              <span className="ml-auto shrink-0 text-2xs tabular-nums text-muted-foreground">
                {sets.filter((s) => s.done).length}/{sets.length}
              </span>
            </Button>
          );
        })}
      </div>
    </section>
  );
}
