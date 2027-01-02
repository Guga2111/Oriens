import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatQuantity, measureKey, measureUnit, parseQuantity, typed, type Measure } from '@/lib/diet';
import { cn } from '@/lib/utils';
import type { FoodUnit } from '@/types/health';

/** Chooses the portion or the unit that counts a food. Without `value`, nothing is chosen yet. */
export function MeasureSelect({ measures, value, label, onChange, className }: {
  measures: readonly Measure[]; value: Measure | null; label: string; onChange: (measure: Measure) => void; className?: string;
}) {
  return (
    <Select value={value ? measureKey(value) : ''} onValueChange={key => { const next = measures.find(measure => measureKey(measure) === key); if (next) onChange(next); }}>
      <SelectTrigger aria-label={label} className={cn('min-w-0 bg-card max-md:min-h-11', !value && 'border-now', className)}><SelectValue placeholder="Escolha a porção" /></SelectTrigger>
      <SelectContent>{measures.map(measure => <SelectItem key={measureKey(measure)} value={measureKey(measure)}>{measure.label}</SelectItem>)}</SelectContent>
    </Select>
  );
}

/** How much of a measure: usual amounts and any other typed. */
export function QuantityFields({ measure, unit, text, onText }: { measure: Measure; unit: FoodUnit; text: string; onText: (text: string) => void }) {
  const id = useId();
  const quantity = parseQuantity(text);
  const mark = measureUnit(measure, unit);
  const sign = mark === '×' ? '×' : ` ${mark}`;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Quantidades usuais" className="flex items-center gap-1">
          {measure.presets.map(preset => (
            <Button key={preset} type="button" size="sm" variant={quantity === preset ? 'secondary' : 'ghost'} aria-pressed={quantity === preset} onClick={() => onText(typed(preset))}
              className={cn('h-8 px-2 tabular-nums max-md:min-h-11 max-md:min-w-11', quantity !== preset && 'font-normal text-muted-foreground')}>{formatQuantity(preset)}{sign}</Button>
          ))}
        </div>
        <Label className="flex items-center gap-1.5 text-xs font-normal text-muted-foreground">
          Qtd.
          <Input inputMode="decimal" autoComplete="off" maxLength={7} aria-label={mark === '×' ? 'Quantidade de porções' : `Quantidade em ${mark}`} aria-invalid={quantity === null}
            aria-describedby={quantity === null ? `${id}-error` : undefined} value={text} onChange={event => onText(event.target.value)}
            className="w-20 bg-card px-2 text-center font-semibold tabular-nums max-md:min-h-11" />
        </Label>
      </div>
      {quantity === null && <p id={`${id}-error`} role="alert" className="text-xs text-now">Informe uma quantidade maior que zero, até 9.999,99.</p>}
    </div>
  );
}
