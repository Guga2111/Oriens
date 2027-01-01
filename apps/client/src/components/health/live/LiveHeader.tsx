import { Fragment, useEffect, useRef } from 'react';
import { ChevronDown, Maximize2, Plus, Smartphone } from 'lucide-react';
import { MusclePair } from '@/components/health/body/MusclePair';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { Button } from '@/components/ui/button';
import { SlidingIndicator } from '@/components/ui/sliding-indicator';
import { toast } from '@/components/ui/sonner';
import { StepLine, StepMark } from '@/components/ui/stepper';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useNow } from '@/hooks/useNow';
import { useWakeLock } from '@/hooks/useWakeLock';
import { MUSCLES, formatInt } from '@/lib/health';
import { clock, isComplete, secondsBetween } from '@/lib/workout';
import { cn } from '@/lib/utils';
import type { Exercise, SessionExercise, WorkoutTotals } from '@/types/health';

/** The body in the corner of the rail, with the muscles of the exercise; it opens the map of fatigue. */
function MuscleBadge({ exercise, onClick }: { exercise: Exercise; onClick: () => void }) {
  return (
    <SurfaceButton onClick={onClick} title="Fadiga muscular" aria-label={`Abrir mapa de fadiga muscular, alvo atual: ${MUSCLES[exercise.primaryMuscle]}`}
      className="group flex h-11 shrink-0 items-center gap-0.5 rounded-lg bg-muted/60 px-2 transition-colors hover:bg-muted">
      <MusclePair className="!h-8 !w-4" fillOf={muscle => (muscle === exercise.primaryMuscle ? 'fill-primary' : exercise.secondaryMuscles.includes(muscle) ? 'fill-now' : undefined)} />
      <Maximize2 aria-hidden className="ml-0.5 !size-2.5 text-muted-foreground transition-colors group-hover:text-foreground" />
    </SurfaceButton>
  );
}

function RailItem({ item, index, current, collapsed }: { item: SessionExercise; index: number; current: boolean; collapsed: boolean }) {
  const complete = isComplete(item);
  const { name } = item.exercise;
  const done = item.sets.filter(set => set.done).length;
  return (
    <ToggleGroupItem value={String(item.id)} title={name} aria-label={`${index + 1}, ${name}, ${complete ? 'concluído' : `${done} de ${item.sets.length} séries`}`}
      className={cn('h-11 shrink-0 gap-1.5 px-2.5 text-xs tabular-nums text-muted-foreground hover:text-foreground data-[state=on]:bg-secondary data-[state=on]:font-semibold data-[state=on]:text-foreground data-[state=on]:hover:bg-secondary data-[state=on]:hover:text-foreground',
        collapsed && 'w-11 px-0')}>
      <StepMark state={complete ? 'complete' : current ? 'current' : 'upcoming'}>{index + 1}</StepMark>
      {!collapsed && <span className="max-w-32 truncate">{name}</span>}
      {current && <span className="text-2xs font-medium">{done}/{item.sets.length}</span>}
    </ToggleGroupItem>
  );
}

function ExerciseRail({ exercises, current, isMobile, onExercise, onAdd, onMuscles }: Pick<LiveHeaderProps, 'exercises' | 'isMobile' | 'onExercise' | 'onAdd' | 'onMuscles'> & { current: SessionExercise }) {
  const rail = useRef<HTMLDivElement>(null);
  // The chosen exercise comes to the middle of the rail.
  useEffect(() => {
    const tab = rail.current?.querySelector<HTMLElement>('[data-state="on"]');
    if (rail.current && tab) rail.current.scrollTo?.({ left: tab.offsetLeft - (rail.current.clientWidth - tab.offsetWidth) / 2 });
  }, [current.id]);
  return (
    <div className="flex items-center justify-between gap-2 px-3 py-1.5 md:px-5">
      <ToggleGroup ref={rail} type="single" value={String(current.id)} onValueChange={id => id && onExercise(Number(id))} aria-label="Exercícios do treino"
        className="relative min-w-0 flex-1 justify-start gap-1 overflow-x-auto overscroll-x-contain p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <SlidingIndicator className="rounded-lg bg-secondary" />
        {exercises.map((item, index) => (
          <Fragment key={item.id}>
            {index > 0 && <StepLine filled={isComplete(exercises[index - 1])} />}
            <RailItem item={item} index={index} current={item.id === current.id} collapsed={isMobile && item.id !== current.id} />
          </Fragment>
        ))}
      </ToggleGroup>
      <Button type="button" variant="ghost" size="icon" aria-label="Adicionar exercício ao treino" title="Adicionar exercício" onClick={onAdd} className="size-11 shrink-0"><Plus aria-hidden /></Button>
      <MuscleBadge exercise={current.exercise} onClick={onMuscles} />
    </div>
  );
}

