import { useState } from 'react';
import { ArrowLeft, Check, Pencil } from 'lucide-react';
import { MeasureSelect, QuantityFields } from '@/components/health/diet/MeasureFields';
import { MealImage } from '@/components/health/diet/MealImage';
import { MacroBar, NutritionGrid } from '@/components/health/diet/Nutrients';
import { Button } from '@/components/ui/button';
import { SOURCES, parseQuantity, scaleNutrition, typed, type Choice, type Measure } from '@/lib/diet';
import { missingNote, unknownNote } from '@/lib/health';

/** How much of a food before it is added. What shows is what the API will save. */
export function PortionPicker({ choice, action, onBack, onEdit, onAdd }: {
  choice: Choice; action: string; onBack: () => void;
  /** Only for a food of the person. */
  onEdit?: () => void;
  onAdd: (quantity: number, measure: Measure) => void;
}) {
  const [measure, setMeasure] = useState(choice.measures[0]);
  const [text, setText] = useState(typed(measure.start));
  const quantity = parseQuantity(text);
  const nutrition = quantity === null ? null : scaleNutrition(choice.base, quantity, measure.amount, choice.baseAmount);
  const partial = (choice.source === 'SAVED_MEAL' ? missingNote : unknownNote)(choice.missing);
  return (
    <section aria-label={`Porção de ${choice.name}`} className="flex flex-col gap-4 rounded-xl bg-muted/35 p-4">
      <div className="flex items-start gap-3">
        {choice.source === 'SAVED_MEAL' && <MealImage photo={choice.photo} className="size-12" />}
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-sm font-semibold">{choice.name}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">{[choice.brand, SOURCES[choice.source]].filter(Boolean).join(' · ')}</p>
        </div>
        {onEdit && <Button type="button" variant="ghost" size="sm" onClick={onEdit} aria-label={`Editar ${choice.name}`} className="max-md:min-h-11"><Pencil aria-hidden />Editar</Button>}
        <Button type="button" variant="ghost" size="sm" onClick={onBack} className="max-md:min-h-11"><ArrowLeft aria-hidden />Voltar</Button>
      </div>
      {choice.measures.length > 1 && (
        <MeasureSelect label="Porção" measures={choice.measures} value={measure} onChange={next => { setMeasure(next); setText(typed(next.start)); }} />
      )}
      {choice.measures.length === 1 && choice.source !== 'SAVED_MEAL' && <p className="text-xs text-muted-foreground">Porção: {measure.label}</p>}
      <QuantityFields measure={measure} unit={choice.unit} text={text} onText={setText} />
      <MacroBar nutrition={nutrition} />
      <NutritionGrid nutrition={nutrition} label="Valores desta quantidade" />
      {partial && <p className="text-xs text-muted-foreground">{partial}</p>}
      <Button type="button" disabled={quantity === null} onClick={() => quantity !== null && onAdd(quantity, measure)} className="w-full max-md:min-h-11"><Check aria-hidden />{action}</Button>
    </section>
  );
}
