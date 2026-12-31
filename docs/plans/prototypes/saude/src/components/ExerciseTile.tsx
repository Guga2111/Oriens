import { Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { INITIAL_MUSCLES, type ExerciseItem } from "../data/healthFixtures";
import { ButtonSurface } from "./ButtonSurface";
import { ExercisePhoto } from "./ExercisePhoto";

/** Foto, séries previstas e nome; abre a demonstração */
export function ExerciseTile({ exercise, sets, onOpen, className }: { exercise: ExerciseItem; sets: string; onOpen: () => void; className?: string }) {
  return (
    <ButtonSurface onClick={onOpen} className={cn("group flex w-full flex-col gap-1.5 text-left [&_svg]:size-3.5", className)}>
      <span className="relative block aspect-[16/10] w-full overflow-hidden rounded-lg bg-muted">
        <ExercisePhoto src={exercise.frames[0]} className="size-full transition-transform duration-200 group-hover:scale-[1.03]" />
        <span className="absolute left-2 top-2 rounded-md bg-popover/90 px-1.5 py-0.5 text-2xs font-medium tabular-nums text-popover-foreground">{sets}</span>
        <span aria-hidden className="absolute bottom-2 right-2 inline-flex size-7 items-center justify-center rounded-md bg-popover/90 text-popover-foreground">
          <Play className="size-3.5 fill-current" />
        </span>
      </span>
      <span className="block min-w-0">
        <span className="block truncate text-xs font-semibold text-foreground">{exercise.name}</span>
        <span className="block text-xs text-muted-foreground">
          {INITIAL_MUSCLES[exercise.primary].name} · {exercise.equip}
        </span>
      </span>
    </ButtonSurface>
  );
}
