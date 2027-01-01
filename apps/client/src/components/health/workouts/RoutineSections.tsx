import { useState } from 'react';
import { ArrowRightLeft, ChevronDown, Pencil, Play } from 'lucide-react';
import { EmptyResult } from '@/components/health/EmptyResult';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { ExerciseTile } from '@/components/health/library/ExerciseTile';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapse } from '@/components/ui/collapse';
import { SlidingIndicator } from '@/components/ui/sliding-indicator';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { capitalize } from '@/lib/entertainment-summary';
import {
  ROUTINE_MODES, STATUS_LABEL, exerciseCount, plural, planOf, refKey, shortName, trainedOn, weekdayNames, workoutStatus,
} from '@/lib/workout';
import { cn } from '@/lib/utils';
import type { Exercise, Routine, RoutineWorkout, WorkoutSession } from '@/types/health';

/** The active routine, the workout of it on screen and what can be done with them. */
export interface RoutineView {
  routine: Routine;
  others: Routine[];
  workout: RoutineWorkout;
  live: WorkoutSession | null;
  busy: boolean;
  onSelect: (workoutId: number) => void;
  onActivate: (routine: Routine) => void;
  onEdit: (routine: Routine) => void;
  onStart: (workout: RoutineWorkout) => void;
  onDemo: (exercise: Exercise) => void;
}

const lastTime = ({ lastStartedAt }: RoutineWorkout) => (lastStartedAt ? capitalize(trainedOn(lastStartedAt)) : 'Nunca feito');

function StatusBadge({ view, workout }: { view: RoutineView; workout: RoutineWorkout }) {
  const status = workoutStatus(workout, view.routine, view.live);
  return status && (
    <Badge variant="outline" className="h-5 shrink-0 border-primary/45 bg-card px-1.5 text-2xs text-primary">{STATUS_LABEL[status]}</Badge>
  );
}

function StartButton({ view, className }: { view: RoutineView; className?: string }) {
  const { workout, routine, live } = view;
  const status = workoutStatus(workout, routine, live);
  return (
    <Button type="button" size="sm" className={className} disabled={view.busy} onClick={() => view.onStart(workout)}>
      <Play aria-hidden />{status === 'LIVE' ? 'Continuar' : status === 'DONE' ? 'Repetir' : 'Iniciar'} {shortName(workout.name)}
    </Button>
  );
}

function RoutineInfo({ routine }: { routine: Routine }) {
  const days = weekdayNames(routine.workouts.flatMap(({ weekdays }) => weekdays));
  return (
    <div className="min-w-0">
      <strong className="block truncate text-sm font-medium text-foreground">{routine.name}</strong>
      <span className="mt-0.5 block text-xs text-muted-foreground">
        {ROUTINE_MODES[routine.mode]} · {plural(routine.workouts.length, 'treino', 'treinos')}{days.length > 0 && ` · ${days.join(', ')}`}
      </span>
    </div>
  );
}

const NoExercises = ({ view }: { view: RoutineView }) => (
  <EmptyResult title="Este treino ainda não tem exercícios" description="Monte a lista na ficha ou inicie e escolha na hora.">
    <Button type="button" size="sm" variant="outline" onClick={() => view.onEdit(view.routine)}><Pencil aria-hidden />Editar ficha</Button>
  </EmptyResult>
);

/** Phone: the chosen workout, with pictures and a single main button. */
export function SelectedWorkout({ view }: { view: RoutineView }) {
  const { routine, workout } = view;
  return (
    <section data-tour="health-workouts" aria-label="Treino selecionado" className="flex flex-col gap-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="min-w-0 truncate text-xs font-medium text-muted-foreground">{routine.name}</span>
            <StatusBadge view={view} workout={workout} />
          </div>
          <h2 className="mt-1 break-words text-lg font-semibold leading-snug tracking-tight text-foreground">{workout.name}</h2>
          <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
            {exerciseCount(workout.exercises.length)} · {workout.lastStartedAt ? `última vez: ${trainedOn(workout.lastStartedAt)}` : 'nunca feito'}
          </p>
        </div>
        <Button type="button" size="sm" variant="ghost" onClick={() => view.onEdit(routine)} aria-label="Editar ficha ativa" className="h-11 shrink-0 px-3 text-xs text-muted-foreground">
          <Pencil aria-hidden />Editar
        </Button>
      </div>
      {workout.exercises.length === 0 ? <NoExercises view={view} /> : (
        <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-1" aria-label="Exercícios deste treino">
          {workout.exercises.map(item => (
            <li key={refKey(item.exercise)} className="w-44 shrink-0 snap-start">
              <ExerciseTile exercise={item.exercise} plan={planOf(item)} onOpen={() => view.onDemo(item.exercise)} />
            </li>
          ))}
        </ul>
      )}
      <StartButton view={view} className="h-11 w-full text-sm" />
    </section>
  );
}

