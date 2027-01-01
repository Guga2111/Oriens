import { useId } from 'react';
import { MacroBar } from '@/components/health/diet/Nutrients';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MACROS, parseNutrient, type NutritionText } from '@/lib/diet';
import { formatInt } from '@/lib/health';
import { cn } from '@/lib/utils';
import type { Nutrition } from '@/types/health';

const BARE = 'h-auto min-w-0 rounded-none border-0 bg-transparent p-0 font-semibold tabular-nums placeholder:text-muted-foreground/60 focus-visible:ring-0 focus-visible:ring-offset-0 max-md:h-auto max-sm:!min-h-0';
const GROUP = 'flex cursor-text rounded-xl border border-border/75 bg-muted/40 font-normal transition-colors focus-within:border-ring focus-within:bg-card focus-within:ring-2 focus-within:ring-ring/30';
const WRONG = 'border-now focus-within:border-now';

/** The calories first and the macros after them. Each whole block is the label of its number. */
export function NutritionFields({ values, onChange, hint, presets, refused }: {
  values: NutritionText; onChange: (next: NutritionText) => void; hint: string; presets?: readonly number[];
  /** The person tried to save: says what is missing. */
  refused: boolean;
}) {
  const id = useId();
  const set = (key: keyof NutritionText, value: string) => onChange({ ...values, [key]: value });
  const grams = Object.fromEntries(MACROS.map(({ key }) => [key, parseNutrient(values[key]) ?? null])) as Pick<Nutrition, 'proteinG' | 'carbsG' | 'fatG'>;
  const sum = Math.round(MACROS.reduce((total, { key, kcalPerGram }) => total + (grams[key] ?? 0) * kcalPerGram, 0));
  const kcal = parseNutrient(values.kcal);
  const noKcal = kcal === undefined || (refused && kcal === null);
  const wrongMacro = MACROS.some(({ key }) => parseNutrient(values[key]) === undefined);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label className={cn(GROUP, 'items-center justify-between gap-3 px-4 py-2.5', noKcal && WRONG)}>
          <span className="min-w-0">
            <span className="block text-sm font-medium">Calorias</span>
            <span className="block text-xs text-muted-foreground">{hint}</span>
          </span>
          <span className="flex shrink-0 items-baseline gap-1.5">
            <Input inputMode="decimal" autoComplete="off" maxLength={6} placeholder="0" aria-label="Calorias em kcal" aria-required aria-invalid={noKcal}
              aria-describedby={noKcal ? `${id}-kcal` : undefined} value={values.kcal} onChange={event => set('kcal', event.target.value)}
              className={cn(BARE, 'w-28 text-right text-3xl tracking-tight md:text-3xl')} />
            <span className="text-sm text-muted-foreground">kcal</span>
          </span>
        </Label>
        {noKcal && <p id={`${id}-kcal`} role="alert" className="text-xs text-now">Informe as calorias, de 0 a 9.999,9.</p>}
        {presets && (
          <div role="group" aria-label="Calorias prontas" className="grid grid-cols-4 gap-2">
            {presets.map(preset => (
              <Button key={preset} type="button" variant="secondary" aria-pressed={kcal === preset} onClick={() => set('kcal', String(preset))}
                className={cn('tabular-nums max-md:min-h-11', kcal === preset ? 'bg-primary/15 hover:bg-primary/20' : 'text-muted-foreground')}>{preset}</Button>
            ))}
          </div>
        )}
      </div>
      <fieldset className="flex min-w-0 flex-col gap-2.5">
        <legend className="mb-2.5 text-sm font-medium">Macros <span className="font-normal text-muted-foreground">(opcional)</span></legend>
        <div className="grid grid-cols-3 gap-2">
          {MACROS.map(({ key, label, dot }) => {
            const wrong = parseNutrient(values[key]) === undefined;
            return (
              <Label key={key} className={cn(GROUP, 'min-w-0 flex-col gap-1 px-3 py-2.5', wrong && WRONG)}>
                <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"><span aria-hidden className={cn('size-1.5 shrink-0 rounded-full', dot)} /><span className="truncate">{label}</span></span>
                <span className="flex items-baseline gap-1">
                  <Input inputMode="decimal" autoComplete="off" maxLength={6} placeholder="—" aria-label={`${label} em gramas`} aria-invalid={wrong}
                    aria-describedby={wrong ? `${id}-macros` : undefined} value={values[key]} onChange={event => set(key, event.target.value)} className={cn(BARE, 'w-full flex-1 text-base md:text-base')} />
                  <span className="text-xs text-muted-foreground">g</span>
                </span>
              </Label>
            );
          })}
        </div>
        {wrongMacro && <p id={`${id}-macros`} role="alert" className="text-xs text-now">Cada macro vai de 0 a 9.999,9 g.</p>}
        <MacroBar nutrition={grams} />
        {/* The height is reserved, so the shortcut does not push the form. */}
        <div className="flex h-11 items-center justify-between gap-2 text-xs tabular-nums text-muted-foreground">
          <span>{sum > 0 ? `Os macros somam ${formatInt(sum)} kcal` : 'O que ficar vazio aparece como não informado'}</span>
          {sum > 0 && sum !== kcal && <Button type="button" variant="secondary" size="sm" onClick={() => set('kcal', String(sum))} className="shrink-0 max-md:min-h-11">Usar soma</Button>}
        </div>
      </fieldset>
    </div>
  );
}
