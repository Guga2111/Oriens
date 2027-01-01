import { CloudOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { PendingSet } from '@/lib/set-saver';
import type { SessionExercise } from '@/types/health';

/** Names the sets that are not saved, over any exercise and during the rest. */
export function UnsavedNotice({ exercises, pending, onRetry, onShow }: {
  exercises: readonly SessionExercise[];
  pending: ReadonlyMap<number, PendingSet>;
  onRetry: () => void;
  /** Absent where every exercise is already on screen. */
  onShow?: (exerciseId: number) => void;
}) {
  const stuck = exercises.flatMap(({ id, exercise, sets }) => sets.flatMap((set, index) => {
    const state = pending.get(set.id)?.state;
    return state === 'failed' || state === 'conflict' ? [{ exerciseId: id, text: `Série ${index + 1} de ${exercise.name}`, conflict: state === 'conflict' }] : [];
  }));
  if (!stuck.length) return null;
  const [first] = stuck;
  const conflict = stuck.find(set => set.conflict);
  return (
    <div role="alert" className="pointer-events-auto flex w-full items-center gap-2.5 rounded-lg border border-now/40 bg-popover px-3.5 py-2 text-xs text-popover-foreground shadow-lg">
      <CloudOff className="size-4 shrink-0 text-now" aria-hidden />
      <span className="min-w-0 flex-1">
        <strong className="font-semibold">{first.text}</strong>
        {stuck.length > 1 ? ` e mais ${stuck.length - 1} não foram salvas.` : ' não foi salva.'}
      </span>
      {onShow && <Button type="button" size="sm" variant="ghost" className="h-11" onClick={() => onShow((conflict ?? first).exerciseId)}>Ver</Button>}
      {stuck.some(set => !set.conflict) && <Button type="button" size="sm" variant="secondary" className="h-11" onClick={onRetry}>Tentar de novo</Button>}
    </div>
  );
}
