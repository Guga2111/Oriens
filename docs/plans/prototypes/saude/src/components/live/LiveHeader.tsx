import { Fragment, useEffect, useRef, useState } from "react";
import { ChevronDown, Link2, Maximize2, Plus, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SlidingIndicator } from "@/components/ui/sliding-indicator";
import { StepLine, StepMark } from "@/components/ui/stepper";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { MusclePair } from "../../anatomy/MusclePair";
import { fmtClock, fmtInt, INITIAL_MUSCLES, shortExerciseName, type MuscleId } from "../../data/healthFixtures";
import { groupAt, letterOf } from "../../data/setFlow";
import type { LiveWorkout } from "../../data/useLiveWorkout";
import type { LiveExercise } from "../../views/LiveWorkoutView";
import { ButtonSurface } from "../ButtonSurface";

/** Miniatura anatômica no canto do trilho; abre o mapa de fadiga */
function MiniMuscleBadge({ primary, secondary, onClick }: { primary: MuscleId; secondary: MuscleId[]; onClick: () => void }) {
  return (
    <ButtonSurface
      onClick={onClick}
      aria-label={`Abrir mapa de fadiga muscular, alvo atual: ${INITIAL_MUSCLES[primary].name}`}
      title="Fadiga muscular"
      className="group relative inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-muted/60 px-2 py-1 transition-colors hover:bg-muted"
    >
      <MusclePair
        className="!h-8 !w-4"
        color={(id) => (id === primary ? "hsl(var(--primary))" : secondary.includes(id) ? "hsl(var(--now))" : undefined)}
      />
      <Maximize2 aria-hidden className="ml-0.5 !size-2.5 text-muted-foreground transition-colors group-hover:text-foreground" />
    </ButtonSurface>
  );
}

function RailItem({ item, index, current, isMobile, letter }: { item: LiveExercise; index: number; current: boolean; isMobile: boolean; letter?: string }) {
  const done = item.sets.filter((s) => s.done).length;
  const complete = done === item.sets.length;
  const collapsed = isMobile && !current;
  return (
    <ToggleGroupItem
      value={String(index)}
      title={item.name}
      aria-label={collapsed ? `${index + 1}, ${item.name}${letter ? `, superset ${letter}` : ""}${complete ? ", concluído" : ""}` : undefined}
      className={cn(
        "h-9 shrink-0 gap-1.5 px-2.5 text-xs tabular-nums text-muted-foreground hover:text-foreground data-[state=on]:bg-secondary data-[state=on]:font-semibold data-[state=on]:text-foreground data-[state=on]:hover:bg-secondary data-[state=on]:hover:text-foreground ",
        collapsed && "w-9 px-0",
      )}
    >
      <StepMark state={complete ? "complete" : current ? "current" : "upcoming"}>{letter ?? index + 1}</StepMark>
      {!collapsed && <span className="max-w-32 truncate">{shortExerciseName(item.name)}</span>}
      {current && (
        <span className="text-2xs font-medium">
          {done}/{item.sets.length}
        </span>
      )}
    </ToggleGroupItem>
  );
}

