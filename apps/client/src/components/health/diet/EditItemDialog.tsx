import { useState } from 'react';
import { ArrowLeftRight, Minus, Plus, Trash2 } from 'lucide-react';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { QuantityFields } from '@/components/health/diet/MeasureFields';
import { NutritionGrid } from '@/components/health/diet/Nutrients';
import { Button } from '@/components/ui/button';
import { formatQuantity, itemMeasure, mealName, measureUnit, parseQuantity, quantityLabel, typed, withQuantity } from '@/lib/diet';
import type { DietItem, MealSlot } from '@/types/health';

/**
 * Another quantity of a food that is already in the meal, in the portion it has: what was recorded is a copy, and another
 * portion is another choice, through Trocar.
 */
export function EditItemDialog({ open, slot, item, onOpenChange, onSave, onRemove, onSwap, onCloseAutoFocus }: {
  open: boolean; slot: MealSlot; item: DietItem; onOpenChange: (open: boolean) => void;
  onSave: (quantity: number) => void; onRemove: () => void; onSwap: () => void; onCloseAutoFocus: (event: Event) => void;
}) {
  const [text, setText] = useState(typed(item.quantity));
  const measure = itemMeasure(item);
  const quantity = parseQuantity(text);
  const mark = measureUnit(measure, item.unit);
  const step = (direction: 1 | -1) => setText(typed(parseQuantity(String(Math.max(measure.step, (quantity ?? 0) + direction * measure.step))) ?? item.quantity));
  const close = () => onOpenChange(false);
  const save = () => {
    if (quantity === null) return;
    if (quantity !== item.quantity) onSave(quantity);
    close();
  };
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} className="sm:max-w-sm" contentProps={{ onCloseAutoFocus }} title={item.name}
      description={`${mealName(slot)} · ${quantityLabel(quantity === null ? item : { ...item, quantity })}`}
      footer={(
        <div className="flex w-full items-center gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => { onRemove(); close(); }} className="max-sm:min-h-11"><Trash2 aria-hidden />Remover</Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => { close(); onSwap(); }} className="max-sm:min-h-11"><ArrowLeftRight aria-hidden />Trocar</Button>
          <Button type="button" size="sm" disabled={quantity === null} onClick={save} className="ml-auto max-sm:min-h-11 max-sm:flex-1">Salvar porção</Button>
        </div>
      )}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 rounded-xl bg-muted/40 p-4">
          <div className="flex items-center justify-center gap-4">
            <Button type="button" variant="outline" size="icon" aria-label="Diminuir" disabled={quantity !== null && quantity <= measure.step} onClick={() => step(-1)} className="size-11 shrink-0 bg-card"><Minus aria-hidden /></Button>
            <output className="min-w-28 text-center text-3xl font-semibold tabular-nums tracking-tight">{quantity === null ? '—' : formatQuantity(quantity)}{mark === '×' ? '×' : <span className="ml-1 text-base">{mark}</span>}</output>
            <Button type="button" variant="outline" size="icon" aria-label="Aumentar" onClick={() => step(1)} className="size-11 shrink-0 bg-card"><Plus aria-hidden /></Button>
          </div>
          <p className="break-words text-center text-xs text-muted-foreground">{measure.portion ? `Porção: ${measure.label}. ` : ''}Para outra porção ou outro alimento, use Trocar.</p>
          <QuantityFields measure={measure} unit={item.unit} text={text} onText={setText} />
          <NutritionGrid nutrition={quantity === null ? null : withQuantity(item, quantity).nutrition} label="Valores desta quantidade" />
        </div>
      </div>
    </ResponsiveDialog>
  );
}
