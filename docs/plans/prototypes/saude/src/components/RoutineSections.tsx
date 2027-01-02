import { Activity, ArrowRightLeft, ChevronDown, Pencil, Play, Plus, Trophy } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapse } from "@/components/ui/collapse";
import { SlidingIndicator } from "@/components/ui/sliding-indicator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { fmtInt, shortSessionName, WEEK_DAYS, type ExerciseItem, type Routine, type SessionRecord } from "../data/healthFixtures";
import type { Routines, RoutineSlot, SlotPlan } from "../data/useRoutines";
import { ButtonSurface } from "./ButtonSurface";
import { ExerciseTile } from "./ExerciseTile";

export interface SlotExercise {
  id: string;
  sets: string;
  ex: ExerciseItem;
}

interface RoutineProps {
  routines: Routines;
  previews: SlotExercise[];
  onOpenDemo: (ex: ExerciseItem) => void;
  onEdit: (routine: Routine) => void;
  onStart: (name: string, plan?: SlotPlan) => void;
}

function useSlotLabel(routines: Routines) {
  const next = routines.trainedToday ? "Próximo" : "Hoje";
  return (slot: RoutineSlot) => {
    const status = routines.statusOf(slot);
    return status && { active: "Em andamento", done: "Feito", next }[status];
  };
}

const SlotBadge = ({ label }: { label: string | null }) =>
  label && (
    <Badge variant="outline" className="h-5 shrink-0 border-primary/45 bg-card px-1.5 text-2xs text-primary">
      {label}
    </Badge>
  );

function StartButton({ routines, onStart, className }: Pick<RoutineProps, "routines" | "onStart"> & { className?: string }) {
  const { slot, plans, statusOf } = routines;
  const status = statusOf(slot);
  return (
    <Button size="sm" className={className} onClick={() => onStart(slot.title, plans[slot.id])}>
      <Play aria-hidden />
      {status === "active" ? "Continuar" : status === "done" ? "Repetir" : "Iniciar"} {shortSessionName(slot.title)}
    </Button>
  );
}

const lastTime = (routines: Routines, slot: RoutineSlot) => (routines.statusOf(slot) === "done" ? "Hoje" : slot.last);

/** Celular: a sessão escolhida com fotos e um único botão principal */
export function SelectedSession({ routines, previews, onOpenDemo, onEdit, onStart }: RoutineProps) {
  const { routine, slot } = routines;
  const labelOf = useSlotLabel(routines);
  return (
    <section data-tour="treinos" aria-label="Treino selecionado" className="flex flex-col gap-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">{routine.name}</span>
            <SlotBadge label={labelOf(slot)} />
          </div>
          <h2 className="mt-1 text-lg font-semibold leading-snug tracking-tight text-foreground">{slot.title}</h2>
          <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
            {slot.exercises} exercícios · {routine.duration} · última vez: {lastTime(routines, slot).toLowerCase()}
          </p>
        </div>
        <Button size="sm" variant="ghost" onClick={() => onEdit(routine)} aria-label="Editar ficha ativa" className="h-10 shrink-0 px-3 text-xs text-muted-foreground">
          <Pencil aria-hidden />
          Editar
        </Button>
      </div>
      <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-1" aria-label="Exercícios desta sessão">
        {previews.map(({ id, sets, ex }) => (
          <li key={id} className="w-44 shrink-0 snap-start">
            <ExerciseTile exercise={ex} sets={sets} onOpen={() => onOpenDemo(ex)} />
          </li>
        ))}
      </ul>
      <StartButton routines={routines} onStart={onStart} className="h-11 w-full text-sm" />
    </section>
  );
}

