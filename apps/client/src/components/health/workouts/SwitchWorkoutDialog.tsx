import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { Button } from '@/components/ui/button';
import type { StartWorkout } from '@/hooks/useStartWorkout';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { shortName } from '@/lib/workout';

/** Starting another workout ends the one under way: never without asking. */
export function SwitchWorkoutDialog({ start }: { start: StartWorkout }) {
  const { conflict, busy, error } = start;
  const returnFocus = useReturnFocus(conflict !== null);
  const current = shortName(conflict?.current.name ?? '');
  const next = shortName(conflict?.request.name ?? '');
  const done = conflict?.current.totals.doneSets ?? 0;
  return (
    <ResponsiveDialog
      open={conflict !== null}
      onOpenChange={open => { if (!open && !busy) start.cancel(); }}
      className="sm:max-w-sm"
      title={`${current} ainda está em andamento`}
      description={done > 0
        ? `Para começar ${next}, ${current} é encerrado com ${done === 1 ? 'a série que você fez' : `as ${done} séries que você fez`}.`
        : `Nenhuma série foi feita ainda. Para começar ${next}, ${current} é descartado.`}
      contentProps={{ onCloseAutoFocus: returnFocus }}
    >
      <div className="flex flex-col gap-2">
        {error && <WorkFeedback error message={error} />}
        <Button type="button" className="h-11 whitespace-normal" disabled={busy} onClick={start.cancel}>Ficar em {current}</Button>
        <Button type="button" variant="outline" className="h-11 whitespace-normal" disabled={busy} onClick={() => void start.replace()}>
          {done > 0 ? `Salvar e começar ${next}` : `Descartar e começar ${next}`}
        </Button>
      </div>
    </ResponsiveDialog>
  );
}
