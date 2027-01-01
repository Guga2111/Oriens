import { useId, useRef, useState, type FormEvent } from 'react';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { INVALID_KG, NoteField, WeightFields } from '@/components/health/weigh/WeighFields';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import { useLogWeight } from '@/hooks/useHealth';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { dayAndMonth, formatTyped, parseKg } from '@/lib/health';
import { shake } from '@/lib/motion';
import type { HealthSummary, HealthWeight } from '@/types/health';

/** The last weighing before `date`: the one to compare with, since weighing again on a day corrects the one of that day. */
const before = (latest: HealthWeight | null, date: string) => (latest && latest.weighedOn !== date ? latest : null);

function WeighForm({ formId, date, latest, log, onSaved }: {
  formId: string; date: string; latest: HealthWeight | null; log: ReturnType<typeof useLogWeight>; onSaved: () => void;
}) {
  const [text, setText] = useState(latest ? formatTyped(latest.weightKg) : '');
  const [note, setNote] = useState('');
  const [invalid, setInvalid] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const kg = parseKg(text);

  const change = (next: string) => {
    // The fieldset does not stop the ruler, which is not a form control.
    if (log.isPending) return;
    setInvalid(false);
    log.change();
    setText(next);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (kg === null) {
      setInvalid(true);
      inputRef.current?.focus();
      if (inputRef.current) shake(inputRef.current);
      return;
    }
    log.mutate({ weightKg: kg, weighedOn: date, ...(note.trim() && { note: note.trim() }) }, { onSuccess: onSaved });
  };
  const kept = latest?.weighedOn === date ? latest.note : null;

  return (
    <form id={formId} onSubmit={submit} noValidate>
      <fieldset disabled={log.isPending} className="flex min-w-0 flex-col gap-4">
        <WeightFields date={date} text={text} lastKg={latest?.weightKg ?? null} previous={before(latest, date)} invalid={invalid}
          error={invalid ? INVALID_KG : log.failure} inputRef={inputRef} onText={change} />
        <NoteField note={note} action={kept ? 'Trocar observação' : 'Adicionar observação'} kept={kept && `A observação de hoje continua: ${kept}`} onNote={next => { log.change(); setNote(next); }} />
      </fieldset>
    </form>
  );
}

/** Weighs today: it opens at the last weight, and what is typed stays there until it is saved. */
export function WeighDialog({ open, onOpenChange, summary }: { open: boolean; onOpenChange: (open: boolean) => void; summary: Pick<HealthSummary, 'latestWeight' | 'date'> }) {
  const formId = useId();
  const titleRef = useRef<HTMLSpanElement>(null);
  const log = useLogWeight();
  const returnFocus = useReturnFocus(open);
  const { latestWeight: latest, date } = summary;

  const close = (next: boolean) => {
    if (log.isPending) return;
    log.change();
    onOpenChange(next);
  };
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={close}
      className="sm:max-w-sm"
      title={<span ref={titleRef} tabIndex={-1} className="outline-none">Registrar pesagem</span>}
      description={`Hoje, ${dayAndMonth(date)}${latest?.weighedOn === date ? ' · corrige a pesagem de hoje' : ''}`}
      contentProps={{
        // The title: focus on the number would open the keyboard of a phone over the ruler.
        onOpenAutoFocus: event => { event.preventDefault(); titleRef.current?.focus({ preventScroll: true }); },
        onCloseAutoFocus: returnFocus,
      }}
      footer={<>
        <Button type="button" variant="outline" disabled={log.isPending} onClick={() => close(false)}>Cancelar</Button>
        <Button type="submit" form={formId} disabled={log.isPending}>{log.isPending ? 'Salvando…' : 'Salvar pesagem'}</Button>
      </>}
    >
      <WeighForm formId={formId} date={date} latest={latest} log={log} onSaved={() => { toast.success('Pesagem registrada'); onOpenChange(false); }} />
    </ResponsiveDialog>
  );
}
