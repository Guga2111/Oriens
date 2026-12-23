import { useId, useState, type FormEvent } from 'react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DraftDialog } from '@/components/common/DraftDialog';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useCreationAttempt } from '@/hooks/useCreationAttempt';
import { isNotFound } from '@/hooks/useEntertainment';
import { useBookQuoteActions } from '@/hooks/useEntertainmentQuotes';
import { useProductToday } from '@/hooks/useProductToday';
import { QUOTE_MAX, QUOTE_PAGE_MAX, quoteErrors, quoteInput, type QuoteDraft } from '@/lib/entertainment-quotes';
import { isWorkVersionConflict, workError } from '@/lib/work-form';
import type { BookQuote, LibraryCycle } from '@/types/entertainment';

function failureText(error: unknown, editing: boolean) {
  if (editing && isWorkVersionConflict(error)) return 'Esta citação mudou em outra sessão. Seu rascunho foi mantido: salve de novo para substituir a versão atual.';
  if (isNotFound(error)) return editing ? 'Esta citação foi excluída em outra sessão.' : 'Este ciclo foi descartado em outra sessão.';
  return workError(error);
}

/**
 * Nova citação and Editar citação. Creation keeps its Idempotency-Key while the answer is unknown, with the fields held,
 * so a retry never saves the quote twice. Closing with something typed asks before dropping it.
 */
export function QuoteFormDialog({ entryId, cycle, quote, onClose }: {
  entryId: number;
  /** The cycle a new quote belongs to. */
  cycle: LibraryCycle;
  /** The quote to edit, in its current version; without one, a new quote. */
  quote?: BookQuote;
  onClose: () => void;
}) {
  const id = useId();
  const today = useProductToday();
  const actions = useBookQuoteActions(entryId);
  const attempt = useCreationAttempt();
  const [original] = useState<QuoteDraft>({ text: quote?.text ?? '', page: quote?.page?.toString() ?? '', quotedOn: quote?.quotedOn ?? today });
  const [draft, setDraft] = useState(original);
  const [touched, setTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const errors = touched ? quoteErrors(draft, today) : {};
  const change = (field: keyof QuoteDraft) => (event: { target: { value: string } }) => setDraft(now => ({ ...now, [field]: event.target.value }));
  const describe = (field: keyof QuoteDraft) => (errors[field]
    ? { 'aria-invalid': true, 'aria-describedby': `${id}-${field}-error` } : {});

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (Object.keys(quoteErrors(draft, today)).length) return;
    setPending(true);
    setFailure(null);
    try {
      const attempted = quote ? null : attempt.prepare(quoteInput(draft));
      const outcome = quote ? await actions.edit(quote, quoteInput(draft)) : await actions.create(cycle.id, attempted!.body, attempted!.key);
      if (outcome.ok) { onClose(); return; }
      if (!quote) attempt.failed(outcome.error);
      setFailure(failureText(outcome.error, quote != null));
    } catch (error) {
      setFailure(error instanceof Error ? error.message : workError(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <DraftDialog open onOpenChange={open => { if (!open) onClose(); }} busy={pending} uncertain={attempt.uncertain}
      dirty={JSON.stringify(draft) !== JSON.stringify(original)} title={quote ? 'Editar citação' : 'Nova citação'}
      footer={<Button type="submit" form={id} disabled={pending}>Salvar</Button>}>
      <form id={id} noValidate onSubmit={event => void submit(event)}>
        <fieldset disabled={pending || attempt.uncertain} className="min-w-0">
          <FieldGroup>
            <Field data-invalid={errors.text ? true : undefined}>
              <FieldLabel htmlFor={`${id}-text`}>Citação ou trecho</FieldLabel>
              <Textarea id={`${id}-text`} required autoFocus rows={6} maxLength={QUOTE_MAX} value={draft.text}
                onChange={change('text')} {...describe('text')} />
              {errors.text && <FieldError id={`${id}-text-error`}>{errors.text}</FieldError>}
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field data-invalid={errors.page ? true : undefined}>
                <FieldLabel htmlFor={`${id}-page`}>Página (opcional)</FieldLabel>
                <Input id={`${id}-page`} inputMode="numeric" maxLength={String(QUOTE_PAGE_MAX).length} value={draft.page}
                  onChange={change('page')} {...describe('page')} />
                {errors.page && <FieldError id={`${id}-page-error`}>{errors.page}</FieldError>}
              </Field>
              <Field data-invalid={errors.quotedOn ? true : undefined}>
                <FieldLabel htmlFor={`${id}-quotedOn`}>Data</FieldLabel>
                <Input id={`${id}-quotedOn`} type="date" required max={today} value={draft.quotedOn}
                  onChange={change('quotedOn')} {...describe('quotedOn')} />
                {errors.quotedOn && <FieldError id={`${id}-quotedOn-error`}>{errors.quotedOn}</FieldError>}
              </Field>
            </div>
          </FieldGroup>
        </fieldset>
        {failure && <FieldError role="alert" className="mt-4">{failure}</FieldError>}
      </form>
    </DraftDialog>
  );
}

export function RemoveQuoteDialog({ entryId, quote, onClose }: { entryId: number; quote: BookQuote; onClose: () => void }) {
  const actions = useBookQuoteActions(entryId);
  const [failure, setFailure] = useState<unknown>(null);
  return (
    <ConfirmDialog open onOpenChange={open => { if (!open) onClose(); }} title="Excluir esta citação?" objectName="citação"
      description="O texto é apagado e não pode ser recuperado." confirmLabel="Excluir" error={failure}
      onConfirm={async () => {
        const outcome = await actions.remove(quote);
        // Already gone is what was asked for.
        const done = outcome.ok || isNotFound(outcome.error);
        setFailure(done ? null : outcome.error);
        return done;
      }} />
  );
}
