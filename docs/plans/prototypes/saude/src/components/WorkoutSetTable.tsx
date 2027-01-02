import { useEffect, useId, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Plus, Timer, Trash2, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { calc1RM, fmt1, shortExerciseName } from "../data/healthFixtures";
import type { LiveSet } from "../views/LiveWorkoutView";
import { HelpTip } from "./HelpTip";
import { SetRow, type SetNotice } from "./live/SetRow";

interface WorkoutSetTableProps {
  exerciseId: string;
  sets: LiveSet[];
  bestRm1: number;
  showRir: boolean;
  onToggleRir: () => void;
  isMobile: boolean;
  canPrev: boolean;
  nextExerciseName?: string;
  onUpdateSet: (setIdx: number, patch: Partial<LiveSet>) => void;
  onToggleDone: (setIdx: number) => void;
  /** Ausente enquanto já existe um descanso correndo */
  onStartRest?: () => void;
  onCycleKind: (setIdx: number) => void;
  onAddSet: () => void;
  onRemoveSet: (setIdx: number) => void;
  onPrevExercise: () => void;
  onNextExercise: () => void;
  /** No último exercício, ocupa o lugar do “Próximo” */
  onAddExercise: () => void;
}

/** A primeira série por fazer, ou a última quando todas estão prontas */
const nextIndex = (sets: LiveSet[]) => {
  const pending = sets.findIndex((s) => !s.done);
  return pending >= 0 ? pending : Math.max(0, sets.length - 1);
};

function TableTitle({ sets, bestRm1, showRir, onToggleRir }: Pick<WorkoutSetTableProps, "sets" | "bestRm1" | "showRir" | "onToggleRir">) {
  const best = Math.max(0, ...sets.filter((s) => s.done && s.kind !== "W").map((s) => calc1RM(s.kg, s.reps)));
  const record = bestRm1 > 0 && best > bestRm1;
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2 text-xs tabular-nums text-muted-foreground">
        <h3 className="text-sm font-semibold text-foreground">Séries</h3>
        <span className="font-medium">
          {sets.filter((s) => s.done).length}/{sets.length}
        </span>
        <span aria-hidden>·</span>
        <span className={cn("inline-flex items-center gap-1", record && "font-medium text-foreground")}>
          {record && <Trophy className="size-3.5 text-primary" aria-hidden />}
          {bestRm1 > 0 ? `1RM ${fmt1(record ? best : bestRm1)} kg` : "Primeira vez"}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <Button type="button" onClick={onToggleRir} aria-pressed={showRir} title="Mostrar ou ocultar a coluna RIR" variant={showRir ? "secondary" : "ghost"} size="sm">
          RIR
        </Button>
        <HelpTip term="RIR e tipos de série">
          <p>
            <strong className="font-semibold">RIR</strong>: quantas repetições você ainda faria ao parar. 0 é falha, 2 é sobrar duas.
          </p>
          <p className="mt-2">
            <strong className="font-semibold">Tipo</strong>: A é aquecimento e não conta no volume; número é série de trabalho; F é até a falha. Toque no
            marcador para alternar.
          </p>
        </HelpTip>
      </div>
    </div>
  );
}

