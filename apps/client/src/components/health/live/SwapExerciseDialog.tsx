import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { EmptyResult } from '@/components/health/EmptyResult';
import { ExerciseImage } from '@/components/health/library/ExerciseImage';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useExerciseLibrary, useExerciseRecords } from '@/hooks/useExercises';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { MUSCLES } from '@/lib/health';
import { EQUIPMENT, formatWeight, refKey, setCount } from '@/lib/workout';
import type { Exercise, SessionExercise } from '@/types/health';

/** The ones with the same main muscle; without any, the others, with the ones that help it first. */
function alternativesFor({ exercise }: SessionExercise, session: readonly SessionExercise[], library: Exercise[]) {
  const present = new Set(session.map(item => refKey(item.exercise)));
  const others = library.filter(item => !present.has(refKey(item)));
  const same = others.filter(item => item.primaryMuscle === exercise.primaryMuscle);
  if (same.length) return { fallback: false, items: same };
  const helps = (item: Exercise) => Number(item.secondaryMuscles.includes(exercise.primaryMuscle));
  return { fallback: true, items: others.sort((a, b) => helps(b) - helps(a)) };
}

function Alternatives({ target, session, busy, onSwap }: { target: SessionExercise; session: readonly SessionExercise[]; busy: boolean; onSwap: (exercise: Exercise) => void }) {
  const library = useExerciseLibrary();
  const records = useExerciseRecords();
  if (library.isPending) return <div role="status" aria-label="Carregando exercícios" className="flex flex-col gap-2">{[0, 1, 2].map(row => <Skeleton key={row} className="h-14 w-full" />)}</div>;
  if (library.isError) return <WorkFeedback error message="Não foi possível carregar os exercícios." retry={() => void library.refetch()} retryLabel="Tentar de novo" />;
  const { fallback, items } = alternativesFor(target, session, library.data);
  const muscle = MUSCLES[target.exercise.primaryMuscle];
  if (!items.length) return <EmptyResult title="Nenhuma alternativa disponível" description="Todos os exercícios da biblioteca já estão neste treino. Crie outro em Treinos → Biblioteca." />;
  return (
    <>
      <p className="pb-1 text-xs text-muted-foreground">{fallback ? `Não há outro exercício de ${muscle}. Estas são outras opções fora do treino.` : `Outros exercícios de ${muscle}:`}</p>
      <ul aria-label="Exercícios para trocar" className="flex max-h-[45dvh] flex-col divide-y divide-border overflow-y-auto overscroll-contain">
        {items.map(item => {
          const record = records.data?.get(refKey(item));
          return (
            <li key={refKey(item)} className="shrink-0">
              <SurfaceButton disabled={busy} onClick={() => onSwap(item)} className="flex w-full items-center gap-3 px-1 py-2.5 text-left transition-colors hover:bg-accent focus-visible:ring-inset">
                <ExerciseImage exercise={item} className="size-12 rounded-lg" />
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm font-medium text-foreground">{item.name}</span>
                  <span className="block text-xs text-muted-foreground">{fallback && `${MUSCLES[item.primaryMuscle]} · `}{EQUIPMENT[item.equipment]}{record && ` · PR ${formatWeight(record.weightKg)} kg`}</span>
                </span>
              </SurfaceButton>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Changes the exercise in this workout only, or takes it out. The sets done stay where they were done. */
export function SwapExerciseDialog({ open, target, session, busy, error, onOpenChange, onSwap, onRemove }: {
  open: boolean;
  target: SessionExercise;
  session: readonly SessionExercise[];
  busy: boolean;
  error: string | null;
  onOpenChange: (open: boolean) => void;
  onSwap: (exercise: Exercise) => void;
  onRemove: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const returnFocus = useReturnFocus(open);
  const { name } = target.exercise;
  const done = target.sets.filter(set => set.done).length;
  const close = () => { if (busy) return; setAsking(false); onOpenChange(false); };
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={next => { if (!next) close(); }}
      className="sm:max-w-md"
      title={asking ? `Tirar ${name}?` : `Substituir ${name}`}
      description={asking ? `${setCount(done)} já ${done === 1 ? 'feita sai' : 'feitas saem'} junto. Não dá para desfazer.`
        : `Só neste treino: a ficha não muda.${done ? ` ${done === 1 ? 'A série feita continua' : `As ${done} séries feitas continuam`} em ${name}.` : ''}`}
      contentProps={{ onCloseAutoFocus: returnFocus }}
      footer={asking ? <>
        <Button type="button" variant="outline" className="max-md:h-11" disabled={busy} onClick={() => setAsking(false)}>Cancelar</Button>
        <Button type="button" variant="destructive" className="max-md:h-11" disabled={busy} onClick={onRemove}>{busy ? 'Tirando…' : 'Tirar do treino'}</Button>
      </> : (
        <Button type="button" variant="ghost" className="mr-auto text-muted-foreground max-md:h-11" disabled={busy} onClick={() => (done ? setAsking(true) : onRemove())}><Trash2 aria-hidden />Tirar do treino</Button>
      )}
    >
      {error && <div className="pb-3"><WorkFeedback error message={error} /></div>}
      {open && !asking && <Alternatives target={target} session={session} busy={busy} onSwap={onSwap} />}
    </ResponsiveDialog>
  );
}
