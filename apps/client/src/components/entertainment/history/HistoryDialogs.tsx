import { useId, useState, type FormEvent } from 'react';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useHistoryActions } from '@/hooks/useEntertainment';
import { historyText } from '@/lib/entertainment-history';
import type { HistoryRecord } from '@/types/entertainment';

/** Editar data: the day the record happened, never after today; the cycle is recalculated on save. */
export function RedateDialog({ row, today, onClose }: { row: HistoryRecord; today: string; onClose: () => void }) {
  const id = useId();
  const actions = useHistoryActions();
  const [day, setDay] = useState(row.record.occurredOn);
  const [touched, setTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const error = !touched ? null : !day ? 'Informe a data.' : day > today ? 'A data não pode ser futura.' : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!day || day > today) return;
    if (day === row.record.occurredOn) { onClose(); return; }
    setPending(true);
    const result = await actions.redate(row, day);
    setPending(false);
    if (result.ok) onClose();
  }

  return (
    <ResponsiveDialog open onOpenChange={open => { if (!open) onClose(); }} title="Editar data do registro"
      footer={<>
        <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
        <Button type="submit" form={id} disabled={pending}>Salvar</Button>
      </>}>
      <form id={id} noValidate onSubmit={event => void submit(event)}>
        <fieldset disabled={pending}>
          <Field data-invalid={error ? true : undefined}>
            <FieldLabel htmlFor={`${id}-date`}>Data</FieldLabel>
            <Input id={`${id}-date`} type="date" max={today} required autoFocus value={day} onChange={event => setDay(event.target.value)}
              aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-date-error` : undefined} />
            {error && <FieldError id={`${id}-date-error`}>{error}</FieldError>}
          </Field>
        </fieldset>
      </form>
    </ResponsiveDialog>
  );
}

/** Excluir registro: names the record and warns that the cycle is recalculated without it. */
export function RemoveRecordDialog({ row, onClose }: { row: HistoryRecord; onClose: () => void }) {
  const actions = useHistoryActions();
  const [pending, setPending] = useState(false);

  async function remove() {
    setPending(true);
    const result = await actions.remove(row);
    setPending(false);
    if (result.ok) onClose();
  }

  return (
    <AlertDialog open onOpenChange={open => { if (!open && !pending) onClose(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir este registro?</AlertDialogTitle>
          <AlertDialogDescription>
            {row.item.title}: {historyText(row)}. O progresso do ciclo é recalculado sem ele.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
          <AlertDialogAction disabled={pending} onClick={event => { event.preventDefault(); void remove(); }}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Excluir</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
