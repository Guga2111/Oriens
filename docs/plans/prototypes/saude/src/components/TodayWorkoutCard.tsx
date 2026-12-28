import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { ExercisePhoto } from "./ExercisePhoto";
import { ButtonSurface } from "./ButtonSurface";
import { cn } from "@/lib/utils";
import { useViewportModal } from "./ResponsiveModal";
import {
  INITIAL_EXERCISES,
  type ExerciseItem,
  type MuscleId,
  type MuscleInfo,
  type SessionRecord,
  fmtInt,
} from "../data/healthFixtures";
import { SAMPLE_SESSION } from "../data/liveSample";

export const TODAY_SESSION = SAMPLE_SESSION;

interface TodayWorkoutCardProps {
  /** Séries feitas quando a sessão está em andamento */
  progress: { done: number; total: number } | null;
  finished?: SessionRecord;
  muscles: Record<MuscleId, MuscleInfo>;
  onOpenDemo?: (ex: ExerciseItem) => void;
}

const TODAY_PLAN: { exId: string; plan: string; prev: string }[] = [
  { exId: "puxada", plan: "4×8–10", prev: "75 kg" },
  { exId: "remada-curvada", plan: "3×8", prev: "70 kg" },
  { exId: "remada-unilateral", plan: "3×10", prev: "32 kg" },
  { exId: "rosca-w", plan: "3×10", prev: "34 kg" },
];

/** Treino do dia e o que já foi feito dele. Iniciar ou continuar fica no "Ao vivo" do header */
export function TodayWorkoutCard({
  muscles,
  progress,
  finished,
  onOpenDemo,
}: TodayWorkoutCardProps) {
  /** No computador o cartão ocupa uma linha, ou duas quando a coluna aperta */
  const { isMobile } = useViewportModal();
  const [activeId, setActiveId] = useState<string>(TODAY_PLAN[0].exId);

  const items = TODAY_PLAN.map((slot) => ({
    ...slot,
    exercise: INITIAL_EXERCISES.find((e) => e.id === slot.exId) ?? INITIAL_EXERCISES[0],
  }));

  const focused = items.find((i) => i.exId === activeId) ?? items[0];
  const backRec = muscles.BACK.rec;
  const bicepsRec = muscles.BICEPS.rec;

  return (
    <article className={cn("flex min-w-0", isMobile ? "flex-col gap-4" : "flex-wrap items-center gap-x-6 gap-y-4")}>
      <div className={cn("min-w-0", !isMobile && "grow basis-44")}>
        <div className={cn("flex items-center gap-2", isMobile && "justify-between")}>
          <h2
            className={cn(
              "min-w-0 font-semibold leading-tight tracking-tight text-foreground",
              isMobile ? "text-lg" : "text-sm",
            )}
          >
            Pull B · Costas e Bíceps
          </h2>
          <Badge variant="outline" className="shrink-0 border-primary/45 bg-card text-primary">
            {finished ? "Feito" : progress ? "Em andamento" : "Próximo"}
          </Badge>
        </div>
        <p className={cn("mt-1 tabular-nums text-muted-foreground", isMobile ? "text-sm" : "text-xs")}>
          {finished
            ? `${finished.dur} · ${fmtInt(finished.vol)} kg · ${finished.sets} séries`
            : progress
              ? `${progress.done} de ${progress.total} séries feitas`
              : `${items.length} exercícios · ~52 min · Costas ${backRec}% · Bíceps ${bicepsRec}%`}
        </p>
      </div>

      <div className={cn("flex flex-col", isMobile ? "gap-3" : "grow basis-64 gap-2")}>
        <div className="grid grid-cols-4 gap-2.5" role="group" aria-label="Exercícios do treino de hoje">
          {items.map(({ exId, exercise, plan }) => {
            const isSelected = activeId === exId;
            return (
              <ButtonSurface
                key={exId}
                onPointerEnter={() => setActiveId(exId)}
                onFocus={() => setActiveId(exId)}
                onClick={() => onOpenDemo?.(exercise)}
                aria-label={`Ver demonstração de ${exercise.name} (${plan})`}
                className={cn(
                  "group relative aspect-square w-full overflow-hidden rounded-xl bg-muted transition-opacity",
                  isSelected
                    ? "ring-2 ring-ring ring-offset-2 ring-offset-card"
                    : "opacity-80 hover:opacity-100",
                )}
              >
                <ExercisePhoto src={exercise.frames[0]} className="size-full transition-transform duration-200 group-hover:scale-105" />
              </ButtonSurface>
            );
          })}
        </div>

        <div className={cn("flex items-baseline justify-between gap-2", isMobile ? "text-sm" : "text-xs")}>
          <span className="truncate font-medium text-foreground">
            {focused.exercise.name}
          </span>
          <span className="shrink-0 tabular-nums text-muted-foreground">
            {focused.plan} · última {focused.prev}
          </span>
        </div>
      </div>
    </article>
  );
}