function WakeLockButton() {
  const { supported, wanted, held, setWanted } = useWakeLock();
  if (!supported) return null;
  return (
    <Button type="button" aria-pressed={wanted} aria-label="Manter tela acesa" title="Manter tela acesa" variant={wanted ? 'secondary' : 'ghost'} size="icon" className="relative size-11 shrink-0"
      onClick={() => { setWanted(!wanted); toast(wanted ? 'A tela volta a apagar sozinha' : 'A tela fica acesa durante o treino'); }}>
      <Smartphone aria-hidden />
      {held && <span aria-hidden className="absolute right-2 top-2 size-1.5 rounded-full bg-positive" />}
    </Button>
  );
}

const Elapsed = ({ startedAt }: { startedAt: string }) => <span className="font-medium text-foreground">{clock(secondsBetween(startedAt, useNow()))}</span>;

interface LiveHeaderProps {
  name: string;
  startedAt: string;
  totals: WorkoutTotals;
  exercises: SessionExercise[];
  /** Absent in a free workout that is still empty. */
  current?: SessionExercise;
  isMobile: boolean;
  busy: boolean;
  onBack: () => void;
  onFinish: () => void;
  onDiscard: () => void;
  onExercise: (id: number) => void;
  onAdd: () => void;
  onMuscles: () => void;
}

/** Name, time and progress of the workout, with the rail of exercises right below. */
export function LiveHeader({ name, startedAt, totals, exercises, current, isMobile, busy, onBack, onFinish, onDiscard, onExercise, onAdd, onMuscles }: LiveHeaderProps) {
  const percent = Math.round((totals.doneSets / Math.max(1, totals.totalSets)) * 100);
  return (
    <header className="flex shrink-0 flex-col border-b border-border bg-card">
      <div className="flex items-center gap-2.5 px-3 py-2 md:px-5">
        <Button type="button" onClick={onBack} aria-label="Minimizar treino ao vivo" title="Minimizar" variant="secondary" size="icon" className="size-11 shrink-0"><ChevronDown aria-hidden /></Button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-semibold leading-tight text-foreground"><span className="sr-only">Treino ao vivo: </span>{name}</h1>
          <div className="mt-0.5 flex items-center gap-1 overflow-hidden whitespace-nowrap text-xs tabular-nums text-muted-foreground">
            <Elapsed startedAt={startedAt} />
            <span aria-hidden>·</span><span>{totals.doneSets}/{totals.totalSets}<span className="max-md:sr-only"> séries</span></span>
            <span aria-hidden>·</span><span className="truncate">{formatInt(totals.volumeKg)} kg</span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <WakeLockButton />
          {current ? <Button type="button" size="sm" disabled={busy} onClick={onFinish} className="h-11 px-3.5 text-xs font-semibold">{busy ? 'Salvando…' : 'Finalizar'}</Button>
            : <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={onDiscard} className="h-11 px-3 text-xs">Descartar</Button>}
        </div>
      </div>
      <div className="h-0.5 w-full bg-muted" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso do treino">
        <div className="h-full bg-primary transition-[width] duration-300 ease-out" style={{ width: `${percent}%` }} />
      </div>
      {current && <ExerciseRail exercises={exercises} current={current} isMobile={isMobile} onExercise={onExercise} onAdd={onAdd} onMuscles={onMuscles} />}
    </header>
  );
}
