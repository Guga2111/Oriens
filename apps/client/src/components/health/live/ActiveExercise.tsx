import { useId, useState } from 'react';
import { ArrowLeftRight, Minimize2, MoreHorizontal, NotebookPen, Play } from 'lucide-react';
import { ExerciseImage } from '@/components/health/library/ExerciseImage';
import { ExerciseMedia, MediaCredit } from '@/components/health/library/ExerciseMedia';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { Button } from '@/components/ui/button';
import { Collapse } from '@/components/ui/collapse';
import { Textarea } from '@/components/ui/textarea';
import { useDemonstration } from '@/hooks/useExercises';
import { writeError } from '@/hooks/useHealth';
import { isConflict, useSessionNote } from '@/hooks/useWorkoutSession';
import { repsRange, setCount } from '@/lib/workout';
import type { SessionExercise } from '@/types/health';

const NOTE_MAX = 500;

/** The note that goes with the exercise to every workout. What is typed goes over the saved one only on Salvar. */
function FixedNote({ sessionId, item }: { sessionId: number; item: SessionExercise }) {
  const id = useId();
  const save = useSessionNote(sessionId, item);
  /** Null while it is only shown, so it follows what the API has. */
  const [draft, setDraft] = useState<{ text: string; version: number } | null>(null);
  const { text, version } = item.note;
  const conflict = save.error && isConflict(save.error);
  const close = () => { setDraft(null); save.reset(); };
  const send = () => {
    if (!draft) return;
    // After a conflict the saved note is on screen: saving again is a choice, over the version that is there.
    save.mutate({ version: conflict ? version : draft.version, text: draft.text }, { onSuccess: close });
  };
  return (
    <div className="mt-1 flex flex-col items-start">
      {text && <p className="break-words text-xs leading-snug text-muted-foreground">{text}</p>}
      {!draft && (
        <Button type="button" variant="ghost" size="sm" className="-ml-2.5 text-muted-foreground max-md:h-11" onClick={() => setDraft({ text: text ?? '', version })}>
          <NotebookPen aria-hidden />{text ? 'Editar nota' : 'Adicionar nota'}
        </Button>
      )}
      <Collapse open={draft !== null} className="flex w-full flex-col gap-2 pt-2">
        <Textarea id={id} autoFocus value={draft?.text ?? ''} maxLength={NOTE_MAX} rows={2} aria-label={`Nota fixa de ${item.exercise.name}`} placeholder="Ex.: banco no 2º pino"
          disabled={save.isPending} onChange={event => setDraft(before => before && { ...before, text: event.target.value })} />
        {save.error && (
          <p role="alert" className="text-xs text-now">
            {conflict ? 'A nota mudou em outro lugar: a salva está acima. Salve de novo para valer a sua.' : writeError(save.error, 'Não foi possível salvar a nota. Tente de novo em instantes.')}
          </p>
        )}
        <div className="flex gap-2">
          <Button type="button" size="sm" className="max-md:h-11" disabled={save.isPending} onClick={send}>{save.isPending ? 'Salvando…' : 'Salvar nota'}</Button>
          <Button type="button" size="sm" variant="ghost" className="max-md:h-11" disabled={save.isPending} onClick={close}>Cancelar</Button>
        </div>
      </Collapse>
    </div>
  );
}

const planOf = ({ sets, repsMin, repsMax }: SessionExercise) =>
  (repsMin === null || repsMax === null ? setCount(sets.length) : `Meta ${sets.length} × ${repsRange({ repsMin, repsMax })}`);

/** The demonstration and what guides the next set; the record, the muscles and the steps are behind "···". */
export function ActiveExercise({ sessionId, item, isMobile, onSwap, onDemo }: { sessionId: number; item: SessionExercise; isMobile: boolean; onSwap: () => void; onDemo: () => void }) {
  const { exercise } = item;
  const [open, setOpen] = useState(!isMobile);
  const demonstration = useDemonstration(open ? exercise : null);
  const button = { type: 'button', variant: 'secondary', size: 'icon', className: 'size-11 shrink-0' } as const;
  return (
    <section aria-label="Exercício atual" className="flex min-w-0 flex-col gap-3">
      {open && (
        <div className="flex flex-col gap-1.5">
          <ExerciseMedia name={exercise.name} demonstration={demonstration} className="max-w-none md:max-w-[30rem]" action={(
            <Button type="button" variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Recolher demonstração" title="Recolher demonstração"
              className="size-9 border border-border bg-popover/90 text-popover-foreground hover:bg-popover hover:text-popover-foreground max-md:size-11"><Minimize2 aria-hidden /></Button>
          )} />
          <MediaCredit catalog={demonstration.catalog} />
        </div>
      )}
      <div className="flex items-start justify-between gap-2.5">
        {!open && (
          <SurfaceButton onClick={() => setOpen(true)} aria-label={`Mostrar demonstração de ${exercise.name}`} className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-muted">
            <ExerciseImage exercise={exercise} className="size-full" />
            <span className="absolute bottom-1 right-1 flex size-5 items-center justify-center rounded border border-border bg-popover/90 text-popover-foreground"><Play className="!size-2.5 fill-current" aria-hidden /></span>
          </SurfaceButton>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-base font-semibold leading-snug tracking-tight text-foreground md:text-lg">{exercise.name}</h2>
          <p className="mt-0.5 text-xs font-medium tabular-nums text-foreground">{planOf(item)}</p>
          <FixedNote sessionId={sessionId} item={item} />
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button {...button} onClick={onSwap} aria-label={`Substituir ou tirar ${exercise.name}`} title="Substituir ou tirar exercício"><ArrowLeftRight aria-hidden /></Button>
          <Button {...button} onClick={onDemo} aria-label={`Ver recorde, músculos e execução de ${exercise.name}`} title="Recorde, músculos e execução"><MoreHorizontal aria-hidden /></Button>
        </div>
      </div>
    </section>
  );
}
