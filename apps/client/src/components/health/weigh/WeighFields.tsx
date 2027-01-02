import { useId, useState, type RefObject } from 'react';
import { ArrowRight, MessageSquarePlus } from 'lucide-react';
import { HelpTip, TREND_HELP } from '@/components/health/HelpTip';
import { WeightRuler } from '@/components/health/weigh/WeightRuler';
import { Button } from '@/components/ui/button';
import { Collapse } from '@/components/ui/collapse';
import { FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useWeightPreview } from '@/hooks/useHealth';
import { MAX_KG, MIN_KG, compareWeights, formatKg, formatTrend, parseKg } from '@/lib/health';
import type { HealthWeight } from '@/types/health';

const NOTES = ['Em jejum', 'Pós-treino', 'Jantar salgado', 'Retenção'];
const NOTE_MAX = 120;
/** Where the ruler rests when there is no weighing to start from. */
const REST_KG = 70;
const PREVIEW_DELAY_MS = 250;
export const INVALID_KG = `Informe um peso de ${MIN_KG} a ${MAX_KG} kg.`;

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
export function NoteField({ note, action, kept, onNote }: {
  note: string; action: string;
  /** What stays when nobody opens the field. */
  kept: string | null;
  onNote: (note: string) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col items-start">
      {!open && (
        <Button type="button" variant="ghost" size="sm" aria-expanded={false} onClick={() => setOpen(true)} className="-ml-2 px-2 text-muted-foreground max-md:relative max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-0.5">
          <MessageSquarePlus aria-hidden />{action}
        </Button>
      )}
      {!open && kept && <p className="break-words text-xs text-muted-foreground">{kept}</p>}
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

/** The number, the ruler and the trend that the API says this weighing would give. */
export function WeightFields({ date, text, lastKg, previous: known, other, invalid, error, inputRef, onText }: {
  date: string;
  text: string;
  /** Where the ruler rests while nothing valid is typed. */
  lastKg: number | null;
  /** The weighing before this one, as far as the screen knows; undefined when it does not. The API says it with the trend. */
  previous: HealthWeight | null | undefined;
  /** What `previous` is called. */
  other?: 'última' | 'anterior';
  invalid: boolean;
  error: string | null;
  inputRef: RefObject<HTMLInputElement>;
  onText: (text: string) => void;
}) {
  const errorId = useId();
  const kg = parseKg(text);
  const preview = useWeightPreview(date, useDebouncedValue(kg, PREVIEW_DELAY_MS));
  const previous = preview.data ? preview.data.previous : known;
  return (
    <>
      <div className="flex flex-col items-center">
        <div className="flex items-baseline justify-center">
          {/* As wide as "kg", so the number stays in the centre. */}
          <span className="w-8" aria-hidden />
          <Input
            ref={inputRef}
            value={text}
            onChange={event => onText(event.target.value.replace(/[^\d.,]/g, ''))}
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
        <p className="mb-5 mt-2 min-h-5 text-sm tabular-nums text-muted-foreground">{previous !== undefined && compareWeights(kg, previous?.weightKg ?? null, other)}</p>
        <WeightRuler kg={kg} restKg={lastKg ?? REST_KG} onChange={next => onText(formatKg(next))} />
      </div>
      {error && <FieldError id={errorId} className="text-center text-xs text-now">{error}</FieldError>}
      <TrendEffect from={previous?.trendKg ?? null} to={kg === null ? null : preview.data?.trendKg ?? null} failed={preview.isError} />
    </>
  );
}
