import { useState } from 'react';
import { ListFilter, Plus, RefreshCw, RotateCcw, TriangleAlert } from 'lucide-react';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import type { ExerciseSeed } from '@/components/health/library/CustomExerciseDialog';
import { ExerciseList, ExerciseTable, type Sort } from '@/components/health/library/ExerciseResults';
import { MuscleFilter } from '@/components/health/library/MuscleFilter';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useExerciseLibrary, useExerciseRecords } from '@/hooks/useExercises';
import { MUSCLES } from '@/lib/health';
import { exerciseCount, worksMuscle, type ExerciseRecord } from '@/lib/workout';
import { cn } from '@/lib/utils';
import type { Exercise, MuscleGroup } from '@/types/health';

const SEARCH_DELAY_MS = 200;
const NO_RECORDS: ReadonlyMap<string, ExerciseRecord> = new Map();

/** The library: choose a muscle on the body and see the exercises that focus on it or use it as support. */
export function ExerciseLibrary({ isMobile, query, onClearQuery, onOpen, onCreate }: {
  isMobile: boolean;
  /** The search is in the header of the page. */
  query: string;
  onClearQuery: () => void;
  onOpen: (exercise: Exercise) => void;
  /** Opens the form with what was already searched. */
  onCreate: (seed?: Partial<ExerciseSeed>) => void;
}) {
  const [muscle, setMuscle] = useState<MuscleGroup | null>(null);
  const [sort, setSort] = useState<Sort>(null);
  const text = query.trim();
  const library = useExerciseLibrary(useDebouncedValue(text, SEARCH_DELAY_MS));
  const records = useExerciseRecords().data ?? NO_RECORDS;
  const found = library.data ?? [];
  const shown = muscle ? found.filter(exercise => worksMuscle(exercise, muscle)) : found;
  const groups: { title: string | null; items: Exercise[] }[] = muscle ? [
    { title: `Foco em ${MUSCLES[muscle]}`, items: shown.filter(exercise => exercise.primaryMuscle === muscle) },
    { title: `${MUSCLES[muscle]} como apoio`, items: shown.filter(exercise => exercise.primaryMuscle !== muscle) },
  ].filter(({ items }) => items.length) : [{ title: null, items: shown }];

  if (library.isError && !library.data) return (
    <Empty role="alert" className="border border-solid">
      <EmptyHeader>
        <EmptyMedia variant="icon"><TriangleAlert aria-hidden /></EmptyMedia>
        <EmptyTitle>Não foi possível carregar a biblioteca</EmptyTitle>
        <EmptyDescription>Seus exercícios estão salvos. Tente de novo em instantes.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button type="button" onClick={() => void library.refetch()}><RefreshCw aria-hidden />Tentar de novo</Button></EmptyContent>
    </Empty>
  );
  return (
    <div className={cn('flex', isMobile ? 'flex-col gap-4' : 'items-start gap-6')}>
      <MuscleFilter muscle={muscle} onMuscle={setMuscle} exercises={found} isMobile={isMobile} />
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {library.isError && <WorkFeedback error message="Não foi possível atualizar a biblioteca." retry={() => void library.refetch()} retryLabel="Tentar de novo" />}
        <div className="flex items-center justify-between gap-2">
          <p role="status" className="text-sm tabular-nums text-muted-foreground">{library.isPending ? 'Carregando exercícios…' : exerciseCount(shown.length)}</p>
          <Button type="button" variant="outline" size="sm" className="max-md:h-11 max-md:px-3 max-md:text-sm" onClick={() => onCreate()}><Plus aria-hidden />Novo exercício</Button>
        </div>
        {library.isPending ? <div aria-hidden className="flex flex-col gap-2">{Array.from({ length: 8 }, (_, row) => <Skeleton key={row} className="h-14 w-full" />)}</div>
          : shown.length === 0 ? (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon"><ListFilter aria-hidden /></EmptyMedia>
                <EmptyTitle>Nenhum exercício encontrado</EmptyTitle>
                <EmptyDescription>Tente outro músculo ou busca, ou crie o exercício.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent className="flex-row flex-wrap justify-center gap-2">
                <Button type="button" variant="outline" onClick={() => { setMuscle(null); onClearQuery(); }}><RotateCcw aria-hidden />Limpar filtros</Button>
                <Button type="button" variant="outline" onClick={() => onCreate({ name: text, ...(muscle && { muscle }) })}><Plus aria-hidden />Criar exercício</Button>
              </EmptyContent>
            </Empty>
          ) : groups.map(({ title, items }) => {
            const props = { label: title ?? 'Exercícios', exercises: items, records, onOpen };
            return (
              <section key={title ?? 'all'} className="flex flex-col gap-2">
                {title && <h2 className="text-sm font-medium">{title}</h2>}
                {isMobile ? <ExerciseList {...props} /> : <ExerciseTable {...props} sort={sort} onSort={setSort} />}
              </section>
            );
          })}
      </div>
    </div>
  );
}
