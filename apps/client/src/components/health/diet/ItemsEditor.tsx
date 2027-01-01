import { useState } from 'react';
import { Plus, TriangleAlert, X } from 'lucide-react';
import { FoodFinder } from '@/components/health/diet/FoodFinder';
import { FoodOption } from '@/components/health/diet/FoodRow';
import { MeasureSelect } from '@/components/health/diet/MeasureFields';
import { MealImage } from '@/components/health/diet/MealImage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MAX_ITEMS, SOURCES, draftNutrition, draftOfChoice, measureUnit, parseQuantity, typed, type DraftItem } from '@/lib/diet';
import { formatInt } from '@/lib/health';

function ItemRow({ item, target, onChange, onRemove }: { item: DraftItem; target: string; onChange: (next: Partial<DraftItem>) => void; onRemove: () => void }) {
  const { name, source, measure, measures, quantity, unit, gone, photo } = item;
  const nutrition = gone ? null : draftNutrition(item);
  const mark = measureUnit(measure, unit);
  const choosable = measures.length > 1 || gone;
  const detail = [!choosable && measure.portion !== null && measure.label, SOURCES[source], nutrition && `${formatInt(nutrition.kcal)}\u00a0kcal`].filter(Boolean).join(' · ');
  const amount = (
    <div className="flex shrink-0 items-center gap-1.5">
      <Input inputMode="decimal" autoComplete="off" maxLength={7} value={quantity} onChange={event => onChange({ quantity: event.target.value })}
        aria-label={`Quantidade de ${name}`} aria-invalid={parseQuantity(quantity) === null} className="w-20 px-2 text-center tabular-nums max-md:min-h-11" />
      <span aria-hidden className="w-4 text-xs text-muted-foreground">{mark}</span>
    </div>
  );
  return (
    <li className="flex flex-col gap-1.5 py-2">
      <div className="flex items-center gap-2">
        {source === 'SAVED_MEAL' && <MealImage photo={photo} className="size-9" />}
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm">{name}</div>
          <div className="text-xs tabular-nums text-muted-foreground">{detail}</div>
        </div>
        {!choosable && amount}
        <Button type="button" variant="ghost" size="icon" aria-label={`Tirar ${name} de ${target}`} onClick={onRemove} className="-mr-2 shrink-0 max-md:size-11"><X aria-hidden /></Button>
      </div>
      {choosable && (
        <div className="flex items-center gap-2">
          {amount}
          <MeasureSelect label={`Porção de ${name}`} measures={measures} value={gone ? null : measure} onChange={next => onChange({ measure: next, gone: false, ...(!gone && { quantity: typed(next.start) }) })} className="flex-1" />
        </div>
      )}
      {gone && (
        <p role="alert" className="flex items-start gap-1.5 text-xs text-now">
          <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          <span>“{measure.portion}” não existe mais neste alimento. Escolha outra porção{unit === 'PORTION' ? '' : ' ou uma quantidade em ' + (unit === 'G' ? 'gramas' : 'mililitros')}; a quantidade continua {quantity}.</span>
        </p>
      )}
      {parseQuantity(quantity) === null && <p role="alert" className="text-xs text-now">Informe uma quantidade maior que zero, até 9.999,99.</p>}
    </li>
  );
}

/** The foods of a meal that is being planned or saved, with the search inside the form. */
export function ItemsEditor({ title, items, withMeals, onChange }: { title: string; items: DraftItem[]; withMeals: boolean; onChange: (items: DraftItem[]) => void }) {
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState('');
  const full = items.length >= MAX_ITEMS;
  return (
    <>
      <div className="flex min-h-9 items-center justify-between gap-2">
        <h4 className="text-sm font-medium">{title}</h4>
        <Button type="button" variant="ghost" size="sm" aria-expanded={picking} disabled={full && !picking} onClick={() => setPicking(!picking)} className="-mr-2 px-2 max-md:min-h-11">
          {picking ? 'Pronto' : <><Plus aria-hidden />Alimento</>}<span className="sr-only"> em {title}</span>
        </Button>
      </div>
      {items.length > 0 && (
        <ul aria-label={`Alimentos de ${title}`} className="divide-y divide-border/50">
          {items.map(item => (
            <ItemRow key={item.key} item={item} target={title} onRemove={() => onChange(items.filter(({ key }) => key !== item.key))}
              onChange={next => onChange(items.map(one => (one.key === item.key ? { ...one, ...next } : one)))} />
          ))}
        </ul>
      )}
      {full && <p role="status" className="text-xs text-muted-foreground">Uma refeição tem até {MAX_ITEMS} itens.</p>}
      {picking && !full && (
        <FoodFinder query={query} onQuery={setQuery} withMeals={withMeals} className="mt-1 rounded-lg bg-muted/40 p-2">
          {choice => <FoodOption key={choice.key} choice={choice} onPick={() => onChange([...items, draftOfChoice(choice)])} />}
        </FoodFinder>
      )}
    </>
  );
}
