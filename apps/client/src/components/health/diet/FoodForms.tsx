import type { FormEvent, ReactNode } from 'react';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { NutritionFields } from '@/components/health/diet/NutritionFields';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { MAX_NAME, type NutritionText } from '@/lib/diet';

const QUICK_PRESETS = [300, 500, 700, 900];

export type QuickDraft = { name: string; values: NutritionText };
export type FoodDraft = QuickDraft & { portion: string };
const MAX_PORTION = 60;

function FormBody({ id, disabled = false, error, onSubmit, children }: { id: string; disabled?: boolean; error?: string | null; onSubmit: () => void; children: ReactNode }) {
  return (
    <form id={id} noValidate onSubmit={(event: FormEvent) => { event.preventDefault(); onSubmit(); }}>
      <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-4">{children}</fieldset>
      {error && <div className="mt-4"><WorkFeedback error message={error} /></div>}
    </form>
  );
}

function TextField({ id, label, value, placeholder, maxLength, error, onChange }: {
  id: string; label: ReactNode; value: string; placeholder: string; maxLength: number; error?: string | false; onChange: (value: string) => void;
}) {
  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input id={id} value={value} maxLength={maxLength} placeholder={placeholder} autoComplete="off" onChange={event => onChange(event.target.value)}
        aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} className="max-md:min-h-11" />
      {error && <FieldError id={`${id}-error`} className="text-xs text-now">{error}</FieldError>}
    </Field>
  );
}

/** Only the calories, so a meal is not lost when there is no time to search. */
export function QuickForm({ id, draft, refused, onDraft, onSubmit }: { id: string; draft: QuickDraft; refused: boolean; onDraft: (draft: QuickDraft) => void; onSubmit: () => void }) {
  return (
    <FormBody id={id} onSubmit={onSubmit}>
      <NutritionFields values={draft.values} onChange={values => onDraft({ ...draft, values })} hint="Pode ser uma estimativa" presets={QUICK_PRESETS} refused={refused} />
      <TextField id={`${id}-name`} label={<>Descrição <span className="font-normal text-muted-foreground">(opcional)</span></>} value={draft.name} maxLength={MAX_NAME}
        placeholder="Ex.: Almoço fora de casa" onChange={name => onDraft({ ...draft, name })} />
    </FormBody>
  );
}

/** A food of the person, counted in the portion that they describe. */
export function FoodForm({ id, draft, refused, locked, error, onDraft, onSubmit }: {
  id: string; draft: FoodDraft; refused: boolean;
  /** While it is sent, and while nobody knows whether it was saved: only the same content can go again. */
  locked: boolean; error: string | null; onDraft: (draft: FoodDraft) => void; onSubmit: () => void;
}) {
  return (
    <FormBody id={id} disabled={locked} error={error} onSubmit={onSubmit}>
      <TextField id={`${id}-name`} label="Nome do alimento" value={draft.name} maxLength={MAX_NAME} placeholder="Ex.: Panqueca de banana"
        error={refused && !draft.name.trim() && 'Dê um nome para o alimento.'} onChange={name => onDraft({ ...draft, name })} />
      <TextField id={`${id}-portion`} label="Porção caseira" value={draft.portion} maxLength={MAX_PORTION} placeholder="Ex.: 1 unidade (120 g)"
        error={refused && !draft.portion.trim() && 'Diga quanto é uma porção.'} onChange={portion => onDraft({ ...draft, portion })} />
      <NutritionFields values={draft.values} onChange={values => onDraft({ ...draft, values })} hint="Por porção" refused={refused} />
      <p className="text-xs text-muted-foreground">Fica salvo em “Meus alimentos”, só para você.</p>
    </FormBody>
  );
}
