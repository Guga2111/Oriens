import { useId, type ComponentProps } from 'react';
import type { Icon } from '@phosphor-icons/react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';

/** The hint of a field, which gives its place to the error. */
export function FieldNote({ id, error, hint, className }: { id: string; error?: string; hint?: string; className?: string }) {
  if (!error && !hint) return null;
  return (
    <p key={error} id={id} role={error ? 'alert' : undefined} className={cn('text-xs leading-relaxed', error ? 't-error text-now' : 'text-muted-foreground', className)}>
      {error ?? hint}
    </p>
  );
}

export function NumberField({ label, unit, hint, error, onValue, ...input }: {
  label: string; unit: string; hint?: string; error?: string; onValue: (value: string) => void;
} & ComponentProps<typeof Input>) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input id={id} autoComplete="off" maxLength={6} className="pr-12 tabular-nums max-md:h-11" aria-invalid={Boolean(error)}
          aria-describedby={`${id}-unit${error || hint ? ` ${id}-note` : ''}`} onChange={event => onValue(event.target.value)} {...input} />
        <span id={`${id}-unit`} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{unit}</span>
      </div>
      <FieldNote id={`${id}-note`} error={error} hint={hint} />
    </div>
  );
}

export type ChoiceOption<T extends string> = {
  value: T; label: string; hint?: string; icon?: Icon;
  /** Colours of the choice, in place of the neutral ones. */
  tone?: string;
};

/** One choice among a few. */
export function ChoiceField<T extends string>({ label, value, options, onValue, error, hint, stacked = false }: {
  label: string; value: T | ''; options: ChoiceOption<T>[]; onValue: (value: T) => void; error?: string; hint?: string; stacked?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <span id={id} className="text-sm font-medium leading-none">{label}</span>
      <ToggleGroup
        type="single"
        variant="outline"
        value={value}
        onValueChange={next => next && onValue(next as T)}
        aria-labelledby={id}
        aria-describedby={error || hint ? `${id}-note` : undefined}
        data-invalid={Boolean(error)}
        className={cn('gap-2', stacked && 'flex-col')}
      >
        {options.map(option => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            className={cn(
              'h-auto min-h-9 flex-1 font-normal max-md:min-h-11 data-[state=on]:border-foreground data-[state=on]:bg-muted data-[state=on]:font-medium data-[state=on]:text-foreground data-[state=on]:hover:bg-muted data-[state=on]:hover:text-foreground',
              stacked && 'w-full flex-col items-start gap-0.5 px-4 py-3',
              option.tone,
            )}
          >
            {option.icon && <option.icon aria-hidden />}
            {option.label}
            {option.hint && <span className="text-xs font-normal text-muted-foreground">{option.hint}</span>}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <FieldNote id={`${id}-note`} error={error} hint={hint} />
    </div>
  );
}
