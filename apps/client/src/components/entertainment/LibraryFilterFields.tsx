import { useId, type ReactNode } from 'react';
import { FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Slider } from '@/components/ui/slider';
import { RATING_RANGE } from '@/lib/entertainment';

/** One option among a few, as a radio list in the filter panel; `icon` draws a mark before an option's text. */
export function Choice<T extends string>({ label, options, value, onChange, icon }: {
  label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void; icon?: (value: T) => ReactNode;
}) {
  const id = useId();
  return (
    <FieldSet className="gap-1">
      <FieldLegend variant="label" className="sr-only">{label}</FieldLegend>
      <RadioGroup value={value} onValueChange={next => { const option = options.find(([key]) => key === next); if (option) onChange(option[0]); }} className="gap-0.5">
        {options.map(([key, text]) => (
          <FieldLabel key={key} htmlFor={`${id}-${key}`}
            className="min-h-8 w-full cursor-pointer items-center gap-2.5 rounded-md px-2 font-normal hover:bg-accent focus-within:bg-accent max-lg:min-h-11">
            <RadioGroupItem id={`${id}-${key}`} value={key} />{icon?.(key)}{text}
          </FieldLabel>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}

/** The personal rating range, from 1 to 10. */
export function RatingRange({ value, onChange }: { value: [number, number]; onChange: (value: [number, number]) => void }) {
  const [min, max] = RATING_RANGE;
  return (
    <div className="px-2 pb-1">
      <div className="mb-3 flex items-baseline justify-between gap-2 text-sm">
        <span>Entre</span>
        <span className="text-xs tabular-nums text-muted-foreground">{value[0]} a {value[1]}</span>
      </div>
      <Slider min={min} max={max} step={1} minStepsBetweenThumbs={0} value={value} thumbLabels={['Entre, mínimo', 'Entre, máximo']}
        onValueChange={next => { if (next.length === 2) onChange([next[0], next[1]]); }} />
      <div className="mt-1.5 flex justify-between text-xs tabular-nums text-muted-foreground"><span>{min}</span><span>{max}</span></div>
    </div>
  );
}