/** Celular: troca a sessão mostrada e, recolhido, a ficha em uso */
export function RoutineSwitcher({ routines }: { routines: Routines }) {
  const { routine, others, slot, selectSlot, activate } = routines;
  const [open, setOpen] = useState(false);
  const labelOf = useSlotLabel(routines);
  return (
    <section aria-label="Dias da ficha ativa" className="flex flex-col gap-2.5">
      <h2 className="text-sm font-semibold text-foreground">{routine.modeLabel}</h2>
      <ToggleGroup
        type="single"
        value={slot.id}
        onValueChange={(id) => id && selectSlot(id)}
        aria-label="Sessões da ficha"
        className="relative justify-start gap-1.5 overflow-x-auto p-0.5"
      >
        <SlidingIndicator className="rounded-lg bg-secondary" />
        {routine.slots.map((item) => {
          const label = labelOf(item);
          return (
            <ToggleGroupItem
              key={item.id}
              value={item.id}
              className="h-11 shrink-0 px-3 text-xs font-normal text-muted-foreground hover:text-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground data-[state=on]:hover:bg-secondary data-[state=on]:hover:text-foreground"
            >
              <span className="text-left">
                {shortSessionName(item.title)}
                {(label || item.days) && (
                  <span className={cn("block text-2xs font-normal", label ? "text-foreground" : "text-muted-foreground")}>{label ?? item.days?.join(" · ")}</span>
                )}
              </span>
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
      <div>
        <ButtonSurface
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-11 w-full items-center justify-between rounded-lg bg-muted/40 px-3 py-2.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted/70 [&_svg]:size-4"
        >
          <span>Trocar de ficha</span>
          <ChevronDown className="t-chevron size-4 text-muted-foreground" aria-hidden />
        </ButtonSurface>
        <Collapse open={open}>
          <ul className="divide-y divide-border/60 pt-2">
            {others.map((rt) => (
              <li key={rt.id} className="flex items-center justify-between gap-3 py-2.5">
                <RoutineInfo routine={rt} />
                <Button
                  type="button"
                  variant="ghost"
                  className="h-11 shrink-0 px-3 text-xs"
                  aria-label={`Usar ${rt.name}`}
                  onClick={() => {
                    activate(rt.id);
                    setOpen(false);
                  }}
                >
                  <ArrowRightLeft aria-hidden />
                  Usar
                </Button>
              </li>
            ))}
          </ul>
        </Collapse>
      </div>
    </section>
  );
}

function RoutineInfo({ routine }: { routine: Routine }) {
  const days = WEEK_DAYS.filter((day) => routine.slots.some((slot) => slot.days?.includes(day)));
  const count = routine.slots.length;
  return (
    <div className="min-w-0">
      <strong className="block truncate text-sm font-medium text-foreground">{routine.name}</strong>
      <span className="mt-0.5 block text-xs text-muted-foreground">
        {routine.modeLabel} · {count} {count === 1 ? "sessão" : "sessões"} · {routine.duration}
        {days.length > 0 && ` · ${days.join(", ")}`}
      </span>
    </div>
  );
}

/** Computador: a ficha em uso, com todas as sessões à vista */
export function ActiveRoutine({ routines, onEdit, onStart }: Pick<RoutineProps, "routines" | "onEdit" | "onStart">) {
  const { routine, slot, selectSlot } = routines;
  const labelOf = useSlotLabel(routines);
  return (
    <section aria-label="Ficha ativa" className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold text-foreground">Ficha ativa</h2>
      <div data-tour="treinos" className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <RoutineInfo routine={routine} />
          <div className="flex shrink-0 items-center gap-1.5">
            <Button size="sm" variant="outline" onClick={() => onEdit(routine)}>
              <Pencil aria-hidden />
              Editar
            </Button>
            <StartButton routines={routines} onStart={onStart} />
          </div>
        </div>
        <ul className="divide-y divide-border/50">
          {routine.slots.map((item) => (
            <li key={item.id}>
              <ButtonSurface
                onClick={() => selectSlot(item.id)}
                aria-pressed={item.id === slot.id}
                className={cn(
                  "flex w-full items-center justify-between gap-3 rounded-md px-2 py-2 text-left text-xs transition-colors",
                  item.id === slot.id ? "bg-muted" : "hover:bg-muted/40",
                )}
              >
                <span className="flex min-w-0 items-center gap-2 font-medium text-foreground">
                  <span className="min-w-0">
                    {item.title}
                    {item.days && <span className="block font-normal text-muted-foreground">{item.days.join(" · ")}</span>}
                  </span>
                  <SlotBadge label={labelOf(item)} />
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {item.exercises} exercícios · {lastTime(routines, item)}
                </span>
              </ButtonSurface>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function OtherRoutines({ routines }: { routines: Routines }) {
  return (
    <section aria-label="Outras fichas" className="flex flex-col gap-1">
      <h2 className="text-sm font-semibold text-foreground">Outras fichas</h2>
      <ul className="divide-y divide-border/60">
        {routines.others.map((rt) => (
          <li key={rt.id} className="flex items-center justify-between gap-3 py-3">
            <RoutineInfo routine={rt} />
            <Button size="sm" variant="outline" aria-label={`Ativar ${rt.name}`} onClick={() => routines.activate(rt.id)}>
              Ativar
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SessionDemos({ routines, previews, onOpenDemo, onSeeAll }: Pick<RoutineProps, "routines" | "previews" | "onOpenDemo"> & { onSeeAll: () => void }) {
  return (
    <section aria-label="Exercícios da sessão selecionada" className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">Exercícios de {shortSessionName(routines.slot.title)}</h2>
        <Button size="sm" variant="ghost" onClick={onSeeAll}>
          Ver biblioteca
        </Button>
      </div>
      <ul className="grid grid-cols-2 gap-3">
        {previews.map(({ id, sets, ex }) => (
          <li key={id} className="min-w-0">
            <ExerciseTile exercise={ex} sets={sets} onOpen={() => onOpenDemo(ex)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SessionHistory({ history, isMobile }: { history: SessionRecord[]; isMobile: boolean }) {
  return (
    <section aria-label="Histórico recente" className="flex flex-col gap-1">
      <h2 className="text-sm font-semibold text-foreground">Histórico recente</h2>
      <ul className="divide-y divide-border/60">
        {history.map((session) => (
          <li key={session.id} className="flex flex-col gap-1 py-3">
            <div className="flex items-baseline justify-between gap-2">
              <strong className="min-w-0 text-sm font-medium text-foreground">{isMobile ? shortSessionName(session.name) : session.name}</strong>
              <span className="shrink-0 text-xs text-muted-foreground">{session.date}</span>
            </div>
            <span className="text-xs tabular-nums text-muted-foreground">
              {session.dur} · {fmtInt(session.vol)} kg · {session.sets} {session.sets === 1 ? "série" : "séries"}
            </span>
            {session.prNote && (
              <span className="flex items-start gap-1.5 text-xs font-medium text-primary">
                <Trophy className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                <span>PR · {session.prNote}</span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export interface CardioLog {
  id: string;
  date: string;
  kind: string;
  dur: string;
  dist: string;
}

export function CardioSection({ logs, onLog }: { logs: CardioLog[]; onLog: () => void }) {
  return (
    <section aria-label="Cardio simples" className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Activity className="size-4 text-primary" aria-hidden />
          Cardio simples
          <Badge variant="outline" className="border-dashed border-primary/60 text-xs font-medium text-primary">
            Fatia 2
          </Badge>
        </h2>
        <Button size="sm" variant="ghost" onClick={onLog}>
          <Plus aria-hidden />
          Registrar
        </Button>
      </div>
      <ul className="divide-y divide-border/50">
        {logs.map((c) => (
          <li key={c.id} className="flex items-center justify-between py-2 text-xs">
            <span>
              <strong className="font-medium text-foreground">{c.kind}</strong> <span className="text-muted-foreground">· {c.date}</span>
            </span>
            <span className="tabular-nums text-muted-foreground">
              {c.dur} · {c.dist}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
