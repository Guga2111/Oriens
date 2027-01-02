import { Plus } from 'lucide-react';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { MealImage } from '@/components/health/diet/MealImage';
import { Button } from '@/components/ui/button';
import { MACROS, SOURCES, measureLabel, scaleNutrition, type Choice } from '@/lib/diet';
import { formatInt } from '@/lib/health';
import { cn } from '@/lib/utils';

const COLUMN = 'w-10 shrink-0 text-right';

/** The names of the columns of macros, once for the whole list. */
export function MacroColumns() {
  return (
    <span aria-hidden className="mr-14 flex text-2xs">
      {MACROS.map(({ key, short, dot }) => <span key={key} className={cn(COLUMN, 'inline-flex items-center justify-end gap-0.5')}><span className={cn('size-1.5 rounded-full', dot)} />{short}</span>)}
    </span>
  );
}

const usual = ({ base, baseAmount, measures: [measure], unit }: Choice) =>
  ({ label: measureLabel(measure.start, measure, unit), nutrition: scaleNutrition(base, measure.start, measure.amount, baseAmount) });
const describe = ({ source, brand }: Choice) => [brand, SOURCES[source]].filter(Boolean).join(' · ');

/** A food or a saved meal: touching it opens the portion, and the + adds the usual one. */
export function FoodRow({ choice, times, onPick, onAdd }: { choice: Choice; times: number; onPick: () => void; onAdd: () => void }) {
  const { label, nutrition } = usual(choice);
  return (
    <li className="flex items-center gap-3">
      <SurfaceButton onClick={onPick} className="min-w-0 flex-1 rounded-md py-2.5 focus-visible:ring-inset">
        <span className="flex items-center gap-3">
          {choice.source === 'SAVED_MEAL' && <MealImage photo={choice.photo} className="size-10" />}
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2">
              <span className="min-w-0 truncate text-sm font-medium">{choice.name}</span>
              <span className="ml-auto shrink-0 text-sm font-semibold tabular-nums">{formatInt(nutrition.kcal)}<span className="ml-1 text-xs font-normal text-muted-foreground">kcal</span></span>
            </span>
            <span className="mt-0.5 flex items-start text-xs tabular-nums text-muted-foreground">
              <span className="min-w-0 flex-1 text-pretty">{label} · {describe(choice)}</span>
              {MACROS.map(({ key, label: macro }) => (
                <span key={key} className={COLUMN}>
                  <span className="sr-only">, {macro} </span>
                  {nutrition[key] === null ? <><span aria-hidden>—</span><span className="sr-only">não informado</span></> : `${formatInt(nutrition[key]!)}g`}
                </span>
              ))}
            </span>
          </span>
        </span>
      </SurfaceButton>
      <Button type="button" variant="secondary" size="icon" onClick={onAdd} aria-label={`Adicionar ${label} de ${choice.name}${times ? `, já adicionado ${times} ${times === 1 ? 'vez' : 'vezes'}` : ''}`}
        className={cn('size-11 shrink-0 tabular-nums', times > 0 && 'bg-positive/15 hover:bg-positive/20')}>
        {times > 0 ? <span className="text-xs font-semibold">×{times}</span> : <Plus aria-hidden />}
      </Button>
    </li>
  );
}

/** The short row of a list inside a form. */
export function FoodOption({ choice, onPick }: { choice: Choice; onPick: () => void }) {
  const { label, nutrition } = usual(choice);
  return (
    <li>
      <SurfaceButton onClick={onPick} className="flex min-h-11 w-full items-center gap-3 rounded-md px-1 py-1 hover:bg-muted focus-visible:ring-inset">
        {choice.source === 'SAVED_MEAL' && <MealImage photo={choice.photo} className="size-9" />}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm"><span className="sr-only">Incluir </span>{choice.name}</span>
          <span className="block text-xs text-muted-foreground">{label} · {describe(choice)}</span>
        </span>
        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{formatInt(nutrition.kcal)} kcal</span>
        <Plus className="shrink-0" aria-hidden />
      </SurfaceButton>
    </li>
  );
}