function ExerciseRail({ live, current, isMobile, onAdd, onOpenMuscles }: { live: LiveWorkout; current: number; isMobile: boolean; onAdd: () => void; onOpenMuscles: () => void }) {
  const railRef = useRef<HTMLDivElement>(null);
  const { exercises, setActiveIdx } = live;
  const exercise = exercises[current];

  // Trocar de exercício centraliza a aba ativa no trilho
  useEffect(() => {
    const rail = railRef.current;
    const tab = rail?.querySelector<HTMLElement>('[data-state="on"]');
    if (rail && tab) rail.scrollTo({ left: tab.offsetLeft - (rail.clientWidth - tab.offsetWidth) / 2 });
  }, [current]);

  return (
    <div className="flex items-center justify-between gap-2 px-3 py-2 md:px-5">
      <ToggleGroup
        ref={railRef}
        type="single"
        value={String(current)}
        onValueChange={(idx) => idx && setActiveIdx(Number(idx))}
        className="relative min-w-0 flex-1 justify-start gap-1 overflow-x-auto overscroll-x-contain p-0.5"
        aria-label="Exercícios da sessão"
      >
        <SlidingIndicator className="rounded-lg bg-secondary" />
        {exercises.map((item, index) => {
          const position = groupAt(exercises, index).indexOf(index);
          return (
            <Fragment key={`${item.id}-${index}`}>
              {position > 0 && <Link2 className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />}
              {position <= 0 && index > 0 && <StepLine filled={exercises[index - 1].sets.every((s) => s.done)} />}
              <RailItem item={item} index={index} current={index === current} isMobile={isMobile} letter={position >= 0 ? letterOf(position) : undefined} />
            </Fragment>
          );
        })}
      </ToggleGroup>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Adicionar exercício ao treino"
        title="Adicionar exercício"
        onClick={onAdd}
        className="size-9 shrink-0 text-muted-foreground"
      >
        <Plus aria-hidden />
      </Button>
      <MiniMuscleBadge primary={exercise.primary} secondary={exercise.secondary ?? []} onClick={onOpenMuscles} />
    </div>
  );
}

function WakeLockButton({ onToast }: { onToast: (msg: string) => void }) {
  const [on, setOn] = useState(true);
  return (
    <Button
      type="button"
      aria-pressed={on}
      aria-label="Manter tela acesa"
      title="Manter tela acesa"
      onClick={() => {
        setOn(!on);
        onToast(on ? "A tela volta a apagar sozinha" : "A tela fica acesa durante o treino");
      }}
      variant={on ? "secondary" : "ghost"}
      size="icon"
      className="relative size-9 shrink-0"
    >
      <Smartphone aria-hidden />
      {on && <span aria-hidden className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-positive" />}
    </Button>
  );
}

interface LiveHeaderProps {
  live: LiveWorkout;
  current: number;
  isMobile: boolean;
  onBack: () => void;
  onFinish: () => void;
  onAdd: () => void;
  onOpenMuscles: () => void;
  onToast: (msg: string) => void;
}

/** Nome, tempo e progresso da sessão, com o trilho de exercícios logo abaixo */
export function LiveHeader({ live, current, isMobile, onBack, onFinish, onAdd, onOpenMuscles, onToast }: LiveHeaderProps) {
  const { totals, exercises } = live;
  const pct = Math.round((totals.done / Math.max(1, totals.total)) * 100);
  const started = exercises.length > 0;
  return (
    <header className="flex shrink-0 flex-col border-b border-border bg-card">
      <div className="flex items-center gap-2.5 px-3 py-2.5 md:px-5">
        <Button type="button" onClick={onBack} aria-label="Minimizar treino ao vivo" variant="secondary" size="icon" className="size-9 shrink-0">
          <ChevronDown aria-hidden />
        </Button>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold leading-tight text-foreground">{live.name}</div>
          <div className="mt-0.5 flex items-center gap-1 overflow-hidden whitespace-nowrap text-xs tabular-nums text-muted-foreground">
            <span className="font-medium text-foreground">{fmtClock(live.elapsedSec)}</span>
            <span aria-hidden>·</span>
            <span>
              {totals.done}/{totals.total}
              {!isMobile && " séries"}
            </span>
            <span aria-hidden>·</span>
            <span className="truncate">{fmtInt(totals.volume)} kg</span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <WakeLockButton onToast={onToast} />
          {started ? (
            <Button size="sm" onClick={onFinish} className="h-9 px-3.5 text-xs font-semibold">
              Finalizar
            </Button>
          ) : (
            <Button size="sm" variant="ghost" onClick={live.discard} className="h-9 px-3 text-xs">
              Descartar
            </Button>
          )}
        </div>
      </div>
      <div className="h-0.5 w-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso da sessão">
        <div className="h-full bg-primary transition-[width] duration-300 ease-out" style={{ width: `${pct}%` }} />
      </div>
      {started && <ExerciseRail live={live} current={current} isMobile={isMobile} onAdd={onAdd} onOpenMuscles={onOpenMuscles} />}
    </header>
  );
}