/** Phone: changes the workout on screen and, folded, the routine in use. */
export function RoutineSwitcher({ view }: { view: RoutineView }) {
  const { routine, others, workout: chosen } = view;
  const [open, setOpen] = useState(false);
  return (
    <section aria-label="Treinos da ficha ativa" className="flex flex-col gap-2.5">
      <h2 className="text-sm font-semibold text-foreground">{ROUTINE_MODES[routine.mode]}</h2>
      <ToggleGroup type="single" value={String(chosen.id)} onValueChange={id => id && view.onSelect(Number(id))} aria-label="Treinos da ficha"
        className="relative justify-start gap-1.5 overflow-x-auto p-0.5">
        <SlidingIndicator className="rounded-lg bg-secondary" />
        {routine.workouts.map(workout => {
          const status = workoutStatus(workout, routine, view.live);
          const detail = status ? STATUS_LABEL[status] : weekdayNames(workout.weekdays).join(' · ');
          return (
            <ToggleGroupItem key={workout.id} value={String(workout.id)}
              className="h-11 shrink-0 px-3 text-xs font-normal text-muted-foreground hover:text-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground data-[state=on]:hover:bg-secondary data-[state=on]:hover:text-foreground">
              <span className="text-left">
                {shortName(workout.name)}
                {detail && <span className={cn('block text-2xs font-normal', status ? 'text-foreground' : 'text-muted-foreground')}>{detail}</span>}
              </span>
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
      {others.length > 0 && (
        <div>
          <SurfaceButton aria-expanded={open} onClick={() => setOpen(!open)}
            className="flex min-h-11 w-full max-md:min-h-11 items-center justify-between rounded-lg bg-muted/40 px-3 py-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/70">
            <span>Trocar de ficha</span>
            <ChevronDown className="t-chevron size-4 text-muted-foreground" aria-hidden />
          </SurfaceButton>
          <Collapse open={open}>
            <ul className="divide-y divide-border/60 pt-2">
              {others.map(other => (
                <li key={other.id} className="flex items-center justify-between gap-3 py-2.5">
                  <RoutineInfo routine={other} />
                  <Button type="button" variant="ghost" className="h-11 shrink-0 px-3 text-xs" aria-label={`Usar ${other.name}`} disabled={view.busy}
                    onClick={() => { view.onActivate(other); setOpen(false); }}>
                    <ArrowRightLeft aria-hidden />Usar
                  </Button>
                </li>
              ))}
            </ul>
          </Collapse>
        </div>
      )}
    </section>
  );
}

/** Desktop: the routine in use, with all its workouts in sight. */
export function ActiveRoutine({ view }: { view: RoutineView }) {
  const { routine, workout: chosen } = view;
  return (
    <section aria-label="Ficha ativa" className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold text-foreground">Ficha ativa</h2>
      <div data-tour="health-workouts" className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <RoutineInfo routine={routine} />
          <div className="flex shrink-0 items-center gap-1.5">
            <Button type="button" size="sm" variant="outline" onClick={() => view.onEdit(routine)}><Pencil aria-hidden />Editar</Button>
            <StartButton view={view} />
          </div>
        </div>
        <ul className="divide-y divide-border/50">
          {routine.workouts.map(workout => (
            <li key={workout.id}>
              <SurfaceButton onClick={() => view.onSelect(workout.id)} aria-pressed={workout.id === chosen.id}
                className={cn('flex w-full items-center justify-between gap-3 rounded-md px-2 py-2 text-xs transition-colors', workout.id === chosen.id ? 'bg-muted' : 'hover:bg-muted/40')}>
                <span className="flex min-w-0 items-center gap-2 font-medium text-foreground">
                  <span className="min-w-0 break-words">
                    {workout.name}
                    {workout.weekdays.length > 0 && <span className="block font-normal text-muted-foreground">{weekdayNames(workout.weekdays).join(' · ')}</span>}
                  </span>
                  <StatusBadge view={view} workout={workout} />
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{exerciseCount(workout.exercises.length)} · {lastTime(workout)}</span>
              </SurfaceButton>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function OtherRoutines({ view }: { view: RoutineView }) {
  if (!view.others.length) return null;
  return (
    <section aria-label="Outras fichas" className="flex flex-col gap-1">
      <h2 className="text-sm font-semibold text-foreground">Outras fichas</h2>
      <ul className="divide-y divide-border/60">
        {view.others.map(routine => (
          <li key={routine.id} className="flex items-center justify-between gap-3 py-3">
            <RoutineInfo routine={routine} />
            <Button type="button" size="sm" variant="outline" aria-label={`Ativar ${routine.name}`} disabled={view.busy} onClick={() => view.onActivate(routine)}>Ativar</Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function WorkoutExercises({ view, onSeeAll }: { view: RoutineView; onSeeAll: () => void }) {
  const { workout } = view;
  return (
    <section aria-label="Exercícios do treino selecionado" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 truncate text-sm font-semibold text-foreground">Exercícios de {shortName(workout.name)}</h2>
        <Button type="button" size="sm" variant="ghost" onClick={onSeeAll}>Ver biblioteca</Button>
      </div>
      {workout.exercises.length === 0 ? <NoExercises view={view} /> : (
        <ul className="grid grid-cols-2 gap-3">
          {workout.exercises.map(item => (
            <li key={refKey(item.exercise)} className="min-w-0">
              <ExerciseTile exercise={item.exercise} plan={planOf(item)} onOpen={() => view.onDemo(item.exercise)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
