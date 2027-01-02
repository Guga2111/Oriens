import { useState } from 'react';
import { Check, ChevronDown, ChevronRight, CloudOff, Plus, X } from 'lucide-react';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { MealImage } from '@/components/health/diet/MealImage';
import { MacroLine } from '@/components/health/diet/Nutrients';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapse } from '@/components/ui/collapse';
import { SuccessCheck } from '@/components/ui/success-check';
import { Toggle } from '@/components/ui/toggle';
import { SOURCES, mealName, quantityLabel } from '@/lib/diet';
import { formatInt } from '@/lib/health';
import { cn } from '@/lib/utils';
import type { DietItem, DietMeal, MealStatus } from '@/types/health';

const ACTION = 'px-2.5 max-md:min-h-11';

function Items({ meal, readOnly, onEdit, onRemove }: { meal: DietMeal; readOnly: boolean; onEdit: (item: DietItem, index: number) => void; onRemove: (item: DietItem, index: number) => void }) {
  return (
    <>
      <ul className="divide-y divide-border/60">
        {meal.items.map((item, index) => {
          const content = (
            <>
              {item.source === 'SAVED_MEAL' && <MealImage photo={item.photo} className="size-9" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{!readOnly && <span className="sr-only">Ajustar ou trocar </span>}{item.name}</span>
                <span className="block text-xs tabular-nums text-muted-foreground">{[quantityLabel(item), item.brand, item.source !== 'QUICK' && SOURCES[item.source]].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{formatInt(item.nutrition.kcal)} kcal</span>
            </>
          );
          const row = 'flex min-w-0 flex-1 items-center gap-3 rounded-md py-1.5';
          return (
            // The id changes at each change of the meal: the place keeps the row, and the focus on it.
            <li key={index} className="flex min-h-12 items-center gap-1">
              {readOnly ? <div className={row}>{content}</div> : (
                <>
                  <SurfaceButton onClick={() => onEdit(item, index)} className={row}>
                    {content}<ChevronRight className="shrink-0 text-muted-foreground md:hidden" aria-hidden />
                  </SurfaceButton>
                  <Button type="button" variant="ghost" size="icon" onClick={() => onRemove(item, index)} aria-label={`Remover ${item.name}`} className="max-md:hidden"><X aria-hidden /></Button>
                </>
              )}
            </li>
          );
        })}
      </ul>
      <MacroLine intake={meal.intake} className="pt-1" />
    </>
  );
}

/** A meal of the day: one touch says it was eaten; opening it lets the person take out, exchange or add foods. */
export function MealRow({ meal, failed, readOnly, expanded, onExpand, onAnswer, onAdd, onEdit, onRemove }: {
  meal: DietMeal;
  /** A change of this meal was not saved. */
  failed: boolean;
  /** A day that has not come: it can be seen, and only its plan changes. */
  readOnly: boolean;
  expanded: boolean;
  onExpand: () => void;
  /** `at` is the timestamp of the click. */
  onAnswer: (status: MealStatus, at: number) => void;
  onAdd: () => void;
  onEdit: (item: DietItem, index: number) => void;
  onRemove: (item: DietItem, index: number) => void;
}) {
  const { items, status, adjusted, intake } = meal;
  const name = mealName(meal.meal);
  const eaten = status === 'EATEN';
  const skipped = status === 'SKIPPED';
  // What is already marked when the screen opens does not celebrate.
  const [touched, setTouched] = useState(false);
  const warning = failed && <span className="inline-flex shrink-0 items-center gap-1 text-2xs text-now"><CloudOff aria-hidden className="size-3" />Não salva</span>;

  if (!items.length && !skipped) {
    return (
      <section aria-label={name} className="flex min-h-14 items-center gap-3 py-2">
        <h3 className="min-w-0 flex-1 text-sm text-muted-foreground">{name}</h3>
        {warning}
        {!readOnly && <Button type="button" variant="ghost" size="sm" onClick={onAdd} aria-label={`Adicionar em ${name}`} className="max-md:min-h-11"><Plus aria-hidden />Adicionar</Button>}
      </section>
    );
  }
  return (
    <section aria-label={name} className="py-2">
      <div className="flex min-h-12 items-center gap-3">
        <Toggle pressed={eaten} disabled={readOnly || !items.length} aria-label={`Comi: ${name}`}
          onClick={event => { setTouched(true); onAnswer(eaten ? 'PENDING' : 'EATEN', event.timeStamp); }}
          className={cn('relative size-8 shrink-0 rounded-full border border-border p-0 text-muted-foreground/60 after:absolute after:-inset-2 max-md:min-h-0 max-md:min-w-0',
            'hover:border-positive hover:bg-transparent hover:text-positive',
            'data-[state=on]:border-positive data-[state=on]:bg-positive data-[state=on]:text-background data-[state=on]:hover:bg-positive data-[state=on]:hover:text-background')}>
          {eaten && touched ? <SuccessCheck /> : <Check aria-hidden />}
        </Toggle>
        <SurfaceButton onClick={onExpand} aria-expanded={expanded} className="flex min-w-0 flex-1 items-center gap-3 rounded-md py-1">
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className={cn('truncate text-sm font-semibold', skipped && 'text-muted-foreground')}>{name}</span>
              {adjusted && !skipped && <Badge variant="outline" className="shrink-0 px-1.5 py-0 text-2xs font-medium text-muted-foreground">Ajustada</Badge>}
              {warning}
            </span>
            <span className="mt-0.5 block truncate text-xs text-muted-foreground">{skipped ? 'Não comi' : items.map(item => item.name).join(', ')}</span>
          </span>
          {!skipped && intake.nutrition && (
            <span className={cn('shrink-0 text-sm font-semibold tabular-nums', !eaten && 'text-muted-foreground')}>{formatInt(intake.nutrition.kcal)} <span className="text-xs font-normal text-muted-foreground">kcal</span></span>
          )}
          <ChevronDown className="t-chevron shrink-0 text-muted-foreground" aria-hidden />
        </SurfaceButton>
      </div>
      <Collapse open={expanded} className="-mx-1 px-1">
        <div className="pb-1 pl-11 pt-1">
          {!skipped && <Items meal={meal} readOnly={readOnly} onEdit={onEdit} onRemove={onRemove} />}
          {!readOnly && (
            <div className="-ml-2.5 mt-1 flex flex-wrap gap-1">
              <Button type="button" variant="ghost" size="sm" onClick={onAdd} aria-label={`${skipped ? 'Comi outra coisa' : 'Adicionar'} em ${name}`} className={ACTION}><Plus aria-hidden />{skipped ? 'Comi outra coisa' : 'Adicionar'}</Button>
              {skipped
                ? <Button type="button" variant="ghost" size="sm" onClick={event => onAnswer('PENDING', event.timeStamp)} className={ACTION}>Voltar ao cardápio</Button>
                : <Button type="button" variant="ghost" size="sm" onClick={event => onAnswer('SKIPPED', event.timeStamp)} aria-label={`Não comi: ${name}`} className={cn(ACTION, 'text-muted-foreground')}>Não comi</Button>}
            </div>
          )}
        </div>
      </Collapse>
    </section>
  );
}
