import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { Button } from '@/components/ui/button';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { plural } from '@/lib/workout';

/** Ending with sets to do asks first. */
export function FinishDialog({ open, done, pending, busy, error, onOpenChange, onFinish }: {
  open: boolean; done: number; pending: number; busy: boolean; error: string | null; onOpenChange: (open: boolean) => void; onFinish: () => void;
}) {
  const nothing = done === 0;
  const returnFocus = useReturnFocus(open);
  const saved = done === 1 ? 'A série concluída será salva.' : `As ${done} séries concluídas serão salvas.`;
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={next => { if (!busy) onOpenChange(next); }}
      className="sm:max-w-sm"
      title={nothing ? 'Descartar este treino?' : pending ? `Encerrar com ${plural(pending, 'série pendente', 'séries pendentes')}?` : 'Encerrar o treino?'}
      description={nothing ? 'Nenhuma série foi concluída, então não há o que salvar.' : `${saved}${pending ? ' As pendentes ficam fora do volume.' : ''}`}
      contentProps={{ onCloseAutoFocus: returnFocus }}
    >
      <div className="flex flex-col gap-2">
        {error && <WorkFeedback error message={error} />}
        <Button type="button" className="h-11" disabled={busy} onClick={() => onOpenChange(false)}>Continuar treino</Button>
        <Button type="button" variant="outline" className="h-11" disabled={busy} onClick={onFinish}>{busy ? 'Salvando…' : nothing ? 'Descartar treino' : 'Encerrar agora'}</Button>
      </div>
    </ResponsiveDialog>
  );
}
