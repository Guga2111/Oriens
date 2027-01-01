import { useId, useRef, useState, type FormEvent, type RefObject } from 'react';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { INVALID_KG, NoteField, WeightFields } from '@/components/health/weigh/WeighFields';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import { useEditWeight } from '@/hooks/useEvolution';
import { writeError } from '@/hooks/useHealth';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { isConflict, isNotFound } from '@/hooks/useWorkoutSession';
import { apiError } from '@/lib/api-error';
import { dayAndMonth, formatTyped, parseKg } from '@/lib/health';
import { shake } from '@/lib/motion';
import type { HealthWeight } from '@/types/health';

function refusal(error: unknown): string | null {
  if (!error) return null;
  if (isNotFound(error)) return 'Esta pesagem já foi excluída em outro lugar. Não há mais o que corrigir aqui.';
  if (isConflict(error)) return 'Esta pesagem mudou em outro lugar. O que você digitou continua aqui: salve de novo para usar estes dados.';
  return apiError(error).fieldErrors.map(({ message }) => message).join(' ')
    || writeError(error, 'Não foi possível confirmar a correção. O que você digitou continua aqui: tente de novo.');
}

/**
 * Corrects the weight or the note of a weighing; its day does not change. `weight` is the weighing as the API has it now,
 * and what the person did not touch follows it. Mount it again for each weighing.
 */
export function EditWeightDialog({ open, onOpenChange, weight, before, fallbackFocus }: {
  open: boolean; onOpenChange: (open: boolean) => void; weight: HealthWeight;
  /** The weighing before this one; undefined when the list does not reach it. */
  before: HealthWeight | undefined;
  fallbackFocus: RefObject<HTMLElement>;
}) {
  const formId = useId();
  const titleRef = useRef<HTMLSpanElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const sending = useRef(false);
  const [typedKg, setTypedKg] = useState<string | null>(null);
  const [typedNote, setTypedNote] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const edit = useEditWeight();
  const returnFocus = useReturnFocus(open, fallbackFocus);
  const text = typedKg ?? formatTyped(weight.weightKg);
  const gone = isNotFound(edit.error);
  const kg = typedKg === null ? weight.weightKg : parseKg(typedKg);

  const change = (apply: () => void) => {
    if (edit.isPending || gone) return;
    setInvalid(false);
    edit.reset();
    apply();
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending.current || gone) return;
    if (kg === null) {
      setInvalid(true);
      inputRef.current?.focus();
      if (inputRef.current) shake(inputRef.current);
      return;
    }
    if (typedKg === null && typedNote === null) return onOpenChange(false);
    sending.current = true;
    const note = (typedNote ?? weight.note ?? '').trim();
    try {
      await edit.mutateAsync({ weight, body: { weightKg: kg, ...(note && { note }) } });
      toast.success('Pesagem corrigida');
      onOpenChange(false);
    } catch {
      // The form says why, from the error of the mutation.
    } finally {
      sending.current = false;
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={next => { if (!edit.isPending) onOpenChange(next); }}
      className="sm:max-w-sm"
      title={<span ref={titleRef} tabIndex={-1} className="outline-none">Corrigir pesagem</span>}
      description={`${dayAndMonth(weight.weighedOn)} · a tendência dos dias seguintes muda junto`}
      contentProps={{
        // The title: focus on the number would open the keyboard of a phone over the ruler.
        onOpenAutoFocus: event => { event.preventDefault(); titleRef.current?.focus({ preventScroll: true }); },
        onCloseAutoFocus: returnFocus,
      }}
      footer={<>
        <Button type="button" variant="outline" className="max-md:min-h-11" disabled={edit.isPending} onClick={() => onOpenChange(false)}>{gone ? 'Fechar' : 'Cancelar'}</Button>
        {!gone && <Button type="submit" form={formId} className="max-md:min-h-11" disabled={edit.isPending}>{edit.isPending ? 'Salvando…' : 'Salvar correção'}</Button>}
      </>}
    >
      <form id={formId} onSubmit={event => void submit(event)} noValidate>
        <fieldset disabled={edit.isPending || gone} className="flex min-w-0 flex-col gap-4">
          <WeightFields date={weight.weighedOn} text={text} lastKg={weight.weightKg} previous={before} other="anterior" invalid={invalid}
            error={invalid ? INVALID_KG : refusal(edit.error)} inputRef={inputRef} onText={next => change(() => setTypedKg(next))} />
          <NoteField note={typedNote ?? weight.note ?? ''} action={weight.note ? 'Editar observação' : 'Adicionar observação'} kept={typedNote ?? weight.note}
            onNote={next => change(() => setTypedNote(next))} />
        </fieldset>
      </form>
    </ResponsiveDialog>
  );
}
