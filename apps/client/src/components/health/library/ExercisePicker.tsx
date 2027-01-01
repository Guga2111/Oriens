import { useState } from 'react';
import { Check, Plus, Search } from 'lucide-react';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { ExerciseImage } from '@/components/health/library/ExerciseImage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useExerciseLibrary } from '@/hooks/useExercises';
import { MUSCLES } from '@/lib/health';
import { EQUIPMENT, refKey } from '@/lib/workout';
import { cn } from '@/lib/utils';
import type { Exercise } from '@/types/health';

const SEARCH_DELAY_MS = 200;

/** Searches the library and marks one or more exercises. The list is as tall as `className` lets it be. */
export function ExercisePicker({ picked, excluded = [], ordered = false, onToggle, onDone, onCreate, className }: {
  /** The keys marked, in the order they were chosen. */
  picked: readonly string[];
  /** The keys that cannot be chosen, such as what the workout already has. */
  excluded?: readonly string[];
  /** Shows the place of each one in the order, instead of a check. */
  ordered?: boolean;
  onToggle: (exercise: Exercise) => void;
  onDone?: () => void;
  onCreate?: (name: string) => void;
  className?: string;
}) {
  const [query, setQuery] = useState('');
  const text = query.trim();
  const library = useExerciseLibrary(useDebouncedValue(text, SEARCH_DELAY_MS));
  const results = library.data?.filter(exercise => !excluded.includes(refKey(exercise)));
  return (
    <div className="flex min-h-0 flex-col gap-2">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar exercício" maxLength={100}
            aria-label="Buscar exercício, músculo ou equipamento" className="pl-8 max-md:h-11" onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} />
        </div>
        {onDone && <Button type="button" onClick={onDone} variant="link" className="h-11 px-2">Pronto</Button>}
      </div>
      {library.isError && <WorkFeedback error message="Não foi possível carregar os exercícios." retry={() => void library.refetch()} retryLabel="Tentar de novo" />}
      {library.isPending && <div role="status" aria-label="Carregando exercícios" className="flex flex-col gap-2">{[0, 1, 2].map(row => <Skeleton key={row} className="h-10 w-full" />)}</div>}
      {results && (
        <ul aria-label="Exercícios encontrados" className={cn('flex flex-col divide-y divide-border/50 overflow-y-auto overscroll-contain', className)}>
          {results.length === 0 && <li role="status" className="py-2 text-xs text-muted-foreground">{text ? `Nenhum exercício para “${text}”.` : 'Nenhum exercício para adicionar.'}</li>}
          {results.map(exercise => {
            const order = picked.indexOf(refKey(exercise));
            const selected = order >= 0;
            return (
              <li key={refKey(exercise)} className="shrink-0">
                <SurfaceButton aria-pressed={selected} onClick={() => onToggle(exercise)}
                  className="flex w-full items-center justify-between gap-2 py-1.5 pr-1 transition-colors hover:bg-muted/40 focus-visible:ring-inset max-md:min-h-11 [&_svg]:size-3.5">
                  <span className="flex min-w-0 items-center gap-2">
                    <ExerciseImage exercise={exercise} className="size-8 rounded-md" />
                    <span className="min-w-0">
                      <span className="block break-words text-sm font-medium text-foreground">{exercise.name}{ordered && selected && <span className="sr-only">, {order + 1}º da ordem</span>}</span>
                      <span className="block text-2xs text-muted-foreground">{MUSCLES[exercise.primaryMuscle]} · {EQUIPMENT[exercise.equipment]}</span>
                    </span>
                  </span>
                  <span aria-hidden className={cn('flex size-6 shrink-0 items-center justify-center rounded-md', selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
                    {selected ? (ordered ? <span className="text-xs font-semibold tabular-nums">{order + 1}</span> : <Check />) : <Plus />}
                  </span>
                </SurfaceButton>
              </li>
            );
          })}
        </ul>
      )}
      {onCreate && (
        <Button type="button" onClick={() => onCreate(text)} variant="link" size="sm" className="h-auto justify-start rounded-none border-t border-border/60 px-0 pt-2">
          Não encontrou? Criar exercício
        </Button>
      )}
    </div>
  );
}
