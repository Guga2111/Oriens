import { useId, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, MessageSquarePlus } from 'lucide-react';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { HelpTip, TREND_HELP } from '@/components/health/HelpTip';
import { WeightRuler } from '@/components/health/weigh/WeightRuler';
import { Button } from '@/components/ui/button';
import { Collapse } from '@/components/ui/collapse';
import { FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/sonner';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useLogWeight, useWeightPreview } from '@/hooks/useHealth';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { apiError } from '@/lib/api-error';
import { MAX_KG, MIN_KG, compareWeights, dayAndMonth, formatKg, formatTrend, formatTyped, parseKg } from '@/lib/health';
import { shake } from '@/lib/motion';
import type { HealthSummary, HealthWeight } from '@/types/health';

const NOTES = ['Em jejum', 'Pós-treino', 'Jantar salgado', 'Retenção'];
const NOTE_MAX = 120;
/** Where the ruler rests when there is no weighing to start from. */
const REST_KG = 70;
const PREVIEW_DELAY_MS = 250;

function TrendEffect({ from, to, failed }: { from: number | null; to: number | null; failed: boolean }) {
  return (
    <div className="border-t border-border pt-4 text-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-0.5 text-muted-foreground">Tendência<HelpTip term="tendência">{TREND_HELP}</HelpTip></span>
        <span role="status" className="flex items-center gap-1.5 tabular-nums">
          {from !== null && <>
            <span className="text-muted-foreground"><span className="sr-only">de </span>{formatTrend(from)}</span>
            <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden />
            <span className="sr-only">para</span>
          </>}
          <strong className="font-semibold">{to === null ? '—' : `${formatTrend(to)} kg`}</strong>
        </span>
      </div>
      {failed && <p role="status" className="mt-1 text-xs text-muted-foreground">Não foi possível calcular a tendência agora. Dá para salvar mesmo assim.</p>}
    </div>
  );
}

/** The optional note stays folded until the person wants it. */
function NoteField({ note, kept, onNote }: { note: string; kept: string | null; onNote: (note: string) => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col items-start">
      {!open && (
        <Button type="button" variant="ghost" size="sm" aria-expanded={false} onClick={() => setOpen(true)} className="-ml-2 px-2 text-muted-foreground">
          <MessageSquarePlus aria-hidden />{kept ? 'Trocar observação' : 'Adicionar observação'}
        </Button>
      )}
      {!open && kept && <p className="break-words text-xs text-muted-foreground">A observação de hoje continua: {kept}</p>}
      <Collapse open={open} className="flex flex-col gap-2.5">
        <span id={id} className="text-sm font-medium">Observação</span>
        <ToggleGroup type="single" value={note} onValueChange={onNote} aria-labelledby={id} className="flex-wrap justify-start gap-1.5">
          {NOTES.map(option => (
            <ToggleGroupItem key={option} value={option} className="h-8 px-3 text-xs font-normal text-muted-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground data-[state=on]:hover:bg-secondary data-[state=on]:hover:text-foreground">
              {option}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Input value={note} onChange={event => onNote(event.target.value)} aria-label="Escrever observação" placeholder="Ou escreva" maxLength={NOTE_MAX} />
      </Collapse>
    </div>
  );
}

/** The last weighing before `date`: the one to compare with, since weighing again on a day corrects the one of that day. */
const before = (latest: HealthWeight | null, date: string) => (latest && latest.weighedOn !== date ? latest : null);

function saveError(error: unknown) {
  if (!error) return null;
  const { fieldErrors, message } = apiError(error);
  return fieldErrors.map(field => field.message).join(' ') || message
    || 'Não foi possível confirmar a pesagem. O que você digitou continua aqui: tente de novo, ela não entra duas vezes.';
}

function WeighForm({ formId, date, latest, log, onSaved }: {
  formId: string; date: string; latest: HealthWeight | null; log: ReturnType<typeof useLogWeight>; onSaved: () => void;
}) {
  const [text, setText] = useState(latest ? formatTyped(latest.weightKg) : '');
  const [note, setNote] = useState('');
  const [invalid, setInvalid] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const kg = parseKg(text);
  const preview = useWeightPreview(date, useDebouncedValue(kg, PREVIEW_DELAY_MS));
  const previous = preview.data ? preview.data.previous : before(latest, date);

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
  const error = invalid ? `Informe um peso de ${MIN_KG} a ${MAX_KG} kg.` : saveError(log.error);

  return (
    <form id={formId} onSubmit={submit} noValidate>
      <fieldset disabled={log.isPending} className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-col items-center">
          <div className="flex items-baseline justify-center">
            {/* As wide as "kg", so the number stays in the centre. */}
            <span className="w-8" aria-hidden />
            <Input
              ref={inputRef}
              value={text}
              onChange={event => change(event.target.value.replace(/[^\d.,]/g, ''))}
              inputMode="decimal"
              autoComplete="off"
              maxLength={6}
              placeholder="0,0"
              aria-label="Peso na balança, em quilos"
              aria-invalid={invalid}
              aria-describedby={error ? errorId : undefined}
              className="h-16 w-40 rounded-none border-0 border-b-2 border-transparent bg-transparent px-0 text-center text-5xl font-semibold tabular-nums tracking-tight focus-visible:border-primary focus-visible:ring-0 focus-visible:ring-offset-0 max-md:h-16 md:text-5xl"
            />
            <span className="w-8 pl-1.5 text-base text-muted-foreground">kg</span>
          </div>
          <p className="mb-5 mt-2 text-sm tabular-nums text-muted-foreground">{compareWeights(kg, previous?.weightKg ?? null)}</p>
          <WeightRuler kg={kg} restKg={latest?.weightKg ?? REST_KG} onChange={next => change(formatKg(next))} />
        </div>
        {error && <FieldError id={errorId} className="text-center text-xs text-now">{error}</FieldError>}
        <TrendEffect from={previous?.trendKg ?? null} to={kg === null ? null : preview.data?.trendKg ?? null} failed={preview.isError} />
        <NoteField note={note} kept={latest?.weighedOn === date ? latest.note : null} onNote={next => { log.change(); setNote(next); }} />
      </fieldset>
    </form>
  );
}

/** Weighs today: it opens at the last weight, and what is typed stays there until it is saved. */
export function WeighDialog({ open, onOpenChange, summary }: { open: boolean; onOpenChange: (open: boolean) => void; summary: HealthSummary }) {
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