/** Séries do exercício atual: a da vez abre o ajuste rápido, as concluídas ficam leves */
export function WorkoutSetTable({
  exerciseId,
  sets,
  bestRm1,
  showRir,
  onToggleRir,
  isMobile,
  canPrev,
  nextExerciseName,
  onUpdateSet,
  onToggleDone,
  onStartRest,
  onCycleKind,
  onAddSet,
  onRemoveSet,
  onPrevExercise,
  onNextExercise,
  onAddExercise,
}: WorkoutSetTableProps) {
  const upNext = nextIndex(sets);
  const [focusedIdx, setFocusedIdx] = useState(upNext);
  const [removing, setRemoving] = useState(false);
  /** Aviso de valor fora do intervalo, exibido sob a série editada */
  const [notice, setNotice] = useState<(SetNotice & { index: number }) | null>(null);
  const noticeId = useId();

  useEffect(() => setFocusedIdx(upNext), [exerciseId, sets.length, upNext]);
  useEffect(() => {
    setRemoving(false);
    setNotice(null);
  }, [exerciseId, sets.length]);

  const allDone = sets.every((s) => s.done);
  const footerCls = cn("px-2 text-muted-foreground", isMobile && "h-10");
  const gridCols = showRir
    ? "grid-cols-[2rem_3.75rem_minmax(0,1fr)_minmax(0,0.8fr)_2.25rem_2.25rem]"
    : "grid-cols-[2rem_4.25rem_minmax(0,1.1fr)_minmax(0,0.9fr)_2.25rem]";

  return (
    <section aria-label="Registro de séries" className="flex flex-col">
      <TableTitle sets={sets} bestRm1={bestRm1} showRir={showRir} onToggleRir={onToggleRir} />

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className={cn("grid items-center gap-1 border-b border-border/65 px-2.5 py-2 text-center text-2xs font-medium text-muted-foreground", gridCols)}>
          <span>Série</span>
          <span>Anterior</span>
          <span>kg</span>
          <span>Reps</span>
          {showRir && <span>RIR</span>}
          <span className="flex justify-center">
            <span className="sr-only">{removing ? "Remover" : "Concluído"}</span>
            {removing ? <Trash2 className="size-3" aria-hidden /> : <Check className="size-3" aria-hidden />}
          </span>
        </div>

        <div className="divide-y divide-border/55">
          {sets.map((set, index) => (
            <SetRow
              key={index}
              set={set}
              index={index}
              workNumber={sets.slice(0, index + 1).filter((s) => s.kind !== "W").length}
              focused={index === focusedIdx && !set.done}
              removing={removing}
              canRemove={sets.length > 1}
              showRir={showRir}
              isMobile={isMobile}
              gridCols={gridCols}
              notice={notice?.index === index ? notice : undefined}
              noticeId={noticeId}
              onFocus={() => setFocusedIdx(index)}
              onNotice={(next) => setNotice({ ...next, index })}
              onUpdate={(patch) => {
                setNotice(null);
                onUpdateSet(index, patch);
              }}
              onToggleDone={() => {
                setNotice(null);
                onToggleDone(index);
              }}
              onCycleKind={() => onCycleKind(index)}
              onRemove={() => {
                onRemoveSet(index);
                setRemoving(false);
              }}
            />
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-border/60 px-3 py-1.5">
          <Button type="button" onClick={onAddSet} variant="ghost" size="sm" className={cn("px-1.5 text-primary hover:text-primary", isMobile && "h-10")}>
            <Plus aria-hidden />
            Adicionar série
          </Button>
          {onStartRest && (
            <Button type="button" onClick={onStartRest} variant="ghost" size="sm" className={cn(footerCls, "ml-auto")}>
              <Timer aria-hidden />
              Descanso
            </Button>
          )}
          {sets.length > 1 && (
            <Button type="button" onClick={() => setRemoving((v) => !v)} aria-pressed={removing} variant={removing ? "secondary" : "ghost"} size="sm" className={footerCls}>
              {removing ? "Cancelar" : "Remover"}
            </Button>
          )}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <Button type="button" disabled={!canPrev} onClick={onPrevExercise} variant="ghost" size="sm" className="h-11 text-muted-foreground">
          <ChevronLeft aria-hidden />
          Anterior
        </Button>
        {nextExerciseName ? (
          <Button type="button" onClick={onNextExercise} variant={allDone ? "default" : "secondary"} size="sm" className="h-11 min-w-0 px-3">
            <span className="truncate">Próximo: {shortExerciseName(nextExerciseName)}</span>
            <ChevronRight aria-hidden />
          </Button>
        ) : (
          <Button type="button" onClick={onAddExercise} variant="secondary" size="sm" className="h-11 px-3">
            <Plus aria-hidden />
            Adicionar exercício
          </Button>
        )}
      </div>
    </section>
  );
}
