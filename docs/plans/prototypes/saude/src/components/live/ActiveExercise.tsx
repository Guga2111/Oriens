import { useState } from "react";
import { ArrowLeftRight, MoreHorizontal, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ExerciseItem } from "../../data/healthFixtures";
import type { LiveExercise } from "../../views/LiveWorkoutView";
import { ButtonSurface } from "../ButtonSurface";
import { ExerciseMediaPlayer } from "../ExerciseMediaPlayer";
import { ExercisePhoto } from "../ExercisePhoto";

interface ActiveExerciseProps {
  exercise: LiveExercise;
  details?: ExerciseItem;
  isMobile: boolean;
  showProgression: boolean;
  onSwap: () => void;
  onOpenDemo: (ex: ExerciseItem) => void;
}

function Hint({ exercise, showProgression }: Pick<ActiveExerciseProps, "exercise" | "showProgression">) {
  const progression = showProgression && exercise.progressionCue;
  const text = progression || exercise.note;
  if (!text) return null;
  return (
    <p className="mt-1 text-xs leading-snug text-muted-foreground">
      {progression && <strong className="font-semibold text-foreground">Progressão dupla: </strong>}
      {text}
    </p>
  );
}

/** Demonstração e o que orienta a próxima série; recorde, músculos e execução ficam no "···" */
export function ActiveExercise({ exercise, details, isMobile, showProgression, onSwap, onOpenDemo }: ActiveExerciseProps) {
  const [demoOpen, setDemoOpen] = useState(false);
  const frames = details?.frames ?? [];
  const playerVisible = frames.length > 0 && (!isMobile || demoOpen);
  const iconBtn = { type: "button", variant: "secondary", size: "icon", className: "relative size-9 shrink-0 after:absolute after:-inset-1" } as const;

  return (
    <div className="flex flex-col gap-3">
      {playerVisible && (
        <ExerciseMediaPlayer
          onMinimize={isMobile ? () => setDemoOpen(false) : undefined}
          name={exercise.name}
          frames={frames}
          aspectClass={isMobile ? "aspect-[16/9]" : "aspect-[16/10]"}
        />
      )}
      <div className="flex items-start justify-between gap-2.5">
        {frames.length > 0 && !playerVisible && (
          <ButtonSurface
            onClick={() => setDemoOpen(true)}
            aria-label={`Mostrar demonstração de ${exercise.name}`}
            className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-muted [&_svg]:size-2.5"
          >
            <ExercisePhoto src={frames[0]} className="size-full" />
            <span className="absolute bottom-1 right-1 flex size-5 items-center justify-center rounded bg-popover/90 text-popover-foreground">
              <Play className="size-2.5 fill-current" aria-hidden />
            </span>
          </ButtonSurface>
        )}
        <div className="min-w-0 flex-1">
          <h2 className={cn("font-semibold tracking-tight text-foreground", isMobile ? "text-base leading-snug" : "text-lg")}>{exercise.name}</h2>
          <p className="mt-0.5 text-xs font-medium tabular-nums text-foreground">Meta {exercise.plan ?? `${exercise.sets.length} × 8–10`}</p>
          <Hint exercise={exercise} showProgression={showProgression} />
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button {...iconBtn} onClick={onSwap} aria-label={`Substituir ou tirar ${exercise.name}`} title="Substituir ou tirar exercício">
            <ArrowLeftRight aria-hidden />
          </Button>
          {details && (
            <Button {...iconBtn} onClick={() => onOpenDemo(details)} aria-label={`Ver recorde, músculos e execução de ${exercise.name}`} title="Recorde, músculos e execução">
              <MoreHorizontal aria-hidden />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
